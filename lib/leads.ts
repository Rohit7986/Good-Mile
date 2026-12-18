import { and, asc, count, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { diff, writeAudit, type Actor } from "@/lib/audit";
import {
  CARRIER_INQUIRY_STATUSES,
  carrierInquiries,
  contactMessages,
  MESSAGE_STATUSES,
  QUOTE_STATUSES,
  quoteRequests,
  STAFF_ROLES,
  user,
  type DB,
} from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { can } from "@/lib/permissions";
import { createShipment, PermissionError, ValidationError } from "@/lib/shipments";
import { site } from "@/lib/site";
import { siteUrls } from "@/lib/urls";

/*
 * Website form submissions (spec 7.4, 7.9, 7.11, 8.6, 11):
 * validate, save to the database first, then email staff. A failed email never loses the record.
 */

const req = (label: string, max = 200) => z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max);
const opt = (max = 200) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
const email = (label = "Email") => req(label, 200).toLowerCase().pipe(z.email({ error: "Enter a valid email address" }));
const phone = (label = "Phone") => req(label, 40).regex(/\d{3}.*\d{4}/, "Enter a phone number with area code");
const zip = (label: string) => req(label, 10).regex(/^\d{5}(-\d{4})?$/, `${label}: 5 digits`);
const state2 = (label: string) => req(label, 2).toUpperCase().regex(/^[A-Z]{2}$/, `${label}: choose a state`);
const date = (label: string, required: boolean) =>
  (required ? req(label, 10) : z.string().trim().max(10).optional().transform((v) => v || ""))
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), `${label}: pick a date`)
    .transform((v) => v || null);

function parse<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const fieldErrors: Record<string, string> = {};
  for (const issue of r.error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
  throw new ValidationError(fieldErrors);
}

/* ---------- Public form schemas. Keys are the form field names. ---------- */

export const quoteForm = z
  .object({
    company: req("Company name"),
    contact: req("Contact name"),
    email: email(),
    phone: phone(),
    "pu-city": req("Pickup city", 100),
    "pu-state": state2("Pickup state"),
    "pu-zip": zip("Pickup ZIP"),
    "pu-date": date("Pickup date", true),
    "pu-time": opt(100),
    "del-city": req("Delivery city", 100),
    "del-state": state2("Delivery state"),
    "del-zip": zip("Delivery ZIP"),
    "del-date": date("Delivery date", false),
    "del-time": opt(100),
    equipment: req("Equipment type", 40),
    "load-type": req("Load type", 40),
    commodity: req("Commodity", 200),
    weight: req("Weight", 12).regex(/^\d[\d,]*$/, "Weight: whole pounds"),
    pallets: z.string().trim().max(6).optional().refine((v) => !v || /^\d+$/.test(v), "Pallets: a whole number").transform((v) => v || null),
    "set-temp": z.string().trim().max(6).optional().transform((v) => v || null),
    "temp-unit": opt(1),
    "temp-type": opt(40),
    "reefer-mode": opt(40),
    instructions: opt(3000),
  })
  .superRefine((v, ctx) => {
    if (v.equipment === "Refrigerated") {
      if (!v["set-temp"] || !/^-?\d+(\.\d+)?$/.test(v["set-temp"])) ctx.addIssue({ code: "custom", path: ["set-temp"], message: "Set temperature is required for refrigerated loads" });
      if (!v["temp-unit"]) ctx.addIssue({ code: "custom", path: ["temp-unit"], message: "Choose F or C" });
    }
    if (v["del-date"] && v["pu-date"] && v["del-date"] < v["pu-date"]) ctx.addIssue({ code: "custom", path: ["del-date"], message: "Delivery date is before pickup" });
  });

export const contactForm = z.object({
  name: req("Name", 120),
  "m-company": opt(200),
  "m-email": email(),
  "m-phone": opt(40),
  department: z.enum(Object.keys(site.notify.contact) as [string, ...string[]], { error: "Choose a department" }),
  message: req("Message", 5000),
});

export const carrierForm = z.object({
  "legal-name": req("Legal company name"),
  dba: opt(),
  mc: req("MC number", 20).regex(/^(MC-?)?\d{4,8}$/i, "MC number: digits, e.g. 123456"),
  usdot: req("USDOT number", 12).regex(/^\d{4,9}$/, "USDOT number: digits only"),
  "c-contact": req("Contact name", 120),
  "c-email": email(),
  "c-phone": phone(),
  "c-equipment": req("Equipment types", 300),
  areas: req("Primary service areas", 500),
  "c-notes": opt(3000),
});

export type QuoteDetails = {
  pickup: { city: string; state: string; zip: string; date: string | null; time: string | null };
  delivery: { city: string; state: string; zip: string; date: string | null; time: string | null };
  equipment: string;
  loadType: string;
  commodity: string;
  weightLbs: number;
  pallets: number | null;
  reefer: { temperature: number; unit: string; freightType: string | null; mode: string | null } | null;
  instructions: string | null;
};

/* ---------- Saving and notifying ---------- */

type Meta = { recaptchaScore: number | null };

function lines(rows: [string, unknown][]) {
  return rows
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
}

async function notify(
  db: DB,
  table: typeof quoteRequests | typeof carrierInquiries | typeof contactMessages,
  id: string,
  mail: Parameters<typeof sendEmail>[0],
) {
  const r = await sendEmail(mail);
  await db
    .update(table)
    .set(r.ok ? { notifiedAt: new Date(), notifyError: null } : { notifyError: r.error })
    .where(eq(table.id, id));
  if (!r.ok) console.error("Notification email failed:", r.error);
  return r;
}

export async function submitQuote(db: DB, data: Record<string, unknown>, meta: Meta) {
  const v = parse(quoteForm, data);
  const details: QuoteDetails = {
    pickup: { city: v["pu-city"], state: v["pu-state"], zip: v["pu-zip"], date: v["pu-date"], time: v["pu-time"] },
    delivery: { city: v["del-city"], state: v["del-state"], zip: v["del-zip"], date: v["del-date"], time: v["del-time"] },
    equipment: v.equipment,
    loadType: v["load-type"],
    commodity: v.commodity,
    weightLbs: Number(v.weight.replace(/,/g, "")),
    pallets: v.pallets ? Number(v.pallets) : null,
    reefer:
      v.equipment === "Refrigerated"
        ? { temperature: Number(v["set-temp"]), unit: v["temp-unit"] ?? "F", freightType: v["temp-type"], mode: v["reefer-mode"] }
        : null,
    instructions: v.instructions,
  };
  const [row] = await db
    .insert(quoteRequests)
    .values({ companyName: v.company, contactName: v.contact, email: v.email, phone: v.phone, details, recaptchaScore: meta.recaptchaScore })
    .returning();
  await writeAudit(db, { actor: null, action: "quote.submit", entityType: "quote", entityId: row.id, after: { company: v.company, email: v.email } });
  await notify(db, quoteRequests, row.id, {
    to: [...site.notify.quote],
    replyTo: v.email,
    subject: `Quote request: ${details.pickup.city}, ${details.pickup.state} to ${details.delivery.city}, ${details.delivery.state} (${v.company})`,
    text:
      lines([
        ["Company", v.company],
        ["Contact", v.contact],
        ["Email", v.email],
        ["Phone", v.phone],
        ["Pickup", `${details.pickup.city}, ${details.pickup.state} ${details.pickup.zip}`],
        ["Pickup date", [details.pickup.date, details.pickup.time].filter(Boolean).join(" ")],
        ["Delivery", `${details.delivery.city}, ${details.delivery.state} ${details.delivery.zip}`],
        ["Delivery date", [details.delivery.date, details.delivery.time].filter(Boolean).join(" ")],
        ["Equipment", details.equipment],
        ["Load type", details.loadType],
        ["Commodity", details.commodity],
        ["Weight", `${details.weightLbs.toLocaleString("en-US")} lbs`],
        ["Pallets", details.pallets],
        ["Temperature", details.reefer ? `${details.reefer.temperature} ${details.reefer.unit}` : null],
        ["Freight type", details.reefer?.freightType],
        ["Reefer mode", details.reefer?.mode],
        ["Instructions", details.instructions],
      ]) + `\n\nOpen in admin: ${siteUrls().base}/admin/quotes/${row.id}\nReply to this email to answer the customer.`,
  });
  return row;
}

export async function submitContact(db: DB, data: Record<string, unknown>, meta: Meta) {
  const v = parse(contactForm, data);
  const [row] = await db
    .insert(contactMessages)
    .values({ name: v.name, company: v["m-company"], email: v["m-email"], phone: v["m-phone"], department: v.department, message: v.message, recaptchaScore: meta.recaptchaScore })
    .returning();
  await writeAudit(db, { actor: null, action: "message.submit", entityType: "message", entityId: row.id, after: { email: v["m-email"], department: v.department } });
  await notify(db, contactMessages, row.id, {
    to: site.notify.contact[v.department] ?? site.notify.contact.General,
    replyTo: v["m-email"],
    subject: `Website message (${v.department}): ${v.name}${v["m-company"] ? `, ${v["m-company"]}` : ""}`,
    text:
      lines([
        ["Name", v.name],
        ["Company", v["m-company"]],
        ["Email", v["m-email"]],
        ["Phone", v["m-phone"]],
        ["Department", v.department],
      ]) + `\n\n${v.message}\n\nOpen in admin: ${siteUrls().base}/admin/messages/${row.id}`,
  });
  return row;
}

export async function submitCarrier(db: DB, data: Record<string, unknown>, meta: Meta) {
  const v = parse(carrierForm, data);
  const mc = v.mc.toUpperCase().replace(/^MC-?/, "");
  const [row] = await db
    .insert(carrierInquiries)
    .values({
      legalName: v["legal-name"],
      dba: v.dba,
      mc,
      usdot: v.usdot,
      contactName: v["c-contact"],
      email: v["c-email"],
      phone: v["c-phone"],
      equipment: v["c-equipment"],
      serviceAreas: v.areas,
      notes: v["c-notes"],
      recaptchaScore: meta.recaptchaScore,
    })
    .returning();
  await writeAudit(db, { actor: null, action: "carrier.submit", entityType: "carrier_inquiry", entityId: row.id, after: { legalName: v["legal-name"], mc, usdot: v.usdot } });
  await notify(db, carrierInquiries, row.id, {
    to: [...site.notify.carrier],
    replyTo: v["c-email"],
    subject: `Carrier inquiry: ${v["legal-name"]} (MC ${mc}, USDOT ${v.usdot})`,
    text:
      lines([
        ["Legal name", v["legal-name"]],
        ["DBA", v.dba],
        ["MC", mc],
        ["USDOT", v.usdot],
        ["FMCSA", `https://safer.fmcsa.dot.gov/query.asp?searchtype=ANY&query_type=queryCarrierSnapshot&query_param=USDOT&query_string=${v.usdot}`],
        ["Contact", v["c-contact"]],
        ["Email", v["c-email"]],
        ["Phone", v["c-phone"]],
        ["Equipment", v["c-equipment"]],
        ["Service areas", v.areas],
        ["Notes", v["c-notes"]],
      ]) + `\n\nOpen in admin: ${siteUrls().base}/admin/carrier-inquiries/${row.id}\nVerify authority and insurance before tendering any load.`,
  });
  return row;
}

/* ---------- Admin ---------- */

function assertCan(actor: Actor, p: "leads.read" | "leads.write") {
  if (!can(actor.role, p)) throw new PermissionError("You do not have permission to do this.");
}

export async function leadCounts(db: DB, actor: Actor) {
  assertCan(actor, "leads.read");
  const n = async (t: typeof quoteRequests | typeof carrierInquiries | typeof contactMessages) => (await db.select({ n: count() }).from(t).where(eq(t.status, "New")))[0].n;
  const [quotes, carriers, messages] = await Promise.all([n(quoteRequests), n(carrierInquiries), n(contactMessages)]);
  return { quotes, carriers, messages };
}

export async function listQuotes(db: DB, actor: Actor, status?: string) {
  assertCan(actor, "leads.read");
  const where = status && (QUOTE_STATUSES as readonly string[]).includes(status) ? eq(quoteRequests.status, status) : status === "open" || !status ? inArray(quoteRequests.status, ["New", "Reviewing", "Quoted"]) : undefined;
  return db.select().from(quoteRequests).where(where).orderBy(desc(quoteRequests.createdAt)).limit(300);
}

export async function getQuote(db: DB, actor: Actor, id: string) {
  assertCan(actor, "leads.read");
  const [row] = await db.select().from(quoteRequests).where(eq(quoteRequests.id, id)).limit(1);
  if (!row) return null;
  const showAmount = can(actor.role, "rates.read");
  return showAmount ? row : { ...row, quotedAmount: null };
}

export async function staffOptions(db: DB) {
  return db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(and(inArray(user.role, [...STAFF_ROLES]), eq(user.status, "active")))
    .orderBy(asc(user.name));
}

const quoteUpdate = z.object({
  status: z.enum(QUOTE_STATUSES),
  quotedAmount: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v.replace(/[$,]/g, "")) : null))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0), "Amount, e.g. 2450.00"),
  assignedTo: z.string().trim().optional().transform((v) => v || null),
  internalNotes: z.string().trim().max(5000).optional().transform((v) => v || null),
});

export async function updateQuote(db: DB, actor: Actor, id: string, data: Record<string, unknown>) {
  assertCan(actor, "leads.write");
  const v = parse(quoteUpdate, data);
  const [current] = await db.select().from(quoteRequests).where(eq(quoteRequests.id, id)).limit(1);
  if (!current) throw new ValidationError({ form: "Quote request not found" });
  if (v.assignedTo) {
    const staff = await staffOptions(db);
    if (!staff.some((s) => s.id === v.assignedTo)) throw new ValidationError({ assignedTo: "Choose a staff member" });
  }
  const changes = diff(current as Record<string, unknown>, v as Record<string, unknown>);
  if (!changes.changed) return current;
  const [row] = await db.update(quoteRequests).set(v).where(eq(quoteRequests.id, id)).returning();
  await writeAudit(db, { actor, action: "quote.update", entityType: "quote", entityId: id, before: changes.before, after: changes.after });
  return row;
}

/** Spec 8.6: a won quote becomes a shipment without retyping lane and freight fields. */
export async function convertQuoteToShipment(db: DB, actor: Actor, id: string, companyId: string | null) {
  assertCan(actor, "leads.write");
  const [q] = await db.select().from(quoteRequests).where(eq(quoteRequests.id, id)).limit(1);
  if (!q) throw new ValidationError({ form: "Quote request not found" });
  if (q.shipmentId) throw new ValidationError({ form: "This quote already has a shipment." });
  const d = q.details as QuoteDetails;
  const equipment = d.equipment.startsWith("Flatbed") ? "Flatbed" : d.equipment;
  const handling = [
    `From quote request: ${d.loadType}`,
    d.reefer?.freightType ? `Freight type: ${d.reefer.freightType}` : null,
    d.reefer?.mode ? `Reefer mode: ${d.reefer.mode}` : null,
    d.instructions,
  ]
    .filter(Boolean)
    .join("\n");
  const shipment = await createShipment(db, actor, {
    companyId: companyId ?? "",
    customerReference: "",
    originCity: d.pickup.city,
    originState: d.pickup.state,
    originZip: d.pickup.zip,
    pickupStart: d.pickup.date ? `${d.pickup.date}T08:00` : "",
    pickupReference: d.pickup.time ?? "",
    destCity: d.delivery.city,
    destState: d.delivery.state,
    destZip: d.delivery.zip,
    deliveryStart: d.delivery.date ? `${d.delivery.date}T08:00` : "",
    deliveryReference: d.delivery.time ?? "",
    equipment,
    commodity: d.commodity,
    weightLbs: String(d.weightLbs),
    pallets: d.pallets != null ? String(d.pallets) : "",
    temperature: d.reefer ? String(d.reefer.temperature) : "",
    temperatureUnit: d.reefer?.unit ?? "",
    handlingNotes: handling,
    customerRate: q.quotedAmount != null ? String(q.quotedAmount) : "",
    internalNotes: `Created from quote request by ${q.contactName}, ${q.companyName} (${q.email}, ${q.phone}).`,
  });
  await db.update(quoteRequests).set({ shipmentId: shipment.id, status: "Won" }).where(eq(quoteRequests.id, id));
  await writeAudit(db, { actor, action: "quote.convert", entityType: "quote", entityId: id, before: { status: q.status }, after: { status: "Won", shipmentId: shipment.id } });
  return shipment;
}

export async function listCarrierInquiries(db: DB, actor: Actor, status?: string) {
  assertCan(actor, "leads.read");
  const where = status && (CARRIER_INQUIRY_STATUSES as readonly string[]).includes(status) ? eq(carrierInquiries.status, status) : !status || status === "open" ? inArray(carrierInquiries.status, ["New", "Reviewing"]) : undefined;
  return db.select().from(carrierInquiries).where(where).orderBy(desc(carrierInquiries.createdAt)).limit(300);
}

export async function listMessages(db: DB, actor: Actor, status?: string) {
  assertCan(actor, "leads.read");
  const where = status && (MESSAGE_STATUSES as readonly string[]).includes(status) ? eq(contactMessages.status, status) : !status || status === "open" ? eq(contactMessages.status, "New") : undefined;
  return db.select().from(contactMessages).where(where).orderBy(desc(contactMessages.createdAt)).limit(300);
}

const simpleUpdate = (statuses: readonly string[]) =>
  z.object({
    status: z.enum(statuses as [string, ...string[]]),
    internalNotes: z.string().trim().max(5000).optional().transform((v) => v || null),
  });

export async function updateCarrierInquiry(db: DB, actor: Actor, id: string, data: Record<string, unknown>) {
  assertCan(actor, "leads.write");
  const v = parse(simpleUpdate(CARRIER_INQUIRY_STATUSES), data);
  const [current] = await db.select().from(carrierInquiries).where(eq(carrierInquiries.id, id)).limit(1);
  if (!current) throw new ValidationError({ form: "Carrier inquiry not found" });
  const changes = diff(current as Record<string, unknown>, v as Record<string, unknown>);
  if (!changes.changed) return current;
  const [row] = await db.update(carrierInquiries).set(v).where(eq(carrierInquiries.id, id)).returning();
  await writeAudit(db, { actor, action: "carrier.update", entityType: "carrier_inquiry", entityId: id, before: changes.before, after: changes.after });
  return row;
}

export async function updateMessage(db: DB, actor: Actor, id: string, data: Record<string, unknown>) {
  assertCan(actor, "leads.write");
  const v = parse(simpleUpdate(MESSAGE_STATUSES), data);
  const [current] = await db.select().from(contactMessages).where(eq(contactMessages.id, id)).limit(1);
  if (!current) throw new ValidationError({ form: "Message not found" });
  const changes = diff(current as Record<string, unknown>, v as Record<string, unknown>);
  if (!changes.changed) return current;
  const [row] = await db.update(contactMessages).set(v).where(eq(contactMessages.id, id)).returning();
  await writeAudit(db, { actor, action: "message.update", entityType: "message", entityId: id, before: changes.before, after: changes.after });
  return row;
}
