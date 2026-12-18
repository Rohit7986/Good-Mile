import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { auditEvents, getDb, shipments, type DB } from "@/lib/db";
import { migrate } from "@/lib/db/migrate";
import { getAuth } from "@/lib/auth";
import type { Actor } from "@/lib/audit";
import { createCompany } from "@/lib/companies";
import { can } from "@/lib/permissions";
import { addShipmentEvent, createShipment, getShipmentForStaff, PermissionError, updateShipment, ValidationError } from "@/lib/shipments";
import { allowLookup, generateTrackingToken, lookupPublicTracking, normalizeToken } from "@/lib/tracking";
import { parseLocalDateTime, toLocalInput } from "@/lib/time";

const inHours = (h: number) => toLocalInput(new Date(Date.now() + h * 3600 * 1000));
import { createStaffUser } from "@/lib/users";

let db: DB;
let admin: Actor;
const dispatch: Actor = { id: "", email: "dispatch@goodmile.test", role: "dispatch" };
const readOnly: Actor = { id: "", email: "ro@goodmile.test", role: "read_only" };
const accounting: Actor = { id: "", email: "acct@goodmile.test", role: "accounting" };

const base = {
  originCity: "Fresno",
  originState: "ca",
  originZip: "93725",
  destCity: "Portland",
  destState: "OR",
  destZip: "97218",
  equipment: "Refrigerated",
  temperature: "34",
  temperatureUnit: "F",
  carrierName: "Secret Carrier LLC",
  driverName: "Private Driver",
  driverPhone: "(555) 123-4567",
  carrierRate: "2650",
  customerRate: "3100",
  internalNotes: "INTERNAL ONLY NOTE",
  originContact: "Dock Manager",
  originPhone: "(555) 999-0000",
};

beforeAll(async () => {
  db = await getDb();
  await migrate(db);
  const u = await createStaffUser(db, null, { email: "admin@goodmile.test", name: "Admin", role: "super_admin", password: "correct-horse-battery" });
  admin = { id: u.id, email: u.email, role: "super_admin" };
  for (const a of [dispatch, readOnly, accounting]) {
    const x = await createStaffUser(db, admin, { email: a.email, name: a.role, role: a.role as "dispatch", password: "correct-horse-battery" });
    a.id = x.id;
  }
});

describe("tracking numbers", () => {
  it("are random, readable and never the load number", () => {
    const tokens = new Set(Array.from({ length: 2000 }, generateTrackingToken));
    expect(tokens.size).toBe(2000);
    for (const t of [...tokens].slice(0, 50)) expect(t).toMatch(/^GM-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  });
  it("accept the forms people type", () => {
    expect(normalizeToken("gm 7k4q 92xd")).toBe("GM-7K4Q-92XD");
    expect(normalizeToken("7K4Q92XD")).toBe("GM-7K4Q-92XD");
    expect(normalizeToken("GM-1001")).toBeNull();
  });
});

describe("public tracking", () => {
  it("returns only approved public fields", async () => {
    const s = await createShipment(db, dispatch, base);
    await addShipmentEvent(db, dispatch, s.id, { status: "In Transit", occurredAt: inHours(2), city: "Redding", state: "CA", lat: "40.5862", lng: "-122.3917", eta: inHours(30), customerNote: "On schedule", internalNote: "Driver says reefer fine", visibility: "customer" });
    await addShipmentEvent(db, dispatch, s.id, { status: "In Transit", occurredAt: inHours(3), internalNote: "HIDDEN internal event", visibility: "internal" });

    const r = await lookupPublicTracking(db, s.trackingToken, "97218");
    expect(r).not.toBeNull();
    const json = JSON.stringify(r);
    for (const secret of ["Secret Carrier", "Private Driver", "555", "2650", "3100", "INTERNAL ONLY", "Dock Manager", "HIDDEN", "reefer fine", s.loadNumber, s.id, "97218", "93725"]) {
      expect(json, `public tracking leaked: ${secret}`).not.toContain(secret);
    }
    expect(Object.keys(r!).sort()).toEqual(
      ["deliveryWindow", "destination", "eta", "events", "lastReported", "notice", "origin", "pickupWindow", "status", "trackingNumber", "updatedAt"].sort(),
    );
    expect(r!.status).toBe("In Transit");
    expect(r!.lastReported).toMatchObject({ city: "Redding", state: "CA", lat: 40.6, lng: -122.4 }); // rounded
    expect(r!.events.map((e) => e.status)).toEqual(["Pickup Scheduled", "In Transit"]);
  });

  it("fails safely for a wrong ZIP, wrong number or junk", async () => {
    const s = await createShipment(db, dispatch, base);
    expect(await lookupPublicTracking(db, s.trackingToken, "97219")).toBeNull();
    expect(await lookupPublicTracking(db, generateTrackingToken(), "97218")).toBeNull();
    expect(await lookupPublicTracking(db, s.loadNumber, "97218")).toBeNull();
    expect(await lookupPublicTracking(db, "'; drop table shipments; --", "97218")).toBeNull();
    expect(await lookupPublicTracking(db, s.trackingToken, "")).toBeNull();
    expect(await lookupPublicTracking(db, s.trackingToken.toLowerCase().replace(/-/g, " "), "97218-1234")).not.toBeNull();
  });

  it("rate limits lookups", async () => {
    const key = `test:${Math.random()}`;
    const results = [];
    for (let i = 0; i < 22; i++) results.push(await allowLookup(db, key, 20));
    expect(results.filter(Boolean).length).toBe(20);
    expect(results.at(-1)).toBe(false);
  });
});

describe("permissions", () => {
  it("only dispatch and super admin can change shipments", async () => {
    await expect(createShipment(db, readOnly, base)).rejects.toBeInstanceOf(PermissionError);
    await expect(createShipment(db, accounting, base)).rejects.toBeInstanceOf(PermissionError);
    await expect(createShipment(db, { id: "x", email: "s@x.com", role: "shipper_admin" }, base)).rejects.toBeInstanceOf(PermissionError);
    expect(can("read_only", "rates.read")).toBe(false);
    expect(can("accounting", "rates.read")).toBe(true);
    expect(can("dispatch", "staff.manage")).toBe(false);
  });

  it("hides rates from read-only staff", async () => {
    const s = await createShipment(db, dispatch, base);
    const ro = await getShipmentForStaff(db, readOnly, s.id);
    expect(ro!.shipment.carrierRate).toBeNull();
    expect(ro!.margin).toBeNull();
    const ac = await getShipmentForStaff(db, accounting, s.id);
    expect(ac!.margin).toBe(450);
  });
});

describe("validation", () => {
  it("rejects bad input with field messages", async () => {
    await expect(createShipment(db, dispatch, { ...base, destZip: "ABC", originState: "California" })).rejects.toMatchObject({
      fieldErrors: { destZip: expect.any(String), originState: expect.any(String) },
    });
    await expect(createShipment(db, dispatch, { ...base, temperature: "" })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("history and audit", () => {
  it("keeps every event and records who changed what", async () => {
    const s = await createShipment(db, dispatch, base);
    await addShipmentEvent(db, dispatch, s.id, { status: "Loaded", occurredAt: inHours(1), city: "Fresno", state: "CA" });
    await addShipmentEvent(db, dispatch, s.id, { status: "Delayed / Exception", occurredAt: inHours(4), city: "Weed", state: "CA", customerNote: "Chain control on I-5" });
    let r = await lookupPublicTracking(db, s.trackingToken, "97218");
    expect(r!.notice).toBe("Chain control on I-5");
    await addShipmentEvent(db, dispatch, s.id, { status: "Delivered", occurredAt: inHours(30), city: "Portland", state: "OR" });
    r = await lookupPublicTracking(db, s.trackingToken, "97218");
    expect(r!.events.map((e) => e.status)).toEqual(["Pickup Scheduled", "Loaded", "Delayed / Exception", "Delivered"]);
    expect(r!.notice).toBeNull();
    expect(r!.eta).toBeNull();
    const [row] = await db.select().from(shipments).where(eq(shipments.id, s.id));
    expect(row.deliveredAt).not.toBeNull();

    await updateShipment(db, dispatch, s.id, { ...base, customerRate: "3300" });
    const audit = await db.select().from(auditEvents).where(eq(auditEvents.entityId, s.id));
    expect(audit.map((a) => a.action)).toEqual(["shipment.create", "shipment.event", "shipment.event", "shipment.event", "shipment.update"]);
    const upd = audit.at(-1)!;
    expect(upd.actorEmail).toBe(dispatch.email);
    expect(upd.before).toEqual({ customerRate: 3100 });
    expect(upd.after).toEqual({ customerRate: 3300 });
  });

  it("audit log cannot be edited or deleted", async () => {
    await expect(db.delete(auditEvents)).rejects.toThrow();
    await expect(db.update(auditEvents).set({ action: "x" })).rejects.toThrow();
  });
});

describe("customers and load numbers", () => {
  it("assigns load numbers in order and links customers", async () => {
    const c = await createCompany(db, dispatch, { name: "Test Foods" });
    const a = await createShipment(db, dispatch, { ...base, companyId: c.id });
    const b = await createShipment(db, dispatch, base);
    expect(Number(b.loadNumber.slice(3))).toBe(Number(a.loadNumber.slice(3)) + 1);
    await expect(createShipment(db, dispatch, { ...base, companyId: "nope" })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("staff login", () => {
  it("signs in with the right password only, and public sign-up is closed", async () => {
    const auth = await getAuth();
    const ok = await auth.api.signInEmail({ body: { email: "admin@goodmile.test", password: "correct-horse-battery" } });
    expect(ok.user.email).toBe("admin@goodmile.test");
    await expect(auth.api.signInEmail({ body: { email: "admin@goodmile.test", password: "wrong-password-xx" } })).rejects.toThrow();
    await expect(auth.api.signUpEmail({ body: { email: "hacker@x.com", password: "whatever-123456", name: "H" } })).rejects.toThrow();
  });
});

describe("Pacific time", () => {
  it("round-trips typed times across daylight saving", () => {
    expect(parseLocalDateTime("2026-07-01T09:00")!.toISOString()).toBe("2026-07-01T16:00:00.000Z");
    expect(parseLocalDateTime("2026-12-01T09:00")!.toISOString()).toBe("2026-12-01T17:00:00.000Z");
    expect(toLocalInput(new Date("2026-12-01T17:00:00Z"))).toBe("2026-12-01T09:00");
  });
});

describe("live setup", () => {
  it("keeps one login secret in the database and reuses it", async () => {
    const { appSettings } = await import("@/lib/db");
    const rows = await db.select().from(appSettings);
    expect(rows.filter((r) => r.key === "auth_secret")).toHaveLength(1);
    expect(rows[0].value).toMatch(/^[0-9a-f]{96}$/);
  });

  it("lets only approved emails set up an admin, once each", async () => {
    const { setupAvailableFor, setupAdmin } = await import("@/lib/setup");
    expect(await setupAvailableFor("someone@else.com")).toBe(false);
    expect(await setupAvailableFor("Rohit@ITSinc.ca")).toBe(true);
    await setupAdmin({ name: "Rohit", email: "rohit@itsinc.ca", password: "a-long-test-password" });
    expect(await setupAvailableFor("rohit@itsinc.ca")).toBe(false);
    const auth = await getAuth();
    const ok = await auth.api.signInEmail({ body: { email: "rohit@itsinc.ca", password: "a-long-test-password" } });
    expect((ok.user as { role?: string }).role).toBe("super_admin");
  });

  it("gives a read-only setup email the read-only role", async () => {
    const { setupAvailableFor, setupAdmin } = await import("@/lib/setup");
    expect(await setupAvailableFor("rohit7986477@gmail.com")).toBe(true);
    await setupAdmin({ name: "Rohit RO", email: "Rohit7986477@gmail.com", password: "another-long-password" });
    expect(await setupAvailableFor("rohit7986477@gmail.com")).toBe(false);
    const auth = await getAuth();
    const ok = await auth.api.signInEmail({ body: { email: "rohit7986477@gmail.com", password: "another-long-password" } });
    expect((ok.user as { role?: string }).role).toBe("read_only");
  });
});

describe("timeline order", () => {
  it("shows an update posted in the same minute after 'Shipment created'", async () => {
    const s = await createShipment(db, dispatch, base);
    await addShipmentEvent(db, dispatch, s.id, { status: "In Transit", occurredAt: toLocalInput(new Date()), city: "Redding", state: "CA" });
    const r = await lookupPublicTracking(db, s.trackingToken, "97218");
    expect(r!.events.map((e) => e.status)).toEqual(["Pickup Scheduled", "In Transit"]);
    const staff = await getShipmentForStaff(db, dispatch, s.id);
    expect(staff!.events.map((e) => e.status)).toEqual(["In Transit", "Pickup Scheduled"]);
  });
});
