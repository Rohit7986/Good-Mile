import { randomInt } from "node:crypto";
import { and, asc, eq, sql } from "drizzle-orm";
import { lookupLimits, shipmentEvents, shipments, type DB } from "@/lib/db";

/*
 * Public tracking (spec 7.5).
 * The tracking number is random (not the load number) and the destination ZIP must match.
 * Only the fields in PublicTracking ever leave this file.
 */

// No 0/O, 1/I/L: easy to read over the phone.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateTrackingToken(): string {
  let s = "";
  for (let i = 0; i < 8; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `GM-${s.slice(0, 4)}-${s.slice(4)}`;
}

export function normalizeToken(input: string): string | null {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^GM/, "");
  if (raw.length !== 8) return null;
  if ([...raw].some((c) => !ALPHABET.includes(c))) return null;
  return `GM-${raw.slice(0, 4)}-${raw.slice(4)}`;
}

export function normalizeZip(input: string): string | null {
  const m = /^\s*(\d{5})(?:-?\d{4})?\s*$/.exec(input);
  return m ? m[1] : null;
}

export type PublicTracking = {
  trackingNumber: string;
  status: string;
  origin: { city: string; state: string };
  destination: { city: string; state: string };
  pickupWindow: { start: string | null; end: string | null };
  deliveryWindow: { start: string | null; end: string | null };
  eta: string | null;
  lastReported: { city: string | null; state: string | null; lat: number | null; lng: number | null; at: string | null } | null;
  notice: string | null;
  updatedAt: string;
  events: { status: string; at: string; city: string | null; state: string | null; note: string | null }[];
};

/** Rounds to one decimal (about 10 km) so the map shows an area, not an exact spot. */
function approx(n: number | null): number | null {
  return n === null || n === undefined ? null : Math.round(n * 10) / 10;
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export async function lookupPublicTracking(db: DB, tokenInput: string, zipInput: string): Promise<PublicTracking | null> {
  const token = normalizeToken(tokenInput);
  const zip = normalizeZip(zipInput);
  if (!token || !zip) return null;

  const [s] = await db.select().from(shipments).where(eq(shipments.trackingToken, token)).limit(1);
  if (!s || normalizeZip(s.destZip) !== zip) return null;

  const events = await db
    .select()
    .from(shipmentEvents)
    .where(and(eq(shipmentEvents.shipmentId, s.id), eq(shipmentEvents.visibility, "customer")))
    .orderBy(asc(shipmentEvents.occurredAt), asc(shipmentEvents.createdAt));

  const hasLocation = s.lastCity || s.lastLat !== null;
  return {
    trackingNumber: s.trackingToken,
    status: s.status,
    origin: { city: s.originCity, state: s.originState },
    destination: { city: s.destCity, state: s.destState },
    pickupWindow: { start: iso(s.pickupStart), end: iso(s.pickupEnd) },
    deliveryWindow: { start: iso(s.deliveryStart), end: iso(s.deliveryEnd) },
    eta: s.status === "Delivered" || s.status === "Cancelled" ? null : iso(s.eta),
    lastReported: hasLocation
      ? { city: s.lastCity, state: s.lastState, lat: approx(s.lastLat), lng: approx(s.lastLng), at: iso(s.lastLocationAt) }
      : null,
    notice: s.customerNote || null,
    updatedAt: s.updatedAt.toISOString(),
    events: events.map((e) => ({ status: e.status, at: e.occurredAt.toISOString(), city: e.city, state: e.state, note: e.customerNote })),
  };
}

/**
 * Fixed-window limit for public lookups, stored in Postgres so it holds across serverless instances.
 * Returns true when the request is allowed.
 */
export async function allowLookup(db: DB, key: string, max = 20, windowMinutes = 10): Promise<boolean> {
  const windowMs = windowMinutes * 60 * 1000;
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const [row] = await db
    .insert(lookupLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({ target: [lookupLimits.key, lookupLimits.windowStart], set: { count: sql`${lookupLimits.count} + 1` } })
    .returning({ count: lookupLimits.count });
  // Light clean-up of old windows.
  if (Math.random() < 0.02) {
    await db.delete(lookupLimits).where(sql`${lookupLimits.windowStart} < now() - interval '1 day'`);
  }
  return row.count <= max;
}
