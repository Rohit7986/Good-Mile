"use client";

import { useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { sendForm, type SendState } from "@/lib/sendForm";

type Props = {
  className?: string;
  style?: CSSProperties;
  /** Shown after submit when the form is not connected, or when sending fails. */
  notice: string;
  /** When set, the form is emailed with this subject. Leave unset for forms that must not send (tracking, login). */
  subject?: string;
  /** Shown after the email was sent. */
  success?: string;
  children: ReactNode;
};

/**
 * With `subject`: emails the form (see lib/sendForm.ts) and reports the real result.
 * Without it: sends nothing and says so, instead of pretending the message went through.
 */
export default function StaticForm({ className, style, notice, subject, success, children }: Props) {
  const [state, setState] = useState<SendState>("idle");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subject) {
      setState("error");
      return;
    }
    if (state === "sending") return;
    const form = event.currentTarget;
    setState("sending");
    const ok = await sendForm(form, subject);
    if (ok) form.reset();
    setState(ok ? "sent" : "error");
  }

  let message: string | null = null;
  if (state === "sending") message = "Sending...";
  if (state === "sent") message = success ?? "Thank you. Your message was sent. We will get back to you shortly.";
  if (state === "error") message = notice;

  return (
    <form className={className} style={style} onSubmit={onSubmit} aria-busy={state === "sending"}>
      {subject ? (
        <input type="text" name="_honey" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ display: "none" }} />
      ) : null}
      {children}
      <div className={message ? "form-status is-visible" : "form-status"} role="status">
        {message}
      </div>
    </form>
  );
}
