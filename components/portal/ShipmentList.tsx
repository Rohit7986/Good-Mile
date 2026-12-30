import Link from "next/link";
import StatusBadge from "@/components/admin/StatusBadge";
import { formatDate, formatDateTime } from "@/lib/time";

type Row = {
  id: string;
  trackingNumber: string;
  customerReference: string | null;
  status: string;
  originCity: string;
  originState: string;
  destCity: string;
  destState: string;
  pickupStart: Date | null;
  deliveryStart: Date | null;
  eta: Date | null;
  deliveredAt: Date | null;
  updatedAt: Date;
};

export default function ShipmentList({ rows, empty, history = false }: { rows: Row[]; empty: string; history?: boolean }) {
  if (rows.length === 0) return <p className="empty">{empty}</p>;
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Tracking number</th>
            <th>Your reference</th>
            <th>Lane</th>
            <th>{history ? "Delivered" : "Pickup"}</th>
            <th>{history ? "Status" : "Delivery / ETA"}</th>
            {!history && <th>Status</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <td>
                <Link href={`/portal/shipments/${s.id}`} className="mono">
                  {s.trackingNumber}
                </Link>
              </td>
              <td>{s.customerReference ?? <span className="muted">None</span>}</td>
              <td>
                {s.originCity}, {s.originState} to {s.destCity}, {s.destState}
              </td>
              {history ? (
                <>
                  <td>{s.deliveredAt ? formatDate(s.deliveredAt) : <span className="muted">Not delivered</span>}</td>
                  <td>
                    <StatusBadge status={s.status} />
                  </td>
                </>
              ) : (
                <>
                  <td>{s.pickupStart ? formatDateTime(s.pickupStart) : <span className="muted">To be confirmed</span>}</td>
                  <td>{s.eta ? formatDateTime(s.eta) : s.deliveryStart ? formatDateTime(s.deliveryStart) : <span className="muted">To be confirmed</span>}</td>
                  <td>
                    <StatusBadge status={s.status} />
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
