import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { companyIsActive, type Shipper } from "@/lib/portal";

/*
 * The one place the shipper portal reads the session. Every portal page, action and download
 * calls getShipper() or requireShipper() first. Staff accounts are not shipper accounts:
 * a staff session never opens the portal, and a shipper session never opens the admin panel.
 */

const SHIPPER_ROLES = new Set(["shipper_admin", "shipper_user"]);

export async function getShipper(): Promise<Shipper | null> {
  const h = await headers();
  const auth = await getAuth();
  const result = await auth.api.getSession({ headers: h });
  const u = result?.user as { id: string; email: string; name: string; role?: string; status?: string; companyId?: string | null } | undefined;
  if (!u || !u.role || !SHIPPER_ROLES.has(u.role) || u.status !== "active" || !u.companyId) return null;
  const c = await companyIsActive(await getDb(), u.companyId);
  if (!c) return null;
  return { id: u.id, email: u.email, name: u.name, role: u.role, companyId: u.companyId, companyName: c.name };
}

export async function requireShipper(opts: { admin?: boolean } = {}): Promise<Shipper> {
  const s = await getShipper();
  if (!s) redirect("/portal/login");
  if (opts.admin && s.role !== "shipper_admin") redirect("/portal?denied=1");
  return s;
}
