const CLASS: Record<string, string> = {
  "Pickup Scheduled": "s-pickup",
  "En Route to Pickup": "s-pickup",
  "At Pickup": "s-pickup",
  Loaded: "s-transit",
  "In Transit": "s-transit",
  "At Delivery": "s-transit",
  "Delayed / Exception": "s-exception",
  Delivered: "s-delivered",
  Cancelled: "s-cancelled",
};

export default function StatusBadge({ status }: { status: string }) {
  return <span className={`adm-badge ${CLASS[status] ?? ""}`}>{status}</span>;
}
