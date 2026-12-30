"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import type { PublicFormState } from "@/app/(site)/form-actions";
import { track, type EventName } from "@/lib/analytics";
import { getRecaptchaToken, loadRecaptcha } from "./recaptcha";

/*
 * Website form that saves through a server action (database first, then staff email).
 * Gets a reCAPTCHA token on submit, shows field errors next to the fields,
 * and keeps what the person typed if something needs fixing.
 */
export default function PublicForm({
  action,
  recaptchaAction,
  success,
  className = "form",
  style,
  onSuccess,
  trackEvent,
  children,
}: {
  action: (fd: FormData) => Promise<PublicFormState>;
  recaptchaAction: "quote" | "contact" | "carrier";
  success: string;
  className?: string;
  style?: CSSProperties;
  onSuccess?: () => void;
  /** Analytics event on success (name only, no form data). */
  trackEvent?: EventName;
  children: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<PublicFormState>(null);
  const [pending, setPending] = useState(false);

  // Load reCAPTCHA when the person starts filling the form, so the page itself stays fast.
  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    const start = () => loadRecaptcha().catch(() => {});
    form.addEventListener("focusin", start, { once: true });
    return () => form.removeEventListener("focusin", start);
  }, []);

  // Mark invalid fields and put the message under each one.
  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    form.querySelectorAll(".field-error").forEach((el) => el.remove());
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    const errors = state?.fieldErrors ?? {};
    let first: HTMLElement | null = null;
    for (const [name, msg] of Object.entries(errors)) {
      const el = form.elements.namedItem(name);
      if (!(el instanceof HTMLElement)) continue;
      el.setAttribute("aria-invalid", "true");
      const note = document.createElement("span");
      note.className = "field-error";
      note.id = `err-${name}`;
      note.textContent = msg;
      el.setAttribute("aria-describedby", note.id);
      el.closest(".field")?.appendChild(note);
      first ??= el;
    }
    first?.focus();
  }, [state]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const form = e.currentTarget;
    setPending(true);
    setState(null);
    const fd = new FormData(form);
    fd.set("g-token", await getRecaptchaToken(recaptchaAction));
    let result: PublicFormState;
    try {
      result = await action(fd);
    } catch {
      result = { error: "Something went wrong. Please try again, or call (916) 743-0050." };
    }
    setPending(false);
    setState(result);
    if (result?.ok) {
      form.reset();
      if (trackEvent) track(trackEvent);
      onSuccess?.();
    }
  }

  const message = pending ? "Sending..." : state?.ok ? success : state?.error ?? null;
  return (
    <form ref={ref} className={className} style={style} onSubmit={onSubmit} noValidate aria-busy={pending}>
      <input type="text" name="_honey" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ display: "none" }} />
      {children}
      <div className={`form-status${message ? " is-visible" : ""}${state?.ok ? " is-ok" : state?.error ? " is-error" : ""}`} role={state?.error ? "alert" : "status"}>
        {message}
      </div>
      <p className="recaptcha-note">
        This form is protected by reCAPTCHA. Google&apos;s <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Privacy Policy</a> and{" "}
        <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Terms of Service</a> apply.
      </p>
    </form>
  );
}
