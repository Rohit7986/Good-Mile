import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { auditEvents, getDb } from "@/lib/db";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Audit log" };

const LABELS: Record<string, string> = {
  "shipment.create": "Created shipment",
  "shipment.update": "Edited shipment",
  "shipment.event": "Posted tracking update",
  "shipment.note": "Added internal note",
  "company.create": "Added customer",
  "company.update": "Edited customer",
  "user.create": "Created user",
  "auth.login": "Signed in",
  "auth.logout": "Signed out",
  "auth.login_failed": "Failed sign-in",
  "quote.submit": "Quote request received",
  "quote.update": "Updated quote request",
  "quote.convert": "Converted quote to shipment",
  "carrier.submit": "Carrier inquiry received",
  "carrier.update": "Updated carrier inquiry",
  "message.submit": "Message received",
  "message.update": "Updated message",
};

function summary(before: unknown, after: unknown) {
  if (!after || typeof after !== "object") return "";
  const a = after as Record<string, unknown>;
  const b = (before ?? {}) as Record<string, unknown>;
  const keys = Object.keys(a).filter((k) => !["id", "createdAt", "updatedAt", "eventId", "trackingToken", "createdBy"].includes(k) && a[k] !== null);
  if (keys.length > 6) return `${keys.length} fields`;
  return keys.map((k) => (k in b ? `${k}: ${String(b[k] ?? "empty")} → ${String(a[k])}` : `${k}: ${String(a[k])}`)).join("; ");
}

export default async function AuditPage() {
  await requireStaff("audit.read");
  const rows = await (await getDb()).select().from(auditEvents).orderBy(desc(auditEvents.createdAt)).limit(200);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Audit log</h1>
          <p className="sub">Every important change, who made it and when. Entries cannot be edited or deleted. Latest 200.</p>
        </div>
      </div>
      <div className="adm-panel" style={{ padding: 0 }}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>Action</th>
                <th>Record</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="muted" style={{ whiteSpace: "nowrap" }}>{formatDateTime(r.createdAt)}</td>
                  <td>{r.actorEmail ?? <span className="muted">System</span>}</td>
                  <td>{LABELS[r.action] ?? r.action}</td>
                  <td>
                    {r.entityType === "shipment" && r.entityId ? <Link href={`/admin/shipments/${r.entityId}`}>Shipment</Link> : r.entityType === "company" && r.entityId ? <Link href={`/admin/customers/${r.entityId}`}>Customer</Link> : r.entityType === "quote" && r.entityId ? <Link href={`/admin/quotes/${r.entityId}`}>Quote</Link> : r.entityType === "carrier_inquiry" && r.entityId ? <Link href={`/admin/carrier-inquiries/${r.entityId}`}>Carrier inquiry</Link> : r.entityType === "message" && r.entityId ? <Link href={`/admin/messages/${r.entityId}`}>Message</Link> : r.entityType}
                  </td>
                  <td className="muted" style={{ fontSize: 13, maxWidth: 420 }}>{summary(r.before, r.after)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
