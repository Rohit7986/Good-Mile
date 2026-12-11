import { eq } from "drizzle-orm";
import { getDb, user } from "@/lib/db";
import { createStaffUser } from "@/lib/users";

/*
 * One-time admin setup (/admin/setup).
 * Only these addresses may create their own Super Admin login, and each only once.
 * Passwords are typed by the person themselves; nobody else ever sees them.
 * To close setup completely, empty this list and deploy.
 */
export const ADMIN_SETUP_EMAILS = ["harvinder@itsinc.ca", "rohit@itsinc.ca"];

export async function setupAvailableFor(email: string): Promise<boolean> {
  const e = email.trim().toLowerCase();
  if (!ADMIN_SETUP_EMAILS.includes(e)) return false;
  const db = await getDb();
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, e)).limit(1);
  return !existing;
}

export async function anySetupOpen(): Promise<boolean> {
  for (const e of ADMIN_SETUP_EMAILS) if (await setupAvailableFor(e)) return true;
  return false;
}

export async function setupAdmin(input: { name: string; email: string; password: string }) {
  const db = await getDb();
  return createStaffUser(db, null, { ...input, role: "super_admin" });
}
