import type { Metadata } from "next";
import Link from "next/link";
import LeadTabs, { LeadStatus } from "@/components/admin/LeadTabs";
import { getDb, MESSAGE_STATUSES } from "@/lib/db";
import { listMessages } from "@/lib/leads";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  const staff = await requireStaff("leads.read");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "open";
  const rows = await listMessages(await getDb(), staff, status);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Messages</h1>
          <p className="sub">From the website Contact form.</p>
        </div>
      </div>
      <LeadTabs base="/admin/messages" current={status} statuses={MESSAGE_STATUSES} />
      <div className="adm-panel" style={{ padding: 0 }}>
        {rows.length === 0 ? (
          <p className="empty">No messages here.</p>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Received</th>
                  <th>From</th>
                  <th>Department</th>
                  <th>Message</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id}>
                    <td className="muted" style={{ whiteSpace: "nowrap" }}>
                      <Link href={`/admin/messages/${m.id}`}>{formatDateTime(m.createdAt)}</Link>
                    </td>
                    <td>
                      {m.name}
                      <div className="muted">{m.company}</div>
                    </td>
                    <td>{m.department}</td>
                    <td className="muted" style={{ maxWidth: 420 }}>
                      {m.message.length > 120 ? `${m.message.slice(0, 120)}...` : m.message}
                    </td>
                    <td>
                      <LeadStatus status={m.status} />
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
