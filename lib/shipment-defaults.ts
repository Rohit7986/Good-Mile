import { toLocalInput } from "@/lib/time";

/** Turns a shipment row into string values for the edit form. */
export function shipmentFormDefaults(s: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(s)) {
    if (v === null || v === undefined) out[k] = "";
    else if (v instanceof Date) out[k] = toLocalInput(v);
    else out[k] = String(v);
  }
  return out;
}
