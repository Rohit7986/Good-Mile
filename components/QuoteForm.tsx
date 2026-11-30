"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { site } from "@/lib/site";

const STATES =
  "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(
    " ",
  );
const EQUIPMENT = ["Refrigerated", "Dry Van", "Flatbed / Open Deck", "Power Only", "Other"];

type FieldProps = {
  id: string;
  label: string;
  type?: string;
  required?: boolean;
  wide?: boolean;
  hint?: string;
  options?: readonly string[];
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  onChange?: (value: string) => void;
};

function Field({ id, label, type = "text", required = true, wide, hint, options, inputProps, onChange }: FieldProps) {
  let control: ReactNode;
  if (options) {
    control = (
      <select id={id} name={id} required={required} defaultValue="" onChange={(e) => onChange?.(e.target.value)}>
        <option value="">Select</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    );
  } else if (type === "textarea") {
    control = <textarea id={id} name={id} required={required} />;
  } else {
    control = <input id={id} name={id} type={type} required={required} {...inputProps} />;
  }
  return (
    <div className={wide ? "field wide" : "field"}>
      <label htmlFor={id}>
        {label}
        {required ? null : <span className="optional"> (optional)</span>}
      </label>
      {control}
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/**
 * Request-a-Quote form (spec section 7.4).
 * The temperature fields appear only when refrigerated equipment is selected.
 * The form is not connected to a server yet: on submit it sends nothing and says so.
 */
export default function QuoteForm() {
  const [equipment, setEquipment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const isReefer = equipment === "Refrigerated";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <fieldset>
        <legend>Contact</legend>
        <div className="fields">
          <Field id="company" label="Company name" />
          <Field id="contact" label="Contact name" />
          <Field id="email" label="Email" type="email" />
          <Field id="phone" label="Phone" type="tel" />
        </div>
      </fieldset>

      <fieldset>
        <legend>Pickup</legend>
        <div className="fields">
          <Field id="pu-city" label="Pickup city" />
          <Field id="pu-state" label="Pickup state" options={STATES} />
          <Field id="pu-zip" label="Pickup ZIP" inputProps={{ inputMode: "numeric" }} />
          <Field id="pu-date" label="Pickup date" type="date" />
          <Field id="pu-time" label="Pickup time / appointment" required={false} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Delivery</legend>
        <div className="fields">
          <Field id="del-city" label="Delivery city" />
          <Field id="del-state" label="Delivery state" options={STATES} />
          <Field id="del-zip" label="Delivery ZIP" inputProps={{ inputMode: "numeric" }} />
          <Field id="del-date" label="Delivery date" type="date" required={false} />
          <Field id="del-time" label="Delivery time / appointment" required={false} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Freight</legend>
        <div className="fields">
          <Field id="equipment" label="Equipment type" options={EQUIPMENT} onChange={setEquipment} />
          <Field id="load-type" label="Load type" options={["Full Truckload", "LTL", "Other"]} />
          <Field id="commodity" label="Commodity" />
          <Field id="weight" label="Weight (lbs)" type="number" inputProps={{ min: 1 }} />
          <Field id="pallets" label="Pallet count" type="number" required={false} inputProps={{ min: 0 }} />
        </div>
        {isReefer ? (
          <div className="fields">
            <Field id="set-temp" label="Set temperature" type="number" inputProps={{ step: 1 }} />
            <Field id="temp-unit" label="Temperature unit" options={["F", "C"]} />
            <Field id="temp-type" label="Freight type" required={false} options={["Frozen", "Chilled", "Produce", "Other"]} />
            <Field id="reefer-mode" label="Continuous or cycle" required={false} options={["Continuous", "Cycle"]} />
          </div>
        ) : null}
        <div className="fields">
          <Field id="instructions" label="Special instructions" type="textarea" required={false} wide />
          <Field
            id="attachment"
            label="Shipment document"
            type="file"
            required={false}
            wide
            hint="PDF, image or Office file."
            inputProps={{ accept: ".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx" }}
          />
        </div>
      </fieldset>

      <div className={submitted ? "form-status is-visible" : "form-status"} role="status">
        {submitted
          ? `This form is not connected to a server yet. Nothing was sent. Please call ${site.phone} or email ${site.email.dispatch} for now.`
          : null}
      </div>

      <div className="actions">
        <button className="btn btn-primary" type="submit">
          Send quote request
        </button>
        <span style={{ color: "var(--muted)", fontSize: "15px" }}>
          Prefer to talk? Call <a href={site.phoneHref}>{site.phone}</a>.
        </span>
      </div>
    </form>
  );
}
