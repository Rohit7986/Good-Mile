import type { Metadata } from "next";
import Link from "next/link";
import LeadTabs, { LeadStatus } from "@/components/admin/LeadTabs";
import { getDb, QUOTE_STATUSES } from "@/lib/db";
import { listQuotes, type QuoteDetails } from "@/lib/leads";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Quote requests" };

export default async function QuotesPage({ searchParams }: PageProps<"/admin/quotes">) {
  const staff = await requireStaff("leads.read");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "open";
  const rows = await listQuotes(await getDb(), staff, status);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Quote requests</h1>
          <p className="sub">From the website Request a Quote form. Newest first.</p>
        </div>
      </div>
      <LeadTabs base="/admin/quotes" current={status} statuses={QUOTE_STATUSES} />
      <div className="adm-panel" style={{ padding: 0 }}>
        {rows.length === 0 ? (
          <p className="empty">No quote requests here.</p>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Received</th>
                  <th>Company / contact</th>
                  <th>Lane</th>
                  <th>Equipment</th>
                  <th>Pickup</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((q) => {
                  const d = q.details as QuoteDetails;
                  return (
                    <tr key={q.id}>
                      <td className="muted" style={{ whiteSpace: "nowrap" }}>
                        <Link href={`/admin/quotes/${q.id}`}>{formatDateTime(q.createdAt)}</Link>
                      </td>
                      <td>
                        {q.companyName}
                        <div className="muted">{q.contactName}</div>
                      </td>
                      <td>
                        {d.pickup.city}, {d.pickup.state}
                        <div className="muted">to {d.delivery.city}, {d.delivery.state}</div>
                      </td>
                      <td>
                        {d.equipment}
                        {d.reefer ? <div className="muted">{d.reefer.temperature} °{d.reefer.unit}</div> : null}
                      </td>
                      <td>{d.pickup.date}</td>
                      <td>
                        <LeadStatus status={q.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
