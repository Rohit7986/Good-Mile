import type { Metadata } from "next";
import DocTable from "@/components/portal/DocTable";
import { getDb } from "@/lib/db";
import { listPortalDocuments } from "@/lib/portal";
import { requireShipper } from "@/lib/portal-session";

export const metadata: Metadata = { title: "Documents" };

export default async function PortalDocumentsPage() {
  const s = await requireShipper();
  const docs = await listPortalDocuments(await getDb(), s);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Documents</h1>
          <p className="sub">BOLs, PODs, invoices and other papers Good Mile has shared with {s.companyName}.</p>
        </div>
      </div>
      <div className="adm-panel" style={{ padding: 0 }}>
        <DocTable docs={docs} showLoad empty="No documents shared yet." />
      </div>
    </>
  );
}
