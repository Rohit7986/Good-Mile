import { getDb } from "@/lib/db";
import { migrate } from "@/lib/db/migrate";

(async () => {
  await migrate(await getDb());
  console.log("Database is up to date.");
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
