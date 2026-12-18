import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { auditEvents, carrierInquiries, contactMessages, getDb, quoteRequests, shipments, type DB } from "@/lib/db";
import { migrate } from "@/lib/db/migrate";
import type { Actor } from "@/lib/audit";
import { createCompany } from "@/lib/companies";
import {
  convertQuoteToShipment,
  leadCounts,
  listQuotes,
  submitCarrier,
  submitContact,
  submitQuote,
  updateCarrierInquiry,
  updateQuote,
} from "@/lib/leads";
import { verifyRecaptcha } from "@/lib/recaptcha";
import { PermissionError, ValidationError } from "@/lib/shipments";
import { createStaffUser } from "@/lib/users";

let db: DB;
let dispatch: Actor;
const readOnly: Actor = { id: "", email: "ro2@goodmile.test", role: "read_only" };
const meta = { recaptchaScore: 0.9 };

const quote = {
  company: "Valley Foods",
  contact: "Ana Ruiz",
  email: "Ana@ValleyFoods.example",
  phone: "(559) 555-0100",
  "pu-city": "Fresno",
  "pu-state": "CA",
  "pu-zip": "93725",
  "pu-date": "2027-01-10",
  "pu-time": "0800 appt",
  "del-city": "Portland",
  "del-state": "OR",
  "del-zip": "97218",
  "del-date": "2027-01-11",
  equipment: "Refrigerated",
  "load-type": "Full Truckload",
  commodity: "Grapes",
  weight: "41,000",
  pallets: "22",
  "set-temp": "34",
  "temp-unit": "F",
  "temp-type": "Produce",
  "reefer-mode": "Continuous",
  instructions: "Pulp each pallet",
};

beforeAll(async () => {
  db = await getDb();
  await migrate(db);
  const u = await createStaffUser(db, null, { email: "dispatch2@goodmile.test", name: "Dispatch", role: "dispatch", password: "correct-horse-battery" });
  dispatch = { id: u.id, email: u.email, role: "dispatch" };
  const r = await createStaffUser(db, null, { email: readOnly.email, name: "RO", role: "read_only", password: "correct-horse-battery" });
  readOnly.id = r.id;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("website forms", () => {
  it("saves a quote even when email is not set up, and records why", async () => {
    vi.stubEnv("SENDGRID_API_KEY", "");
    const row = await submitQuote(db, quote, meta);
    const [saved] = await db.select().from(quoteRequests).where(eq(quoteRequests.id, row.id));
    expect(saved.email).toBe("ana@valleyfoods.example");
    expect(saved.status).toBe("New");
    expect(saved.notifiedAt).toBeNull();
    expect(saved.notifyError).toMatch(/not set up/);
    expect(saved.details).toMatchObject({ weightLbs: 41000, reefer: { temperature: 34, unit: "F" } });
  });

  it("sends the staff email through SendGrid with reply-to the customer", async () => {
    vi.stubEnv("SENDGRID_API_KEY", "test-key");
    const calls: { url: string; body: Record<string, unknown> }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response(null, { status: 202 });
    });
    const row = await submitQuote(db, quote, meta);
    expect(calls[0].url).toBe("https://api.sendgrid.com/v3/mail/send");
    const body = calls[0].body as { personalizations: { to: { email: string }[] }[]; reply_to: { email: string }; subject: string };
    expect(body.personalizations[0].to.map((t) => t.email)).toEqual(["dispatch@goodmile.org", "info@goodmile.org"]);
    expect(body.reply_to.email).toBe("ana@valleyfoods.example");
    expect(body.subject).toContain("Fresno, CA to Portland, OR");
    const [saved] = await db.select().from(quoteRequests).where(eq(quoteRequests.id, row.id));
    expect(saved.notifiedAt).not.toBeNull();
  });

  it("keeps the record when SendGrid fails", async () => {
    vi.stubEnv("SENDGRID_API_KEY", "test-key");
    vi.stubGlobal("fetch", async () => new Response("bad sender", { status: 403 }));
    const row = await submitContact(db, { name: "Joe", "m-email": "joe@example.com", department: "Accounting", message: "Invoice question" }, meta);
    const [saved] = await db.select().from(contactMessages).where(eq(contactMessages.id, row.id));
    expect(saved.message).toBe("Invoice question");
    expect(saved.notifyError).toContain("403");
  });

  it("routes contact messages by department", async () => {
    vi.stubEnv("SENDGRID_API_KEY", "test-key");
    const to: string[][] = [];
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      to.push(JSON.parse(String(init.body)).personalizations[0].to.map((t: { email: string }) => t.email));
      return new Response(null, { status: 202 });
    });
    await submitContact(db, { name: "A", "m-email": "a@example.com", department: "Accounting", message: "x" }, meta);
    await submitContact(db, { name: "B", "m-email": "b@example.com", department: "General", message: "y" }, meta);
    expect(to).toEqual([["accounting@goodmile.org"], ["info@goodmile.org"]]);
  });

  it("rejects bad input with field messages", async () => {
    await expect(submitQuote(db, { ...quote, email: "nope", "pu-zip": "123", "set-temp": "" }, meta)).rejects.toMatchObject({
      fieldErrors: { email: expect.any(String), "pu-zip": expect.any(String), "set-temp": expect.any(String) },
    });
    await expect(submitContact(db, { name: "A", "m-email": "a@example.com", department: "Hacking", message: "x" }, meta)).rejects.toBeInstanceOf(ValidationError);
    await expect(submitCarrier(db, { "legal-name": "X", mc: "abc", usdot: "1", "c-contact": "Y", "c-email": "y@x.com", "c-phone": "555", "c-equipment": "Van", areas: "CA" }, meta)).rejects.toMatchObject({
      fieldErrors: { mc: expect.any(String), usdot: expect.any(String), "c-phone": expect.any(String) },
    });
  });

  it("saves carrier inquiries with a clean MC number", async () => {
    vi.stubEnv("SENDGRID_API_KEY", "");
    const row = await submitCarrier(db, { "legal-name": "Road Co LLC", mc: "MC-123456", usdot: "7654321", "c-contact": "Sam", "c-email": "sam@road.example", "c-phone": "(916) 555-0101", "c-equipment": "53 ft reefer", areas: "CA, OR, WA" }, meta);
    const [saved] = await db.select().from(carrierInquiries).where(eq(carrierInquiries.id, row.id));
    expect(saved.mc).toBe("123456");
  });
});

describe("admin queues", () => {
  it("counts new items and respects roles", async () => {
    const c = await leadCounts(db, readOnly);
    expect(c.quotes).toBeGreaterThan(0);
    const row = (await listQuotes(db, readOnly))[0];
    await expect(updateQuote(db, readOnly, row.id, { status: "Reviewing" })).rejects.toBeInstanceOf(PermissionError);
    await updateQuote(db, dispatch, row.id, { status: "Quoted", quotedAmount: "$3,250.00", assignedTo: dispatch.id, internalNotes: "Called back" });
    const audit = await db.select().from(auditEvents).where(eq(auditEvents.entityId, row.id));
    const upd = audit.find((a) => a.action === "quote.update")!;
    expect(upd.after).toMatchObject({ status: "Quoted", quotedAmount: 3250 });
    await expect(updateQuote(db, dispatch, row.id, { status: "Quoted", assignedTo: "not-a-user" })).rejects.toBeInstanceOf(ValidationError);
  });

  it("turns a won quote into a shipment without retyping", async () => {
    vi.stubEnv("SENDGRID_API_KEY", "");
    const q = await submitQuote(db, quote, meta);
    await updateQuote(db, dispatch, q.id, { status: "Quoted", quotedAmount: "3100" });
    const company = await createCompany(db, dispatch, { name: "Valley Foods" });
    const s = await convertQuoteToShipment(db, dispatch, q.id, company.id);
    const [row] = await db.select().from(shipments).where(eq(shipments.id, s.id));
    expect(row).toMatchObject({ companyId: company.id, originCity: "Fresno", originZip: "93725", destCity: "Portland", destZip: "97218", equipment: "Refrigerated", temperature: 34, weightLbs: 41000, pallets: 22, customerRate: 3100, pickupReference: "0800 appt" });
    expect(row.handlingNotes).toContain("Pulp each pallet");
    const [after] = await db.select().from(quoteRequests).where(eq(quoteRequests.id, q.id));
    expect(after).toMatchObject({ status: "Won", shipmentId: s.id });
    await expect(convertQuoteToShipment(db, dispatch, q.id, null)).rejects.toBeInstanceOf(ValidationError);
  });

  it("updates carrier inquiries with an audit entry", async () => {
    vi.stubEnv("SENDGRID_API_KEY", "");
    const c = await submitCarrier(db, { "legal-name": "Hwy Inc", mc: "222333", usdot: "1234567", "c-contact": "Lee", "c-email": "lee@hwy.example", "c-phone": "916-555-0102", "c-equipment": "Dry van", areas: "West" }, meta);
    await updateCarrierInquiry(db, dispatch, c.id, { status: "Approved", internalNotes: "Authority and COI checked" });
    const audit = await db.select().from(auditEvents).where(eq(auditEvents.entityId, c.id));
    expect(audit.map((a) => a.action)).toEqual(["carrier.submit", "carrier.update"]);
  });
});

describe("reCAPTCHA", () => {
  const ok = (body: object) => async () => new Response(JSON.stringify(body), { status: 200 });

  it("is skipped until keys are set", async () => {
    vi.stubEnv("RECAPTCHA_API_KEY", "");
    expect(await verifyRecaptcha("", "quote")).toMatchObject({ ok: true, skipped: true });
  });

  it("accepts a good token and rejects bad ones", async () => {
    vi.stubEnv("RECAPTCHA_API_KEY", "k");
    vi.stubEnv("RECAPTCHA_PROJECT_ID", "good-mile-test");
    expect(await verifyRecaptcha("", "quote")).toMatchObject({ ok: false, reason: "missing token" });
    vi.stubGlobal("fetch", ok({ tokenProperties: { valid: true, action: "quote" }, riskAnalysis: { score: 0.9 } }));
    expect(await verifyRecaptcha("t", "quote")).toMatchObject({ ok: true, score: 0.9, skipped: false });
    vi.stubGlobal("fetch", ok({ tokenProperties: { valid: true, action: "quote" }, riskAnalysis: { score: 0.1 } }));
    expect(await verifyRecaptcha("t", "quote")).toMatchObject({ ok: false, reason: "low score" });
    vi.stubGlobal("fetch", ok({ tokenProperties: { valid: true, action: "contact" }, riskAnalysis: { score: 0.9 } }));
    expect(await verifyRecaptcha("t", "quote")).toMatchObject({ ok: false, reason: "action mismatch" });
    vi.stubGlobal("fetch", ok({ tokenProperties: { valid: false, invalidReason: "EXPIRED" } }));
    expect(await verifyRecaptcha("t", "quote")).toMatchObject({ ok: false });
  });

  it("lets people through (logged) if Google is unreachable, so leads are not lost", async () => {
    vi.stubEnv("RECAPTCHA_API_KEY", "k");
    vi.stubEnv("RECAPTCHA_PROJECT_ID", "good-mile-test");
    vi.stubGlobal("fetch", async () => {
      throw new Error("network down");
    });
    expect(await verifyRecaptcha("t", "quote")).toMatchObject({ ok: true, skipped: true });
  });
});
