"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/actions";
import type { CodesState } from "@/app/admin/security-actions";
import { FormMessage, TextField } from "./fields";

type Action = (s: FormState, fd: FormData) => Promise<FormState>;
type CodesAction = (s: CodesState, fd: FormData) => Promise<CodesState>;

function CodeField({ state, label = "6-digit code" }: { state: FormState; label?: string }) {
  return <TextField state={state} name="code" label={label} required inputMode="numeric" autoComplete="one-time-code" maxLength={11} />;
}

/** Second step at sign in. */
export function VerifyCodeForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" style={{ gap: 16 }}>
      <FormMessage state={state} />
      <CodeField state={state} label="Code from your authenticator app" />
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Checking..." : "Continue"}
      </button>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>Lost your phone? Enter one of your backup codes (like 1a2b3-c4d5e) instead.</p>
    </form>
  );
}

function BackupCodes({ codes }: { codes: string[] }) {
  return (
    <div className="token" style={{ display: "block", marginTop: -4 }}>
      <ol style={{ columns: 2, margin: 0, paddingLeft: 22, font: "700 15px ui-monospace, Menlo, monospace", color: "var(--navy)", lineHeight: 1.9 }}>
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      <button type="button" className="btn btn-outline" style={{ marginTop: 10, padding: "6px 12px", fontSize: 13 }} onClick={() => navigator.clipboard?.writeText(codes.join("\n"))}>
        Copy codes
      </button>
    </div>
  );
}

/** Setup step 2: type the first code from the app. */
export function ConfirmMfaForm({ action, doneHref = "/admin/security" }: { action: CodesAction; doneHref?: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  if (state?.codes) {
    return (
      <div className="form" style={{ gap: 14 }}>
        <FormMessage state={state} />
        <BackupCodes codes={state.codes} />
        <a className="btn btn-primary" href={doneHref}>
          I saved my codes
        </a>
      </div>
    );
  }
  return (
    <form action={formAction} className="form" style={{ gap: 14 }}>
      <FormMessage state={state} />
      <CodeField state={state} />
      <div>
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Checking..." : "Turn on two-step login"}
        </button>
      </div>
    </form>
  );
}

export function NewBackupCodesForm({ action }: { action: CodesAction }) {
  const [state, formAction, pending] = useActionState(action, null);
  if (state?.codes) {
    return (
      <div className="form" style={{ gap: 14 }}>
        <FormMessage state={state} />
        <BackupCodes codes={state.codes} />
      </div>
    );
  }
  return (
    <form action={formAction} className="form" style={{ gap: 14 }}>
      <FormMessage state={state} />
      <CodeField state={state} label="Current 6-digit code" />
      <div>
        <button className="btn btn-outline" type="submit" disabled={pending}>
          {pending ? "Making..." : "Make new backup codes"}
        </button>
      </div>
    </form>
  );
}

export function DisableMfaForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={formAction} className="form" style={{ gap: 14 }}>
      <FormMessage state={state} />
      <CodeField state={state} label="Current 6-digit code" />
      <div>
        <button className="btn btn-outline" type="submit" disabled={pending}>
          {pending ? "Turning off..." : "Turn off two-step login"}
        </button>
      </div>
    </form>
  );
}

/** A single button that runs an action and shows the result. */
export function ActionButton({ action, label, busy, confirm }: { action: (s: FormState) => Promise<FormState>; label: string; busy: string; confirm?: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" style={{ gap: 12 }}>
      <FormMessage state={state} />
      {confirm && !state?.ok && (
        <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14 }}>
          <input type="checkbox" name="sure" required style={{ marginTop: 3 }} />
          <span>{confirm}</span>
        </label>
      )}
      <div>
        <button type="submit" className="btn btn-outline" disabled={pending}>
          {pending ? busy : label}
        </button>
      </div>
    </form>
  );
}

export function VerifyStatusForm({ action, defaults }: { action: Action; defaults: { authorityText: string; authorityShow: boolean; bondText: string; bondShow: boolean; checkedOn: string } }) {
  const [state, formAction, pending] = useActionState(action, null);
  const d: Record<string, string> = { authorityText: defaults.authorityText, bondText: defaults.bondText, checkedOn: defaults.checkedOn };
  const show = (k: "authorityShow" | "bondShow") => (state?.values ? state.values[k] === "on" : defaults[k]);
  return (
    <form action={formAction} className="form" noValidate key={state?.at ?? "verify"}>
      <FormMessage state={state} />
      <div className="fields">
        <TextField state={state} defaults={d} name="authorityText" label="Authority status wording" wide hint='Use the exact status from FMCSA Licensing & Insurance, e.g. "Broker authority: Active (FMCSA L&I)".' />
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }} className="wide">
          <input type="checkbox" name="authorityShow" defaultChecked={show("authorityShow")} /> Show the authority status on the website
        </label>
        <TextField state={state} defaults={d} name="checkedOn" label="FMCSA record checked on" type="date" hint="Shown under the status as the date it was checked." />
        <TextField state={state} defaults={d} name="bondText" label="Bond / financial security wording" wide hint='For example "BMC-84 surety bond, $75,000, on file with FMCSA".' />
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }} className="wide">
          <input type="checkbox" name="bondShow" defaultChecked={show("bondShow")} /> Show the bond details on the website
        </label>
      </div>
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Saving..." : "Save Verify page"}
        </button>
      </div>
    </form>
  );
}

export function RequireMfaForm({ action, on }: { action: Action; on: boolean }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" style={{ gap: 14 }} key={state?.at ?? "mfa"}>
      <FormMessage state={state} />
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14 }}>
        <input type="checkbox" name="requireMfa" defaultChecked={on} style={{ marginTop: 3 }} />
        <span>Require two-step login for all staff. Anyone without it is sent to set it up at their next page.</span>
      </label>
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}

/** One checkbox setting with a Save button. */
export function ToggleForm({ action, name, on, label }: { action: Action; name: string; on: boolean; label: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" style={{ gap: 14 }} key={state?.at ?? name}>
      <FormMessage state={state} />
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14 }}>
        <input type="checkbox" name={name} defaultChecked={on} style={{ marginTop: 3 }} />
        <span>{label}</span>
      </label>
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}
