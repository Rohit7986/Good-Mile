import { getDb } from "@/lib/db";
import { createStaffUser } from "@/lib/users";

/*
 * Creates a staff login.
 * npm run staff:create -- --email you@goodmile.org --name "Your Name" --role super_admin
 * The password is read from STAFF_PASSWORD so it does not end up in shell history.
 */
function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

(async () => {
  const email = arg("email");
  const name = arg("name");
  const role = (arg("role") || "super_admin") as "super_admin";
  const password = process.env.STAFF_PASSWORD;
  if (!email || !name || !password) {
    console.error('Usage: STAFF_PASSWORD=... npm run staff:create -- --email a@b.com --name "Name" --role super_admin');
    process.exit(1);
  }
  const db = await getDb();
  const u = await createStaffUser(db, null, { email, name, role, password });
  console.log(`Created ${role} ${u.email}`);
  process.exit(0);
})().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
