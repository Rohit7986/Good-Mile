import type { Metadata } from "next";
import Link from "next/link";
import { portalForgotAction } from "@/app/portal/actions";
import { PortalForgotForm } from "@/components/portal/PortalForms";

export const metadata: Metadata = { title: "Reset password" };

export default function PortalForgotPage() {
  return (
    <main className="adm-login">
      <div className="card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/good-mile-logo.png" alt="Good Mile Freight Brokerage" />
        <h1>Reset your password</h1>
        <p className="muted" style={{ margin: "6px 0 20px", fontSize: 15 }}>Enter the email you use for the shipper portal. We will send a link to choose a new password.</p>
        <PortalForgotForm action={portalForgotAction} />
        <p style={{ marginTop: 18, fontSize: 14 }}>
          <Link href="/portal/login">Back to sign in</Link>
        </p>
      </div>
    </main>
  );
}
