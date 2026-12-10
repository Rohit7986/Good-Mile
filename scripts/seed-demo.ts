import { getDb, user } from "@/lib/db";
import { migrate } from "@/lib/db/migrate";
import { createCompany } from "@/lib/companies";
import { addShipmentEvent, createShipment } from "@/lib/shipments";
import { createStaffUser } from "@/lib/users";
import { toLocalInput } from "@/lib/time";
import { eq } from "drizzle-orm";

/*
 * DEMO DATA for local development and staging only (spec section 20).
 * Every company is named "DEMO ..." so it can never be mistaken for real data.
 */

const DEMO_ADMIN = { email: "demo.admin@goodmile.test", name: "Demo Admin", password: "demo-password-123" };

(async () => {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "1") {
    throw new Error("Refusing to seed demo data in production.");
  }
  const db = await getDb();
  await migrate(db);

  const [existing] = await db.select().from(user).where(eq(user.email, DEMO_ADMIN.email)).limit(1);
  const admin = existing ?? (await createStaffUser(db, null, { ...DEMO_ADMIN, role: "super_admin" }));
  const actor = { id: admin.id, email: admin.email, role: "super_admin" };

  const fresh = await createCompany(db, actor, { name: "DEMO Valley Fresh Produce", city: "Fresno", state: "CA", status: "active" });
  const pack = await createCompany(db, actor, { name: "DEMO Sierra Packaging", city: "Sacramento", state: "CA", status: "active" });

  const hours = (h: number) => toLocalInput(new Date(Date.now() + h * 3600 * 1000));

  const s1 = await createShipment(db, actor, {
    companyId: fresh.id,
    customerReference: "PO-44817",
    originFacility: "Valley Fresh DC",
    originCity: "Fresno",
    originState: "CA",
    originZip: "93725",
    pickupStart: hours(-30),
    destFacility: "Northwest Grocers DC",
    destCity: "Portland",
    destState: "OR",
    destZip: "97218",
    deliveryStart: hours(14),
    equipment: "Refrigerated",
    commodity: "Fresh produce (grapes)",
    weightLbs: "41500",
    pallets: "22",
    temperature: "34",
    temperatureUnit: "F",
    carrierName: "DEMO Carrier LLC",
    carrierMc: "MC-000000",
    driverName: "Demo Driver",
    driverPhone: "(555) 010-0000",
    carrierRate: "2650",
    customerRate: "3100",
  });
  await addShipmentEvent(db, actor, s1.id, { status: "At Pickup", occurredAt: hours(-30), city: "Fresno", state: "CA", visibility: "customer" });
  await addShipmentEvent(db, actor, s1.id, { status: "Loaded", occurredAt: hours(-27), city: "Fresno", state: "CA", lat: "36.73", lng: "-119.78", customerNote: "Loaded at 34 F", visibility: "customer" });
  await addShipmentEvent(db, actor, s1.id, { status: "In Transit", occurredAt: hours(-3), city: "Redding", state: "CA", lat: "40.586", lng: "-122.391", eta: hours(14), visibility: "customer" });
  await addShipmentEvent(db, actor, s1.id, { status: "In Transit", occurredAt: hours(-2), internalNote: "Driver called, reefer running at 34 F", visibility: "internal" });

  const s2 = await createShipment(db, actor, {
    companyId: pack.id,
    customerReference: "SO-2291",
    originCity: "Sacramento",
    originState: "CA",
    originZip: "95815",
    pickupStart: hours(20),
    destCity: "Reno",
    destState: "NV",
    destZip: "89502",
    deliveryStart: hours(30),
    equipment: "Dry Van",
    commodity: "Corrugated boxes",
    weightLbs: "18000",
    pallets: "16",
    carrierRate: "780",
    customerRate: "950",
  });

  const s3 = await createShipment(db, actor, {
    companyId: fresh.id,
    customerReference: "PO-44790",
    originCity: "Salinas",
    originState: "CA",
    originZip: "93901",
    destCity: "Phoenix",
    destState: "AZ",
    destZip: "85043",
    deliveryStart: hours(6),
    equipment: "Refrigerated",
    commodity: "Lettuce",
    temperature: "33",
    temperatureUnit: "F",
  });
  await addShipmentEvent(db, actor, s3.id, { status: "In Transit", occurredAt: hours(-10), city: "Bakersfield", state: "CA", lat: "35.37", lng: "-119.02", eta: hours(8), visibility: "customer" });
  await addShipmentEvent(db, actor, s3.id, { status: "Delayed / Exception", occurredAt: hours(-1), city: "Blythe", state: "CA", lat: "33.61", lng: "-114.6", eta: hours(10), customerNote: "Traffic closure on I-10. New ETA shown below.", visibility: "customer" });

  console.log("Demo data ready (all names start with DEMO).");
  console.log(`Admin login: ${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}`);
  for (const s of [s1, s2, s3]) console.log(`Track: ${s.trackingToken}  ZIP ${s.destZip}  (${s.loadNumber})`);
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
