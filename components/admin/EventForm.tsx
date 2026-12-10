"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/app/admin/actions";
import { FormMessage, SelectField, TextArea, TextField } from "./fields";

const STATUSES = ["Pickup Scheduled", "En Route to Pickup", "At Pickup", "Loaded", "In Transit", "Delayed / Exception", "At Delivery", "Delivered", "Cancelled"];

export default function EventForm({
  action,
  currentStatus,
  now,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  currentStatus: string;
  now: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [visibility, setVisibility] = useState("customer");
  // After a successful save, start a clean form.
  const defaults: Record<string, string> = { status: currentStatus, occurredAt: now, visibility };
  const f = { state: state?.ok ? null : state, defaults };

  return (
    <form action={formAction} className="form" noValidate key={state?.at ?? "form"}>
      <FormMessage state={state} />
      <fieldset>
        <div className="fields">
          <SelectField
            {...f}
            name="visibility"
            label="Who sees this"
            required
            options={[
              { value: "customer", label: "Customer update (moves status and tracking)" },
              { value: "internal", label: "Internal note only" },
            ]}
            onChange={setVisibility}
            wide
          />
          <SelectField {...f} name="status" label="Status" required options={STATUSES} />
          <TextField {...f} name="occurredAt" label="When (PT)" type="datetime-local" required />
          {visibility === "customer" && (
            <>
              <TextField {...f} name="city" label="Last reported city" />
              <TextField {...f} name="state" label="State" placeholder="CA" maxLength={2} />
              <TextField {...f} name="lat" label="Latitude" inputMode="decimal" hint="For the map. Optional." />
              <TextField {...f} name="lng" label="Longitude" inputMode="decimal" />
              <TextField {...f} name="eta" label="New ETA (PT)" type="datetime-local" />
              <TextArea {...f} name="customerNote" label="Note for the customer" wide rows={2} hint="Shown on the public tracking page. Keep it short and factual." />
            </>
          )}
          <TextArea {...f} name="internalNote" label="Internal note" wide rows={2} hint="Staff only. Never shown to customers." />
        </div>
      </fieldset>
      <div className="actions">
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Saving..." : visibility === "customer" ? "Post update" : "Add note"}
        </button>
      </div>
    </form>
  );
}
