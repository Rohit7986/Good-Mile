import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Actor } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { sessionMfaState } from "@/lib/mfa";
import { can, isStaffRole, type Permission } from "@/lib/permissions";

/*
 * Data access layer for the admin panel: the one place that reads the session.
 * Every admin page and server action calls requireStaff() first.
 * A staff member with two-step login on is not signed in until the code is entered:
 * getStaff() returns null for such a session, so no page, action or download works before that.
 */

export type Staff = Actor & { name: string };
export type MfaState = "ok" | "pending" | "setup";
export type StaffSession = { staff: Staff; sessionId: string; mfa: MfaState };

/** The signed-in staff member and where their two-step login stands. */
export async function getStaffSession(): Promise<StaffSession | null> {
  // Read the request first: this marks the page as dynamic, so a build never opens the database.
  const h = await headers();
  const auth = await getAuth();
  const result = await auth.api.getSession({ headers: h });
  const u = result?.user as { id: string; email: string; name: string; role?: string; status?: string; companyId?: string | null } | undefined;
  if (!u || !result) return null;
  if (!isStaffRole(u.role) || u.status !== "active" || u.companyId) return null;
  const sessionId = result.session.id;
  const mfa = await sessionMfaState(await getDb(), u.id, sessionId);
  return { staff: { id: u.id, email: u.email, name: u.name, role: u.role }, sessionId, mfa };
}

/** Fully signed in staff only (password and, when on, the code). */
export async function getStaff(): Promise<Staff | null> {
  const s = await getStaffSession();
  return s && s.mfa === "ok" ? s.staff : null;
}

/**
 * For pages and actions. Sends people who still owe the code to /admin/verify, and people who must
 * set up two-step login (when a Super Admin requires it) to My security.
 */
export async function requireStaff(permission?: Permission, opts: { allowMfaSetup?: boolean } = {}): Promise<Staff> {
  const s = await getStaffSession();
  if (!s) redirect("/admin/login");
  if (s.mfa === "pending") redirect("/admin/verify");
  if (s.mfa === "setup" && !opts.allowMfaSetup) redirect("/admin/security?required=1");
  if (permission && !can(s.staff.role, permission)) redirect("/admin?denied=1");
  return s.staff;
}

/** Like requireStaff, plus the session id (for My security). */
export async function requireStaffSession(opts: { allowMfaSetup?: boolean } = {}): Promise<StaffSession> {
  const s = await getStaffSession();
  if (!s) redirect("/admin/login");
  if (s.mfa === "pending") redirect("/admin/verify");
  if (s.mfa === "setup" && !opts.allowMfaSetup) redirect("/admin/security?required=1");
  return s;
}

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}
