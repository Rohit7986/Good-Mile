import { getDb } from "@/lib/db";
import { migrate } from "@/lib/db/migrate";

/*
 * Runs during `npm run build`. On Vercel with DATABASE_URL set, brings the database up to date
 * before the new code goes live. Without DATABASE_URL (local builds, previews with no database) it does nothing.
 */
(async () => {
  const url = process.env.DATABASE_URL;
  if (!url || url.startsWith("pglite://")) {
    console.log("No DATABASE_URL: skipping database migrations.");
    process.exit(0);
  }
  await migrate(await getDb());
  console.log("Database migrations applied.");
  process.exit(0);
})().catch((e) => {
  console.error("Database migration failed:", e);
  process.exit(1);
});
