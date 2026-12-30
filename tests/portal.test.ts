import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { accessTokens, auditEvents, documents, getDb, session, shipments, user, type DB } from "@/lib/db";
import { migrate } from "@/lib/db/migrate";
import type { Actor } from "@/lib/audit";
import { createCompany, updateCompany } from "@/lib/companies";
import { getPortalDocument, getPortalShipment, listPortalDocuments, listPortalShipments, portalDashboard, type Shipper } from "@/lib/portal";
import {
  inviteCompanyUser,
  listCompanyUsers,
  moveCompanyUser,
  peekPortalLink,
  PortalUserError,
  requestPortalReset,
  sendCompanyUserLink,
  setPortalPassword,
  updateCompanyUser,
} from "@/lib/portal-users";
import { addShipmentEvent, createShipment, updateShipment } from "@/lib/shipments";
import { peekAccessLink } from "@/lib/staff-users";
import { createStaffUser } from "@/lib/users";

let db: DB;
let admin: Actor, dispatch: Actor, readOnly: Actor;
let acme: string, bolt: string;
let acmeLoad: string, boltLoad: string;
let shipperA: Shipper, shipperB: Shipper;

const tokenFrom = (link: string | null) => new URL(link!).searchParams.get("token")!;

beforeAll(async () => {
  db = await getDb();
  await migrate(db);
  const mk = async (email: string, role: "super_admin" | "dispatch" | "read_only", by: Actor | null) => {
    const u = await createStaffUser(db, by, { email, name: role, role, password: "correct-horse-battery" });
    return { id: u.id, email, role } as Actor;
  };
  admin = await mk("boss@portal.test", "super_admin", null);
  dispatch = await mk("disp@portal.test", "dispatch", admin);
  readOnly = await mk("ro@portal.test", "read_only", admin);
  acme = (await createCompany(db, dispatch, { name: "Acme Produce" })).id;
  bolt = (await createCompany(db, dispatch, { name: "Bolt Foods" })).id;
  const a = await createShipment(db, dispatch, { companyId: acme, customerReference: "PO-111", originCity: "Fresno", originState: "CA", destCity: "Reno", destState: "NV", destZip: "89502", equipment: "Refrigerated", temperature: "34", temperatureUnit: "F", carrierName: "Secret Carrier", carrierRate: "1500", customerRate: "2100", internalNotes: "do not show", driverPhone: "555-0100" });
  const b = await createShipment(db, dispatch, { companyId: bolt, originCity: "Stockton", originState: "CA", destCity: "Boise", destState: "ID", destZip: "83702", equipment: "Dry Van" });
  acmeLoad = a.id;
  boltLoad = b.id;
});

describe("portal users (admin side)", () => {
  it("invites by one-time link, never with a typed password", async () => {
    await expect(inviteCompanyUser(db, readOnly, acme, { name: "X", email: "x@acme.test", role: "shipper_user" })).rejects.toBeInstanceOf(PortalUserError);
    await expect(inviteCompanyUser(db, dispatch, acme, { name: "", email: "bad", role: "boss" })).rejects.toBeInstanceOf(PortalUserError);
    const r = await inviteCompanyUser(db, dispatch, acme, { name: "Ann Acme", email: "Ann@Acme.test", role: "shipper_admin" });
    // No email provider in tests, so the link comes back for the admin to share.
    expect(r.link).toMatch(/\/portal\/set-password\?token=/);
    const t = tokenFrom(r.link);
    expect(await peekPortalLink(db, t)).toMatchObject({ purpose: "invite", email: "ann@acme.test", company: "Acme Produce" });
    // A portal link does not work on the staff page, and the other way round
    expect(await peekAccessLink(db, t)).toBeNull();
    await expect(inviteCompanyUser(db, dispatch, bolt, { name: "Dup", email: "ann@acme.test", role: "shipper_user" })).rejects.toThrow(/already exists/);
    await setPortalPassword(db, t, "a-long-enough-password");
    await expect(setPortalPassword(db, t, "a-long-enough-password")).rejects.toBeInstanceOf(PortalUserError);
    const [u] = await db.select().from(user).where(eq(user.email, "ann@acme.test"));
    expect(u.emailVerified).toBe(true);
    expect(u.companyId).toBe(acme);
    shipperA = { id: u.id, email: u.email, name: u.name, role: u.role, companyId: acme, companyName: "Acme Produce" };

    const rb = await inviteCompanyUser(db, admin, bolt, { name: "Ben Bolt", email: "ben@bolt.test", role: "shipper_user" });
    await setPortalPassword(db, tokenFrom(rb.link), "another-long-password");
    const [ub] = await db.select().from(user).where(eq(user.email, "ben@bolt.test"));
    shipperB = { id: ub.id, email: ub.email, name: ub.name, role: ub.role, companyId: bolt, companyName: "Bolt Foods" };
  });

  it("lets a Shipper Admin manage only their own company", async () => {
    const r = await inviteCompanyUser(db, shipperA, acme, { name: "Carl Acme", email: "carl@acme.test", role: "shipper_user" });
    await expect(inviteCompanyUser(db, shipperA, bolt, { name: "Spy", email: "spy@x.test", role: "shipper_user" })).rejects.toBeInstanceOf(PortalUserError);
    await expect(inviteCompanyUser(db, shipperB, bolt, { name: "No", email: "no@bolt.test", role: "shipper_user" })).rejects.toBeInstanceOf(PortalUserError); // shipper_user
    await expect(updateCompanyUser(db, shipperA, shipperB.id, { role: "shipper_user", status: "disabled" })).rejects.toBeInstanceOf(PortalUserError);
    await expect(updateCompanyUser(db, shipperA, shipperA.id, { role: "shipper_admin", status: "disabled" })).rejects.toThrow(/yourself/);
    await expect(moveCompanyUser(db, shipperA, r.id, bolt, true)).rejects.toThrow(/Only Good Mile staff/);
    expect((await listCompanyUsers(db, shipperA, acme)).map((u) => u.email).sort()).toEqual(["ann@acme.test", "carl@acme.test"]);
    await expect(listCompanyUsers(db, shipperA, bolt)).rejects.toBeInstanceOf(PortalUserError);
  });

  it("disables a user, signing them out and killing open links", async () => {
    const [carl] = await db.select().from(user).where(eq(user.email, "carl@acme.test"));
    await db.insert(session).values({ id: "s-carl", token: "t-carl", userId: carl.id, expiresAt: new Date(Date.now() + 3600e3) });
    await updateCompanyUser(db, dispatch, carl.id, { role: "shipper_user", status: "disabled" });
    expect((await db.select().from(session).where(eq(session.userId, carl.id))).length).toBe(0);
    const open = await db.select().from(accessTokens).where(and(eq(accessTokens.userId, carl.id)));
    expect(open.every((t) => t.usedAt)).toBe(true);
    await expect(sendCompanyUserLink(db, dispatch, carl.id)).rejects.toThrow(/Enable/);
    await updateCompanyUser(db, dispatch, carl.id, { role: "shipper_user", status: "active" });
    const link = await sendCompanyUserLink(db, dispatch, carl.id);
    expect(link.purpose).toBe("invite");
  });

  it("moves a user only with an explicit, confirmed staff action", async () => {
    const [carl] = await db.select().from(user).where(eq(user.email, "carl@acme.test"));
    await expect(moveCompanyUser(db, dispatch, carl.id, bolt, false)).rejects.toThrow(/confirm/);
    await expect(moveCompanyUser(db, dispatch, carl.id, acme, true)).rejects.toThrow(/already/);
    await moveCompanyUser(db, dispatch, carl.id, bolt, true);
    const [moved] = await db.select().from(user).where(eq(user.id, carl.id));
    expect(moved.companyId).toBe(bolt);
    expect(moved.role).toBe("shipper_user");
    const [a] = await db.select().from(auditEvents).where(eq(auditEvents.action, "customer_user.move"));
    expect(a.before).toMatchObject({ companyId: acme });
    expect(a.after).toMatchObject({ companyId: bolt });
  });

  it("forgot password works only for active portal users", async () => {
    await requestPortalReset(db, "ann@acme.test");
    await requestPortalReset(db, "disp@portal.test"); // staff: ignored
    const rows = await db.select().from(auditEvents).where(eq(auditEvents.action, "auth.portal_reset_requested"));
    expect(rows.length).toBe(1);
    expect((await db.select().from(auditEvents).where(eq(auditEvents.action, "auth.portal_reset_unknown"))).length).toBe(1);
  });
});

describe("company isolation", () => {
  it("shows a shipper only their own loads, with no internal fields", async () => {
    await addShipmentEvent(db, dispatch, acmeLoad, { status: "In Transit", occurredAt: "2026-12-29T09:00", city: "Sacramento", state: "CA", lat: "38.58157", lng: "-121.4944", customerNote: "On schedule" });
    await addShipmentEvent(db, dispatch, acmeLoad, { status: "In Transit", occurredAt: "2026-12-29T10:00", visibility: "internal", internalNote: "driver called" });
    const mine = await listPortalShipments(db, shipperA, { view: "all" });
    expect(mine.map((r) => r.id)).toEqual([acmeLoad]);
    expect((await listPortalShipments(db, shipperB, { view: "all" })).map((r) => r.id)).toEqual([boltLoad]);
    expect(await getPortalShipment(db, shipperA, boltLoad)).toBeNull();
    expect(await getPortalShipment(db, shipperB, acmeLoad)).toBeNull();

    const d = await getPortalShipment(db, shipperA, acmeLoad);
    const json = JSON.stringify(d);
    for (const secret of ["Secret Carrier", "1500", "2100", "do not show", "555-0100", "driver called", "GM-1"]) expect(json).not.toContain(secret);
    expect(d!.events.map((e) => e.status).sort()).toEqual(["In Transit", "Pickup Scheduled"]); // the internal update is not shown
    expect(d!.lastReported).toMatchObject({ city: "Sacramento", lat: 38.6, lng: -121.5 });
    expect(d!.customerReference).toBe("PO-111");
    expect((await portalDashboard(db, shipperA)).inTransit).toBe(1);
    expect((await portalDashboard(db, shipperB)).inTransit).toBe(0);
  });

  it("shares only documents marked Shipper, never rate confirmations or other companies' files", async () => {
    const add = (shipmentId: string, type: string, visibility: string, scanStatus = "clean") =>
      db.insert(documents).values({ shipmentId, type, visibility, scanStatus, originalFilename: `${type}.pdf`, storageKey: `k/${shipmentId}/${type}/${visibility}/${scanStatus}`, contentType: "application/pdf" }).returning();
    const [pod] = await add(acmeLoad, "POD", "shipper");
    const [internalBol] = await add(acmeLoad, "BOL", "internal");
    const [rc] = await add(acmeLoad, "Rate confirmation", "shipper"); // should never happen, but blocked anyway
    const [bad] = await add(acmeLoad, "Invoice", "shipper", "infected");
    const [boltPod] = await add(boltLoad, "POD", "shipper");
    expect((await listPortalDocuments(db, shipperA)).map((d) => d.id)).toEqual([pod.id]);
    expect(await getPortalDocument(db, shipperA, pod.id)).not.toBeNull();
    for (const id of [internalBol.id, rc.id, bad.id, boltPod.id]) expect(await getPortalDocument(db, shipperA, id)).toBeNull();
    expect(await getPortalDocument(db, shipperB, pod.id)).toBeNull();
    expect((await getPortalShipment(db, shipperA, acmeLoad))!.documents.map((d) => d.id)).toEqual([pod.id]);
  });

  it("follows a load if Good Mile reassigns it to another customer", async () => {
    const base = { originCity: "Stockton", originState: "CA", destCity: "Boise", destState: "ID", destZip: "83702", equipment: "Dry Van" };
    await updateShipment(db, dispatch, boltLoad, { ...base, companyId: acme });
    expect(await getPortalShipment(db, shipperB, boltLoad)).toBeNull();
    expect(await getPortalShipment(db, shipperA, boltLoad)).not.toBeNull();
    await updateShipment(db, dispatch, boltLoad, { ...base, companyId: bolt });
    const [row] = await db.select({ companyId: shipments.companyId }).from(shipments).where(eq(shipments.id, boltLoad));
    expect(row.companyId).toBe(bolt);
  });

  it("an inactive customer is blocked and signed out", async () => {
    await db.insert(session).values({ id: "s-ben", token: "t-ben", userId: shipperB.id, expiresAt: new Date(Date.now() + 3600e3) });
    await updateCompany(db, dispatch, bolt, { name: "Bolt Foods", status: "inactive" });
    expect((await db.select().from(session).where(eq(session.userId, shipperB.id))).length).toBe(0);
    const { companyIsActive } = await import("@/lib/portal");
    expect(await companyIsActive(db, bolt)).toBeFalsy();
    await expect(inviteCompanyUser(db, dispatch, bolt, { name: "New", email: "new@bolt.test", role: "shipper_user" })).rejects.toThrow(/inactive/);
  });
});
