import type { Metadata } from "next";
import QRCode from "qrcode";
import { confirmMfaAction, disableMfaAction, newBackupCodesAction, signOutOtherDevicesAction, startMfaAction } from "@/app/admin/security-actions";
import { ActionButton, ConfirmMfaForm, DisableMfaForm, NewBackupCodesForm } from "@/components/admin/SecurityForms";
import { getDb } from "@/lib/db";
import { isMfaRequired, mfaStatus, pendingSecret } from "@/lib/mfa";
import { requireStaffSession } from "@/lib/staff-session";
import { listSessions } from "@/lib/staff-users";
import { deviceName } from "@/lib/devices";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "My security" };

export default async function SecurityPage({ searchParams }: PageProps<"/admin/security">) {
  const s = await requireStaffSession({ allowMfaSetup: true });
  const sp = await searchParams;
  const db = await getDb();
  const [st, required, pending, sessions] = await Promise.all([mfaStatus(db, s.staff.id), isMfaRequired(db), pendingSecret(db, s.staff), listSessions(db, s.staff, s.staff.id)]);
  const qr = pending ? await QRCode.toString(pending.uri, { type: "svg", margin: 1, width: 200, errorCorrectionLevel: "M" }) : null;
  const backupLeft = typeof sp.backup === "string" ? Number(sp.backup) : null;

  return (
    <>
      <div className="adm-head">
        <div>
          <h1>My security</h1>
          <p className="sub">{s.staff.email}</p>
        </div>
      </div>
      {s.mfa === "setup" && <div className="alert alert-err" style={{ marginBottom: 16 }}>A Super Admin requires two-step login for all staff. Set it up below to keep using the admin panel.</div>}
      {backupLeft != null && (
        <div className="alert alert-ok" style={{ marginBottom: 16 }}>
          You signed in with a backup code. {backupLeft} left. {backupLeft <= 3 ? "Make new backup codes below." : ""}
        </div>
      )}
      <div className="adm-grid">
        <div className="adm-panel">
          <h2>Two-step login</h2>
          {st.enabled ? (
            <>
              <p style={{ fontSize: 15, marginBottom: 6 }}>
                <strong>On</strong> since {formatDateTime(st.enabledAt!)}. Each sign in asks for a code from your authenticator app.
              </p>
              <p className="muted" style={{ fontSize: 14, marginBottom: 18 }}>{st.backupLeft} backup codes left.</p>
              <h3 style={{ fontSize: 17, margin: "8px 0 10px" }}>New backup codes</h3>
              <NewBackupCodesForm action={newBackupCodesAction} />
              {!required && (
                <>
                  <h3 style={{ fontSize: 17, margin: "24px 0 10px" }}>Turn off</h3>
                  <DisableMfaForm action={disableMfaAction} />
                </>
              )}
            </>
          ) : pending ? (
            <>
              <ol style={{ fontSize: 15, paddingLeft: 20, margin: "0 0 16px", lineHeight: 1.7 }}>
                <li>Open an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, 1Password or Authy).</li>
                <li>Add an account and scan this QR code.</li>
                <li>Type the 6-digit code the app shows.</li>
              </ol>
              <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center", marginBottom: 18 }}>
                <div style={{ width: 200, height: 200, border: "1px solid var(--line)", borderRadius: 8 }} dangerouslySetInnerHTML={{ __html: qr! }} />
                <div style={{ fontSize: 14, maxWidth: 260 }}>
                  <p className="muted" style={{ marginBottom: 6 }}>Cannot scan? Type this key in the app:</p>
                  <code style={{ font: "700 14px ui-monospace, Menlo, monospace", wordBreak: "break-all", color: "var(--navy)" }}>{pending.key.match(/.{1,4}/g)!.join(" ")}</code>
                </div>
              </div>
              <ConfirmMfaForm action={confirmMfaAction} />
            </>
          ) : (
            <>
              <p style={{ fontSize: 15, marginBottom: 16 }}>
                Add a code from your phone to every sign in. Even if someone learns your password, they cannot get in without your phone.
              </p>
              <form action={startMfaAction}>
                <button type="submit" className="btn btn-primary">
                  Set up two-step login
                </button>
              </form>
            </>
          )}
        </div>
        <div className="adm-panel">
          <h2>Signed-in devices</h2>
          <ul style={{ listStyle: "none", padding: 0, margin: "0 0 16px", fontSize: 14 }}>
            {sessions.map((x) => (
              <li key={x.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                <strong>{deviceName(x.userAgent)}</strong>
                {x.id === s.sessionId && <span className="muted"> (this browser)</span>}
                <br />
                <span className="muted">
                  Last active {formatDateTime(x.updatedAt)}
                  {x.ipAddress ? ` · ${x.ipAddress}` : ""}
                </span>
              </li>
            ))}
          </ul>
          <ActionButton action={signOutOtherDevicesAction} label="Sign out of all other devices" busy="Signing out..." />
        </div>
      </div>
    </>
  );
}
