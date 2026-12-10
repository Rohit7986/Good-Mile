"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { FormState } from "@/app/admin/actions";
import { FormMessage, SelectField, TextArea, TextField } from "./fields";

const EQUIPMENT = ["Refrigerated", "Dry Van", "Flatbed", "Power Only", "Other"];

type Props = {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  defaults?: Record<string, string>;
  companies: { id: string; name: string }[];
  showRates: boolean;
  submitLabel: string;
  cancelHref: string;
};

export default function ShipmentForm({ action, defaults, companies, showRates, submitLabel, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [equipment, setEquipment] = useState(state?.values?.equipment ?? defaults?.equipment ?? "");
  const f = { state, defaults };

  return (
    <form action={formAction} className="form" noValidate>
      <FormMessage state={state} />

      <div className="adm-panel">
        <fieldset>
          <legend>Customer</legend>
          <div className="fields">
            <SelectField {...f} name="companyId" label="Shipper company" options={companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="Not assigned yet" hint="Only this company's users will see the load in the portal." />
            <TextField {...f} name="customerReference" label="Customer PO / reference" />
          </div>
        </fieldset>
      </div>

      <div className="adm-panel">
        <fieldset>
          <legend>Pickup</legend>
          <div className="fields">
            <TextField {...f} name="originFacility" label="Facility name" />
            <TextField {...f} name="originAddress1" label="Address" />
            <TextField {...f} name="originAddress2" label="Address line 2" />
            <TextField {...f} name="originCity" label="City" required />
            <TextField {...f} name="originState" label="State" required placeholder="CA" maxLength={2} />
            <TextField {...f} name="originZip" label="ZIP" inputMode="numeric" />
            <TextField {...f} name="pickupStart" label="Pickup from (PT)" type="datetime-local" />
            <TextField {...f} name="pickupEnd" label="Pickup to (PT)" type="datetime-local" />
            <TextField {...f} name="pickupReference" label="Appointment / reference" />
          </div>
          <div className="internal-box">
            <div className="fields">
              <TextField {...f} name="originContact" label="Pickup contact (internal)" />
              <TextField {...f} name="originPhone" label="Pickup phone (internal)" inputMode="tel" />
            </div>
          </div>
        </fieldset>
      </div>

      <div className="adm-panel">
        <fieldset>
          <legend>Delivery</legend>
          <div className="fields">
            <TextField {...f} name="destFacility" label="Facility name" />
            <TextField {...f} name="destAddress1" label="Address" />
            <TextField {...f} name="destAddress2" label="Address line 2" />
            <TextField {...f} name="destCity" label="City" required />
            <TextField {...f} name="destState" label="State" required placeholder="OR" maxLength={2} />
            <TextField {...f} name="destZip" label="ZIP" required inputMode="numeric" hint="Customers need this ZIP to track the load." />
            <TextField {...f} name="deliveryStart" label="Delivery from (PT)" type="datetime-local" />
            <TextField {...f} name="deliveryEnd" label="Delivery to (PT)" type="datetime-local" />
            <TextField {...f} name="deliveryReference" label="Appointment / reference" />
          </div>
          <div className="internal-box">
            <div className="fields">
              <TextField {...f} name="destContact" label="Delivery contact (internal)" />
              <TextField {...f} name="destPhone" label="Delivery phone (internal)" inputMode="tel" />
            </div>
          </div>
        </fieldset>
      </div>

      <div className="adm-panel">
        <fieldset>
          <legend>Freight</legend>
          <div className="fields">
            <SelectField {...f} name="equipment" label="Equipment" options={EQUIPMENT} placeholder="Choose" onChange={setEquipment} />
            <TextField {...f} name="commodity" label="Commodity" />
            <TextField {...f} name="weightLbs" label="Weight (lbs)" inputMode="numeric" />
            <TextField {...f} name="pallets" label="Pallets" inputMode="numeric" />
            <TextField {...f} name="pieces" label="Pieces" inputMode="numeric" />
            {equipment === "Refrigerated" && (
              <>
                <TextField {...f} name="temperature" label="Set temperature" required inputMode="decimal" />
                <SelectField {...f} name="temperatureUnit" label="Unit" options={["F", "C"]} required />
              </>
            )}
            <TextArea {...f} name="handlingNotes" label="Special handling" wide />
          </div>
        </fieldset>
      </div>

      <div className="adm-panel internal-box" style={{ background: "#FAF8FE" }}>
        <fieldset>
          <legend className="internal-label">Carrier and money (internal only, never shown to customers)</legend>
          <div className="fields">
            <TextField {...f} name="carrierName" label="Carrier legal name" />
            <TextField {...f} name="carrierMc" label="Carrier MC" />
            <TextField {...f} name="carrierDot" label="Carrier USDOT" />
            <TextField {...f} name="carrierDispatcher" label="Carrier dispatcher / contact" />
            <TextField {...f} name="driverName" label="Driver name" />
            <TextField {...f} name="driverPhone" label="Driver phone" inputMode="tel" />
            {showRates && (
              <>
                <TextField {...f} name="carrierRate" label="Carrier rate ($)" inputMode="decimal" />
                <TextField {...f} name="customerRate" label="Customer rate ($)" inputMode="decimal" />
              </>
            )}
            <TextArea {...f} name="internalNotes" label="Internal notes" wide />
          </div>
        </fieldset>
      </div>

      <div className="actions">
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Saving..." : submitLabel}
        </button>
        <Link className="btn btn-outline" href={cancelHref}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
