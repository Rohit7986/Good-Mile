import { eq } from "drizzle-orm";
import { getDb, user, type STAFF_ROLES } from "@/lib/db";
import { createStaffUser } from "@/lib/users";

/*
 * One-time login setup (/admin/setup).
 * Only these addresses may create their own login, each only once, with the role listed here.
 * Passwords are typed by the person themselves; nobody else ever sees them.
 * To close setup completely, empty this list and deploy.
 */
export const SETUP_LOGINS: Record<string, (typeof STAFF_ROLES)[number]> = {
  "harvinder@itsinc.ca": "super_admin",
  "rohit@itsinc.ca": "super_admin",
  "rohit7986477@gmail.com": "read_only",
};
export const ADMIN_SETUP_EMAILS = Object.keys(SETUP_LOGINS);

export async function setupAvailableFor(email: string): Promise<boolean> {
  const e = email.trim().toLowerCase();
  if (!SETUP_LOGINS[e]) return false;
  const db = await getDb();
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, e)).limit(1);
  return !existing;
}

export async function anySetupOpen(): Promise<boolean> {
  for (const e of ADMIN_SETUP_EMAILS) if (await setupAvailableFor(e)) return true;
  return false;
}

export async function setupAdmin(input: { name: string; email: string; password: string }) {
  const email = input.email.trim().toLowerCase();
  const role = SETUP_LOGINS[email];
  if (!role) throw new Error("Setup is not available for this email.");
  const db = await getDb();
  return createStaffUser(db, null, { ...input, email, role });
}
