import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DocumentsPanel from "@/components/admin/DocumentsPanel";
import EventForm from "@/components/admin/EventForm";
import StatusBadge from "@/components/admin/StatusBadge";
import { addEventAction } from "@/app/admin/actions";
import { getDb } from "@/lib/db";
import { can } from "@/lib/permissions";
import { getShipmentForStaff } from "@/lib/shipments";
import { listNotifications, NOTIFY_LABELS } from "@/lib/notifications";
import type { NotifyKind } from "@/lib/db";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime, toLocalInput } from "@/lib/time";

export const metadata: Metadata = { title: "Shipment" };

const money = (n: number | null) => (n == null ? "" : n.toLocaleString("en-US", { style: "currency", currency: "USD" }));

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  if (v === null || v === undefined || v === "") return null;
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  );
}

function windowText(a: Date | null, b: Date | null) {
  if (!a) return "";
  return b ? `${formatDateTime(a)} to ${formatDateTime(b)}` : formatDateTime(a);
}

export default async function ShipmentPage({ params, searchParams }: PageProps<"/admin/shipments/[id]">) {
  const staff = await requireStaff("shipments.read");
  const { id } = await params;
  const sp = await searchParams;
  const data = await getShipmentForStaff(await getDb(), staff, id);
  if (!data) notFound();
  const { shipment: s, customer, margin, showRates, events } = data;
  const canWrite = can(staff.role, "shipments.write");
  const notices = s.companyId ? await listNotifications(await getDb(), s.id) : [];

  return (
    <>
      {sp.created && <div className="alert alert-ok" style={{ marginBottom: 16 }}>Shipment created. Give the customer the tracking number and destination ZIP below.</div>}
      {sp.saved && <div className="alert alert-ok" style={{ marginBottom: 16 }}>Changes saved.</div>}
      <div className="adm-head">
        <div>
          <p className="sub" style={{ marginTop: 0 }}>
            <Link href="/admin/shipments">Shipments</Link>
          </p>
          <h1 style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            {s.loadNumber} <StatusBadge status={s.status} />
          </h1>
          <p className="sub">
            {s.originCity}, {s.originState} to {s.destCity}, {s.destState}
            {customer ? ` · ${customer}` : ""}
          </p>
        </div>
        {canWrite && (
          <Link className="btn btn-outline" href={`/admin/shipments/${s.id}/edit`}>
            Edit details
          </Link>
        )}
      </div>

      <div className="adm-grid">
        <div>
          {canWrite && (
            <div className="adm-panel">
              <h2>Post an update</h2>
              <EventForm action={addEventAction.bind(null, s.id)} currentStatus={s.status} now={toLocalInput(new Date())} />
            </div>
          )}
          {can(staff.role, "documents.read") && (
            <DocumentsPanel shipmentId={s.id} staff={staff} error={typeof sp.docError === "string" ? sp.docError : undefined} deleted={!!sp.docDeleted} />
          )}
          <div className="adm-panel">
            <h2>Timeline</h2>
            <ol className="adm-timeline">
              {events.map((e) => (
                <li key={e.id} className={e.visibility === "internal" ? "internal" : ""}>
                  <div className="t-head">
                    {e.visibility === "internal" ? <span className="adm-badge internal">Internal note</span> : <StatusBadge status={e.status} />}
                    {e.city && (
                      <span>
                        {e.city}, {e.state}
                      </span>
                    )}
                  </div>
                  <div className="t-meta">
                    {formatDateTime(e.occurredAt)}
                    {e.eta ? ` · ETA ${formatDateTime(e.eta)}` : ""}
                    {e.lat != null ? ` · ${e.lat.toFixed(3)}, ${e.lng?.toFixed(3)}` : ""}
                  </div>
                  {e.customerNote && <div className="t-note">{e.customerNote}</div>}
                  {e.internalNote && (
                    <div className="t-note" style={{ color: "#4B2C82" }}>
                      Internal: {e.internalNote}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div>
          <div className="adm-panel">
            <h2>Customer tracking</h2>
            <div className="token">
              <code>{s.trackingToken}</code>
            </div>
            <p className="muted" style={{ fontSize: 14, marginTop: 10 }}>
              Customers enter this number with destination ZIP <strong>{s.destZip}</strong> at goodmile.org/track. They see status, city and state, ETA and customer notes only.
            </p>
            <p style={{ marginTop: 10, fontSize: 14 }}>
              <Link href={`/track?n=${encodeURIComponent(s.trackingToken)}`} target="_blank">
                Open the public tracking page
              </Link>
            </p>
          </div>

          <div className="adm-panel">
            <h2>Current</h2>
            <dl className="dl">
              <Row k="Last reported" v={s.lastCity ? `${s.lastCity}, ${s.lastState}` : "None yet"} />
              <Row k="Reported at" v={formatDateTime(s.lastLocationAt)} />
              <Row k="ETA" v={formatDateTime(s.eta)} />
              <Row k="Customer notice" v={s.customerNote} />
            </dl>
          </div>

          <div className="adm-panel">
            <h2>Details</h2>
            <dl className="dl">
              <Row k="Customer" v={customer ?? "Not assigned"} />
              <Row k="PO / reference" v={s.customerReference} />
              <Row k="Pickup" v={[s.originFacility, s.originAddress1, `${s.originCity}, ${s.originState} ${s.originZip ?? ""}`].filter(Boolean).join(", ")} />
              <Row k="Pickup window" v={windowText(s.pickupStart, s.pickupEnd)} />
              <Row k="Pickup ref" v={s.pickupReference} />
              <Row k="Delivery" v={[s.destFacility, s.destAddress1, `${s.destCity}, ${s.destState} ${s.destZip}`].filter(Boolean).join(", ")} />
              <Row k="Delivery window" v={windowText(s.deliveryStart, s.deliveryEnd)} />
              <Row k="Delivery ref" v={s.deliveryReference} />
              <Row k="Equipment" v={s.equipment} />
              <Row k="Temperature" v={s.temperature != null ? `${s.temperature} °${s.temperatureUnit ?? "F"}` : ""} />
              <Row k="Commodity" v={s.commodity} />
              <Row k="Weight" v={s.weightLbs != null ? `${s.weightLbs.toLocaleString()} lbs` : ""} />
              <Row k="Pallets" v={s.pallets} />
              <Row k="Handling" v={s.handlingNotes} />
            </dl>
          </div>

          <div className="adm-panel internal-box">
            <h2 className="internal-label">Internal</h2>
            <dl className="dl">
              <Row k="Carrier" v={s.carrierName} />
              <Row k="MC / DOT" v={[s.carrierMc, s.carrierDot].filter(Boolean).join(" / ")} />
              <Row k="Dispatcher" v={s.carrierDispatcher} />
              <Row k="Driver" v={[s.driverName, s.driverPhone].filter(Boolean).join(", ")} />
              <Row k="Pickup contact" v={[s.originContact, s.originPhone].filter(Boolean).join(", ")} />
              <Row k="Delivery contact" v={[s.destContact, s.destPhone].filter(Boolean).join(", ")} />
              {showRates && <Row k="Customer rate" v={money(s.customerRate)} />}
              {showRates && <Row k="Carrier rate" v={money(s.carrierRate)} />}
              {showRates && <Row k="Margin" v={margin != null ? money(margin) : ""} />}
              <Row k="Notes" v={s.internalNotes} />
              <Row k="Created" v={formatDateTime(s.createdAt)} />
            </dl>
          </div>
          {notices.length > 0 && (
            <div className="adm-panel">
              <h2>Customer emails</h2>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: 14 }}>
                {notices.map((n) => (
                  <li key={n.id} style={{ padding: "6px 0", borderBottom: "1px solid var(--line)" }}>
                    <strong>{NOTIFY_LABELS[n.kind as NotifyKind] ?? n.kind}</strong> to {n.email}
                    <div className="muted">
                      {formatDateTime(n.createdAt)} · {n.status === "sent" ? "Sent" : n.status === "failed" ? `Failed: ${n.error ?? ""}` : "Sending"}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
