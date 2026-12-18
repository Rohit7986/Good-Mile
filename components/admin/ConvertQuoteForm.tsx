"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/actions";
import { FormMessage, SelectField } from "./fields";

export default function ConvertQuoteForm({
  action,
  companies,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  companies: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form" style={{ gap: 14 }}>
      <FormMessage state={state} />
      <SelectField state={state} name="companyId" label="Shipper company" options={companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="Assign later" hint="Add the company under Customers first if it is new." />
      <div className="actions">
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Creating..." : "Create shipment from this quote"}
        </button>
      </div>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>Copies lane, dates, equipment, freight and reefer details, marks the quote Won, and opens the shipment to add carrier and times.</p>
    </form>
  );
}
