import { Suspense } from "react";
import AdminNav from "@/components/admin/AdminNav";
import { signOutAction } from "@/app/admin/actions";
import { can, ROLE_LABELS } from "@/lib/permissions";
import { requireStaff } from "@/lib/staff-session";

export const instant = false;

const LINKS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/shipments", label: "Shipments" },
  { href: "/admin/quotes", label: "Quote requests" },
  { href: "/admin/carrier-inquiries", label: "Carrier inquiries" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/security", label: "My security" },
];

async function Nav() {
  // Pages check the session themselves; the layout lets "must set up two-step login" through to My security.
  const staff = await requireStaff(undefined, { allowMfaSetup: true });
  const links = [...LINKS];
  if (can(staff.role, "staff.manage")) links.push({ href: "/admin/users", label: "Staff users" });
  if (can(staff.role, "settings.manage")) links.push({ href: "/admin/settings", label: "Settings" });
  return <AdminNav links={links} />;
}

async function WhoAmI() {
  const staff = await requireStaff(undefined, { allowMfaSetup: true });
  return (
    <div className="who">
      <strong>{staff.name}</strong>
      {ROLE_LABELS[staff.role]}
      <form action={signOutAction}>
        <button type="submit">Sign out</button>
      </form>
    </div>
  );
}

export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="adm">
      <aside className="adm-side">
        <div className="adm-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/good-mile-logo-reversed.png" alt="Good Mile" />
          <span>Operations</span>
        </div>
        <Suspense fallback={<AdminNav links={LINKS} />}>
          <Nav />
        </Suspense>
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
