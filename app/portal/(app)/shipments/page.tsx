import type { Metadata } from "next";
import ShipmentList from "@/components/portal/ShipmentList";
import { getDb } from "@/lib/db";
import { listPortalShipments } from "@/lib/portal";
import { requireShipper } from "@/lib/portal-session";

export const metadata: Metadata = { title: "Active shipments" };

export default async function Page({ searchParams }: PageProps<"/portal/shipments">) {
  const s = await requireShipper();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const rows = await listPortalShipments(await getDb(), s, { view: "active", q });
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Active shipments</h1>
          <p className="sub">{s.companyName}</p>
        </div>
      </div>
      <div className="toolbar">
        <span className="muted">{rows.length} {rows.length === 1 ? "load" : "loads"}</span>
        <form>
          <input type="search" name="q" defaultValue={q} placeholder="Tracking number, reference or city" aria-label="Search loads" />
          <button className="btn btn-outline btn-sm" type="submit">
            Search
          </button>
        </form>
      </div>
      <div className="adm-panel" style={{ padding: 0 }}>
        <ShipmentList rows={rows} empty={q ? "No loads match your search." : "No active loads right now."} history={false} />
      </div>
    </>
  );
}
