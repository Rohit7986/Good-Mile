import type { Metadata } from "next";
import ShipmentForm from "@/components/admin/ShipmentForm";
import { createShipmentAction } from "@/app/admin/actions";
import { activeCompanyOptions } from "@/lib/company-options";
import { getDb } from "@/lib/db";
import { can } from "@/lib/permissions";
import { requireStaff } from "@/lib/staff-session";

export const metadata: Metadata = { title: "New shipment" };

export default async function NewShipmentPage() {
  const staff = await requireStaff("shipments.write");
  const companies = await activeCompanyOptions(await getDb());
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>New shipment</h1>
          <p className="sub">A load number and a random public tracking number are created when you save.</p>
        </div>
      </div>
      <ShipmentForm
        action={createShipmentAction}
        companies={companies}
        showRates={can(staff.role, "rates.read")}
        defaults={{ temperatureUnit: "F" }}
        submitLabel="Create shipment"
        cancelHref="/admin/shipments"
      />
    </>
  );
}
