"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import type { FormState } from "@/app/admin/actions";
import type { CodesState } from "@/app/admin/security-actions";
import { writeAudit } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { getDb, user } from "@/lib/db";
import { MfaError } from "@/lib/mfa";
import { companyIsActive } from "@/lib/portal";
import { getShipper, requireShipper } from "@/lib/portal-session";
import { inviteCompanyUser, PortalUserError, requestPortalReset, sendCompanyUserLink, setPortalPassword, updateCompanyUser } from "@/lib/portal-users";
import { clientIp } from "@/lib/staff-session";
import { recordLogin } from "@/lib/staff-users";
import { allowLookup } from "@/lib/tracking";

/* Server actions for the shipper portal. Each one checks the session again on the server. */

function values(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  fd.forEach((v, k) => {
    if (typeof v === "string" && !k.startsWith("$") && k !== "password" && k !== "confirm") out[k] = v;
  });
  return out;
}

function fail(e: unknown, v: Record<string, string> = {}): FormState {
  if (e instanceof PortalUserError) return { error: e.message, fieldErrors: e.fieldErrors, values: v };
  console.error(e);
  return { error: "Something went wrong. Nothing was saved. Please try again.", values: v };
}

const SHIPPER = new Set(["shipper_admin", "shipper_user"]);

export async function portalSignInAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", values: { email } };
  const auth = await getAuth();
  const db = await getDb();
  const ip = await clientIp();
  try {
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch {
    await writeAudit(db, { actor: null, action: "auth.portal_login_failed", entityType: "user", after: { email }, ipAddress: ip });
    return { error: "That email and password do not match a shipper portal account.", values: { email } };
  }
  // The new session cookie is not readable in this request, so check the user record directly.
  const [u] = await db.select().from(user).where(eq(user.email, email)).limit(1);
  const company = u?.companyId ? await companyIsActive(db, u.companyId) : null;
  if (!u || !SHIPPER.has(u.role) || u.status !== "active" || !company) {
    await auth.api.signOut({ headers: await headers() }).catch(() => {});
    return { error: u && !SHIPPER.has(u.role) ? "This is a Good Mile staff account. Staff sign in at /admin." : "This account cannot use the shipper portal. Contact Good Mile at (916) 743-0050.", values: { email } };
  }
  await writeAudit(db, { actor: { id: u.id, email: u.email, role: u.role }, action: "auth.portal_login", entityType: "user", entityId: u.id, after: { companyId: u.companyId }, ipAddress: ip });
  await recordLogin(db, u.id);
  redirect("/portal");
}

export async function portalSignOutAction() {
  const s = await getShipper();
  const auth = await getAuth();
  await auth.api.signOut({ headers: await headers() }).catch(() => {});
  if (s) await writeAudit(await getDb(), { actor: s, action: "auth.portal_logout", entityType: "user", entityId: s.id, ipAddress: await clientIp() });
  redirect("/portal/login");
}

export async function portalForgotAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const db = await getDb();
  const ip = (await clientIp()) ?? "unknown";
  if (!(await allowLookup(db, "pforgot:" + createHash("sha256").update(ip).digest("hex").slice(0, 32), 5, 15))) {
    return { error: "Too many requests. Please wait 15 minutes.", values: { email } };
  }
  if (!email) return { error: "Enter your email.", fieldErrors: { email: "Required" }, values: { email } };
  try {
    await requestPortalReset(db, email, ip);
  } catch (e) {
    console.error(e);
  }
  return { ok: "If that email belongs to an active shipper portal account, a reset link is on its way. It works for 1 hour.", at: Date.now() };
}

export async function portalSetPasswordAction(token: string, _: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (password.length >= 12 && password !== confirm) return { error: "Please fix the highlighted fields.", fieldErrors: { confirm: "Passwords do not match" } };
  try {
    await setPortalPassword(await getDb(), token, password, await clientIp());
  } catch (e) {
    return fail(e);
  }
  redirect("/portal/login?password=1");
}

/* ---------- Shipper Admin: users of their own company ---------- */

export async function portalInviteUserAction(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireShipper({ admin: true });
  const v = values(fd);
  try {
    const r = await inviteCompanyUser(await getDb(), s, s.companyId, { name: v.name ?? "", email: v.email ?? "", role: v.role ?? "" }, await clientIp());
    revalidatePath("/portal/account");
    if (r.emailed) return { ok: `Invite sent to ${v.email?.trim().toLowerCase()}. They choose their own password from the link (valid 72 hours).`, at: Date.now() };
    return { ok: `User added, but the email could not be sent. Send them this one-time link yourself (valid 72 hours):`, link: r.link ?? undefined, at: Date.now() };
  } catch (e) {
    return fail(e, v);
  }
}

export async function portalUpdateUserAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const s = await requireShipper({ admin: true });
  const v = values(fd);
  try {
    await updateCompanyUser(await getDb(), s, id, { role: v.role ?? "", status: v.status ?? "" }, await clientIp());
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath("/portal/account");
  return { ok: "Saved.", at: Date.now() };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function portalSendLinkAction(id: string, _: FormState): Promise<FormState> {
  const s = await requireShipper({ admin: true });
  try {
    const r = await sendCompanyUserLink(await getDb(), s, id, await clientIp());
    const what = r.purpose === "invite" ? "invite link (valid 72 hours)" : "password reset link (valid 1 hour)";
    if (r.emailed) return { ok: `Sent a new ${what}.`, at: Date.now() };
    return { ok: `The email could not be sent. Give them this ${what} yourself:`, link: r.link ?? undefined, at: Date.now() };
  } catch (e) {
    return fail(e);
  }
}

/** "Send me a password reset link" from Account. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function portalResetOwnAction(_: FormState): Promise<FormState> {
  const s = await requireShipper();
  try {
    await requestPortalReset(await getDb(), s.email, await clientIp());
  } catch (e) {
    return fail(e);
  }
  return { ok: `A password reset link was sent to ${s.email}. It works for 1 hour.`, at: Date.now() };
}

export async function portalSavePrefsAction(_: FormState, fd: FormData): Promise<FormState> {
  const { savePrefs } = await import("@/lib/notifications");
  const s = await requireShipper();
  try {
    const prefs = await savePrefs(await getDb(), s, fd.getAll("kinds").map(String));
    revalidatePath("/portal/account");
    return { ok: prefs.length ? "Saved. We will email you for the notices you ticked." : "Saved. You will not get shipment emails.", at: Date.now() };
  } catch (e) {
    return fail(e);
  }
}

/* ---------- Optional two-step login for portal users ---------- */

export async function portalVerifyCodeAction(_: FormState, fd: FormData): Promise<FormState> {
  const { verifySignInCode } = await import("@/lib/mfa");
  const { getShipperSession } = await import("@/lib/portal-session");
  const s = await getShipperSession();
  if (!s) redirect("/portal/login");
  if (s.mfa !== "pending") redirect("/portal");
  const code = String(fd.get("code") ?? "").trim();
  if (!code) return { error: "Enter the code from your authenticator app.", fieldErrors: { code: "Required" } };
  const r = await verifySignInCode(await getDb(), s.shipper, s.sessionId, code, await clientIp());
  if (!r.ok) {
    if (r.signedOut) redirect("/portal/login?mfa=locked");
    return { error: "That code did not match. Use the newest code in the app, or one of your backup codes.", fieldErrors: { code: "Code did not match" } };
  }
  redirect(r.usedBackup ? `/portal/account?backup=${r.backupLeft}` : "/portal");
}

export async function portalCancelVerifyAction() {
  const auth = await getAuth();
  await auth.api.signOut({ headers: await headers() }).catch(() => {});
  redirect("/portal/login");
}

function mfaFail(e: unknown): FormState {
  if (e instanceof MfaError) return { error: e.message, fieldErrors: e.fieldErrors };
  return fail(e);
}

export async function portalStartMfaAction() {
  const { startEnrollment } = await import("@/lib/mfa");
  const s = await requireShipper();
  try {
    await startEnrollment(await getDb(), s);
  } catch (e) {
    console.error(e);
  }
  redirect("/portal/account?mfa=setup#security");
}

export async function portalConfirmMfaAction(_: CodesState, fd: FormData): Promise<CodesState> {
  const { confirmEnrollment } = await import("@/lib/mfa");
  const { requireShipperSession } = await import("@/lib/portal-session");
  const s = await requireShipperSession();
  try {
    const codes = await confirmEnrollment(await getDb(), s.shipper, s.sessionId, String(fd.get("code") ?? ""), await clientIp());
    return { ok: "Two-step login is on. Save these backup codes now. Each one works once if you lose your phone. They are not shown again.", codes, at: Date.now() };
  } catch (e) {
    return mfaFail(e);
  }
}

export async function portalNewBackupCodesAction(_: CodesState, fd: FormData): Promise<CodesState> {
  const { regenerateBackupCodes } = await import("@/lib/mfa");
  const s = await requireShipper();
  try {
    const codes = await regenerateBackupCodes(await getDb(), s, String(fd.get("code") ?? ""), await clientIp());
    return { ok: "New backup codes. The old ones no longer work. Save these now.", codes, at: Date.now() };
  } catch (e) {
    return mfaFail(e);
  }
}

export async function portalDisableMfaAction(_: FormState, fd: FormData): Promise<FormState> {
  const { disableOwnMfa } = await import("@/lib/mfa");
  const s = await requireShipper();
  try {
    await disableOwnMfa(await getDb(), s, String(fd.get("code") ?? ""), await clientIp());
  } catch (e) {
    return mfaFail(e);
  }
  revalidatePath("/portal/account");
  return { ok: "Two-step login is off.", at: Date.now() };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function portalResetUserMfaAction(id: string, _: FormState): Promise<FormState> {
  const { resetCustomerMfa } = await import("@/lib/mfa");
  const s = await requireShipper({ admin: true });
  try {
    await resetCustomerMfa(await getDb(), s, id, await clientIp());
  } catch (e) {
    return mfaFail(e);
  }
  revalidatePath("/portal/account");
  return { ok: "Two-step login removed. They were signed out and can set it up again.", at: Date.now() };
}
