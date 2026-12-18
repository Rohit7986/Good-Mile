"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/actions";
import { FormMessage, SelectField, TextField } from "./fields";

export const ROLE_OPTIONS = [
  { value: "dispatch", label: "Operations / Dispatch" },
  { value: "accounting", label: "Accounting" },
  { value: "read_only", label: "Read Only" },
  { value: "super_admin", label: "Super Admin" },
];

function LinkBox({ state }: { state: FormState }) {
  if (!state?.link) return null;
  return (
    <div className="token" style={{ display: "block", wordBreak: "break-all", marginTop: -8 }}>
      <code style={{ fontSize: 13, letterSpacing: 0 }}>{state.link}</code>
    </div>
  );
}

export function InviteForm({ action }: { action: (s: FormState, fd: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, null);
  const f = { state: state?.ok ? null : state, defaults: { role: "dispatch" } };
  return (
    <form action={formAction} className="form" noValidate key={state?.at ?? "invite"}>
      <FormMessage state={state} />
      <LinkBox state={state} />
      <div className="fields">
        <TextField {...f} name="name" label="Name" required autoComplete="off" />
        <TextField {...f} name="email" label="Email" type="email" required inputMode="email" />
        <SelectField {...f} name="role" label="Role" required options={ROLE_OPTIONS} />
      </div>
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Sending..." : "Send invite"}
        </button>
      </div>
    </form>
  );
}

export function EditStaffForm({ action, role, status, self }: { action: (s: FormState, fd: FormData) => Promise<FormState>; role: string; status: string; self: boolean }) {
  const [state, formAction, pending] = useActionState(action, null);
  const f = { state, defaults: { role, status } };
  return (
    <form action={formAction} className="form" noValidate>
      <FormMessage state={state} />
      {self && <p className="muted" style={{ fontSize: 14 }}>This is your own account. Another Super Admin must change your role or disable you.</p>}
      <div className="fields">
        <SelectField {...f} name="role" label="Role" required options={ROLE_OPTIONS} />
        <SelectField
          {...f}
          name="status"
          label="Status"
          required
          options={[
            { value: "active", label: "Active (can sign in)" },
            { value: "disabled", label: "Disabled (cannot sign in)" },
          ]}
        />
      </div>
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending || self}>
          {pending ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}

export function AccessLinkButton({ action, label }: { action: (s: FormState) => Promise<FormState>; label: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" style={{ gap: 12 }}>
      <FormMessage state={state} />
      <LinkBox state={state} />
      <div>
        <button type="submit" className="btn btn-outline" disabled={pending}>
          {pending ? "Sending..." : label}
        </button>
      </div>
    </form>
  );
}

export function ForgotForm({ action }: { action: (s: FormState, fd: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={formAction} className="form" style={{ gap: 16 }}>
      <FormMessage state={state} />
      <TextField state={state} name="email" label="Work email" type="email" required autoComplete="username" />
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Sending..." : "Send reset link"}
      </button>
    </form>
  );
}

export function SetPasswordForm({ action }: { action: (s: FormState, fd: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" style={{ gap: 16 }}>
      <FormMessage state={state} />
      <TextField state={state} name="password" label="New password" type="password" required autoComplete="new-password" hint="At least 12 characters. A short sentence is easy to remember." />
      <TextField state={state} name="confirm" label="Confirm password" type="password" required autoComplete="new-password" />
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save password"}
      </button>
    </form>
  );
}
