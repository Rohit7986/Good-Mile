import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import SetupForm from "@/components/admin/SetupForm";
import { anySetupOpen } from "@/lib/setup";

export const metadata: Metadata = { title: "Admin setup" };

async function SetupBody() {
  await connection();
  if (!(await anySetupOpen())) {
    return (
      <p className="muted" style={{ fontSize: 15 }}>
        Setup is closed. <Link href="/admin/login">Sign in</Link>.
      </p>
    );
  }
  return <SetupForm />;
}

export default function AdminSetupPage() {
  return (
    <main className="adm-login">
      <div className="card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/good-mile-logo.png" alt="Good Mile Freight Brokerage" />
        <h1>Set up your admin login</h1>
        <p className="muted" style={{ marginBottom: 20, fontSize: 15 }}>One time only, for approved Good Mile and ITS emails. Choose your own password: no one else sees it.</p>
        <Suspense fallback={<p className="muted">Loading...</p>}>
          <SetupBody />
        </Suspense>
      </div>
    </main>
  );
}
