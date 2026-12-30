import type { Metadata } from "next";
import Link from "next/link";
import StatusBadge from "@/components/admin/StatusBadge";
import { getDb } from "@/lib/db";
import { can } from "@/lib/permissions";
import { listShipments } from "@/lib/shipments";
import { requireStaff } from "@/lib/staff-session";
import { formatDate, formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Shipments" };

const VIEWS = [
  { v: "active", l: "Active" },
  { v: "transit", l: "In transit" },
  { v: "stops", l: "At pickup / delivery" },
  { v: "today", l: "Due today" },
  { v: "exceptions", l: "Exceptions" },
  { v: "delivered", l: "Delivered" },
  { v: "paperwork", l: "Missing POD or invoice" },
  { v: "cancelled", l: "Cancelled" },
  { v: "all", l: "All" },
];

export default async function ShipmentsPage({ searchParams }: PageProps<"/admin/shipments">) {
  const staff = await requireStaff("shipments.read");
  const sp = await searchParams;
  const view = typeof sp.view === "string" && VIEWS.some((x) => x.v === sp.view) ? sp.view : "active";
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const rows = await listShipments(await getDb(), staff, { view, q });

  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Shipments</h1>
          <p className="sub">{rows.length} {rows.length === 1 ? "load" : "loads"}</p>
        </div>
        {can(staff.role, "shipments.write") && (
          <Link className="btn btn-primary" href="/admin/shipments/new">
            New shipment
          </Link>
        )}
      </div>
      <div className="toolbar">
        <nav className="tabs" aria-label="Filter">
          {VIEWS.map((x) => (
            <Link key={x.v} href={`/admin/shipments?view=${x.v}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={x.v === view ? "page" : undefined}>
              {x.l}
            </Link>
          ))}
        </nav>
        <form method="get" role="search">
          <input type="hidden" name="view" value={view} />
          <input type="search" name="q" defaultValue={q} placeholder="Load, tracking #, PO, city, carrier, customer" aria-label="Search shipments" />
          <button className="btn btn-outline btn-sm" type="submit">
            Search
          </button>
        </form>
      </div>
      <div className="adm-panel" style={{ padding: 0 }}>
        {rows.length === 0 ? (
          <p className="empty">No shipments match.</p>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Load</th>
                  <th>Customer / PO</th>
                  <th>Lane</th>
                  <th>Equipment</th>
                  <th>Pickup</th>
                  <th>Delivery</th>
                  <th>Status</th>
                  <th>Last reported</th>
                  <th>ETA</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/admin/shipments/${s.id}`}>{s.loadNumber}</Link>
                      <div className="mono muted">{s.trackingToken}</div>
                    </td>
                    <td>
                      {s.customer ?? <span className="muted">Not assigned</span>}
                      {s.customerReference && <div className="muted">{s.customerReference}</div>}
                    </td>
                    <td>
                      {s.originCity}, {s.originState}
                      <div className="muted">to {s.destCity}, {s.destState}</div>
                    </td>
                    <td>{s.equipment ?? ""}</td>
                    <td>{formatDate(s.pickupStart)}</td>
                    <td>{formatDate(s.deliveryStart)}</td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                    <td>{s.lastCity ? `${s.lastCity}, ${s.lastState}` : <span className="muted">None</span>}</td>
                    <td className="muted">{formatDateTime(s.eta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
