"use client";

import { useState, type CSSProperties, type FormEvent, type ReactNode } from "react";

/**
 * A form that sends nothing and says so (used by the shipper login page until the portal is live).
 * Website forms that do send use PublicForm.
 */
export default function StaticForm({ className, style, notice, children }: { className?: string; style?: CSSProperties; notice: string; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShown(true);
  }
  return (
    <form className={className} style={style} onSubmit={onSubmit}>
      {children}
      <div className={shown ? "form-status is-visible" : "form-status"} role="status">
        {shown ? notice : null}
      </div>
    </form>
  );
}
