import Link from "next/link";

export default function LeadTabs({ base, current, statuses }: { base: string; current: string; statuses: readonly string[] }) {
  const tabs = [{ v: "open", l: "Open" }, ...statuses.map((s) => ({ v: s, l: s })), { v: "all", l: "All" }];
  return (
    <nav className="tabs" aria-label="Filter" style={{ marginBottom: 16 }}>
      {tabs.map((t) => (
        <Link key={t.v} href={`${base}?status=${encodeURIComponent(t.v)}`} aria-current={t.v === current ? "page" : undefined}>
          {t.l}
        </Link>
      ))}
    </nav>
  );
}

export function LeadStatus({ status }: { status: string }) {
  const cls =
    status === "New" ? "s-exception" : status === "Won" || status === "Approved" || status === "Replied" ? "s-delivered" : status === "Lost" || status === "Declined" || status === "Closed" ? "s-cancelled" : "s-transit";
  return <span className={`adm-badge ${cls}`}>{status}</span>;
}

export function NotifyNote({ notifiedAt, notifyError }: { notifiedAt: Date | null; notifyError: string | null }) {
  if (notifiedAt) return <span className="muted">Email sent to staff</span>;
  if (notifyError) return <span style={{ color: "#7A4300" }} title={notifyError}>Staff email not sent: {notifyError.slice(0, 80)}</span>;
  return <span className="muted">Staff email pending</span>;
}
