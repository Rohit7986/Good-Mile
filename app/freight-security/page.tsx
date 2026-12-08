import { redirect } from "next/navigation";

// Freight Security now lives on the Shippers page (client feedback, December 2026).
// next.config.ts redirects this path; this file is the fallback.
export default function FreightSecurityPage() {
  redirect("/shippers#freight-security");
}
