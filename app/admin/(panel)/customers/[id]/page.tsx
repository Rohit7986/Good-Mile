import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import CompanyForm from "@/components/admin/CompanyForm";
import StatusBadge from "@/components/admin/StatusBadge";
import { updateCompanyAction } from "@/app/admin/actions";
import { companies, getDb, shipments } from "@/lib/db";
import { can } from "@/lib/permissions";
import { requireStaff } from "@/lib/staff-session";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params, searchParams }: PageProps<"/admin/customers/[id]">) {
  const staff = await requireStaff("companies.read");
  const { id } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const [c] = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
  if (!c) notFound();
  const loads = await db
    .select({ id: shipments.id, loadNumber: shipments.loadNumber, status: shipments.status, originCity: shipments.originCity, originState: shipments.originState, destCity: shipments.destCity, destState: shipments.destState, deliveryStart: shipments.deliveryStart })
    .from(shipments)
    .where(eq(shipments.companyId, id))
    .orderBy(desc(shipments.updatedAt))
    .limit(50);
  const defaults = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v == null ? "" : String(v)]));

  return (
    <>
      {sp.created && <div className="alert alert-ok" style={{ marginBottom: 16 }}>Customer added.</div>}
      <div className="adm-head">
        <div>
          <p className="sub" style={{ marginTop: 0 }}>
            <Link href="/admin/customers">Customers</Link>
          </p>
          <h1>{c.name}</h1>
        </div>
      </div>
      <div className="adm-grid">
        <div className="adm-panel" style={{ padding: 0 }}>
          <h2 style={{ padding: "20px 20px 0" }}>Loads</h2>
          {loads.length === 0 ? (
            <p className="empty">No loads for this customer yet.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Load</th>
                  <th>Lane</th>
                  <th>Delivery</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {loads.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/admin/shipments/${s.id}`}>{s.loadNumber}</Link>
                    </td>
                    <td>
                      {s.originCity}, {s.originState} to {s.destCity}, {s.destState}
                    </td>
                    <td>{formatDate(s.deliveryStart)}</td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="adm-panel">
          <h2>Company details</h2>
          <CompanyForm action={updateCompanyAction.bind(null, id)} defaults={defaults} submitLabel="Save" canEdit={can(staff.role, "companies.write")} />
        </div>
      </div>
    </>
  );
}
