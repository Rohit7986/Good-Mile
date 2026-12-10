"use client";

import type { ReactNode } from "react";
import type { FormState } from "@/app/admin/actions";

type Common = {
  name: string;
  label: string;
  state: FormState;
  defaults?: Record<string, string>;
  required?: boolean;
  hint?: string;
  wide?: boolean;
};

function current(name: string, state: FormState, defaults?: Record<string, string>) {
  return state?.values?.[name] ?? defaults?.[name] ?? "";
}

function Shell({ name, label, state, required, hint, wide, children }: Common & { children: ReactNode }) {
  const err = state?.fieldErrors?.[name];
  return (
    <div className={`field${wide ? " wide" : ""}${err ? " has-err" : ""}`}>
      <label htmlFor={`f-${name}`}>
        {label} {!required && <span className="optional">(optional)</span>}
      </label>
      {children}
      {err ? (
        <span className="err" id={`e-${name}`}>
          {err}
        </span>
      ) : hint ? (
        <span className="hint">{hint}</span>
      ) : null}
    </div>
  );
}

export function TextField(props: Common & { type?: string; placeholder?: string; inputMode?: "numeric" | "decimal" | "tel" | "email"; autoComplete?: string; maxLength?: number }) {
  const { name, state, defaults, required, type = "text", placeholder, inputMode, autoComplete, maxLength } = props;
  const err = state?.fieldErrors?.[name];
  return (
    <Shell {...props}>
      <input
        id={`f-${name}`}
        name={name}
        type={type}
        // key forces the value to refresh after a failed submit
        key={`${name}:${current(name, state, defaults)}`}
        defaultValue={current(name, state, defaults)}
        required={required}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete ?? "off"}
        maxLength={maxLength}
        aria-invalid={err ? true : undefined}
        aria-describedby={err ? `e-${name}` : undefined}
      />
    </Shell>
  );
}

export function TextArea(props: Common & { rows?: number }) {
  const { name, state, defaults, required, rows = 3 } = props;
  return (
    <Shell {...props}>
      <textarea id={`f-${name}`} name={name} rows={rows} key={`${name}:${current(name, state, defaults)}`} defaultValue={current(name, state, defaults)} required={required} />
    </Shell>
  );
}

export function SelectField(props: Common & { options: readonly (string | { value: string; label: string })[]; placeholder?: string; onChange?: (v: string) => void }) {
  const { name, state, defaults, required, options, placeholder, onChange } = props;
  return (
    <Shell {...props}>
      <select
        id={`f-${name}`}
        name={name}
        key={`${name}:${current(name, state, defaults)}`}
        defaultValue={current(name, state, defaults)}
        required={required}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const v = typeof o === "string" ? o : o.value;
          const l = typeof o === "string" ? o : o.label;
          return (
            <option key={v} value={v}>
              {l}
            </option>
          );
        })}
      </select>
    </Shell>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state?.error) return <div className="alert alert-err" role="alert">{state.error}</div>;
  if (state?.ok) return <div className="alert alert-ok" role="status">{state.ok}</div>;
  return null;
}
