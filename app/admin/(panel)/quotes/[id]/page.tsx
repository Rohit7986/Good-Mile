import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ConvertQuoteForm from "@/components/admin/ConvertQuoteForm";
import { LeadStatus, NotifyNote } from "@/components/admin/LeadTabs";
import LeadUpdateForm from "@/components/admin/LeadUpdateForm";
import { convertQuoteAction, updateQuoteAction } from "@/app/admin/actions";
import { activeCompanyOptions } from "@/lib/company-options";
import { getDb, QUOTE_STATUSES } from "@/lib/db";
import { getQuote, staffOptions, type QuoteDetails } from "@/lib/leads";
import { can } from "@/lib/permissions";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Quote request" };

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  if (v === null || v === undefined || v === "") return null;
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  );
}

export default async function QuotePage({ params }: PageProps<"/admin/quotes/[id]">) {
  const staff = await requireStaff("leads.read");
  const { id } = await params;
  const db = await getDb();
  const q = await getQuote(db, staff, id);
  if (!q) notFound();
  const d = q.details as QuoteDetails;
  const [staffList, companies] = await Promise.all([staffOptions(db), activeCompanyOptions(db)]);
  const canEdit = can(staff.role, "leads.write");
  const canConvert = canEdit && can(staff.role, "shipments.write") && !q.shipmentId;

  return (
    <>
      <div className="adm-head">
        <div>
          <p className="sub" style={{ marginTop: 0 }}>
            <Link href="/admin/quotes">Quote requests</Link>
          </p>
          <h1 style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            {q.companyName} <LeadStatus status={q.status} />
          </h1>
          <p className="sub">
            {d.pickup.city}, {d.pickup.state} to {d.delivery.city}, {d.delivery.state} · received {formatDateTime(q.createdAt)}
          </p>
        </div>
        <a className="btn btn-outline" href={`mailto:${q.email}?subject=${encodeURIComponent(`Your Good Mile quote: ${d.pickup.city}, ${d.pickup.state} to ${d.delivery.city}, ${d.delivery.state}`)}`}>
          Email {q.contactName.split(" ")[0]}
        </a>
      </div>

      <div className="adm-grid">
        <div>
          <div className="adm-panel">
            <h2>Request</h2>
            <dl className="dl">
              <Row k="Contact" v={q.contactName} />
              <Row k="Email" v={<a href={`mailto:${q.email}`}>{q.email}</a>} />
              <Row k="Phone" v={<a href={`tel:${q.phone.replace(/[^\d+]/g, "")}`}>{q.phone}</a>} />
              <Row k="Pickup" v={`${d.pickup.city}, ${d.pickup.state} ${d.pickup.zip}`} />
              <Row k="Pickup date" v={[d.pickup.date, d.pickup.time].filter(Boolean).join(", ")} />
              <Row k="Delivery" v={`${d.delivery.city}, ${d.delivery.state} ${d.delivery.zip}`} />
              <Row k="Delivery date" v={[d.delivery.date, d.delivery.time].filter(Boolean).join(", ")} />
              <Row k="Equipment" v={d.equipment} />
              <Row k="Load type" v={d.loadType} />
              <Row k="Commodity" v={d.commodity} />
              <Row k="Weight" v={`${d.weightLbs.toLocaleString("en-US")} lbs`} />
              <Row k="Pallets" v={d.pallets} />
              <Row k="Temperature" v={d.reefer ? `${d.reefer.temperature} °${d.reefer.unit}` : ""} />
              <Row k="Freight type" v={d.reefer?.freightType} />
              <Row k="Reefer mode" v={d.reefer?.mode} />
              <Row k="Instructions" v={d.instructions} />
            </dl>
            <p style={{ fontSize: 13, marginTop: 16 }}>
              <NotifyNote notifiedAt={q.notifiedAt} notifyError={q.notifyError} />
              {q.recaptchaScore != null ? <span className="muted"> · reCAPTCHA score {q.recaptchaScore}</span> : null}
            </p>
          </div>
        </div>
        <div>
          <div className="adm-panel">
            <h2>Handle</h2>
            <LeadUpdateForm
              action={updateQuoteAction.bind(null, q.id)}
              defaults={{ status: q.status, assignedTo: q.assignedTo ?? "", quotedAmount: q.quotedAmount != null ? String(q.quotedAmount) : "", internalNotes: q.internalNotes ?? "" }}
              statuses={QUOTE_STATUSES}
              staff={staffList}
              showAmount={can(staff.role, "rates.read")}
              canEdit={canEdit}
            />
          </div>
          <div className="adm-panel">
            <h2>Shipment</h2>
            {q.shipmentId ? (
              <p>
                <Link href={`/admin/shipments/${q.shipmentId}`}>Open the shipment created from this quote</Link>
              </p>
            ) : canConvert ? (
              <ConvertQuoteForm action={convertQuoteAction.bind(null, q.id)} companies={companies} />
            ) : (
              <p className="muted">No shipment yet.</p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
