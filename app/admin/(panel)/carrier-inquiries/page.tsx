import type { Metadata } from "next";
import Link from "next/link";
import LeadTabs, { LeadStatus } from "@/components/admin/LeadTabs";
import { CARRIER_INQUIRY_STATUSES, getDb } from "@/lib/db";
import { listCarrierInquiries } from "@/lib/leads";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Carrier inquiries" };

export default async function CarrierInquiriesPage({ searchParams }: PageProps<"/admin/carrier-inquiries">) {
  const staff = await requireStaff("leads.read");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "open";
  const rows = await listCarrierInquiries(await getDb(), staff, status);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Carrier inquiries</h1>
          <p className="sub">From the website Become a Carrier form. Verify authority and insurance before tendering any load.</p>
        </div>
      </div>
      <LeadTabs base="/admin/carrier-inquiries" current={status} statuses={CARRIER_INQUIRY_STATUSES} />
      <div className="adm-panel" style={{ padding: 0 }}>
        {rows.length === 0 ? (
          <p className="empty">No carrier inquiries here.</p>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Received</th>
                  <th>Carrier</th>
                  <th>MC / USDOT</th>
                  <th>Equipment</th>
                  <th>Areas</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td className="muted" style={{ whiteSpace: "nowrap" }}>
                      <Link href={`/admin/carrier-inquiries/${c.id}`}>{formatDateTime(c.createdAt)}</Link>
                    </td>
                    <td>
                      {c.legalName}
                      <div className="muted">{c.contactName}</div>
                    </td>
                    <td className="mono">
                      MC {c.mc}
                      <div>DOT {c.usdot}</div>
                    </td>
                    <td>{c.equipment}</td>
                    <td className="muted">{c.serviceAreas}</td>
                    <td>
                      <LeadStatus status={c.status} />
                    </td>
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
