# Good Mile admin: user guide

A short guide for Good Mile staff. Sign in at **goodmile.org/admin**. All times are Pacific.

## Daily work

**Dashboard.** Counts of active loads, in transit, at pickup or delivery, exceptions, deliveries due today, documents awaiting action (delivered loads still missing a POD or invoice), and new quote requests, carrier inquiries and messages. Click a tile to open the list.

**New load.** Shipments > New shipment. Fill in the customer, pickup and delivery, freight, and carrier. The system gives a load number (GM-1001) for internal use and a random tracking number for the customer. Refrigerated loads need a temperature.

**Update a load.** Open the load > Add update. Choose the status, time, city and state (and map position if known), ETA, and a note.
- **Customer** updates change the status and show on tracking and in the portal.
- **Internal** updates are notes only; customers never see them.
- History is never overwritten: every update is kept on the timeline.

**Documents.** Open the load > Documents > upload a BOL, POD, invoice and so on.
- New files are **Internal**. Switch to **Shipper** to share in the portal.
- Rate confirmations always stay internal.
- Accounting can manage invoices only.

**Quotes.** Quote requests come from the website. Set the status, assign a person, add the quoted amount and notes. When won, use **Convert to shipment**: the lane and freight are copied for you.

**Carrier inquiries and messages.** From the website forms. Update the status as you work them. Verify authority and insurance before tendering a load.

## Customers and the shipper portal

- **Customers.** Company details and status. Inactive blocks the whole company from the portal.
- **Shipper portal users.** Inside a customer: invite people, change role or status, send a reset link, reset two-step login, or move a person to another company (needs the confirm tick).
- Customers see only their own loads, the customer updates, and documents marked Shipper.

## Your account

**My security.**
- Turn on two-step login with an authenticator app, and save the backup codes.
- See your signed-in devices, and sign out of all other devices.

**Forgot password.** Use the link on the sign-in page. The email link works for 1 hour.

## Super Admin only

**Staff users.**
- Invite staff and choose their role.
- Disable a leaver (signs them out at once).
- Reset two-step login for a lost phone, or sign someone out everywhere.

**Settings.**
- **Verify page.** Type the authority and bond wording, but only after checking the FMCSA record, then tick "Show".
- **Staff two-step login.** Require it for all staff.
- **Customer email notifications.** Switch on or off.

**Audit log.** Every sign-in, change and download, with who and when. It cannot be edited.

## If something goes wrong

- A page shows an error: try again. If it keeps happening, note the time and contact ITS.
- An email did not arrive: the record is always saved first, so nothing is lost. Customer emails show their status on the load page.
- Wrong data saved: see the before and after values in the Audit log, and correct the record.

For backups and recovery, see `docs/operations.md`.
