import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { setPasswordAction } from "@/app/admin/actions";
import { SetPasswordForm } from "@/components/admin/StaffForms";
import { getDb } from "@/lib/db";
import { peekAccessLink } from "@/lib/staff-users";

export const metadata: Metadata = { title: "Choose your password", robots: { index: false }, referrer: "no-referrer" };

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const info = token ? await peekAccessLink(await getDb(), token) : null;
  if (!info) {
    return (
      <>
        <h1>Link expired</h1>
        <p className="muted" style={{ margin: "8px 0 20px", fontSize: 15 }}>This link has expired or was already used. Ask a Super Admin for a new one, or reset your password yourself.</p>
        <Link className="btn btn-primary" href="/admin/forgot">
          Reset my password
        </Link>
      </>
    );
  }
  return (
    <>
      <h1>{info.purpose === "invite" ? "Welcome to Good Mile" : "Choose a new password"}</h1>
      <p className="muted" style={{ margin: "6px 0 20px", fontSize: 15 }}>
        {info.name} · {info.email}
        {info.purpose === "invite" ? ` · ${info.role}` : ""}
      </p>
      <SetPasswordForm action={setPasswordAction.bind(null, token)} />
    </>
  );
}

export default function SetPasswordPage({ searchParams }: PageProps<"/admin/set-password">) {
  return (
    <main className="adm-login">
      <div className="card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/good-mile-logo.png" alt="Good Mile Freight Brokerage" />
        <Suspense fallback={<p className="muted">Loading...</p>}>
          <Body searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
