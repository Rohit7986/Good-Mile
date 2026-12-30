import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { portalCancelVerifyAction, portalVerifyCodeAction } from "@/app/portal/actions";
import { VerifyCodeForm } from "@/components/admin/SecurityForms";
import { getShipperSession } from "@/lib/portal-session";

export const metadata: Metadata = { title: "Enter your code" };

async function Body() {
  const s = await getShipperSession();
  if (!s) redirect("/portal/login");
  if (s.mfa !== "pending") redirect("/portal");
  return (
    <>
      <h1>Two-step login</h1>
      <p className="muted" style={{ margin: "6px 0 20px", fontSize: 15 }}>
        Signed in as {s.shipper.email}. Open your authenticator app and enter the Good Mile code.
      </p>
      <VerifyCodeForm action={portalVerifyCodeAction} />
      <form action={portalCancelVerifyAction} style={{ marginTop: 18 }}>
        <button type="submit" style={{ background: "none", border: 0, padding: 0, color: "var(--blue)", cursor: "pointer", fontSize: 14 }}>
          Cancel and sign out
        </button>
      </form>
    </>
  );
}

export default function PortalVerifyPage() {
  return (
    <main className="adm-login">
      <div className="card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/good-mile-logo.png" alt="Good Mile Freight Brokerage" />
        <Suspense fallback={<p className="muted">Loading...</p>}>
          <Body />
        </Suspense>
      </div>
    </main>
  );
}
