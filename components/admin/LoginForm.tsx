"use client";

import { useActionState } from "react";
import { signInAction } from "@/app/admin/actions";
import { FormMessage, TextField } from "./fields";

export default function LoginForm() {
  const [state, formAction, pending] = useActionState(signInAction, null);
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
