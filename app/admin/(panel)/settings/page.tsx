import type { Metadata } from "next";
import Link from "next/link";
import { saveRequireMfaAction, saveVerifyStatusAction } from "@/app/admin/security-actions";
import { RequireMfaForm, VerifyStatusForm } from "@/components/admin/SecurityForms";
import { getDb } from "@/lib/db";
import { isMfaRequired } from "@/lib/mfa";
import { getVerifyStatus } from "@/lib/settings";
import { site } from "@/lib/site";
import { requireStaff } from "@/lib/staff-session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireStaff("settings.manage");
  const db = await getDb();
  const [verify, required] = await Promise.all([getVerifyStatus(db), isMfaRequired(db)]);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Settings</h1>
          <p className="sub">Super Admin only. Every change is recorded in the audit log.</p>
        </div>
      </div>
      <div className="adm-grid">
        <div className="adm-panel">
          <h2>Verify page: authority and bond</h2>
          <p className="muted" style={{ fontSize: 14, marginBottom: 16 }}>
            Check the official record first on{" "}
            <a href="https://li-public.fmcsa.dot.gov/" target="_blank" rel="noopener">
              FMCSA Licensing &amp; Insurance
            </a>{" "}
            (USDOT {site.usdot}, {site.mc}). Nothing shows on the <Link href="/verify">Verify page</Link> until you tick the box. Until then the page sends visitors to the FMCSA record.
          </p>
          <VerifyStatusForm action={saveVerifyStatusAction} defaults={verify} />
        </div>
        <div className="adm-panel">
          <h2>Staff two-step login</h2>
          <RequireMfaForm action={saveRequireMfaAction} on={required} />
          <p className="muted" style={{ fontSize: 13, marginTop: 14 }}>Turn it on for your own account first under My security.</p>
        </div>
      </div>
    </>
  );
}
