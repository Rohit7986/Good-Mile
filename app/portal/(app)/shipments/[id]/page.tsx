import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import StatusBadge from "@/components/admin/StatusBadge";
import DocTable from "@/components/portal/DocTable";
import PortalMap from "@/components/portal/PortalMap";
import { getDb } from "@/lib/db";
import { getPortalShipment } from "@/lib/portal";
import { requireShipper } from "@/lib/portal-session";
import { formatDate, formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Shipment" };

type Stop = { facility: string | null; address1: string | null; address2: string | null; city: string; state: string; zip: string | null; start: Date | null; end: Date | null; reference: string | null };

function StopBox({ title, s }: { title: string; s: Stop }) {
  return (
    <div>
      <h3 style={{ fontSize: 15, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--muted)", marginBottom: 8 }}>{title}</h3>
      {s.facility && <strong style={{ display: "block" }}>{s.facility}</strong>}
      {s.address1 && <div>{s.address1}</div>}
      {s.address2 && <div>{s.address2}</div>}
      <div>
        {s.city}, {s.state} {s.zip ?? ""}
      </div>
      <div style={{ marginTop: 8, fontSize: 14 }}>
        <span className="muted">Appointment: </span>
        {s.start ? `${formatDateTime(s.start)}${s.end ? ` to ${formatDateTime(s.end)}` : ""}` : "To be confirmed"}
      </div>
      {s.reference && (
        <div style={{ fontSize: 14 }}>
          <span className="muted">Reference: </span>
          {s.reference}
        </div>
      )}
    </div>
  );
}

export default async function PortalShipmentPage({ params }: PageProps<"/portal/shipments/[id]">) {
  const s = await requireShipper();
  const { id } = await params;
  const r = await getPortalShipment(await getDb(), s, id);
  if (!r) notFound();
  const loc = r.lastReported;
  const where = loc?.city ? `${loc.city}, ${loc.state}` : null;
  const f = r.freight;
  const freight = [f.equipment, f.commodity, f.weightLbs ? `${f.weightLbs.toLocaleString("en-US")} lb` : null, f.pallets ? `${f.pallets} pallets` : null, f.pieces ? `${f.pieces} pieces` : null, f.temperature != null ? `${f.temperature}°${f.temperatureUnit ?? "F"}` : null].filter(Boolean).join(" · ");

  return (
    <>
      <div className="adm-head">
        <div>
          <p className="sub" style={{ marginTop: 0 }}>
            <Link href="/portal/shipments">Shipments</Link>
          </p>
          <h1 className="mono" style={{ fontSize: 28 }}>
            {r.trackingNumber}
          </h1>
          <p className="sub">
            {r.customerReference ? `Your reference ${r.customerReference} · ` : ""}
            {r.origin.city}, {r.origin.state} to {r.destination.city}, {r.destination.state}
          </p>
        </div>
        <StatusBadge status={r.status} />
      </div>
      {r.notice && (
        <div className={`alert ${r.status === "Delayed / Exception" ? "alert-err" : "alert-ok"}`} style={{ marginBottom: 16 }}>
          {r.notice}
        </div>
      )}
      <div className="adm-grid">
        <div>
          <div className="adm-panel">
            <h2>Where it is</h2>
            <dl className="dl" style={{ marginBottom: 16 }}>
              <dt>Status</dt>
              <dd>{r.status}</dd>
              <dt>Last reported</dt>
              <dd>
                {where ?? "Not reported yet"}
                {loc?.at && <span className="muted"> · {formatDateTime(loc.at)}</span>}
              </dd>
              <dt>{r.status === "Delivered" ? "Delivered" : "ETA"}</dt>
              <dd>{r.status === "Delivered" ? formatDateTime(r.deliveredAt) || "Yes" : r.eta ? formatDateTime(r.eta) : "To be confirmed"}</dd>
            </dl>
            {loc?.lat != null && loc.lng != null && <PortalMap lat={loc.lat} lng={loc.lng} label={where ?? "the last reported position"} />}
            <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>Locations are reported by the Good Mile operations team and are approximate.</p>
          </div>
          <div className="adm-panel">
            <h2>Milestones</h2>
            {r.events.length === 0 ? (
              <p className="muted">No updates yet.</p>
            ) : (
              <ol className="track-timeline" style={{ margin: 0 }}>
                {[...r.events].reverse().map((e) => (
                  <li key={e.id}>
                    <strong>{e.status}</strong>
                    {e.city && (
                      <span>
                        {" "}
                        · {e.city}, {e.state}
                      </span>
                    )}
                    <div className="sub muted" style={{ fontSize: 13 }}>
                      {formatDateTime(e.at)}
                    </div>
                    {e.note && <div className="note">{e.note}</div>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
        <div>
          <div className="adm-panel">
            <h2>Pickup and delivery</h2>
            <div style={{ display: "grid", gap: 20 }}>
              <StopBox title="Pickup" s={r.origin} />
              <StopBox title="Delivery" s={r.destination} />
            </div>
            {freight && <p style={{ marginTop: 16, fontSize: 14 }}><span className="muted">Freight: </span>{freight}</p>}
            <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>Last updated {formatDate(r.updatedAt)}.</p>
          </div>
          <div className="adm-panel" style={{ padding: 0 }}>
            <h2 style={{ padding: "20px 20px 0" }}>Documents</h2>
            <DocTable docs={r.documents} empty="No documents shared for this load yet." />
          </div>
        </div>
      </div>
    </>
  );
}
