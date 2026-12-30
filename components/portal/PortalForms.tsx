"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/actions";
import { FormMessage, SelectField, TextField } from "@/components/admin/fields";

type Action = (s: FormState, fd: FormData) => Promise<FormState>;

export const SHIPPER_ROLE_OPTIONS = [
  { value: "shipper_user", label: "Shipper User (view loads and documents)" },
  { value: "shipper_admin", label: "Shipper Admin (also manages users)" },
];

function LinkBox({ state }: { state: FormState }) {
  if (!state?.link) return null;
  return (
    <div className="token" style={{ display: "block", wordBreak: "break-all" }}>
      <code style={{ fontSize: 13, letterSpacing: 0 }}>{state.link}</code>
    </div>
  );
}

export function PortalLoginForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" style={{ gap: 18 }}>
      <FormMessage state={state} />
      <TextField state={state} name="email" label="Email" type="email" required autoComplete="username" />
      <div className="field">
        <label htmlFor="f-password">Password</label>
        <input id="f-password" name="password" type="password" required autoComplete="current-password" />
      </div>
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}

export function PortalForgotForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, null);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={formAction} className="form" style={{ gap: 16 }}>
      <FormMessage state={state} />
      <TextField state={state} name="email" label="Email" type="email" required autoComplete="username" />
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Sending..." : "Send reset link"}
      </button>
    </form>
  );
}

export function PortalSetPasswordForm({ action }: { action: Action }) {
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

export function InviteUserForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, null);
  const f = { state: state?.ok ? null : state, defaults: { role: "shipper_user" } };
  return (
    <form action={formAction} className="form" noValidate key={state?.at ?? "invite"}>
      <FormMessage state={state} />
      <LinkBox state={state} />
      <div className="fields">
        <TextField {...f} name="name" label="Name" required />
        <TextField {...f} name="email" label="Email" type="email" required inputMode="email" />
        <SelectField {...f} name="role" label="Role" required options={SHIPPER_ROLE_OPTIONS} />
      </div>
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Sending..." : "Send portal invite"}
        </button>
      </div>
    </form>
  );
}

export function EditUserForm({ action, role, status, self }: { action: Action; role: string; status: string; self?: boolean }) {
  const [state, formAction, pending] = useActionState(action, null);
  const f = { state, defaults: { role, status } };
  return (
    <form action={formAction} className="form" noValidate style={{ gap: 12 }}>
      <FormMessage state={state} />
      <div className="fields">
        <SelectField {...f} name="role" label="Role" required options={SHIPPER_ROLE_OPTIONS} />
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
        <button type="submit" className="btn btn-outline btn-sm" disabled={pending || self}>
          {pending ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}

export function LinkButton({ action, label }: { action: (s: FormState) => Promise<FormState>; label: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" style={{ gap: 10 }}>
      <FormMessage state={state} />
      <LinkBox state={state} />
      <div>
        <button type="submit" className="btn btn-outline btn-sm" disabled={pending}>
          {pending ? "Sending..." : label}
        </button>
      </div>
    </form>
  );
}

export function MoveUserForm({ action, companies }: { action: Action; companies: { value: string; label: string }[] }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" noValidate style={{ gap: 12 }}>
      <FormMessage state={state} />
      <SelectField state={state} name="toCompanyId" label="Move to company" required placeholder="Choose a company" options={companies} />
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14 }}>
        <input type="checkbox" name="confirm" style={{ marginTop: 3 }} />
        <span>Yes, move this person. They will see the new company&apos;s loads and documents, not this one&apos;s.</span>
      </label>
      <div>
        <button type="submit" className="btn btn-outline btn-sm" disabled={pending}>
          {pending ? "Moving..." : "Move user"}
        </button>
      </div>
    </form>
  );
}

export function NotifyPrefsForm({ action, options, chosen, enabled }: { action: Action; options: { value: string; label: string }[]; chosen: string[]; enabled: boolean }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" style={{ gap: 10 }} key={state?.at ?? "prefs"}>
      <FormMessage state={state} />
      {!enabled && <p className="muted" style={{ fontSize: 13, margin: 0 }}>Good Mile has not switched on email notices yet. Your choices are saved for when they do.</p>}
      {options.map((o) => (
        <label key={o.value} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
          <input type="checkbox" name="kinds" value={o.value} defaultChecked={chosen.includes(o.value)} /> {o.label}
        </label>
      ))}
      <div>
        <button type="submit" className="btn btn-outline btn-sm" disabled={pending}>
          {pending ? "Saving..." : "Save email choices"}
        </button>
      </div>
    </form>
  );
}
