"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/actions";
import { FormMessage, SelectField, TextArea, TextField } from "./fields";

export default function CompanyForm({
  action,
  defaults,
  submitLabel,
  canEdit,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  defaults?: Record<string, string>;
  submitLabel: string;
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const f = { state, defaults };
  return (
    <form action={formAction} className="form" noValidate>
      <FormMessage state={state} />
      <fieldset disabled={!canEdit}>
        <div className="fields">
          <TextField {...f} name="name" label="Company name" required wide />
          <SelectField {...f} name="status" label="Status" required options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
          <TextField {...f} name="billingEmail" label="Billing email" type="email" />
          <TextField {...f} name="phone" label="Phone" inputMode="tel" />
          <TextField {...f} name="city" label="City" />
          <TextField {...f} name="state" label="State" maxLength={2} />
          <TextArea {...f} name="internalNotes" label="Internal notes" wide />
        </div>
      </fieldset>
      {canEdit && (
        <div className="actions">
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "Saving..." : submitLabel}
          </button>
        </div>
      )}
    </form>
  );
}
