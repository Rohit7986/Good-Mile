import { and, asc, count, desc, eq, gte, ilike, inArray, ne, notInArray, or, type SQL } from "drizzle-orm";
import { companies, documents, shipmentEvents, shipments, type DB } from "@/lib/db";
import { ACTIVE_STATUSES } from "@/lib/shipments";

/*
 * Shipper portal data (spec 7.6). Company isolation is enforced here, on the server:
 * every query filters by the signed-in shipper's company. A shipment or document of another
 * company is "not found", whatever id is typed in the address bar.
 * Only customer-safe fields leave this file: no rates, carrier, driver, contacts or internal notes.
 */

export type Shipper = { id: string; email: string; role: string; name: string; companyId: string; companyName: string };

const RECENT_DAYS = 30;

export async function portalDashboard(db: DB, s: Shipper) {
  const mine = eq(shipments.companyId, s.companyId);
  const n = async (where: SQL | undefined) => (await db.select({ n: count() }).from(shipments).where(and(mine, where)))[0].n;
  const since = new Date(Date.now() - RECENT_DAYS * 24 * 3600 * 1000);
  const [active, inTransit, atStops, delivered, exceptions] = await Promise.all([
    n(inArray(shipments.status, [...ACTIVE_STATUSES])),
    n(eq(shipments.status, "In Transit")),
    n(inArray(shipments.status, ["At Pickup", "At Delivery"])),
    n(and(eq(shipments.status, "Delivered"), gte(shipments.deliveredAt, since))),
    n(eq(shipments.status, "Delayed / Exception")),
  ]);
  return { active, inTransit, atStops, delivered, exceptions, recentDays: RECENT_DAYS };
}

/** view "active" (not delivered or cancelled) or "history" (delivered or cancelled). */
export async function listPortalShipments(db: DB, s: Shipper, opts: { view?: string; q?: string; limit?: number } = {}) {
  const where: SQL[] = [eq(shipments.companyId, s.companyId)];
  if (opts.view === "history") where.push(notInArray(shipments.status, [...ACTIVE_STATUSES]));
  else if (opts.view !== "all") where.push(inArray(shipments.status, [...ACTIVE_STATUSES]));
  const q = opts.q?.trim();
  if (q) {
    const like = `%${q.replace(/[%_]/g, "")}%`;
    where.push(or(ilike(shipments.trackingToken, like), ilike(shipments.customerReference, like), ilike(shipments.originCity, like), ilike(shipments.destCity, like))!);
  }
  return db
    .select({
      id: shipments.id,
      trackingNumber: shipments.trackingToken,
      customerReference: shipments.customerReference,
      status: shipments.status,
      originCity: shipments.originCity,
      originState: shipments.originState,
      destCity: shipments.destCity,
      destState: shipments.destState,
      pickupStart: shipments.pickupStart,
      deliveryStart: shipments.deliveryStart,
      eta: shipments.eta,
      deliveredAt: shipments.deliveredAt,
      updatedAt: shipments.updatedAt,
    })
    .from(shipments)
    .where(and(...where))
    .orderBy(desc(shipments.updatedAt))
    .limit(opts.limit ?? 200);
}

const approx = (n: number | null) => (n == null ? null : Math.round(n * 10) / 10);

export async function getPortalShipment(db: DB, s: Shipper, id: string) {
  const [r] = await db
    .select()
    .from(shipments)
    .where(and(eq(shipments.id, id), eq(shipments.companyId, s.companyId)))
    .limit(1);
  if (!r) return null;
  const events = await db
    .select({ id: shipmentEvents.id, status: shipmentEvents.status, at: shipmentEvents.occurredAt, city: shipmentEvents.city, state: shipmentEvents.state, note: shipmentEvents.customerNote })
    .from(shipmentEvents)
    .where(and(eq(shipmentEvents.shipmentId, r.id), eq(shipmentEvents.visibility, "customer")))
    .orderBy(asc(shipmentEvents.occurredAt), asc(shipmentEvents.createdAt));
  const docs = await listPortalDocuments(db, s, r.id);
  const done = r.status === "Delivered" || r.status === "Cancelled";
  return {
    id: r.id,
    trackingNumber: r.trackingToken,
    customerReference: r.customerReference,
    status: r.status,
    origin: { facility: r.originFacility, address1: r.originAddress1, address2: r.originAddress2, city: r.originCity, state: r.originState, zip: r.originZip, start: r.pickupStart, end: r.pickupEnd, reference: r.pickupReference },
    destination: { facility: r.destFacility, address1: r.destAddress1, address2: r.destAddress2, city: r.destCity, state: r.destState, zip: r.destZip, start: r.deliveryStart, end: r.deliveryEnd, reference: r.deliveryReference },
    freight: { equipment: r.equipment, commodity: r.commodity, weightLbs: r.weightLbs, pallets: r.pallets, pieces: r.pieces, temperature: r.temperature, temperatureUnit: r.temperatureUnit },
    eta: done ? null : r.eta,
    deliveredAt: r.deliveredAt,
    lastReported: r.lastCity || r.lastLat != null ? { city: r.lastCity, state: r.lastState, lat: approx(r.lastLat), lng: approx(r.lastLng), at: r.lastLocationAt } : null,
    notice: r.customerNote,
    updatedAt: r.updatedAt,
    events,
    documents: docs,
  };
}

/** Documents a shipper may see: marked "Shipper", never internal-only types, never a blocked file. */
export async function listPortalDocuments(db: DB, s: Shipper, shipmentId?: string) {
  const where: SQL[] = [eq(shipments.companyId, s.companyId), eq(documents.visibility, "shipper"), ne(documents.scanStatus, "infected"), ne(documents.type, "Rate confirmation")];
  if (shipmentId) where.push(eq(documents.shipmentId, shipmentId));
  return db
    .select({
      id: documents.id,
      type: documents.type,
      filename: documents.originalFilename,
      contentType: documents.contentType,
      sizeBytes: documents.sizeBytes,
      reference: documents.reference,
      createdAt: documents.createdAt,
      shipmentId: shipments.id,
      trackingNumber: shipments.trackingToken,
      customerReference: shipments.customerReference,
    })
    .from(documents)
    .innerJoin(shipments, eq(shipments.id, documents.shipmentId))
    .where(and(...where))
    .orderBy(desc(documents.createdAt))
    .limit(500);
}

/** For the portal download route. Null unless the file belongs to this shipper's company and is shared. */
export async function getPortalDocument(db: DB, s: Shipper, id: string) {
  const [d] = await db
    .select({ id: documents.id, storageKey: documents.storageKey, originalFilename: documents.originalFilename, contentType: documents.contentType })
    .from(documents)
    .innerJoin(shipments, eq(shipments.id, documents.shipmentId))
    .where(and(eq(documents.id, id), eq(shipments.companyId, s.companyId), eq(documents.visibility, "shipper"), ne(documents.scanStatus, "infected"), ne(documents.type, "Rate confirmation")))
    .limit(1);
  return d ?? null;
}

export async function companyIsActive(db: DB, companyId: string) {
  const [c] = await db.select({ status: companies.status, name: companies.name }).from(companies).where(eq(companies.id, companyId)).limit(1);
  return c && c.status === "active" ? c : null;
}
