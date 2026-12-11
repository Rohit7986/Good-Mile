"use client";

import { useActionState } from "react";
import { setupAdminAction } from "@/app/admin/actions";
import { FormMessage, TextField } from "./fields";

export default function SetupForm() {
  const [state, action, pending] = useActionState(setupAdminAction, null);
  return (
    <form action={action} className="form" style={{ gap: 16 }}>
      <FormMessage state={state} />
      <TextField state={state} name="name" label="Your name" required autoComplete="name" />
      <TextField state={state} name="email" label="Work email" type="email" required autoComplete="username" />
      <TextField state={state} name="password" label="Password" type="password" required autoComplete="new-password" hint="At least 12 characters." />
      <TextField state={state} name="confirm" label="Confirm password" type="password" required autoComplete="new-password" />
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Creating..." : "Create my admin login"}
      </button>
    </form>
  );
}
