import type { Metadata } from "next";
import Link from "next/link";
import { forgotPasswordAction } from "@/app/admin/actions";
import { ForgotForm } from "@/components/admin/StaffForms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <main className="adm-login">
      <div className="card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/good-mile-logo.png" alt="Good Mile Freight Brokerage" />
        <h1>Forgot your password?</h1>
        <p className="muted" style={{ marginBottom: 20, fontSize: 15 }}>Enter your work email. We will send a link to choose a new password.</p>
        <ForgotForm action={forgotPasswordAction} />
        <p style={{ marginTop: 18, fontSize: 14 }}>
          <Link href="/admin/login">Back to sign in</Link>
        </p>
      </div>
    </main>
  );
}
