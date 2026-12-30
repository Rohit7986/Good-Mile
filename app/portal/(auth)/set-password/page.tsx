import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { portalSetPasswordAction } from "@/app/portal/actions";
import { PortalSetPasswordForm } from "@/components/portal/PortalForms";
import { getDb } from "@/lib/db";
import { peekPortalLink } from "@/lib/portal-users";

export const metadata: Metadata = { title: "Choose your password", referrer: "no-referrer" };

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const info = token ? await peekPortalLink(await getDb(), token) : null;
  if (!info) {
    return (
      <>
        <h1>Link expired</h1>
        <p className="muted" style={{ margin: "8px 0 20px", fontSize: 15 }}>This link has expired or was already used. You can ask for a new one.</p>
        <Link className="btn btn-primary" href="/portal/forgot">
          Reset my password
        </Link>
      </>
    );
  }
  return (
    <>
      <h1>{info.purpose === "invite" ? "Welcome to the Good Mile shipper portal" : "Choose a new password"}</h1>
      <p className="muted" style={{ margin: "6px 0 20px", fontSize: 15 }}>
        {info.name} · {info.email} · {info.company}
      </p>
      <PortalSetPasswordForm action={portalSetPasswordAction.bind(null, token)} />
    </>
  );
}

export default function PortalSetPasswordPage({ searchParams }: PageProps<"/portal/set-password">) {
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
