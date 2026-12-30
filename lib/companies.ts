import { asc, count, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { writeAudit, diff, type Actor } from "@/lib/audit";
import { companies, session, shipments, user, type DB } from "@/lib/db";
import { can } from "@/lib/permissions";
import { PermissionError, ValidationError } from "@/lib/shipments";

const opt = (max = 200) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

export const companyInput = z.object({
  name: z.string({ error: "Company name is required" }).trim().min(1, "Company name is required").max(200),
  status: z.enum(["active", "inactive"]).default("active"),
  billingEmail: opt().refine((v) => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Email address"),
  phone: opt(40),
  city: opt(100),
  state: opt(2).transform((v) => (v ? v.toUpperCase() : v)),
  internalNotes: opt(4000),
});

function parse(data: unknown) {
  const r = companyInput.safeParse(data);
  if (r.success) return r.data;
  const fieldErrors: Record<string, string> = {};
  for (const i of r.error.issues) fieldErrors[String(i.path[0] ?? "form")] ??= i.message;
  throw new ValidationError(fieldErrors);
}

export async function listCompanies(db: DB, actor: Actor) {
  if (!can(actor.role, "companies.read")) throw new PermissionError("No access");
  return db
    .select({ id: companies.id, name: companies.name, status: companies.status, city: companies.city, state: companies.state, loads: count(shipments.id) })
    .from(companies)
    .leftJoin(shipments, eq(shipments.companyId, companies.id))
    .groupBy(companies.id)
    .orderBy(asc(companies.name));
}

export async function createCompany(db: DB, actor: Actor, data: Record<string, unknown>) {
  if (!can(actor.role, "companies.write")) throw new PermissionError("You do not have permission to do this.");
  const v = parse(data);
  const [row] = await db.insert(companies).values(v).returning();
  await writeAudit(db, { actor, action: "company.create", entityType: "company", entityId: row.id, after: row });
  return row;
}

export async function updateCompany(db: DB, actor: Actor, id: string, data: Record<string, unknown>) {
  if (!can(actor.role, "companies.write")) throw new PermissionError("You do not have permission to do this.");
  const v = parse(data);
  const [current] = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
  if (!current) throw new ValidationError({ form: "Customer not found" });
  const changes = diff(current as Record<string, unknown>, v as Record<string, unknown>);
  if (!changes.changed) return current;
  const [row] = await db.update(companies).set(v).where(eq(companies.id, id)).returning();
  // Spec 7.6: an inactive customer account cannot use the portal. Sign its users out at once.
  if (v.status === "inactive" && current.status !== "inactive") {
    const members = db.select({ id: user.id }).from(user).where(eq(user.companyId, id));
    await db.delete(session).where(inArray(session.userId, members));
  }
  await writeAudit(db, { actor, action: "company.update", entityType: "company", entityId: id, before: changes.before, after: changes.after });
  return row;
}
