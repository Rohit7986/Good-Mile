import { and, desc, eq, gte, ilike, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { diff, writeAudit, type Actor } from "@/lib/audit";
import { companies, EQUIPMENT, SHIPMENT_STATUSES, shipmentEvents, shipments, type DB } from "@/lib/db";
import { can } from "@/lib/permissions";
import { businessDayBounds, parseLocalDateTime } from "@/lib/time";
import { generateTrackingToken } from "@/lib/tracking";
import { kindForStatus, notifyCustomers } from "@/lib/notifications";

/*
 * Shipment rules for the admin panel. Every function takes the acting staff member
 * and checks permissions itself, so a page or action cannot skip the check by mistake.
 */

export class PermissionError extends Error {}
export class ValidationError extends Error {
  constructor(public fieldErrors: Record<string, string>) {
    super("Please fix the highlighted fields.");
  }
}

function assertCan(actor: Actor, permission: Parameters<typeof can>[1]) {
  if (!can(actor.role, permission)) throw new PermissionError("You do not have permission to do this.");
}

const text = (max = 200) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();
const required = (label: string, max = 200) => z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max);
const state = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, `${label}: use the 2-letter code, e.g. CA`);
const optionalState = z
  .string()
  .trim()
  .toUpperCase()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || /^[A-Z]{2}$/.test(v), "Use the 2-letter code, e.g. CA")
  .nullable()
  .optional();
const zip = (label: string, isRequired: boolean) =>
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => (v === null ? !isRequired : /^\d{5}(-\d{4})?$/.test(v)), isRequired ? `${label}: 5-digit ZIP` : "5-digit ZIP")
    .nullable()
    .optional();
const int = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v.replace(/,/g, ""))))
  .refine((v) => v === null || (Number.isInteger(v) && v >= 0), "Whole number")
  .nullable()
  .optional();
const money = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v.replace(/[$,]/g, ""))))
  .refine((v) => v === null || (Number.isFinite(v) && v >= 0), "Amount, e.g. 2450.00")
  .nullable()
  .optional();
const decimal = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v)))
  .refine((v) => v === null || Number.isFinite(v), "Number")
  .nullable()
  .optional();
const when = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === "") return null;
    const d = parseLocalDateTime(v);
    if (!d) ctx.addIssue({ code: "custom", message: "Date and time" });
    return d;
  })
  .nullable()
  .optional();

export const shipmentInput = z
  .object({
    companyId: text(64),
    customerReference: text(100),
    originFacility: text(),
    originAddress1: text(),
    originAddress2: text(),
    originCity: required("Origin city"),
    originState: state("Origin state"),
    originZip: zip("Origin ZIP", false),
    originContact: text(),
    originPhone: text(40),
    pickupStart: when,
    pickupEnd: when,
    pickupReference: text(100),
    destFacility: text(),
    destAddress1: text(),
    destAddress2: text(),
    destCity: required("Destination city"),
    destState: state("Destination state"),
    destZip: z.string({ error: "Destination ZIP is required" }).trim().regex(/^\d{5}(-\d{4})?$/, "Destination ZIP: 5 digits"),
    destContact: text(),
    destPhone: text(40),
    deliveryStart: when,
    deliveryEnd: when,
    deliveryReference: text(100),
    equipment: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v))
      .refine((v) => v === null || (EQUIPMENT as readonly string[]).includes(v), "Choose from the list")
      .nullable()
      .optional(),
    commodity: text(),
    weightLbs: int,
    pallets: int,
    pieces: int,
    temperature: decimal,
    temperatureUnit: z.enum(["F", "C", ""]).optional().transform((v) => (v ? v : null)),
    handlingNotes: text(2000),
    carrierName: text(),
    carrierMc: text(40),
    carrierDot: text(40),
    carrierDispatcher: text(),
    driverName: text(),
    driverPhone: text(40),
    carrierRate: money,
    customerRate: money,
    internalNotes: text(4000),
  })
  .superRefine((v, ctx) => {
    if (v.equipment === "Refrigerated" && v.temperature == null) {
      ctx.addIssue({ code: "custom", path: ["temperature"], message: "Set temperature is required for refrigerated loads" });
    }
    if (v.pickupStart && v.pickupEnd && v.pickupEnd < v.pickupStart) {
      ctx.addIssue({ code: "custom", path: ["pickupEnd"], message: "Ends before it starts" });
    }
    if (v.deliveryStart && v.deliveryEnd && v.deliveryEnd < v.deliveryStart) {
      ctx.addIssue({ code: "custom", path: ["deliveryEnd"], message: "Ends before it starts" });
    }
  });

export const eventInput = z
  .object({
    status: z.enum(SHIPMENT_STATUSES, { error: "Choose a status" }),
    occurredAt: when.refine((v) => v !== null, "Date and time is required"),
    city: text(100),
    state: optionalState,
    lat: decimal.refine((v) => v == null || (v >= -90 && v <= 90), "Latitude between -90 and 90"),
    lng: decimal.refine((v) => v == null || (v >= -180 && v <= 180), "Longitude between -180 and 180"),
    eta: when,
    customerNote: text(500),
    internalNote: text(2000),
    visibility: z.enum(["customer", "internal"]).default("customer"),
  })
  .superRefine((v, ctx) => {
    if ((v.lat == null) !== (v.lng == null)) ctx.addIssue({ code: "custom", path: ["lng"], message: "Enter both latitude and longitude, or neither" });
    if (v.city && !v.state) ctx.addIssue({ code: "custom", path: ["state"], message: "State is required with a city" });
  });

function parse<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const fieldErrors: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  throw new ValidationError(fieldErrors);
}

async function nextLoadNumber(db: DB): Promise<string> {
  const [row] = await db
    .select({ max: sql<number>`coalesce(max(nullif(regexp_replace(${shipments.loadNumber}, '\\D', '', 'g'), '')::int), 1000)` })
    .from(shipments);
  return `GM-${Number(row.max) + 1}`;
}

export async function createShipment(db: DB, actor: Actor, data: Record<string, unknown>) {
  assertCan(actor, "shipments.write");
  const v = parse(shipmentInput, data);
  if (v.companyId) {
    const [c] = await db.select({ id: companies.id }).from(companies).where(eq(companies.id, v.companyId)).limit(1);
    if (!c) throw new ValidationError({ companyId: "Unknown customer" });
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const [row] = await db
        .insert(shipments)
        .values({ ...v, loadNumber: await nextLoadNumber(db), trackingToken: generateTrackingToken(), createdBy: actor.id })
        .returning();
      await db.insert(shipmentEvents).values({
        shipmentId: row.id,
        status: row.status,
        // Whole minute, like times typed by staff, so a same-minute update sorts after this one.
        occurredAt: new Date(Math.floor(Date.now() / 60000) * 60000),
        city: row.originCity,
        state: row.originState,
        customerNote: "Shipment created",
        visibility: "customer",
        createdBy: actor.id,
      });
      await writeAudit(db, { actor, action: "shipment.create", entityType: "shipment", entityId: row.id, after: row });
      if (row.companyId) await notifyCustomers(db, row.id, "tracking_available");
      return row;
    } catch (e) {
      const msg = String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message);
      if (attempt < 4 && /unique|duplicate/i.test(msg)) continue; // token or load number collision: try again
      throw e;
    }
  }
  throw new Error("Could not create shipment");
}

export async function updateShipment(db: DB, actor: Actor, id: string, data: Record<string, unknown>) {
  assertCan(actor, "shipments.write");
  const v = parse(shipmentInput, data);
  const [current] = await db.select().from(shipments).where(eq(shipments.id, id)).limit(1);
  if (!current) throw new ValidationError({ form: "Shipment not found" });
  if (v.companyId) {
    const [c] = await db.select({ id: companies.id }).from(companies).where(eq(companies.id, v.companyId)).limit(1);
    if (!c) throw new ValidationError({ companyId: "Unknown customer" });
  }
  const changes = diff(current as Record<string, unknown>, v as Record<string, unknown>);
  if (!changes.changed) return current;
  const [row] = await db.update(shipments).set(v).where(eq(shipments.id, id)).returning();
  await writeAudit(db, { actor, action: "shipment.update", entityType: "shipment", entityId: id, before: changes.before, after: changes.after });
  if (row.companyId && row.companyId !== current.companyId) await notifyCustomers(db, row.id, "tracking_available");
  return row;
}

/**
 * Adds a timeline event. A customer-visible event also moves the shipment's current status,
 * last reported location and ETA. An internal event is a note only.
 */
export async function addShipmentEvent(db: DB, actor: Actor, shipmentId: string, data: Record<string, unknown>) {
  assertCan(actor, "shipments.write");
  const v = parse(eventInput, data);
  const [current] = await db.select().from(shipments).where(eq(shipments.id, shipmentId)).limit(1);
  if (!current) throw new ValidationError({ form: "Shipment not found" });

  const [event] = await db
    .insert(shipmentEvents)
    .values({
      shipmentId,
      status: v.status,
      occurredAt: v.occurredAt!,
      city: v.city ?? null,
      state: v.state ?? null,
      lat: v.lat ?? null,
      lng: v.lng ?? null,
      eta: v.eta ?? null,
      customerNote: v.visibility === "customer" ? (v.customerNote ?? null) : null,
      internalNote: v.internalNote ?? null,
      visibility: v.visibility,
      createdBy: actor.id,
    })
    .returning();

  if (v.visibility === "customer") {
    const set: Partial<typeof shipments.$inferInsert> = { status: v.status };
    if (v.city || v.lat != null) {
      set.lastCity = v.city ?? null;
      set.lastState = v.state ?? null;
      set.lastLat = v.lat ?? null;
      set.lastLng = v.lng ?? null;
      set.lastLocationAt = v.occurredAt!;
    }
    if (v.eta) set.eta = v.eta;
    if (v.status === "Delayed / Exception") set.customerNote = v.customerNote ?? current.customerNote;
    else if (current.status === "Delayed / Exception") set.customerNote = null; // clear the exception notice once moving again
    if (v.status === "Delivered") set.deliveredAt = v.occurredAt!;
    if (v.status === "Cancelled") set.cancelledAt = v.occurredAt!;
    const changes = diff(current as Record<string, unknown>, set as Record<string, unknown>);
    await db.update(shipments).set(set).where(eq(shipments.id, shipmentId));
    await writeAudit(db, {
      actor,
      action: "shipment.event",
      entityType: "shipment",
      entityId: shipmentId,
      before: changes.before,
      after: { ...changes.after, eventId: event.id },
    });
    // Spec 11: optional customer notices. Never throws, so the update above always stands.
    const kind = kindForStatus(v.status);
    if (kind) await notifyCustomers(db, shipmentId, kind, kind === "exception" ? { uniqueKey: event.id } : {});
  } else {
    await writeAudit(db, { actor, action: "shipment.note", entityType: "shipment", entityId: shipmentId, after: { eventId: event.id } });
  }
  return event;
}

/**
 * Spec 8.2 "Documents awaiting action": a delivered load that still has no POD or no invoice.
 * Those are the papers needed to bill the customer and close the load.
 */
export function missingPaperwork(): SQL {
  return and(
    eq(shipments.status, "Delivered"),
    or(
      sql`not exists (select 1 from "documents" d where d."shipment_id" = ${shipments.id} and d."type" = 'POD')`,
      sql`not exists (select 1 from "documents" d where d."shipment_id" = ${shipments.id} and d."type" = 'Invoice')`,
    ),
  )!;
}

export const ACTIVE_STATUSES = SHIPMENT_STATUSES.filter((s) => s !== "Delivered" && s !== "Cancelled");

export async function listShipments(db: DB, actor: Actor, opts: { view?: string; q?: string; limit?: number } = {}) {
  assertCan(actor, "shipments.read");
  const where: SQL[] = [];
  if (opts.view === "active" || !opts.view) where.push(inArray(shipments.status, [...ACTIVE_STATUSES]));
  else if (opts.view === "exceptions") where.push(eq(shipments.status, "Delayed / Exception"));
  else if (opts.view === "transit") where.push(eq(shipments.status, "In Transit"));
  else if (opts.view === "stops") where.push(inArray(shipments.status, ["At Pickup", "At Delivery"]));
  else if (opts.view === "today") {
    const { start, end } = businessDayBounds();
    where.push(inArray(shipments.status, [...ACTIVE_STATUSES]), gte(shipments.deliveryStart, start), lt(shipments.deliveryStart, end));
  }
  else if (opts.view === "delivered") where.push(eq(shipments.status, "Delivered"));
  else if (opts.view === "cancelled") where.push(eq(shipments.status, "Cancelled"));
  else if (opts.view === "paperwork") where.push(missingPaperwork());
  const q = opts.q?.trim();
  if (q) {
    const like = `%${q.replace(/[%_]/g, "")}%`;
    where.push(
      or(
        ilike(shipments.loadNumber, like),
        ilike(shipments.trackingToken, like),
        ilike(shipments.customerReference, like),
        ilike(shipments.originCity, like),
        ilike(shipments.destCity, like),
        ilike(shipments.carrierName, like),
        ilike(companies.name, like),
      )!,
    );
  }
  return db
    .select({
      id: shipments.id,
      loadNumber: shipments.loadNumber,
      trackingToken: shipments.trackingToken,
      status: shipments.status,
      customer: companies.name,
      customerReference: shipments.customerReference,
      originCity: shipments.originCity,
      originState: shipments.originState,
      destCity: shipments.destCity,
      destState: shipments.destState,
      pickupStart: shipments.pickupStart,
      deliveryStart: shipments.deliveryStart,
      eta: shipments.eta,
      equipment: shipments.equipment,
      lastCity: shipments.lastCity,
      lastState: shipments.lastState,
      updatedAt: shipments.updatedAt,
    })
    .from(shipments)
    .leftJoin(companies, eq(companies.id, shipments.companyId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(shipments.updatedAt))
    .limit(opts.limit ?? 200);
}

export async function getShipmentForStaff(db: DB, actor: Actor, id: string) {
  assertCan(actor, "shipments.read");
  const [row] = await db
    .select({ shipment: shipments, customer: companies.name })
    .from(shipments)
    .leftJoin(companies, eq(companies.id, shipments.companyId))
    .where(eq(shipments.id, id))
    .limit(1);
  if (!row) return null;
  const s = row.shipment;
  // Money fields only for roles that may see them.
  const showRates = can(actor.role, "rates.read");
  const shipment = showRates ? s : { ...s, carrierRate: null, customerRate: null };
  const margin = showRates && s.customerRate != null && s.carrierRate != null ? s.customerRate - s.carrierRate : null;
  const events = await db.select().from(shipmentEvents).where(eq(shipmentEvents.shipmentId, id)).orderBy(desc(shipmentEvents.occurredAt), desc(shipmentEvents.createdAt));
  return { shipment, customer: row.customer, margin, showRates, events };
}
