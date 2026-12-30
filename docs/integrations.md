# Good Mile: integration points for Phase 2

Spec section 5 (Phase 2) and section 19, item 11. Phase 1 is manual, but each manual step goes through one function on the server, so a TMS, tracking provider or other system can call the same function later instead of a person.

## Where to plug in

| Future system | Hook in the code today | What to add |
| --- | --- | --- |
| TMS (loads in and out) | `createShipment` and `updateShipment` in `lib/shipments.ts`. Field list and checks in `shipmentInput`. | An authenticated API route (for example `app/api/integrations/tms/route.ts`) with its own API key per system, calling these functions with a system actor. Map the TMS load ID into a new column (`external_ref`) when the TMS is chosen. |
| Real-time tracking (Descartes MacroPoint or similar) | `addShipmentEvent` in `lib/shipments.ts` updates status, location, ETA and the public timeline in one step. Events have a `source` column (`manual` today) and shipments have `tracking_provider_ref`. | A webhook route that checks the provider's signature, finds the load by `tracking_provider_ref`, and calls `addShipmentEvent` with `source` set to the provider name. Public tracking and the portal need no change. |
| Carrier onboarding and monitoring (MyCarrierPortal, Highway, Carrier411) | Carrier inquiries are stored in `carrier_inquiries`; carrier fields on the load are `carrier_name`, `carrier_mc`, `carrier_dot`. | A `carriers` table fed by the provider, then pick a carrier on the load instead of typing it. Keep the public site free of vendor names until contracts are signed (spec 7.8). |
| Quote / rating engine | Quote requests are stored in `quote_requests` with all lane and freight fields in `details`; "Won" converts to a load (`lib/leads.ts`). | Call the engine when a request arrives and save the suggested price in `quoted_amount` for staff to review. |
| EDI / API for shippers | Portal data rules in `lib/portal.ts` already limit every query to one company and to customer-safe fields. | API keys per customer company, and read-only endpoints that reuse `listPortalShipments`, `getPortalShipment` and `listPortalDocuments`. |
| Customer SMS / email | `notifyCustomers` in `lib/notifications.ts`, called on load created, pickup, in transit, exception, delivered and POD. Every attempt is kept in the `notifications` table. | Email works now (off by default, Settings). For SMS, add a phone field to portal users and a second channel inside `notifyCustomers`. |
| Accounting / invoicing | Invoices are documents of type Invoice; rates are `customer_rate` and `carrier_rate` on the load (staff only). | Export delivered loads with rates and invoice numbers, or push them to the accounting system's API. |

## Rules for any integration

- Always go through the functions above, never write to the tables directly, so checks and the audit log stay in place.
- Give each system its own key and its own audit actor, so the audit log shows which system changed what.
- Never send rates, carrier or driver details to public tracking or the portal. The portal and tracking functions already strip them.
- Swap providers in one place: email in `lib/email.ts`, file storage in `lib/storage.ts`, virus scan in `lib/scan.ts`, map style in `components/TrackingMap.tsx`.
