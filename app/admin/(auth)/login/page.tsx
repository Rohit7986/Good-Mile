import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "@/components/admin/LoginForm";
import SetupDoneNotice from "@/components/admin/SetupDoneNotice";
import { getStaff } from "@/lib/staff-session";

export const metadata: Metadata = { title: "Staff sign in" };

async function AlreadySignedIn() {
  if (await getStaff()) redirect("/admin");
  return null;
}

export default function AdminLoginPage() {
  return (
    <main className="adm-login">
      <Suspense fallback={null}>
        <AlreadySignedIn />
      </Suspense>
      <div className="card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/good-mile-logo.png" alt="Good Mile Freight Brokerage" />
        <h1>Staff sign in</h1>
        <p className="muted" style={{ marginBottom: 20, fontSize: 15 }}>For Good Mile employees. Shippers sign in to the shipper portal.</p>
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
