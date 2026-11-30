"use client";

import { useState, type CSSProperties, type FormEvent, type ReactNode } from "react";

type Props = {
  className?: string;
  style?: CSSProperties;
  /** Shown after submit while the form has no backend. */
  notice: string;
  children: ReactNode;
};

/**
 * A form that is not connected to a server yet.
 * On submit it sends nothing and says so, instead of pretending the message went through.
 * Replace this with a Server Action or an API call when the backend exists.
 */
export default function StaticForm({ className, style, notice, children }: Props) {
  const [submitted, setSubmitted] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <form className={className} style={style} onSubmit={onSubmit}>
      {children}
      <div className={submitted ? "form-status is-visible" : "form-status"} role="status">
        {submitted ? notice : null}
      </div>
    </form>
  );
}
