import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { writeAudit, type Actor } from "@/lib/audit";
import { appSettings, session, sessionMfa, staffMfa, user, type DB } from "@/lib/db";
import { can } from "@/lib/permissions";

/*
 * Two-step login for Good Mile staff (spec 7.6 and 10: MFA for admins).
 * Standard authenticator-app codes (TOTP, RFC 6238: SHA-1, 6 digits, 30 seconds), so it works with
 * Google Authenticator, Microsoft Authenticator, 1Password, Authy and others.
 * A session that signed in with a password stays "waiting for code" until the code is entered.
 * Ten one-time backup codes are given when it is turned on, for a lost phone.
 */

export class MfaError extends Error {
  constructor(
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

const ISSUER = "Good Mile";
const STEP = 30;
const MAX_FAILS = 5;

/* ---------- base32 (authenticator apps use it for the secret) ---------- */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.replace(/[\s=-]/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error("bad base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/* ---------- TOTP ---------- */

export function totpAt(secret: Buffer, step: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", secret).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

export const currentStep = (now = Date.now()) => Math.floor(now / 1000 / STEP);

/** The step the code belongs to (one step either side, for clock drift), or null. Used steps are refused. */
export function matchTotp(secret: Buffer, code: string, lastStep: number | null, now = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const s = currentStep(now);
  for (const step of [s, s - 1, s + 1]) {
    if (lastStep != null && step <= lastStep) continue;
    const want = Buffer.from(totpAt(secret, step));
    if (timingSafeEqual(want, Buffer.from(code))) return step;
  }
  return null;
}

/* ---------- secret encryption ---------- */

async function mfaKey(db: DB): Promise<Buffer> {
  const read = async () => (await db.select().from(appSettings).where(eq(appSettings.key, "mfa_key")).limit(1))[0]?.value;
  let v = await read();
  if (!v) {
    await db.insert(appSettings).values({ key: "mfa_key", value: randomBytes(32).toString("hex") }).onConflictDoNothing();
    v = await read();
  }
  if (!v) throw new Error("mfa key missing");
  return Buffer.from(v, "hex");
}

async function encrypt(db: DB, secret: Buffer) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", await mfaKey(db), iv);
  const body = Buffer.concat([c.update(secret), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

async function decrypt(db: DB, enc: string) {
  const [iv, tag, body] = enc.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", await mfaKey(db), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]);
}

const hashCode = (c: string) => createHash("sha256").update(c.replace(/[\s-]/g, "").toLowerCase()).digest("hex");

function newBackupCodes() {
  return Array.from({ length: 10 }, () => {
    const s = randomBytes(5).toString("hex"); // 10 hex characters
    return `${s.slice(0, 5)}-${s.slice(5)}`;
  });
}

/* ---------- status ---------- */

export async function mfaStatus(db: DB, userId: string) {
  const [row] = await db.select({ enabledAt: staffMfa.enabledAt, backupCodes: staffMfa.backupCodes }).from(staffMfa).where(eq(staffMfa.userId, userId)).limit(1);
  return { enabled: Boolean(row?.enabledAt), enabledAt: row?.enabledAt ?? null, backupLeft: row?.enabledAt ? (row.backupCodes ?? []).length : 0 };
}

export async function isMfaRequired(db: DB) {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, "require_mfa")).limit(1);
  return row?.value === "1";
}

export async function setMfaRequired(db: DB, actor: Actor, on: boolean, ip?: string | null) {
  if (!can(actor.role, "settings.manage")) throw new MfaError("Only a Super Admin can change this.");
  if (on && !(await mfaStatus(db, actor.id)).enabled) throw new MfaError("Turn on two-step login for your own account first, so you are not locked out.");
  const before = await isMfaRequired(db);
  if (before === on) return;
  await db
    .insert(appSettings)
    .values({ key: "require_mfa", value: on ? "1" : "0" })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: on ? "1" : "0" } });
  await writeAudit(db, { actor, action: "settings.require_mfa", entityType: "settings", entityId: "require_mfa", before: { required: before }, after: { required: on }, ipAddress: ip });
}

/** Where this session stands: "ok", waiting for the code ("pending"), or must set it up first ("setup"). */
export async function sessionMfaState(db: DB, userId: string, sessionId: string, opts: { applyStaffRule?: boolean } = {}): Promise<"ok" | "pending" | "setup"> {
  const st = await mfaStatus(db, userId);
  // The "require for all staff" setting does not apply to shipper portal users (optional for them, spec 7.6).
  if (!st.enabled) return opts.applyStaffRule !== false && (await isMfaRequired(db)) ? "setup" : "ok";
  const [row] = await db.select({ verifiedAt: sessionMfa.verifiedAt }).from(sessionMfa).where(eq(sessionMfa.sessionId, sessionId)).limit(1);
  return row?.verifiedAt ? "ok" : "pending";
}

async function markSessionVerified(db: DB, sessionId: string) {
  await db
    .insert(sessionMfa)
    .values({ sessionId, verifiedAt: new Date() })
    .onConflictDoUpdate({ target: sessionMfa.sessionId, set: { verifiedAt: new Date(), failedCount: 0 } });
}

/* ---------- setting it up ---------- */

/** Starts (or restarts) setup. Returns the secret to show as a QR code and as text. */
export async function startEnrollment(db: DB, actor: Actor) {
  const st = await mfaStatus(db, actor.id);
  if (st.enabled) throw new MfaError("Two-step login is already on.");
  const secret = randomBytes(20);
  const secretEnc = await encrypt(db, secret);
  await db
    .insert(staffMfa)
    .values({ userId: actor.id, secretEnc, enabledAt: null, backupCodes: [], lastStep: null })
    .onConflictDoUpdate({ target: staffMfa.userId, set: { secretEnc, enabledAt: null, backupCodes: [], lastStep: null } });
  return pendingSecret(db, actor);
}

/** The setup secret still waiting to be confirmed, if any. */
export async function pendingSecret(db: DB, actor: Actor) {
  const [row] = await db.select().from(staffMfa).where(and(eq(staffMfa.userId, actor.id), isNull(staffMfa.enabledAt))).limit(1);
  if (!row) return null;
  const key = base32Encode(await decrypt(db, row.secretEnc));
  const label = encodeURIComponent(`${ISSUER}:${actor.email}`);
  const uri = `otpauth://totp/${label}?secret=${key}&issuer=${encodeURIComponent(ISSUER)}&algorithm=SHA1&digits=6&period=${STEP}`;
  return { key, uri };
}

/** Confirms setup with the first code from the app. Returns the backup codes, shown once. */
export async function confirmEnrollment(db: DB, actor: Actor, sessionId: string, codeInput: string, ip?: string | null) {
  const code = codeInput.replace(/\s/g, "");
  const [row] = await db.select().from(staffMfa).where(and(eq(staffMfa.userId, actor.id), isNull(staffMfa.enabledAt))).limit(1);
  if (!row) throw new MfaError("Start the setup again.");
  const step = matchTotp(await decrypt(db, row.secretEnc), code, null);
  if (step == null) throw new MfaError("That code did not match. Check the time on your phone and try the newest code.", { code: "Code did not match" });
  const codes = newBackupCodes();
  await db.update(staffMfa).set({ enabledAt: new Date(), backupCodes: codes.map(hashCode), lastStep: step }).where(eq(staffMfa.userId, actor.id));
  await markSessionVerified(db, sessionId);
  // Other sessions of this person must now pass the second step too.
  await db.delete(session).where(and(eq(session.userId, actor.id), ne(session.id, sessionId)));
  await writeAudit(db, { actor, action: "user.mfa_enabled", entityType: "user", entityId: actor.id, ipAddress: ip });
  return codes;
}

/** A fresh set of backup codes. The old ones stop working. */
export async function regenerateBackupCodes(db: DB, actor: Actor, codeInput: string, ip?: string | null) {
  await checkOwnCode(db, actor, codeInput);
  const codes = newBackupCodes();
  await db.update(staffMfa).set({ backupCodes: codes.map(hashCode) }).where(eq(staffMfa.userId, actor.id));
  await writeAudit(db, { actor, action: "user.mfa_backup_codes", entityType: "user", entityId: actor.id, ipAddress: ip });
  return codes;
}

/** Turns it off for yourself. Not allowed while the Super Admin requires it for everyone. */
export async function disableOwnMfa(db: DB, actor: Actor, codeInput: string, ip?: string | null) {
  const isStaff = !["shipper_admin", "shipper_user"].includes(actor.role);
  if (isStaff && (await isMfaRequired(db))) throw new MfaError("Two-step login is required for all staff, so it cannot be turned off.");
  await checkOwnCode(db, actor, codeInput);
  await db.delete(staffMfa).where(eq(staffMfa.userId, actor.id));
  await writeAudit(db, { actor, action: "user.mfa_disabled", entityType: "user", entityId: actor.id, ipAddress: ip });
}

async function checkOwnCode(db: DB, actor: Actor, codeInput: string) {
  const [row] = await db.select().from(staffMfa).where(and(eq(staffMfa.userId, actor.id), isNotNull(staffMfa.enabledAt))).limit(1);
  if (!row) throw new MfaError("Two-step login is not on.");
  const step = matchTotp(await decrypt(db, row.secretEnc), codeInput.replace(/\s/g, ""), row.lastStep);
  if (step == null) throw new MfaError("That code did not match.", { code: "Code did not match" });
  await db.update(staffMfa).set({ lastStep: step }).where(eq(staffMfa.userId, actor.id));
}

/** Super Admin: for a lost phone. Removes it and signs the person out; they set it up again. */
export async function resetMfaForUser(db: DB, actor: Actor, userId: string, ip?: string | null) {
  if (!can(actor.role, "staff.manage")) throw new MfaError("Only a Super Admin can do this.");
  if (userId === actor.id) throw new MfaError("Use My security to change your own two-step login.");
  const [u] = await db.select({ email: user.email }).from(user).where(eq(user.id, userId)).limit(1);
  if (!u) throw new MfaError("User not found.");
  const removed = await db.delete(staffMfa).where(eq(staffMfa.userId, userId)).returning({ id: staffMfa.userId });
  if (removed.length === 0) throw new MfaError("Two-step login is not on for this user.");
  await db.delete(session).where(eq(session.userId, userId));
  await writeAudit(db, { actor, action: "user.mfa_reset", entityType: "user", entityId: userId, after: { email: u.email }, ipAddress: ip });
}

/* ---------- signing in ---------- */

export type VerifyResult = { ok: true; usedBackup: boolean; backupLeft: number } | { ok: false; signedOut: boolean };

/** Second step of sign in. Five wrong codes end the session, so the password is needed again. */
export async function verifySignInCode(db: DB, actor: Actor, sessionId: string, codeInput: string, ip?: string | null): Promise<VerifyResult> {
  const code = codeInput.trim();
  const [row] = await db.select().from(staffMfa).where(and(eq(staffMfa.userId, actor.id), isNotNull(staffMfa.enabledAt))).limit(1);
  if (!row) return { ok: true, usedBackup: false, backupLeft: 0 };
  const [live] = await db.select({ id: session.id }).from(session).where(and(eq(session.id, sessionId), eq(session.userId, actor.id), gt(session.expiresAt, new Date()))).limit(1);
  if (!live) return { ok: false, signedOut: true };

  let usedBackup = false;
  let backupLeft = (row.backupCodes ?? []).length;
  const digits = code.replace(/\s/g, "");
  const step = matchTotp(await decrypt(db, row.secretEnc), digits, row.lastStep);
  if (step != null) {
    // Only one sign in can use a given code.
    const claimed = await db
      .update(staffMfa)
      .set({ lastStep: step })
      .where(and(eq(staffMfa.userId, actor.id), row.lastStep == null ? isNull(staffMfa.lastStep) : eq(staffMfa.lastStep, row.lastStep)))
      .returning({ id: staffMfa.userId });
    if (claimed.length === 0) return fail();
  } else {
    const h = hashCode(code);
    const list = row.backupCodes ?? [];
    if (!/^[0-9a-f]{5}-?[0-9a-f]{5}$/i.test(code) || !list.includes(h)) return fail();
    const rest = list.filter((x) => x !== h);
    await db.update(staffMfa).set({ backupCodes: rest }).where(eq(staffMfa.userId, actor.id));
    usedBackup = true;
    backupLeft = rest.length;
  }
  await markSessionVerified(db, sessionId);
  await writeAudit(db, { actor, action: "auth.mfa_ok", entityType: "user", entityId: actor.id, after: usedBackup ? { backupCode: true, backupLeft } : undefined, ipAddress: ip });
  return { ok: true, usedBackup, backupLeft };

  async function fail(): Promise<VerifyResult> {
    const [m] = await db
      .insert(sessionMfa)
      .values({ sessionId, failedCount: 1 })
      .onConflictDoUpdate({ target: sessionMfa.sessionId, set: { failedCount: sql`${sessionMfa.failedCount} + 1` } })
      .returning({ n: sessionMfa.failedCount });
    await writeAudit(db, { actor, action: "auth.mfa_failed", entityType: "user", entityId: actor.id, after: { attempt: m.n }, ipAddress: ip });
    if (m.n >= MAX_FAILS) {
      await db.delete(session).where(eq(session.id, sessionId));
      return { ok: false, signedOut: true };
    }
    return { ok: false, signedOut: false };
  }
}

/** Good Mile staff (or the customer's Shipper Admin) reset a portal user's two-step login. */
export async function resetCustomerMfa(db: DB, actor: Actor & { companyId?: string | null }, userId: string, ip?: string | null) {
  const [u] = await db.select({ email: user.email, companyId: user.companyId, role: user.role }).from(user).where(eq(user.id, userId)).limit(1);
  if (!u || !u.companyId || !["shipper_admin", "shipper_user"].includes(u.role)) throw new MfaError("User not found.");
  const allowed = can(actor.role, "companies.write") || (actor.role === "shipper_admin" && actor.companyId === u.companyId && actor.id !== userId);
  if (!allowed) throw new MfaError("You cannot reset this user's two-step login.");
  const removed = await db.delete(staffMfa).where(eq(staffMfa.userId, userId)).returning({ id: staffMfa.userId });
  if (removed.length === 0) throw new MfaError("Two-step login is not on for this user.");
  await db.delete(session).where(eq(session.userId, userId));
  await writeAudit(db, { actor, action: "customer_user.mfa_reset", entityType: "user", entityId: userId, after: { email: u.email }, ipAddress: ip });
}
