import Link from "next/link";
import { formatDateTime } from "@/lib/time";

type Doc = { id: string; type: string; filename: string; contentType: string | null; sizeBytes: number | null; reference: string | null; createdAt: Date; shipmentId: string; trackingNumber: string; customerReference: string | null };

const size = (n: number | null) => (n == null ? "" : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export default function DocTable({ docs, showLoad = false, empty }: { docs: Doc[]; showLoad?: boolean; empty: string }) {
  if (docs.length === 0) return <p className="empty">{empty}</p>;
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Document</th>
            <th>Type</th>
            {showLoad && <th>Load</th>}
            <th>Added</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => {
            const viewable = /^(application\/pdf|image\/(jpeg|png))$/.test(d.contentType ?? "");
            return (
              <tr key={d.id}>
                <td>
                  <strong>{d.filename}</strong>
                  <div className="muted">
                    {size(d.sizeBytes)}
                    {d.reference ? ` · Ref ${d.reference}` : ""}
                  </div>
                </td>
                <td>{d.type}</td>
                {showLoad && (
                  <td>
                    <Link href={`/portal/shipments/${d.shipmentId}`} className="mono">
                      {d.trackingNumber}
                    </Link>
                    {d.customerReference && <div className="muted">{d.customerReference}</div>}
                  </td>
                )}
                <td className="muted">{formatDateTime(d.createdAt)}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {viewable && (
                    <a href={`/api/portal/documents/${d.id}?view=1`} target="_blank" rel="noopener" style={{ marginRight: 12 }}>
                      View
                    </a>
                  )}
                  <a href={`/api/portal/documents/${d.id}`}>Download</a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
