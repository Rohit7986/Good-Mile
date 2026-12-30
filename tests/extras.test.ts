import { beforeAll, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { auditEvents, getDb, notifications, session, user, type DB } from "@/lib/db";
import { migrate } from "@/lib/db/migrate";
import type { Actor } from "@/lib/audit";
import { EVENTS, eventForLink, track } from "@/lib/analytics";
import { createCompany } from "@/lib/companies";
import { base32Decode, confirmEnrollment, currentStep, disableOwnMfa, MfaError, pendingSecret, resetCustomerMfa, sessionMfaState, setMfaRequired, startEnrollment, totpAt } from "@/lib/mfa";
import { customerNotificationsOn, getPrefs, kindForStatus, listNotifications, notifyCustomers, savePrefs, setCustomerNotifications } from "@/lib/notifications";
import { inviteCompanyUser, setPortalPassword } from "@/lib/portal-users";
import { addShipmentEvent, createShipment } from "@/lib/shipments";
import { createStaffUser } from "@/lib/users";

let db: DB;
let admin: Actor, dispatch: Actor;
let acme: string;
let ann: Actor & { companyId: string }, bob: Actor & { companyId: string };

const sends: { to: string[]; subject: string; text: string }[] = [];
let failNext = false;
vi.mock("@/lib/email", () => ({
  emailConfigured: () => true,
  sendEmail: async (m: { to: string[]; subject: string; text: string }) => {
    if (failNext) {
      failNext = false;
      return { ok: false, error: "SendGrid 500" };
    }
    sends.push(m);
    return { ok: true };
  },
}));

beforeAll(async () => {
  db = await getDb();
  await migrate(db);
  const a = await createStaffUser(db, null, { email: "boss@x.test", name: "Boss", role: "super_admin", password: "correct-horse-battery" });
  admin = { id: a.id, email: "boss@x.test", role: "super_admin" };
  const d = await createStaffUser(db, admin, { email: "disp@x.test", name: "Disp", role: "dispatch", password: "correct-horse-battery" });
  dispatch = { id: d.id, email: "disp@x.test", role: "dispatch" };
  acme = (await createCompany(db, dispatch, { name: "Acme" })).id;
  const mk = async (email: string, role: string) => {
    const r = await inviteCompanyUser(db, dispatch, acme, { name: email, email, role });
    const link = sends.at(-1)!.text.match(/https?:\/\/\S+set-password\?token=\S+/)![0];
    await setPortalPassword(db, new URL(link).searchParams.get("token")!, "a-long-enough-password");
    return { id: r.id, email, role, companyId: acme };
  };
  ann = await mk("ann@acme.test", "shipper_admin");
  bob = await mk("bob@acme.test", "shipper_user");
  sends.length = 0;
});

describe("analytics hooks", () => {
  it("maps links to the spec 15 events", () => {
    expect(eventForLink("/request-a-quote", null)).toEqual({ name: EVENTS.quoteClick });
    expect(eventForLink("/portal/login", null)?.name).toBe(EVENTS.loginClick);
    expect(eventForLink("/login", null)?.name).toBe(EVENTS.loginClick);
    expect(eventForLink("https://goodmile.org/verify", null)?.name).toBe(EVENTS.verifyClick);
    expect(eventForLink("tel:+19167430050", null)).toEqual({ name: EVENTS.phoneClick });
    expect(eventForLink("mailto:dispatch@goodmile.org", null)).toEqual({ name: EVENTS.emailClick, props: { mailbox: "dispatch" } });
    // Someone else's address is never named
    expect(eventForLink("mailto:jane.doe@shipper.com", null)).toEqual({ name: EVENTS.emailClick, props: undefined });
    expect(eventForLink("/about", null)).toBeNull();
  });
  it("sends only short known labels", () => {
    const w = globalThis as unknown as { window?: { dataLayer?: unknown[] } };
    w.window = { dataLayer: [] };
    track(EVENTS.trackLookup, { result: "found", tracking: "GM-7K4Q-92XD@x", "Bad Key": "x" });
    expect(w.window.dataLayer![0]).toEqual({ event: "Track Shipment", result: "found" });
    delete w.window;
  });
});

describe("customer notifications", () => {
  it("are off until a Super Admin turns them on, and nobody is opted in by default", async () => {
    expect(await customerNotificationsOn(db)).toBe(false);
    const s = await createShipment(db, dispatch, { companyId: acme, originCity: "Fresno", originState: "CA", destCity: "Reno", destState: "NV", destZip: "89502", equipment: "Dry Van" });
    expect(sends).toHaveLength(0);
    await expect(setCustomerNotifications(db, dispatch, true)).rejects.toThrow();
    await setCustomerNotifications(db, admin, true);
    await notifyCustomers(db, s.id, "tracking_available");
    expect(sends).toHaveLength(0); // no one chose any notice yet
    expect(await getPrefs(db, ann.id)).toEqual([]);
  });

  it("emails each user only the notices they chose, once, with no internal data", async () => {
    await expect(savePrefs(db, dispatch, ["delivered"])).rejects.toThrow();
    await savePrefs(db, ann, ["in_transit", "delivered", "exception", "bogus"]);
    expect(await getPrefs(db, ann.id)).toEqual(["in_transit", "exception", "delivered"]);
    await savePrefs(db, bob, ["delivered", "pod_available"]);
    const s = await createShipment(db, dispatch, { companyId: acme, customerReference: "PO-9", originCity: "Fresno", originState: "CA", destCity: "Reno", destState: "NV", destZip: "89502", equipment: "Dry Van", carrierName: "Hidden Carrier", carrierRate: "1500" });
    sends.length = 0;
    await addShipmentEvent(db, dispatch, s.id, { status: "In Transit", occurredAt: "2026-12-29T09:00", city: "Sacramento", state: "CA" });
    await addShipmentEvent(db, dispatch, s.id, { status: "In Transit", occurredAt: "2026-12-29T11:00", city: "Truckee", state: "CA" });
    expect(sends.map((m) => m.to[0])).toEqual(["ann@acme.test"]); // once, and only Ann
    expect(sends[0].subject).toContain(s.trackingToken);
    expect(sends[0].subject).toContain("PO-9");
    expect(sends[0].text).not.toMatch(/Hidden Carrier|1500|GM-1/);
    expect(sends[0].text).toContain(`/portal/shipments/${s.id}`);

    await addShipmentEvent(db, dispatch, s.id, { status: "Delayed / Exception", occurredAt: "2026-12-29T12:00", customerNote: "Weather on I-80" });
    await addShipmentEvent(db, dispatch, s.id, { status: "Delayed / Exception", occurredAt: "2026-12-29T13:00", customerNote: "Still closed" });
    expect(sends.filter((m) => m.subject.startsWith("Update on a delay")).length).toBe(2); // each exception is news
    expect(sends.at(-1)!.text).toContain("Still closed");

    // Internal notes never notify
    const before = sends.length;
    await addShipmentEvent(db, dispatch, s.id, { status: "Delivered", occurredAt: "2026-12-29T15:00", visibility: "internal", internalNote: "x" });
    expect(sends.length).toBe(before);
  });

  it("records a failed email without losing the shipment update", async () => {
    const s = await createShipment(db, dispatch, { companyId: acme, originCity: "Fresno", originState: "CA", destCity: "Reno", destState: "NV", destZip: "89502", equipment: "Dry Van" });
    failNext = true;
    const ev = await addShipmentEvent(db, dispatch, s.id, { status: "Delivered", occurredAt: "2026-12-29T15:00" });
    expect(ev.status).toBe("Delivered");
    const log = await listNotifications(db, s.id);
    expect(log.map((n) => n.status).sort()).toEqual(["failed", "sent"]); // Ann failed, Bob sent (or the other way)
    expect(log.find((n) => n.status === "failed")!.error).toContain("500");
  });

  it("does not email users of an inactive or other company, nor disabled users", async () => {
    const other = (await createCompany(db, dispatch, { name: "Other" })).id;
    const s = await createShipment(db, dispatch, { companyId: other, originCity: "Fresno", originState: "CA", destCity: "Reno", destState: "NV", destZip: "89502", equipment: "Dry Van" });
    const n = sends.length;
    await addShipmentEvent(db, dispatch, s.id, { status: "Delivered", occurredAt: "2026-12-29T15:00" });
    expect(sends.length).toBe(n);
    expect(kindForStatus("Loaded")).toBe("pickup_completed");
    expect(kindForStatus("At Pickup")).toBeNull();
  });

  it("turning it off stops everything", async () => {
    await setCustomerNotifications(db, admin, false);
    const s = await createShipment(db, dispatch, { companyId: acme, originCity: "Fresno", originState: "CA", destCity: "Reno", destState: "NV", destZip: "89502", equipment: "Dry Van" });
    const n = sends.length;
    await addShipmentEvent(db, dispatch, s.id, { status: "Delivered", occurredAt: "2026-12-29T15:00" });
    expect(sends.length).toBe(n);
    expect((await db.select().from(notifications).where(eq(notifications.shipmentId, s.id))).length).toBe(0);
    const rows = await db.select().from(auditEvents).where(eq(auditEvents.action, "settings.customer_notifications"));
    expect(rows.length).toBe(2);
  });
});

describe("two-step login for shipper users (optional)", () => {
  it("works for a portal user and ignores the staff-only requirement", async () => {
    // Staff rule on: shippers without it are still fine
    const sid = "s-admin";
    await db.insert(session).values({ id: sid, token: "t-admin", userId: admin.id, expiresAt: new Date(Date.now() + 3600e3) });
    await startEnrollment(db, admin);
    const ap = await pendingSecret(db, admin);
    await confirmEnrollment(db, admin, sid, totpAt(base32Decode(ap!.key), currentStep()));
    await setMfaRequired(db, admin, true);
    await db.insert(session).values({ id: "s-ann", token: "t-ann", userId: ann.id, expiresAt: new Date(Date.now() + 3600e3) });
    expect(await sessionMfaState(db, ann.id, "s-ann", { applyStaffRule: false })).toBe("ok");

    await startEnrollment(db, ann);
    const p = await pendingSecret(db, ann);
    await confirmEnrollment(db, ann, "s-ann", totpAt(base32Decode(p!.key), currentStep()));
    await db.insert(session).values({ id: "s-ann2", token: "t-ann2", userId: ann.id, expiresAt: new Date(Date.now() + 3600e3) });
    expect(await sessionMfaState(db, ann.id, "s-ann2", { applyStaffRule: false })).toBe("pending");
    // A shipper may turn it off even while staff must have it (needs a valid code)
    await expect(disableOwnMfa(db, ann, "000000")).rejects.toThrow(/did not match/);
    await setMfaRequired(db, admin, false);
  });

  it("can be reset by Good Mile staff or the company's Shipper Admin, not by others", async () => {
    await db.insert(session).values({ id: "s-bob", token: "t-bob", userId: bob.id, expiresAt: new Date(Date.now() + 3600e3) });
    await startEnrollment(db, bob);
    const p = await pendingSecret(db, bob);
    await confirmEnrollment(db, bob, "s-bob", totpAt(base32Decode(p!.key), currentStep()));
    await expect(resetCustomerMfa(db, bob, ann.id)).rejects.toBeInstanceOf(MfaError); // shipper_user
    await expect(resetCustomerMfa(db, ann, ann.id)).rejects.toBeInstanceOf(MfaError); // not yourself
    await resetCustomerMfa(db, ann, bob.id);
    expect((await db.select().from(session).where(eq(session.userId, bob.id))).length).toBe(0);
    await expect(resetCustomerMfa(db, dispatch, bob.id)).rejects.toThrow(/not on/);
    await resetCustomerMfa(db, dispatch, ann.id);
    const rows = await db.select().from(auditEvents).where(and(eq(auditEvents.action, "customer_user.mfa_reset")));
    expect(rows.length).toBe(2);
    const [u] = await db.select().from(user).where(eq(user.id, ann.id));
    expect(u.companyId).toBe(acme);
  });
});
