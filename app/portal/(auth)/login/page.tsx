import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { portalSignInAction } from "@/app/portal/actions";
import { PortalLoginForm } from "@/components/portal/PortalForms";
import { getShipperSession } from "@/lib/portal-session";

export const metadata: Metadata = { title: "Sign in" };

async function Notices({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await getShipperSession();
  if (s?.mfa === "pending") redirect("/portal/verify");
  if (s) redirect("/portal");
  const sp = await searchParams;
  if (sp.mfa === "locked") return <div className="alert alert-err" style={{ marginBottom: 16 }}>Too many wrong codes. Sign in again with your password.</div>;
  if (sp.password) return <div className="alert alert-ok" style={{ marginBottom: 16 }}>Password saved. Sign in with your new password.</div>;
  return null;
}

export default function PortalLoginPage({ searchParams }: PageProps<"/portal/login">) {
  return (
    <main className="adm-login">
      <div className="card">
        <Link href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/good-mile-logo.png" alt="Good Mile Freight Brokerage" />
        </Link>
        <h1>Shipper portal</h1>
        <p className="muted" style={{ marginBottom: 20, fontSize: 15 }}>See your active loads, shipment history and documents.</p>
        <Suspense fallback={null}>
          <Notices searchParams={searchParams} />
        </Suspense>
        <PortalLoginForm action={portalSignInAction} />
        <p style={{ marginTop: 18, fontSize: 14 }}>
          <Link href="/portal/forgot">Forgot your password?</Link>
        </p>
        <p className="muted" style={{ marginTop: 10, fontSize: 13 }}>
          Need access? Ask your company&apos;s portal admin, or call Good Mile at <a href="tel:+19167430050">(916) 743-0050</a>.
        </p>
      </div>
    </main>
  );
}
