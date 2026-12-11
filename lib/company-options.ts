import { asc, eq } from "drizzle-orm";
import { companies, type DB } from "@/lib/db";

export function activeCompanyOptions(db: DB) {
  return db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.status, "active")).orderBy(asc(companies.name));
}
