import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { LeadStatus, NotifyNote } from "@/components/admin/LeadTabs";
import LeadUpdateForm from "@/components/admin/LeadUpdateForm";
import { updateCarrierInquiryAction } from "@/app/admin/actions";
import { CARRIER_INQUIRY_STATUSES, carrierInquiries, getDb } from "@/lib/db";
import { can } from "@/lib/permissions";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Carrier inquiry" };

export default async function CarrierInquiryPage({ params }: PageProps<"/admin/carrier-inquiries/[id]">) {
  const staff = await requireStaff("leads.read");
  const { id } = await params;
  const [c] = await (await getDb()).select().from(carrierInquiries).where(eq(carrierInquiries.id, id)).limit(1);
  if (!c) notFound();
  const safer = `https://safer.fmcsa.dot.gov/query.asp?searchtype=ANY&query_type=queryCarrierSnapshot&query_param=USDOT&query_string=${encodeURIComponent(c.usdot ?? "")}`;
  return (
    <>
      <div className="adm-head">
        <div>
          <p className="sub" style={{ marginTop: 0 }}>
            <Link href="/admin/carrier-inquiries">Carrier inquiries</Link>
          </p>
          <h1 style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            {c.legalName} <LeadStatus status={c.status} />
          </h1>
          <p className="sub">Received {formatDateTime(c.createdAt)}</p>
        </div>
        <a className="btn btn-outline" href={safer} target="_blank" rel="noopener">
          Check on FMCSA
        </a>
      </div>
      <div className="adm-grid">
        <div className="adm-panel">
          <h2>Inquiry</h2>
          <dl className="dl">
            <dt>Legal name</dt>
            <dd>{c.legalName}</dd>
            {c.dba && (
              <>
                <dt>DBA</dt>
                <dd>{c.dba}</dd>
              </>
            )}
            <dt>MC</dt>
            <dd className="mono">{c.mc}</dd>
            <dt>USDOT</dt>
            <dd className="mono">{c.usdot}</dd>
            <dt>Contact</dt>
            <dd>{c.contactName}</dd>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${c.email}`}>{c.email}</a>
            </dd>
            <dt>Phone</dt>
            <dd>{c.phone}</dd>
            <dt>Equipment</dt>
            <dd>{c.equipment}</dd>
            <dt>Service areas</dt>
            <dd>{c.serviceAreas}</dd>
            {c.notes && (
              <>
                <dt>Notes</dt>
                <dd style={{ whiteSpace: "pre-wrap" }}>{c.notes}</dd>
              </>
            )}
          </dl>
          <p style={{ fontSize: 13, marginTop: 16 }}>
            <NotifyNote notifiedAt={c.notifiedAt} notifyError={c.notifyError} />
          </p>
          <div className="alert alert-err" style={{ marginTop: 16, background: "#FFF6E5", borderColor: "#F0C878", color: "#5A3700" }}>
            Never accept bank or payment details from this form or by email. Use the secure onboarding process and verify by phone using a number from FMCSA, not from the email.
          </div>
        </div>
        <div className="adm-panel">
          <h2>Handle</h2>
          <LeadUpdateForm
            action={updateCarrierInquiryAction.bind(null, c.id)}
            defaults={{ status: c.status, internalNotes: c.internalNotes ?? "" }}
            statuses={CARRIER_INQUIRY_STATUSES}
            canEdit={can(staff.role, "leads.write")}
          />
        </div>
      </div>
    </>
  );
}
