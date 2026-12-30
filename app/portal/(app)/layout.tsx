import { Suspense } from "react";
import AdminNav from "@/components/admin/AdminNav";
import { portalSignOutAction } from "@/app/portal/actions";
import { requireShipper } from "@/lib/portal-session";

export const instant = false;

// Spec 7.6 portal navigation.
const LINKS = [
  { href: "/portal", label: "Dashboard" },
  { href: "/portal/shipments", label: "Active shipments" },
  { href: "/portal/history", label: "Shipment history" },
  { href: "/portal/documents", label: "Documents" },
  { href: "/request-a-quote", label: "Request a quote" },
  { href: "/portal/account", label: "Account / Users" },
];

async function WhoAmI() {
  const s = await requireShipper();
  return (
    <div className="who">
      <strong>{s.name}</strong>
      {s.companyName}
      <form action={portalSignOutAction}>
        <button type="submit">Sign out</button>
      </form>
    </div>
  );
}

export default function PortalAppLayout({ children }: LayoutProps<"/portal">) {
  return (
    <div className="adm">
      <aside className="adm-side">
        <div className="adm-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/good-mile-logo-reversed.png" alt="Good Mile" />
          <span>Shipper portal</span>
        </div>
        <AdminNav links={LINKS} root="/portal" />
        <Suspense fallback={<div className="who" />}>
          <WhoAmI />
        </Suspense>
      </aside>
      <main className="adm-main" id="main">
        <Suspense fallback={<p className="muted">Loading...</p>}>{children}</Suspense>
      </main>
    </div>
  );
}
