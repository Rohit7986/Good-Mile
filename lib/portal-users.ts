import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";
import { writeAudit, type Actor } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { accessTokens, account, companies, session, SHIPPER_ROLES, user, type DB } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { can } from "@/lib/permissions";
import { EMAIL_RE, hash, HOURS, issueLink, type Purpose } from "@/lib/staff-users";

/*
 * Shipper portal users (spec 7.6 "Multiple users per customer" and 8.7).
 * - Every portal user belongs to exactly one customer company.
 * - Good Mile staff with companies.write invite, disable, reset and move them.
 * - A Shipper Admin may invite and disable users of their own company only.
 * - Nobody types a password for someone else: invite and reset are one-time links, as for staff.
 * - Moving a user to another company is a separate, explicit action that is audited.
 */

export class PortalUserError extends Error {
  constructor(
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

export type ShipperRole = (typeof SHIPPER_ROLES)[number];
export const SHIPPER_ROLE_LABELS: Record<ShipperRole, string> = { shipper_admin: "Shipper Admin", shipper_user: "Shipper User" };
const isShipperRole = (r: string | null | undefined): r is ShipperRole => !!r && (SHIPPER_ROLES as readonly string[]).includes(r);

/** A shipper actor carries their company; staff actors do not. */
export type PortalActor = Actor & { companyId?: string | null };

const PORTAL_LINK = "/portal/set-password";

function assertManage(actor: PortalActor, companyId: string) {
  if (can(actor.role, "companies.write")) return;
  if (actor.role === "shipper_admin" && actor.companyId === companyId) return;
  throw new PortalUserError("You do not have permission to manage users for this company.");
}

export async function listCompanyUsers(db: DB, actor: PortalActor, companyId: string) {
  if (!can(actor.role, "companies.read") && actor.companyId !== companyId) throw new PortalUserError("No access.");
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
      mfa: sql<boolean>`exists (select 1 from "staff_mfa" m where m."user_id" = "user"."id" and m."enabled_at" is not null)`,
    })
    .from(user)
    .where(eq(user.companyId, companyId))
    .orderBy(asc(user.name));
  return rows.filter((r) => isShipperRole(r.role)).map((r) => ({ ...r, hasPassword: Boolean(r.hasPassword), mfa: Boolean(r.mfa) }));
}

async function getCompanyUser(db: DB, id: string) {
  const [u] = await db.select().from(user).where(eq(user.id, id)).limit(1);
  if (!u || !u.companyId || !isShipperRole(u.role)) throw new PortalUserError("User not found.");
  const [pw] = await db.select({ id: account.id }).from(account).where(and(eq(account.userId, id), eq(account.providerId, "credential"))).limit(1);
  return { ...u, companyId: u.companyId, hasPassword: Boolean(pw) };
}

async function emailPortalLink(to: { name: string; email: string }, companyName: string, link: string, purpose: Purpose) {
  const invite = purpose === "invite";
  return sendEmail({
    personal: true,
    to: [to.email],
    subject: invite ? "Your Good Mile shipper portal login" : "Reset your Good Mile shipper portal password",
    text: [
      `Hello ${to.name},`,
      "",
      invite
        ? `Good Mile has given you access to the shipper portal for ${companyName}. You can see your loads, tracking and shipment documents there. Open this link to choose your password:`
        : "We received a request to reset your Good Mile shipper portal password. Open this link to choose a new one:",
      "",
      link,
      "",
      `The link works once and expires in ${HOURS[purpose] === 1 ? "1 hour" : `${HOURS[purpose]} hours`}.`,
      invite ? "" : "If you did not ask for this, you can ignore this email. Your password stays the same.",
      "",
      "Good Mile Inc.",
      "(916) 743-0050",
    ].join("\n"),
  });
}

async function companyName(db: DB, id: string) {
  const [c] = await db.select({ name: companies.name, status: companies.status }).from(companies).where(eq(companies.id, id)).limit(1);
  if (!c) throw new PortalUserError("Customer not found.");
  return c;
}

export async function inviteCompanyUser(db: DB, actor: PortalActor, companyId: string, input: { name: string; email: string; role: string }, ip?: string | null) {
  assertManage(actor, companyId);
  const c = await companyName(db, companyId);
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const fieldErrors: Record<string, string> = {};
  if (!name) fieldErrors.name = "Name is required";
  if (!EMAIL_RE.test(email)) fieldErrors.email = "Enter a valid email";
  if (!isShipperRole(input.role)) fieldErrors.role = "Choose a role";
  if (Object.keys(fieldErrors).length) throw new PortalUserError("Please fix the highlighted fields.", fieldErrors);
  if (c.status !== "active") throw new PortalUserError("This customer is inactive. Make it active before adding users.");
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  if (existing) throw new PortalUserError("A user with this email already exists.", { email: "Already in use" });

  const auth = await getAuth();
  const ctx = await auth.$context;
  const created = await ctx.internalAdapter.createUser({ name, email, emailVerified: false, role: input.role, status: "active", companyId }, { method: "admin" });
  const link = await issueLink(db, created.id, "invite", actor.id, PORTAL_LINK);
  const mail = await emailPortalLink({ name, email }, c.name, link, "invite");
  await writeAudit(db, { actor, action: "customer_user.invite", entityType: "user", entityId: created.id, after: { name, email, role: input.role, companyId, emailed: mail.ok }, ipAddress: ip });
  return { id: created.id as string, emailed: mail.ok, link: mail.ok ? null : link, emailError: mail.ok ? null : mail.error };
}

export async function updateCompanyUser(db: DB, actor: PortalActor, id: string, input: { role: string; status: string }, ip?: string | null) {
  const u = await getCompanyUser(db, id);
  assertManage(actor, u.companyId);
  if (!isShipperRole(input.role)) throw new PortalUserError("Choose a role.", { role: "Choose a role" });
  if (input.status !== "active" && input.status !== "disabled") throw new PortalUserError("Choose a status.", { status: "Choose a status" });
  if (id === actor.id && (input.role !== u.role || input.status !== u.status)) throw new PortalUserError("You cannot change your own role or disable yourself.");
  if (input.role === u.role && input.status === u.status) return u;
  await db.update(user).set({ role: input.role, status: input.status, updatedAt: new Date() }).where(eq(user.id, id));
  await db.delete(session).where(eq(session.userId, id));
  if (input.status === "disabled") await db.update(accessTokens).set({ usedAt: new Date() }).where(and(eq(accessTokens.userId, id), isNull(accessTokens.usedAt)));
  await writeAudit(db, {
    actor,
    action: input.status !== u.status ? (input.status === "disabled" ? "customer_user.disable" : "customer_user.enable") : "customer_user.role_change",
    entityType: "user",
    entityId: id,
    before: { role: u.role, status: u.status },
    after: { role: input.role, status: input.status, email: u.email, companyId: u.companyId },
    ipAddress: ip,
  });
  return { ...u, ...input };
}

/** Fresh invite (no password yet) or password reset link. */
export async function sendCompanyUserLink(db: DB, actor: PortalActor, id: string, ip?: string | null) {
  const u = await getCompanyUser(db, id);
  assertManage(actor, u.companyId);
  if (u.status !== "active") throw new PortalUserError("Enable the user first.");
  const c = await companyName(db, u.companyId);
  const purpose: Purpose = u.hasPassword ? "reset" : "invite";
  const link = await issueLink(db, u.id, purpose, actor.id, PORTAL_LINK);
  const mail = await emailPortalLink(u, c.name, link, purpose);
  await writeAudit(db, { actor, action: purpose === "invite" ? "customer_user.invite_resent" : "customer_user.reset_sent", entityType: "user", entityId: u.id, after: { email: u.email, emailed: mail.ok }, ipAddress: ip });
  return { purpose, emailed: mail.ok, link: mail.ok ? null : link, emailError: mail.ok ? null : mail.error };
}

/** Spec 8.7: move a user between customer companies only with an explicit admin action. Staff only. */
export async function moveCompanyUser(db: DB, actor: PortalActor, id: string, toCompanyId: string, confirmed: boolean, ip?: string | null) {
  if (!can(actor.role, "companies.write")) throw new PortalUserError("Only Good Mile staff can move a user to another company.");
  const u = await getCompanyUser(db, id);
  if (!toCompanyId) throw new PortalUserError("Choose the new company.", { toCompanyId: "Choose a company" });
  if (toCompanyId === u.companyId) throw new PortalUserError("The user is already in this company.", { toCompanyId: "Same company" });
  if (!confirmed) throw new PortalUserError("Tick the box to confirm the move.", { confirm: "Confirm the move" });
  const from = await companyName(db, u.companyId);
  const to = await companyName(db, toCompanyId);
  // A Shipper Admin of one company does not stay an admin of another by accident.
  await db.update(user).set({ companyId: toCompanyId, role: "shipper_user", updatedAt: new Date() }).where(eq(user.id, id));
  await db.delete(session).where(eq(session.userId, id));
  await writeAudit(db, {
    actor,
    action: "customer_user.move",
    entityType: "user",
    entityId: id,
    before: { companyId: u.companyId, company: from.name, role: u.role },
    after: { companyId: toCompanyId, company: to.name, role: "shipper_user", email: u.email },
    ipAddress: ip,
  });
}

/* ---------- Public: forgot password and set password from a link ---------- */

export async function requestPortalReset(db: DB, emailInput: string, ip?: string | null) {
  const email = emailInput.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return;
  const [u] = await db.select().from(user).where(eq(user.email, email)).limit(1);
  const c = u?.companyId ? await companyName(db, u.companyId).catch(() => null) : null;
  if (!u || !isShipperRole(u.role) || !u.companyId || u.status !== "active" || !c || c.status !== "active") {
    await writeAudit(db, { actor: null, action: "auth.portal_reset_unknown", entityType: "user", after: { email }, ipAddress: ip });
    return;
  }
  const link = await issueLink(db, u.id, "reset", null, PORTAL_LINK);
  const mail = await emailPortalLink(u, c.name, link, "reset");
  await writeAudit(db, { actor: null, action: "auth.portal_reset_requested", entityType: "user", entityId: u.id, after: { email, emailed: mail.ok }, ipAddress: ip });
}

async function findPortalToken(db: DB, token: string) {
  if (!token || token.length < 20) return null;
  const [row] = await db
    .select({ id: accessTokens.id, purpose: accessTokens.purpose, userId: accessTokens.userId, name: user.name, email: user.email, status: user.status, role: user.role, companyId: user.companyId })
    .from(accessTokens)
    .innerJoin(user, eq(user.id, accessTokens.userId))
    .where(and(eq(accessTokens.tokenHash, hash(token)), isNull(accessTokens.usedAt), gt(accessTokens.expiresAt, new Date())))
    .limit(1);
  if (!row || row.status !== "active" || !isShipperRole(row.role) || !row.companyId) return null;
  return row;
}

export async function peekPortalLink(db: DB, token: string) {
  const row = await findPortalToken(db, token);
  if (!row) return null;
  const c = await companyName(db, row.companyId!);
  return { purpose: row.purpose as Purpose, name: row.name, email: row.email, company: c.name };
}

export async function setPortalPassword(db: DB, token: string, password: string, ip?: string | null) {
  if (password.length < 12) throw new PortalUserError("Please fix the highlighted fields.", { password: "At least 12 characters" });
  if (password.length > 128) throw new PortalUserError("Please fix the highlighted fields.", { password: "At most 128 characters" });
  const row = await findPortalToken(db, token);
  if (!row) throw new PortalUserError("This link has expired or was already used. Use Forgot password, or ask your company admin or Good Mile for a new one.");
  const used = await db.update(accessTokens).set({ usedAt: new Date() }).where(and(eq(accessTokens.id, row.id), isNull(accessTokens.usedAt))).returning({ id: accessTokens.id });
  if (used.length === 0) throw new PortalUserError("This link was already used.");
  const auth = await getAuth();
  const ctx = await auth.$context;
  const hashed = await ctx.password.hash(password);
  const updated = await db.update(account).set({ password: hashed, updatedAt: new Date() }).where(and(eq(account.userId, row.userId), eq(account.providerId, "credential"))).returning({ id: account.id });
  if (updated.length === 0) await ctx.internalAdapter.linkAccount({ accountId: row.userId, providerId: "credential", userId: row.userId, password: hashed });
  // Spec 7.6 email verification: the emailed link proves the address.
  await db.update(user).set({ emailVerified: true, updatedAt: new Date() }).where(eq(user.id, row.userId));
  await db.delete(session).where(eq(session.userId, row.userId));
  await writeAudit(db, {
    actor: { id: row.userId, email: row.email, role: row.role },
    action: row.purpose === "invite" ? "customer_user.password_created" : "customer_user.password_reset",
    entityType: "user",
    entityId: row.userId,
    ipAddress: ip,
  });
  return { email: row.email };
}
