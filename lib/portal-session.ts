import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { sessionMfaState } from "@/lib/mfa";
import { companyIsActive, type Shipper } from "@/lib/portal";

/*
 * The one place the shipper portal reads the session. Every portal page, action and download
 * calls getShipper() or requireShipper() first. Staff accounts are not shipper accounts:
 * a staff session never opens the portal, and a shipper session never opens the admin panel.
 */

const SHIPPER_ROLES = new Set(["shipper_admin", "shipper_user"]);

export type ShipperSession = { shipper: Shipper; sessionId: string; mfa: "ok" | "pending" };

/** The signed-in shipper and whether their (optional) two-step login is still owed. */
export async function getShipperSession(): Promise<ShipperSession | null> {
  const h = await headers();
  const auth = await getAuth();
  const result = await auth.api.getSession({ headers: h });
  const u = result?.user as { id: string; email: string; name: string; role?: string; status?: string; companyId?: string | null } | undefined;
  if (!u || !result || !u.role || !SHIPPER_ROLES.has(u.role) || u.status !== "active" || !u.companyId) return null;
  const db = await getDb();
  const c = await companyIsActive(db, u.companyId);
  if (!c) return null;
  const mfa = await sessionMfaState(db, u.id, result.session.id, { applyStaffRule: false });
  return { shipper: { id: u.id, email: u.email, name: u.name, role: u.role, companyId: u.companyId, companyName: c.name }, sessionId: result.session.id, mfa: mfa === "pending" ? "pending" : "ok" };
}

/** Fully signed in shippers only. Used by pages, actions and the document download. */
export async function getShipper(): Promise<Shipper | null> {
  const s = await getShipperSession();
  return s && s.mfa === "ok" ? s.shipper : null;
}

export async function requireShipper(opts: { admin?: boolean } = {}): Promise<Shipper> {
  const s = await getShipperSession();
  if (!s) redirect("/portal/login");
  if (s.mfa === "pending") redirect("/portal/verify");
  if (opts.admin && s.shipper.role !== "shipper_admin") redirect("/portal?denied=1");
  return s.shipper;
}

export async function requireShipperSession(): Promise<ShipperSession> {
  const s = await getShipperSession();
  if (!s) redirect("/portal/login");
  if (s.mfa === "pending") redirect("/portal/verify");
  return s;
}
