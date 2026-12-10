import { eq } from "drizzle-orm";
import { writeAudit, type Actor } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { STAFF_ROLES, user, type DB } from "@/lib/db";

/**
 * Creates a Good Mile staff login. Public sign-up is off, so this is the only way in.
 * Used by `npm run staff:create` (first admin) and, later, by the Super Admin users page.
 */
export async function createStaffUser(
  db: DB,
  actor: Actor | null,
  input: { name: string; email: string; role: (typeof STAFF_ROLES)[number]; password: string },
) {
  if (!(STAFF_ROLES as readonly string[]).includes(input.role)) throw new Error(`Unknown staff role: ${input.role}`);
  if (input.password.length < 12) throw new Error("Password must be at least 12 characters.");
  const email = input.email.trim().toLowerCase();
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  if (existing) throw new Error(`A user with ${email} already exists.`);

  const auth = await getAuth();
  const ctx = await auth.$context;
  const hash = await ctx.password.hash(input.password);
  const created = await ctx.internalAdapter.createUser({
    name: input.name.trim(),
    email,
    emailVerified: true,
    role: input.role,
    status: "active",
    companyId: null,
  }, { method: "admin" });
  await ctx.internalAdapter.linkAccount({ accountId: created.id, providerId: "credential", userId: created.id, password: hash });
  await writeAudit(db, {
    actor,
    action: "user.create",
    entityType: "user",
    entityId: created.id,
    after: { email, name: input.name, role: input.role },
  });
  return created;
}
