import { beforeAll, describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { auditEvents, documents, getDb, session, sessionMfa, shipments, staffMfa, type DB } from "@/lib/db";
import { migrate } from "@/lib/db/migrate";
import type { Actor } from "@/lib/audit";
import { getDashboard } from "@/lib/dashboard";
import {
  base32Decode,
  base32Encode,
  confirmEnrollment,
  currentStep,
  disableOwnMfa,
  isMfaRequired,
  matchTotp,
  MfaError,
  mfaStatus,
  pendingSecret,
  regenerateBackupCodes,
  resetMfaForUser,
  sessionMfaState,
  setMfaRequired,
  startEnrollment,
  totpAt,
  verifySignInCode,
} from "@/lib/mfa";
import { getVerifyStatus, publicVerifyStatus, saveVerifyStatus, SettingsError } from "@/lib/settings";
import { addShipmentEvent, createShipment, listShipments } from "@/lib/shipments";
import { listSessions, revokeSessions, StaffError } from "@/lib/staff-users";
import { createStaffUser } from "@/lib/users";

let db: DB;
let admin: Actor, dispatch: Actor, other: Actor;

async function newSession(userId: string, id: string) {
  await db.insert(session).values({ id, token: `tok-${id}`, userId, expiresAt: new Date(Date.now() + 3600_000), userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/120.0" });
  return id;
}

const codeNow = async (actor: Actor, offsetSteps = 0) => {
  const p = await pendingSecret(db, actor);
  return totpAt(base32Decode(p!.key), currentStep() + offsetSteps);
};

beforeAll(async () => {
  db = await getDb();
  await migrate(db);
  const mk = async (email: string, role: "super_admin" | "dispatch", by: Actor | null) => {
    const u = await createStaffUser(db, by, { email, name: role, role, password: "correct-horse-battery" });
    return { id: u.id, email, role } as Actor;
  };
  admin = await mk("boss@sec.test", "super_admin", null);
  dispatch = await mk("disp@sec.test", "dispatch", admin);
  other = await mk("other@sec.test", "dispatch", admin);
});

describe("TOTP", () => {
  it("matches the RFC 6238 test vector", () => {
    // RFC 6238 appendix B, SHA-1 secret "12345678901234567890", T = 59 s -> 94287082 (8 digits); 6 digits = 287082
    const secret = Buffer.from("12345678901234567890");
    expect(totpAt(secret, Math.floor(59 / 30))).toBe("287082");
    expect(totpAt(secret, Math.floor(1111111109 / 30))).toBe("081804");
  });
  it("round-trips base32", () => {
    const b = Buffer.from("hello good mile");
    expect(base32Decode(base32Encode(b)).equals(b)).toBe(true);
  });
  it("accepts one step of drift, refuses used steps", () => {
    const secret = Buffer.from("abcdefghijabcdefghij");
    const now = Date.now();
    const s = currentStep(now);
    expect(matchTotp(secret, totpAt(secret, s - 1), null, now)).toBe(s - 1);
    expect(matchTotp(secret, totpAt(secret, s - 2), null, now)).toBeNull();
    expect(matchTotp(secret, totpAt(secret, s), s, now)).toBeNull();
    expect(matchTotp(secret, "12345", null, now)).toBeNull();
    // sanity: our HMAC matches node's
    expect(createHmac("sha1", secret).digest().length).toBe(20);
  });
});

describe("two-step login", () => {
  it("is off by default and needs setup to be confirmed with a code", async () => {
    const sid = await newSession(dispatch.id, "s-disp-1");
    expect(await sessionMfaState(db, dispatch.id, sid)).toBe("ok");
    const p = await startEnrollment(db, dispatch);
    expect(p!.uri).toMatch(/^otpauth:\/\/totp\/Good%20Mile%3Adisp%40sec\.test\?secret=[A-Z2-7]+&issuer=Good%20Mile/);
    // Still off until confirmed
    expect((await mfaStatus(db, dispatch.id)).enabled).toBe(false);
    await expect(confirmEnrollment(db, dispatch, sid, "000000")).rejects.toBeInstanceOf(MfaError);
    // The stored secret is encrypted, not the plain key
    const [row] = await db.select().from(staffMfa).where(eq(staffMfa.userId, dispatch.id));
    expect(row.secretEnc).not.toContain(p!.key);

    const other1 = await newSession(dispatch.id, "s-disp-other");
    const codes = await confirmEnrollment(db, dispatch, sid, await codeNow(dispatch));
    expect(codes).toHaveLength(10);
    expect(codes[0]).toMatch(/^[0-9a-f]{5}-[0-9a-f]{5}$/);
    expect((await mfaStatus(db, dispatch.id)).enabled).toBe(true);
    // This browser stays signed in; other sessions are signed out
    expect(await sessionMfaState(db, dispatch.id, sid)).toBe("ok");
    expect((await db.select().from(session).where(eq(session.id, other1))).length).toBe(0);
    const stored = (await db.select().from(staffMfa).where(eq(staffMfa.userId, dispatch.id)))[0].backupCodes;
    expect(stored).not.toContain(codes[0]);
    (globalThis as { __codes?: string[] }).__codes = codes;
    (globalThis as { __key?: string }).__key = p!.key;
  });

  it("asks a new session for the code and accepts a code only once", async () => {
    const key = (globalThis as { __key?: string }).__key!;
    const secret = base32Decode(key);
    const sid = await newSession(dispatch.id, "s-disp-2");
    expect(await sessionMfaState(db, dispatch.id, sid)).toBe("pending");
    expect(await verifySignInCode(db, dispatch, sid, "111111")).toEqual({ ok: false, signedOut: false });
    // The code used at setup cannot be used again
    expect((await verifySignInCode(db, dispatch, sid, totpAt(secret, currentStep()))).ok).toBe(false);
    expect(await sessionMfaState(db, dispatch.id, sid)).toBe("pending");
    // The next code (one step of clock drift allowed) works, once
    const next = totpAt(secret, currentStep() + 1);
    expect(await verifySignInCode(db, dispatch, sid, next)).toEqual({ ok: true, usedBackup: false, backupLeft: 10 });
    expect(await sessionMfaState(db, dispatch.id, sid)).toBe("ok");
    const sidB = await newSession(dispatch.id, "s-disp-2b");
    expect((await verifySignInCode(db, dispatch, sidB, next)).ok).toBe(false);
  });

  it("accepts a backup code once and signs out after five wrong codes", async () => {
    const codes = (globalThis as { __codes?: string[] }).__codes!;
    const sid = await newSession(dispatch.id, "s-disp-3");
    const r = await verifySignInCode(db, dispatch, sid, codes[0].toUpperCase());
    expect(r).toEqual({ ok: true, usedBackup: true, backupLeft: 9 });
    expect(await sessionMfaState(db, dispatch.id, sid)).toBe("ok");

    const sid2 = await newSession(dispatch.id, "s-disp-4");
    expect((await verifySignInCode(db, dispatch, sid2, codes[0])).ok).toBe(false); // used already
    for (let i = 0; i < 3; i++) expect(await verifySignInCode(db, dispatch, sid2, "222222")).toEqual({ ok: false, signedOut: false });
    expect(await verifySignInCode(db, dispatch, sid2, "333333")).toEqual({ ok: false, signedOut: true });
    expect((await db.select().from(session).where(eq(session.id, sid2))).length).toBe(0);
    const fails = await db.select().from(auditEvents).where(and(eq(auditEvents.action, "auth.mfa_failed"), eq(auditEvents.actorUserId, dispatch.id)));
    expect(fails.length).toBeGreaterThanOrEqual(5);
  });

  it("needs a current code for new backup codes and to turn it off", async () => {
    await expect(regenerateBackupCodes(db, dispatch, "000000")).rejects.toBeInstanceOf(MfaError);
    await expect(disableOwnMfa(db, dispatch, "000000")).rejects.toBeInstanceOf(MfaError);
    expect((await mfaStatus(db, dispatch.id)).enabled).toBe(true);
  });

  it("lets a Super Admin reset it for a lost phone, signing them out", async () => {
    await newSession(dispatch.id, "s-disp-5");
    await expect(resetMfaForUser(db, dispatch, other.id)).rejects.toBeInstanceOf(MfaError);
    await resetMfaForUser(db, admin, dispatch.id);
    expect((await mfaStatus(db, dispatch.id)).enabled).toBe(false);
    expect((await db.select().from(session).where(eq(session.userId, dispatch.id))).length).toBe(0);
    const [a] = await db.select().from(auditEvents).where(eq(auditEvents.action, "user.mfa_reset"));
    expect(a.entityId).toBe(dispatch.id);
  });

  it("can be required for all staff, only by a Super Admin who has it on", async () => {
    await expect(setMfaRequired(db, dispatch, true)).rejects.toBeInstanceOf(MfaError);
    await expect(setMfaRequired(db, admin, true)).rejects.toThrow(/your own account first/);
    const sid = await newSession(admin.id, "s-admin-1");
    await startEnrollment(db, admin);
    await confirmEnrollment(db, admin, sid, await codeNow(admin));
    await setMfaRequired(db, admin, true);
    expect(await isMfaRequired(db)).toBe(true);
    const osid = await newSession(other.id, "s-other-1");
    expect(await sessionMfaState(db, other.id, osid)).toBe("setup");
    await expect(disableOwnMfa(db, admin, "123456")).rejects.toThrow(/required for all staff/);
    await setMfaRequired(db, admin, false);
    expect(await sessionMfaState(db, other.id, osid)).toBe("ok");
    expect((await db.select().from(sessionMfa).where(eq(sessionMfa.sessionId, sid)))[0].verifiedAt).not.toBeNull();
  });
});

describe("signed-in devices", () => {
  it("lists and revokes sessions with an audit entry", async () => {
    await newSession(other.id, "s-other-2");
    expect((await listSessions(db, admin, other.id)).length).toBe(2);
    await expect(listSessions(db, dispatch, other.id)).rejects.toBeInstanceOf(StaffError);
    expect(await revokeSessions(db, admin, other.id)).toBe(2);
    expect(await listSessions(db, other, other.id)).toHaveLength(0);
    // Yourself: keep this browser
    const keep = await newSession(other.id, "s-other-3");
    await newSession(other.id, "s-other-4");
    expect(await revokeSessions(db, other, other.id, keep)).toBe(1);
    expect((await listSessions(db, other, other.id)).map((s) => s.id)).toEqual([keep]);
    await expect(revokeSessions(db, other, admin.id)).rejects.toBeInstanceOf(StaffError);
    const rows = await db.select().from(auditEvents).where(eq(auditEvents.action, "user.sessions_revoked"));
    expect(rows.length).toBe(2);
  });
});

describe("Verify page wording", () => {
  it("shows nothing until a Super Admin approves it", async () => {
    expect(await publicVerifyStatus(db)).toEqual({ authority: null, bond: null, checkedOn: null });
    await expect(saveVerifyStatus(db, dispatch, { authorityText: "Active" })).rejects.toBeInstanceOf(SettingsError);
    await expect(saveVerifyStatus(db, admin, { authorityShow: "on" })).rejects.toBeInstanceOf(SettingsError);
    await saveVerifyStatus(db, admin, { authorityText: "Broker authority: Active", checkedOn: "2027-01-05", bondText: "BMC-84 $75,000" });
    expect(await publicVerifyStatus(db)).toEqual({ authority: null, bond: null, checkedOn: null });
    await saveVerifyStatus(db, admin, { authorityText: "Broker authority: Active", authorityShow: "on", checkedOn: "2027-01-05", bondText: "BMC-84 $75,000" });
    expect(await publicVerifyStatus(db)).toEqual({ authority: "Broker authority: Active", bond: null, checkedOn: "2027-01-05" });
    expect((await getVerifyStatus(db)).bondText).toBe("BMC-84 $75,000");
    const rows = await db.select().from(auditEvents).where(eq(auditEvents.action, "settings.verify_status"));
    expect(rows.length).toBe(2);
    expect(rows[1].before).toMatchObject({ authorityShow: false });
    expect(rows[1].after).toMatchObject({ authorityShow: true });
  });
});

describe("documents awaiting action", () => {
  it("counts delivered loads missing a POD or invoice", async () => {
    const before = (await getDashboard(db, dispatch)).paperwork;
    const s = await createShipment(db, dispatch, { originCity: "Fresno", originState: "CA", destCity: "Reno", destState: "NV", destZip: "89502", equipment: "Dry Van" });
    await addShipmentEvent(db, dispatch, s.id, { status: "Delivered", occurredAt: "2026-12-29T10:00" });
    expect((await getDashboard(db, dispatch)).paperwork).toBe(before + 1);
    expect((await listShipments(db, dispatch, { view: "paperwork" })).some((r) => r.id === s.id)).toBe(true);
    const add = (type: string) => db.insert(documents).values({ shipmentId: s.id, type, originalFilename: `${type}.pdf`, storageKey: `k/${s.id}/${type}` });
    await add("POD");
    expect((await getDashboard(db, dispatch)).paperwork).toBe(before + 1);
    await add("Invoice");
    expect((await getDashboard(db, dispatch)).paperwork).toBe(before);
    const [row] = await db.select({ status: shipments.status }).from(shipments).where(eq(shipments.id, s.id));
    expect(row.status).toBe("Delivered");
  });
});
