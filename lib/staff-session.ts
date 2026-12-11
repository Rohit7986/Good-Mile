import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Actor } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { can, isStaffRole, type Permission } from "@/lib/permissions";

/*
 * Data access layer for the admin panel: the one place that reads the session.
 * Every admin page and server action calls requireStaff() first.
 */

export type Staff = Actor & { name: string };

export async function getStaff(): Promise<Staff | null> {
  // Read the request first: this marks the page as dynamic, so a build never opens the database.
  const h = await headers();
  const auth = await getAuth();
  const result = await auth.api.getSession({ headers: h });
  const u = result?.user as (typeof result extends null ? never : { id: string; email: string; name: string; role?: string; status?: string; companyId?: string | null }) | undefined;
  if (!u) return null;
  if (!isStaffRole(u.role) || u.status !== "active" || u.companyId) return null;
  return { id: u.id, email: u.email, name: u.name, role: u.role };
}

export async function requireStaff(permission?: Permission): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) redirect("/admin/login");
  if (permission && !can(staff.role, permission)) redirect("/admin?denied=1");
  return staff;
}

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}
