import { and, desc, eq, inArray } from "drizzle-orm";
import { writeAudit, type Actor } from "@/lib/audit";
import { appSettings, companies, notifications, NOTIFY_KINDS, shipments, user, type DB, type NotifyKind } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { can } from "@/lib/permissions";
import { siteUrls } from "@/lib/urls";

/*
 * Customer email notifications (spec 11, "Phase 1 optional customer notifications").
 * - Off until a Super Admin turns them on in Settings.
 * - Each portal user chooses which notices they want on their Account page (none by default).
 * - Sent only to active users of the shipment's own company.
 * - Every attempt is written to the notifications outbox. A failed email is recorded and
 *   never stops or undoes the shipment update (spec 14: operational data is not lost).
 * - The email holds the tracking number, status and cities only: no rates, carrier or contacts.
 */

export const NOTIFY_LABELS: Record<NotifyKind, string> = {
  tracking_available: "Load created / tracking available",
  pickup_completed: "Pickup completed",
  in_transit: "In transit",
  exception: "Delay or exception",
  delivered: "Delivered",
  pod_available: "POD available",
};

const SHIPPER = ["shipper_admin", "shipper_user"];

export async function customerNotificationsOn(db: DB) {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, "customer_notifications")).limit(1);
  return row?.value === "1";
}

export async function setCustomerNotifications(db: DB, actor: Actor, on: boolean, ip?: string | null) {
  if (!can(actor.role, "settings.manage")) throw new Error("Only a Super Admin can change this.");
  const before = await customerNotificationsOn(db);
  if (before === on) return;
  await db
    .insert(appSettings)
    .values({ key: "customer_notifications", value: on ? "1" : "0" })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: on ? "1" : "0" } });
  await writeAudit(db, { actor, action: "settings.customer_notifications", entityType: "settings", entityId: "customer_notifications", before: { on: before }, after: { on }, ipAddress: ip });
}

export function cleanPrefs(input: string[]): NotifyKind[] {
  return NOTIFY_KINDS.filter((k) => input.includes(k));
}

export async function getPrefs(db: DB, userId: string): Promise<NotifyKind[]> {
  const [u] = await db.select({ p: user.notifyPrefs }).from(user).where(eq(user.id, userId)).limit(1);
  return cleanPrefs(u?.p ?? []);
}

export async function savePrefs(db: DB, actor: Actor & { companyId?: string | null }, kinds: string[]) {
  if (!SHIPPER.includes(actor.role)) throw new Error("Only shipper portal users have email notifications.");
  const prefs = cleanPrefs(kinds);
  await db.update(user).set({ notifyPrefs: prefs, updatedAt: new Date() }).where(eq(user.id, actor.id));
  await writeAudit(db, { actor, action: "customer_user.notify_prefs", entityType: "user", entityId: actor.id, after: { prefs } });
  return prefs;
}

/** Maps a customer-visible status update to a notice. */
export function kindForStatus(status: string): NotifyKind | null {
  if (status === "Loaded") return "pickup_completed";
  if (status === "In Transit") return "in_transit";
  if (status === "Delayed / Exception") return "exception";
  if (status === "Delivered") return "delivered";
  return null;
}

function message(kind: NotifyKind, s: { trackingToken: string; customerReference: string | null; status: string; originCity: string; originState: string; destCity: string; destState: string; customerNote: string | null }, link: string) {
  const ref = s.customerReference ? ` (your ref ${s.customerReference})` : "";
  const lane = `${s.originCity}, ${s.originState} to ${s.destCity}, ${s.destState}`;
  const head: Record<NotifyKind, string> = {
    tracking_available: "Your load is booked and tracking is available",
    pickup_completed: "Pickup completed",
    in_transit: "Your load is in transit",
    exception: "Update on a delay or exception",
    delivered: "Your load was delivered",
    pod_available: "Proof of delivery (POD) is available",
  };
  return {
    subject: `${head[kind]}: ${s.trackingToken}${ref}`,
    text: [
      `${head[kind]}.`,
      "",
      `Tracking number: ${s.trackingToken}${ref}`,
      `Lane: ${lane}`,
      `Status: ${s.status}`,
      kind === "exception" && s.customerNote ? `Note from Good Mile: ${s.customerNote}` : "",
      "",
      `See the details${kind === "pod_available" ? " and download the POD" : ""} in the shipper portal:`,
      link,
      "",
      "You get this email because you turned on these notices in the Good Mile shipper portal (Account). You can turn them off there.",
      "Good Mile Inc. · (916) 743-0050",
    ]
      .filter((l, i, a) => l !== "" || a[i - 1] !== "")
      .join("\n"),
  };
}

/**
 * Sends one kind of notice for one shipment to the users who asked for it.
 * `once` (default true) means each user gets this kind for this load only once; exceptions pass
 * a unique key per event so each new exception is announced. Never throws.
 */
export async function notifyCustomers(db: DB, shipmentId: string, kind: NotifyKind, opts: { uniqueKey?: string } = {}) {
  try {
    if (!(await customerNotificationsOn(db))) return { sent: 0, failed: 0, skipped: "off" as const };
    const [s] = await db.select().from(shipments).where(eq(shipments.id, shipmentId)).limit(1);
    if (!s?.companyId) return { sent: 0, failed: 0, skipped: "no_customer" as const };
    const [c] = await db.select({ status: companies.status }).from(companies).where(eq(companies.id, s.companyId)).limit(1);
    if (!c || c.status !== "active") return { sent: 0, failed: 0, skipped: "inactive" as const };
    const people = (
      await db
        .select({ id: user.id, email: user.email, prefs: user.notifyPrefs })
        .from(user)
        .where(and(eq(user.companyId, s.companyId), eq(user.status, "active"), inArray(user.role, SHIPPER)))
    ).filter((u) => (u.prefs ?? []).includes(kind));
    const link = `${siteUrls().base}/portal/shipments/${s.id}`;
    const msg = message(kind, s, link);
    let sent = 0;
    let failed = 0;
    for (const u of people) {
      const dedupeKey = `${u.id}:${s.id}:${kind}${opts.uniqueKey ? `:${opts.uniqueKey}` : ""}`;
      const claimed = await db.insert(notifications).values({ userId: u.id, shipmentId: s.id, kind, email: u.email, dedupeKey }).onConflictDoNothing().returning({ id: notifications.id });
      if (claimed.length === 0) continue; // already sent before
      const r = await sendEmail({ to: [u.email], subject: msg.subject, text: msg.text });
      await db
        .update(notifications)
        .set(r.ok ? { status: "sent", sentAt: new Date() } : { status: "failed", error: r.error.slice(0, 500) })
        .where(eq(notifications.id, claimed[0].id));
      if (r.ok) sent++;
      else failed++;
    }
    return { sent, failed, skipped: null };
  } catch (e) {
    console.error("Customer notification failed:", e);
    return { sent: 0, failed: 0, skipped: "error" as const };
  }
}

/** For the admin shipment page: the notices sent for a load. */
export async function listNotifications(db: DB, shipmentId: string) {
  return db
    .select({ id: notifications.id, kind: notifications.kind, email: notifications.email, status: notifications.status, error: notifications.error, createdAt: notifications.createdAt })
    .from(notifications)
    .where(eq(notifications.shipmentId, shipmentId))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
}
