import type { Metadata } from "next";
import Link from "next/link";
import StatusBadge from "@/components/admin/StatusBadge";
import { getDashboard } from "@/lib/dashboard";
import { leadCounts } from "@/lib/leads";
import { getDb } from "@/lib/db";
import { can } from "@/lib/permissions";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: PageProps<"/admin">) {
  const staff = await requireStaff("shipments.read");
  const sp = await searchParams;
  const db = await getDb();
  const [d, leads] = await Promise.all([getDashboard(db, staff), can(staff.role, "leads.read") ? leadCounts(db, staff) : null]);
  const kpis = [
    { n: d.active, l: "Active loads", href: "/admin/shipments?view=active" },
    { n: d.inTransit, l: "In transit", href: "/admin/shipments?view=transit" },
    { n: d.atStops, l: "At pickup or delivery", href: "/admin/shipments?view=stops" },
    { n: d.exceptions, l: "Exceptions", href: "/admin/shipments?view=exceptions", warn: d.exceptions > 0 },
    { n: d.dueToday, l: "Deliveries due today", href: "/admin/shipments?view=today" },
    { n: d.deliveredWeek, l: "Delivered, last 7 days", href: "/admin/shipments?view=delivered" },
    { n: d.paperwork, l: "Documents awaiting action", href: "/admin/shipments?view=paperwork", warn: d.paperwork > 0 },
    ...(leads
      ? [
          { n: leads.quotes, l: "New quote requests", href: "/admin/quotes?status=New", warn: leads.quotes > 0 },
          { n: leads.carriers, l: "New carrier inquiries", href: "/admin/carrier-inquiries?status=New", warn: leads.carriers > 0 },
          { n: leads.messages, l: "New messages", href: "/admin/messages?status=New", warn: leads.messages > 0 },
        ]
      : []),
  ];
  return (
    <>
      {sp.denied && <div className="alert alert-err" style={{ marginBottom: 16 }}>Your role does not have access to that page.</div>}
      <div className="adm-head">
        <div>
          <h1>Dashboard</h1>
          <p className="sub">Signed in as {staff.name}. All times are Pacific.</p>
        </div>
        {can(staff.role, "shipments.write") && (
          <Link className="btn btn-primary" href="/admin/shipments/new">
            New shipment
          </Link>
        )}
      </div>
      <div className="kpis">
        {kpis.map((k) => (
          <Link key={k.l} href={k.href} className={`kpi${k.warn ? " warn" : ""}`}>
            <div className="n">{k.n}</div>
            <div className="l">{k.l}</div>
          </Link>
        ))}
      </div>
      <div className="adm-panel">
        <h2>Recently updated</h2>
        {d.recent.length === 0 ? (
          <p className="empty">No shipments yet. Create the first one to start tracking.</p>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Load</th>
                  <th>Customer</th>
                  <th>Lane</th>
                  <th>Status</th>
                  <th>Last reported</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {d.recent.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/admin/shipments/${s.id}`}>{s.loadNumber}</Link>
                    </td>
                    <td>{s.customer ?? <span className="muted">Not assigned</span>}</td>
                    <td>
                      {s.originCity}, {s.originState} to {s.destCity}, {s.destState}
                    </td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                    <td>{s.lastCity ? `${s.lastCity}, ${s.lastState}` : <span className="muted">None yet</span>}</td>
                    <td className="muted">{formatDateTime(s.updatedAt)}</td>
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
