import type { Metadata } from "next";
import Link from "next/link";
import ShipmentList from "@/components/portal/ShipmentList";
import { getDb } from "@/lib/db";
import { listPortalShipments, portalDashboard } from "@/lib/portal";
import { requireShipper } from "@/lib/portal-session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function PortalDashboard({ searchParams }: PageProps<"/portal">) {
  const s = await requireShipper();
  const sp = await searchParams;
  const db = await getDb();
  const [d, recent] = await Promise.all([portalDashboard(db, s), listPortalShipments(db, s, { view: "all", limit: 8 })]);
  const kpis = [
    { n: d.active, l: "Active loads", href: "/portal/shipments" },
    { n: d.inTransit, l: "In transit", href: "/portal/shipments" },
    { n: d.atStops, l: "At pickup or delivery", href: "/portal/shipments" },
    { n: d.delivered, l: `Delivered, last ${d.recentDays} days`, href: "/portal/history" },
    { n: d.exceptions, l: "Exceptions", href: "/portal/shipments", warn: d.exceptions > 0 },
  ];
  return (
    <>
      {sp.denied && <div className="alert alert-err" style={{ marginBottom: 16 }}>Only your company&apos;s portal admin can open that page.</div>}
      <div className="adm-head">
        <div>
          <h1>{s.companyName}</h1>
          <p className="sub">Welcome, {s.name}. All times are Pacific.</p>
        </div>
        <Link className="btn btn-primary" href="/request-a-quote">
          Request a quote
        </Link>
      </div>
      <div className="kpis">
        {kpis.map((k) => (
          <Link key={k.l} href={k.href} className={`kpi${k.warn ? " warn" : ""}`}>
            <div className="n">{k.n}</div>
            <div className="l">{k.l}</div>
          </Link>
        ))}
      </div>
      <div className="adm-panel" style={{ padding: 0 }}>
        <h2 style={{ padding: "20px 20px 0" }}>Recently updated</h2>
        <ShipmentList rows={recent} empty="No loads yet. When Good Mile books a load for you, it appears here." />
      </div>
    </>
  );
}
