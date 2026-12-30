import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "@/components/admin/LoginForm";
import SetupDoneNotice from "@/components/admin/SetupDoneNotice";
import { getStaffSession } from "@/lib/staff-session";

export const metadata: Metadata = { title: "Staff sign in" };

async function AlreadySignedIn({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await getStaffSession();
  if (s?.mfa === "pending") redirect("/admin/verify");
  if (s) redirect("/admin");
  const sp = await searchParams;
  if (sp.mfa === "locked") return <div className="alert alert-err" style={{ marginBottom: 16 }}>Too many wrong codes. Sign in again with your password.</div>;
  return null;
}

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main className="adm-login">
      <div className="card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/good-mile-logo.png" alt="Good Mile Freight Brokerage" />
        <h1>Staff sign in</h1>
        <p className="muted" style={{ marginBottom: 20, fontSize: 15 }}>For Good Mile employees. Shippers sign in to the shipper portal.</p>
        <Suspense fallback={null}>
          <AlreadySignedIn searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={null}>
          <SetupDoneNotice />
        </Suspense>
        <LoginForm />
        <p style={{ marginTop: 18, fontSize: 14 }}>
          <Link href="/admin/forgot">Forgot your password?</Link>
        </p>
      </div>
    </main>
  );
}
