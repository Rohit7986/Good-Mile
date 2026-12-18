"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/actions";
import { FormMessage, SelectField, TextArea, TextField } from "./fields";

/** Status, notes and (for quotes) amount and assignee. */
export default function LeadUpdateForm({
  action,
  defaults,
  statuses,
  staff,
  showAmount,
  canEdit,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  defaults: Record<string, string>;
  statuses: readonly string[];
  staff?: { id: string; name: string }[];
  showAmount?: boolean;
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const f = { state, defaults };
  return (
    <form action={formAction} className="form" noValidate>
      <FormMessage state={state} />
      <fieldset disabled={!canEdit}>
        <div className="fields">
          <SelectField {...f} name="status" label="Status" required options={statuses} />
          {staff && <SelectField {...f} name="assignedTo" label="Assigned to" options={staff.map((s) => ({ value: s.id, label: s.name }))} placeholder="Nobody yet" />}
          {showAmount && <TextField {...f} name="quotedAmount" label="Quoted amount ($)" inputMode="decimal" hint="Internal. Never shown to the customer by the website." />}
          <TextArea {...f} name="internalNotes" label="Internal notes" wide rows={4} />
        </div>
      </fieldset>
      {canEdit && (
        <div className="actions">
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "Saving..." : "Save"}
          </button>
        </div>
      )}
    </form>
  );
}
