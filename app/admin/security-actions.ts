"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/admin/actions";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { confirmEnrollment, disableOwnMfa, MfaError, regenerateBackupCodes, resetMfaForUser, setMfaRequired, startEnrollment, verifySignInCode } from "@/lib/mfa";
import { saveVerifyStatus, SettingsError } from "@/lib/settings";
import { clientIp, getStaffSession, requireStaff, requireStaffSession } from "@/lib/staff-session";
import { revokeSessions, StaffError } from "@/lib/staff-users";

/*
 * Server actions for two-step login, signed-in devices and Super Admin settings.
 * Each one reads the session again on the server.
 */

export type CodesState = (FormState & { codes?: string[] }) | null;

function fail(e: unknown): FormState {
  if (e instanceof MfaError || e instanceof StaffError || e instanceof SettingsError) return { error: e.message, fieldErrors: e.fieldErrors };
  console.error(e);
  return { error: "Something went wrong. Nothing was changed. Please try again." };
}

/* ---------- Second step of sign in ---------- */

export async function verifyCodeAction(_: FormState, fd: FormData): Promise<FormState> {
  const s = await getStaffSession();
  if (!s) redirect("/admin/login");
  if (s.mfa !== "pending") redirect("/admin");
  const code = String(fd.get("code") ?? "").trim();
  if (!code) return { error: "Enter the code from your authenticator app.", fieldErrors: { code: "Required" } };
  const r = await verifySignInCode(await getDb(), s.staff, s.sessionId, code, await clientIp());
  if (!r.ok) {
    if (r.signedOut) redirect("/admin/login?mfa=locked");
    return { error: "That code did not match. Use the newest code in the app, or one of your backup codes.", fieldErrors: { code: "Code did not match" } };
  }
  redirect(r.usedBackup ? `/admin/security?backup=${r.backupLeft}` : "/admin");
}

export async function cancelVerifyAction() {
  const auth = await getAuth();
  await auth.api.signOut({ headers: await headers() }).catch(() => {});
  redirect("/admin/login");
}

/* ---------- My security ---------- */

export async function startMfaAction() {
  const s = await requireStaffSession({ allowMfaSetup: true });
  try {
    await startEnrollment(await getDb(), s.staff);
  } catch (e) {
    console.error(e);
  }
  redirect("/admin/security?setup=1");
}

export async function confirmMfaAction(_: CodesState, fd: FormData): Promise<CodesState> {
  const s = await requireStaffSession({ allowMfaSetup: true });
  try {
    const codes = await confirmEnrollment(await getDb(), s.staff, s.sessionId, String(fd.get("code") ?? ""), await clientIp());
    revalidatePath("/admin/security");
    return { ok: "Two-step login is on. Save these backup codes now. Each one works once if you lose your phone. They are not shown again.", codes, at: Date.now() };
  } catch (e) {
    return fail(e);
  }
}

export async function newBackupCodesAction(_: CodesState, fd: FormData): Promise<CodesState> {
  const s = await requireStaffSession();
  try {
    const codes = await regenerateBackupCodes(await getDb(), s.staff, String(fd.get("code") ?? ""), await clientIp());
    return { ok: "New backup codes. The old ones no longer work. Save these now; they are not shown again.", codes, at: Date.now() };
  } catch (e) {
    return fail(e);
  }
}

export async function disableMfaAction(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireStaffSession();
  try {
    await disableOwnMfa(await getDb(), s.staff, String(fd.get("code") ?? ""), await clientIp());
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin/security");
  return { ok: "Two-step login is off.", at: Date.now() };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function signOutOtherDevicesAction(_: FormState): Promise<FormState> {
  const s = await requireStaffSession({ allowMfaSetup: true });
  try {
    const n = await revokeSessions(await getDb(), s.staff, s.staff.id, s.sessionId, await clientIp());
    revalidatePath("/admin/security");
    return { ok: n === 0 ? "No other devices were signed in." : `Signed out of ${n} other ${n === 1 ? "device" : "devices"}.`, at: Date.now() };
  } catch (e) {
    return fail(e);
  }
}

/* ---------- Super Admin: other staff ---------- */

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function revokeUserSessionsAction(userId: string, _: FormState): Promise<FormState> {
  const staff = await requireStaff("staff.manage");
  try {
    const n = await revokeSessions(await getDb(), staff, userId, null, await clientIp());
    revalidatePath(`/admin/users/${userId}`);
    return { ok: n === 0 ? "They were not signed in anywhere." : `Signed out of ${n} ${n === 1 ? "device" : "devices"}. They must sign in again.`, at: Date.now() };
  } catch (e) {
    return fail(e);
  }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function resetUserMfaAction(userId: string, _: FormState): Promise<FormState> {
  const staff = await requireStaff("staff.manage");
  try {
    await resetMfaForUser(await getDb(), staff, userId, await clientIp());
    revalidatePath(`/admin/users/${userId}`);
    return { ok: "Two-step login was removed and they were signed out. They set it up again under My security.", at: Date.now() };
  } catch (e) {
    return fail(e);
  }
}

/* ---------- Super Admin: settings ---------- */

export async function saveVerifyStatusAction(_: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff("settings.manage");
  const v: Record<string, string> = {};
  fd.forEach((x, k) => {
    if (typeof x === "string" && !k.startsWith("$")) v[k] = x;
  });
  try {
    await saveVerifyStatus(await getDb(), staff, v, await clientIp());
  } catch (e) {
    return { ...fail(e), values: v };
  }
  revalidatePath("/verify");
  revalidatePath("/admin/settings");
  return { ok: "Saved. The Verify page shows the new wording now.", at: Date.now() };
}

export async function saveRequireMfaAction(_: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff("settings.manage");
  try {
    await setMfaRequired(await getDb(), staff, fd.get("requireMfa") === "on", await clientIp());
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin/settings");
  return { ok: "Saved.", at: Date.now() };
}

export async function saveCustomerNotificationsAction(_: FormState, fd: FormData): Promise<FormState> {
  const { setCustomerNotifications } = await import("@/lib/notifications");
  const staff = await requireStaff("settings.manage");
  try {
    await setCustomerNotifications(await getDb(), staff, fd.get("customerNotifications") === "on", await clientIp());
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin/settings");
  return { ok: "Saved.", at: Date.now() };
}
