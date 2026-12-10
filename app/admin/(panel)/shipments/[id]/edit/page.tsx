import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ShipmentForm from "@/components/admin/ShipmentForm";
import { updateShipmentAction } from "@/app/admin/actions";
import { activeCompanyOptions } from "@/lib/company-options";
import { getDb } from "@/lib/db";
import { shipmentFormDefaults } from "@/lib/shipment-defaults";
import { getShipmentForStaff } from "@/lib/shipments";
import { requireStaff } from "@/lib/staff-session";

export const metadata: Metadata = { title: "Edit shipment" };

export default async function EditShipmentPage({ params }: PageProps<"/admin/shipments/[id]/edit">) {
  const staff = await requireStaff("shipments.write");
  const { id } = await params;
  const db = await getDb();
  const data = await getShipmentForStaff(db, staff, id);
  if (!data) notFound();
  const companies = await activeCompanyOptions(db);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Edit {data.shipment.loadNumber}</h1>
          <p className="sub">Status and location change through &ldquo;Post an update&rdquo; so the timeline keeps its history.</p>
        </div>
      </div>
      <ShipmentForm
        action={updateShipmentAction.bind(null, id)}
        companies={companies}
        showRates={data.showRates}
        defaults={shipmentFormDefaults(data.shipment)}
        submitLabel="Save changes"
        cancelHref={`/admin/shipments/${id}`}
      />
    </>
  );
}
