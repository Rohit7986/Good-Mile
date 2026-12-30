import { createHash, randomBytes } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, isNull, ne, sql } from "drizzle-orm";
import { writeAudit, type Actor } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { accessTokens, account, session, STAFF_ROLES, user, type DB } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { can, isStaffRole, ROLE_LABELS } from "@/lib/permissions";
import { siteUrls } from "@/lib/urls";

/*
 * Good Mile staff logins, managed by a Super Admin (spec 8.1, 8.7, 10).
 * Nobody types a password for someone else: a new user gets a one-time invite link and
 * chooses their own password. "Forgot password" and admin resets send a one-time link too.
 * Links are random, stored only as a hash, work once, and expire (invite 72 hours, reset 1 hour).
 */

export class StaffError extends Error {
  constructor(
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

export type StaffRole = (typeof STAFF_ROLES)[number];
export const HOURS = { invite: 72, reset: 1 } as const;
export type Purpose = keyof typeof HOURS;

export const hash = (t: string) => createHash("sha256").update(t).digest("hex");
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireManager(actor: Actor) {
  if (!can(actor.role, "staff.manage")) throw new StaffError("Only a Super Admin can manage staff users.");
}

export async function listStaff(db: DB, actor: Actor) {
  requireManager(actor);
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      hasPassword: sql<boolean>`exists (select 1 from "account" a where a."user_id" = "user"."id" and a."provider_id" = 'credential' and a."password" is not null)`,
    })
    .from(user)
    .where(and(isNull(user.companyId), inArray(user.role, [...STAFF_ROLES])))
    .orderBy(asc(user.name));
  return rows.map((r) => ({ ...r, hasPassword: Boolean(r.hasPassword) }));
}

export async function getStaffUser(db: DB, actor: Actor, id: string) {
  requireManager(actor);
  const [u] = await db.select().from(user).where(and(eq(user.id, id), isNull(user.companyId))).limit(1);
  if (!u || !isStaffRole(u.role)) return null;
  const [pw] = await db.select({ id: account.id }).from(account).where(and(eq(account.userId, id), eq(account.providerId, "credential"))).limit(1);
  return { ...u, hasPassword: Boolean(pw) };
}

/** Makes a one-time link. Older unused links of the same user stop working. */
export async function issueLink(db: DB, userId: string, purpose: Purpose, createdBy: string | null, path = "/admin/set-password") {
  await db.update(accessTokens).set({ usedAt: new Date() }).where(and(eq(accessTokens.userId, userId), isNull(accessTokens.usedAt)));
  const token = randomBytes(32).toString("base64url");
  await db.insert(accessTokens).values({
    userId,
    purpose,
    tokenHash: hash(token),
    expiresAt: new Date(Date.now() + HOURS[purpose] * 3600 * 1000),
    createdBy,
  });
  return `${siteUrls().base}${path}?token=${token}`;
}

async function emailLink(to: { name: string; email: string }, link: string, purpose: Purpose) {
  const invite = purpose === "invite";
  return sendEmail({
    personal: true,
    to: [to.email],
    subject: invite ? "Your Good Mile admin login" : "Reset your Good Mile admin password",
    text: [
      `Hello ${to.name},`,
      "",
      invite
        ? "A Good Mile admin login has been created for you. Open this link to choose your password:"
        : "We received a request to reset your Good Mile admin password. Open this link to choose a new one:",
      "",
      link,
      "",
      `The link works once and expires in ${HOURS[purpose] === 1 ? "1 hour" : `${HOURS[purpose]} hours`}.`,
      invite ? "" : "If you did not ask for this, you can ignore this email. Your password stays the same.",
      "",
      "Good Mile Inc.",
    ].join("\n"),
  });
}

export async function inviteStaff(db: DB, actor: Actor, input: { name: string; email: string; role: string }, ip?: string | null) {
  requireManager(actor);
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const fieldErrors: Record<string, string> = {};
  if (!name) fieldErrors.name = "Name is required";
  if (!EMAIL_RE.test(email)) fieldErrors.email = "Enter a valid email";
  if (!isStaffRole(input.role)) fieldErrors.role = "Choose a role";
  if (Object.keys(fieldErrors).length) throw new StaffError("Please fix the highlighted fields.", fieldErrors);
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  if (existing) throw new StaffError("A user with this email already exists.", { email: "Already in use" });

  const auth = await getAuth();
  const ctx = await auth.$context;
  const created = await ctx.internalAdapter.createUser({ name, email, emailVerified: false, role: input.role, status: "active", companyId: null }, { method: "admin" });
  const link = await issueLink(db, created.id, "invite", actor.id);
  const mail = await emailLink({ name, email }, link, "invite");
  await writeAudit(db, { actor, action: "user.invite", entityType: "user", entityId: created.id, after: { name, email, role: input.role, emailed: mail.ok }, ipAddress: ip });
  // The link is shown to the admin only if the email could not be sent.
  return { id: created.id as string, emailed: mail.ok, link: mail.ok ? null : link, emailError: mail.ok ? null : mail.error };
}

async function activeSuperAdmins(db: DB, exceptId?: string) {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.role, "super_admin"), eq(user.status, "active"), isNull(user.companyId), exceptId ? ne(user.id, exceptId) : undefined));
  return rows.length;
}

export async function updateStaff(db: DB, actor: Actor, id: string, input: { role: string; status: string }, ip?: string | null) {
  requireManager(actor);
  const before = await getStaffUser(db, actor, id);
  if (!before) throw new StaffError("Staff user not found.");
  if (!isStaffRole(input.role)) throw new StaffError("Choose a role.", { role: "Choose a role" });
  if (input.status !== "active" && input.status !== "disabled") throw new StaffError("Choose a status.", { status: "Choose a status" });
  if (id === actor.id && (input.role !== before.role || input.status !== before.status)) {
    throw new StaffError("You cannot change your own role or disable yourself. Ask another Super Admin.");
  }
  const losesSuper = before.role === "super_admin" && before.status === "active" && (input.role !== "super_admin" || input.status !== "active");
  if (losesSuper && (await activeSuperAdmins(db, id)) === 0) throw new StaffError("At least one active Super Admin must remain.");
  if (input.role === before.role && input.status === before.status) return before;

  await db.update(user).set({ role: input.role, status: input.status, updatedAt: new Date() }).where(eq(user.id, id));
  // A changed role or a disabled account takes effect at once: sign the person out everywhere.
  await db.delete(session).where(eq(session.userId, id));
  if (input.status === "disabled") await db.update(accessTokens).set({ usedAt: new Date() }).where(and(eq(accessTokens.userId, id), isNull(accessTokens.usedAt)));
  await writeAudit(db, {
    actor,
    action: input.status !== before.status ? (input.status === "disabled" ? "user.disable" : "user.enable") : "user.role_change",
    entityType: "user",
    entityId: id,
    before: { role: before.role, status: before.status },
    after: { role: input.role, status: input.status, email: before.email },
    ipAddress: ip,
  });
  return { ...before, role: input.role, status: input.status };
}

/** Super Admin sends a fresh invite (no password yet) or reset link. */
export async function sendAccessLink(db: DB, actor: Actor, id: string, ip?: string | null) {
  requireManager(actor);
  const u = await getStaffUser(db, actor, id);
  if (!u) throw new StaffError("Staff user not found.");
  if (u.status !== "active") throw new StaffError("Enable the account first.");
  const purpose: Purpose = u.hasPassword ? "reset" : "invite";
  const link = await issueLink(db, u.id, purpose, actor.id);
  const mail = await emailLink(u, link, purpose);
  await writeAudit(db, { actor, action: purpose === "invite" ? "user.invite_resent" : "user.reset_sent", entityType: "user", entityId: u.id, after: { email: u.email, emailed: mail.ok }, ipAddress: ip });
  return { purpose, emailed: mail.ok, link: mail.ok ? null : link, emailError: mail.ok ? null : mail.error };
}

/** "Forgot password". Always answers the same way, so it never reveals which emails exist. */
export async function requestPasswordReset(db: DB, emailInput: string, ip?: string | null) {
  const email = emailInput.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return;
  const [u] = await db.select().from(user).where(eq(user.email, email)).limit(1);
  if (!u || !isStaffRole(u.role) || u.companyId || u.status !== "active") {
    await writeAudit(db, { actor: null, action: "auth.reset_requested_unknown", entityType: "user", after: { email }, ipAddress: ip });
    return;
  }
  const link = await issueLink(db, u.id, "reset", null);
  const mail = await emailLink(u, link, "reset");
  await writeAudit(db, { actor: null, action: "auth.reset_requested", entityType: "user", entityId: u.id, after: { email, emailed: mail.ok }, ipAddress: ip });
}

async function findValidToken(db: DB, token: string) {
  if (!token || token.length < 20) return null;
  const [row] = await db
    .select({ id: accessTokens.id, purpose: accessTokens.purpose, userId: accessTokens.userId, name: user.name, email: user.email, status: user.status, role: user.role })
    .from(accessTokens)
    .innerJoin(user, eq(user.id, accessTokens.userId))
    .where(and(eq(accessTokens.tokenHash, hash(token)), isNull(accessTokens.usedAt), gt(accessTokens.expiresAt, new Date())))
    .limit(1);
  if (!row || row.status !== "active" || !isStaffRole(row.role)) return null;
  return row;
}

/** For the set-password page: who the link is for, if it is still good. */
export async function peekAccessLink(db: DB, token: string) {
  const row = await findValidToken(db, token);
  return row ? { purpose: row.purpose as Purpose, name: row.name, email: row.email, role: ROLE_LABELS[row.role] ?? row.role } : null;
}

export async function setPasswordWithLink(db: DB, token: string, password: string, ip?: string | null) {
  if (password.length < 12) throw new StaffError("Please fix the highlighted fields.", { password: "At least 12 characters" });
  if (password.length > 128) throw new StaffError("Please fix the highlighted fields.", { password: "At most 128 characters" });
  const row = await findValidToken(db, token);
  if (!row) throw new StaffError("This link has expired or was already used. Ask a Super Admin for a new one, or use Forgot password.");
  // Use the link first, so two clicks cannot both succeed.
  const used = await db.update(accessTokens).set({ usedAt: new Date() }).where(and(eq(accessTokens.id, row.id), isNull(accessTokens.usedAt))).returning({ id: accessTokens.id });
  if (used.length === 0) throw new StaffError("This link was already used.");

  const auth = await getAuth();
  const ctx = await auth.$context;
  const hashed = await ctx.password.hash(password);
  const updated = await db
    .update(account)
    .set({ password: hashed, updatedAt: new Date() })
    .where(and(eq(account.userId, row.userId), eq(account.providerId, "credential")))
    .returning({ id: account.id });
  if (updated.length === 0) await ctx.internalAdapter.linkAccount({ accountId: row.userId, providerId: "credential", userId: row.userId, password: hashed });
  await db.update(user).set({ emailVerified: true, updatedAt: new Date() }).where(eq(user.id, row.userId));
  await db.delete(session).where(eq(session.userId, row.userId));
  await writeAudit(db, {
    actor: { id: row.userId, email: row.email, role: row.role },
    action: row.purpose === "invite" ? "user.password_created" : "user.password_reset",
    entityType: "user",
    entityId: row.userId,
    ipAddress: ip,
  });
  return { email: row.email };
}

export async function recordLogin(db: DB, userId: string) {
  await db.update(user).set({ lastLoginAt: new Date() }).where(eq(user.id, userId));
}

/* ---------- Signed-in devices (spec 10: ability to revoke sessions) ---------- */

/** Active sessions of a staff member, newest first. Only a Super Admin, or the person themselves. */
export async function listSessions(db: DB, actor: Actor, userId: string) {
  if (userId !== actor.id) requireManager(actor);
  return db
    .select({ id: session.id, createdAt: session.createdAt, updatedAt: session.updatedAt, ipAddress: session.ipAddress, userAgent: session.userAgent })
    .from(session)
    .where(and(eq(session.userId, userId), gt(session.expiresAt, new Date())))
    .orderBy(desc(session.updatedAt));
}

/** Signs a person out everywhere (or, for yourself, everywhere except this browser). */
export async function revokeSessions(db: DB, actor: Actor, userId: string, keepSessionId?: string | null, ip?: string | null) {
  if (userId !== actor.id) requireManager(actor);
  const [u] = await db.select({ email: user.email }).from(user).where(and(eq(user.id, userId), isNull(user.companyId))).limit(1);
  if (!u) throw new StaffError("Staff user not found.");
  const keep = userId === actor.id ? keepSessionId : null;
  const removed = await db
    .delete(session)
    .where(and(eq(session.userId, userId), keep ? ne(session.id, keep) : undefined))
    .returning({ id: session.id });
  await writeAudit(db, { actor, action: "user.sessions_revoked", entityType: "user", entityId: userId, after: { email: u.email, signedOut: removed.length, keptCurrent: Boolean(keep) }, ipAddress: ip });
  return removed.length;
}
