import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { LeadStatus, NotifyNote } from "@/components/admin/LeadTabs";
import LeadUpdateForm from "@/components/admin/LeadUpdateForm";
import { updateMessageAction } from "@/app/admin/actions";
import { contactMessages, getDb, MESSAGE_STATUSES } from "@/lib/db";
import { can } from "@/lib/permissions";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Message" };

export default async function MessagePage({ params }: PageProps<"/admin/messages/[id]">) {
  const staff = await requireStaff("leads.read");
  const { id } = await params;
  const [m] = await (await getDb()).select().from(contactMessages).where(eq(contactMessages.id, id)).limit(1);
  if (!m) notFound();
  return (
    <>
      <div className="adm-head">
        <div>
          <p className="sub" style={{ marginTop: 0 }}>
            <Link href="/admin/messages">Messages</Link>
          </p>
          <h1 style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            {m.name} <LeadStatus status={m.status} />
          </h1>
          <p className="sub">
            {m.department} · received {formatDateTime(m.createdAt)}
          </p>
        </div>
        <a className="btn btn-outline" href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message to Good Mile")}`}>
          Reply by email
        </a>
      </div>
      <div className="adm-grid">
        <div className="adm-panel">
          <h2>Message</h2>
          <dl className="dl" style={{ marginBottom: 16 }}>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${m.email}`}>{m.email}</a>
            </dd>
            {m.company && (
              <>
                <dt>Company</dt>
                <dd>{m.company}</dd>
              </>
            )}
            {m.phone && (
              <>
                <dt>Phone</dt>
                <dd>{m.phone}</dd>
              </>
            )}
          </dl>
          <p style={{ whiteSpace: "pre-wrap", fontSize: 15 }}>{m.message}</p>
          <p style={{ fontSize: 13, marginTop: 16 }}>
            <NotifyNote notifiedAt={m.notifiedAt} notifyError={m.notifyError} />
          </p>
        </div>
        <div className="adm-panel">
          <h2>Handle</h2>
          <LeadUpdateForm action={updateMessageAction.bind(null, m.id)} defaults={{ status: m.status, internalNotes: m.internalNotes ?? "" }} statuses={MESSAGE_STATUSES} canEdit={can(staff.role, "leads.write")} />
        </div>
      </div>
    </>
  );
}
