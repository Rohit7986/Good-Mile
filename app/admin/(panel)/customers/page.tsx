import type { Metadata } from "next";
import Link from "next/link";
import CompanyForm from "@/components/admin/CompanyForm";
import { createCompanyAction } from "@/app/admin/actions";
import { listCompanies } from "@/lib/companies";
import { getDb } from "@/lib/db";
import { can } from "@/lib/permissions";
import { requireStaff } from "@/lib/staff-session";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage() {
  const staff = await requireStaff("companies.read");
  const rows = await listCompanies(await getDb(), staff);
  const canWrite = can(staff.role, "companies.write");
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Customers</h1>
          <p className="sub">Shipper companies. Portal users will be added to these companies in the next milestone.</p>
        </div>
      </div>
      <div className="adm-grid">
        <div className="adm-panel" style={{ padding: 0 }}>
          {rows.length === 0 ? (
            <p className="empty">No customers yet.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Location</th>
                  <th>Loads</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/admin/customers/${c.id}`}>{c.name}</Link>
                    </td>
                    <td className="muted">{[c.city, c.state].filter(Boolean).join(", ")}</td>
                    <td>{c.loads}</td>
                    <td>
                      <span className={`adm-badge ${c.status === "active" ? "s-delivered" : "s-cancelled"}`}>{c.status === "active" ? "Active" : "Inactive"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {canWrite && (
          <div className="adm-panel">
            <h2>Add a customer</h2>
            <CompanyForm action={createCompanyAction} defaults={{ status: "active" }} submitLabel="Add customer" canEdit />
          </div>
        )}
      </div>
    </>
  );
}
