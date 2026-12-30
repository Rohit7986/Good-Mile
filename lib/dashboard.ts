import { and, count, eq, gte, inArray, lt, notInArray } from "drizzle-orm";
import type { Actor } from "@/lib/audit";
import { shipments, type DB } from "@/lib/db";
import { can } from "@/lib/permissions";
import { PermissionError, listShipments, missingPaperwork } from "@/lib/shipments";
import { businessDayBounds } from "@/lib/time";

export async function getDashboard(db: DB, actor: Actor) {
  if (!can(actor.role, "shipments.read")) throw new PermissionError("No access");
  const done = ["Delivered", "Cancelled"];
  const { start, end } = businessDayBounds();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const n = async (where: ReturnType<typeof and>) => (await db.select({ n: count() }).from(shipments).where(where))[0].n;

  const [active, inTransit, atStops, exceptions, dueToday, deliveredWeek, paperwork, recent] = await Promise.all([
    n(notInArray(shipments.status, done)),
    n(eq(shipments.status, "In Transit")),
    n(inArray(shipments.status, ["At Pickup", "At Delivery"])),
    n(eq(shipments.status, "Delayed / Exception")),
    n(and(notInArray(shipments.status, done), gte(shipments.deliveryStart, start), lt(shipments.deliveryStart, end))),
    n(and(eq(shipments.status, "Delivered"), gte(shipments.deliveredAt, weekAgo))),
    n(missingPaperwork()),
    listShipments(db, actor, { view: "all", limit: 8 }),
  ]);
  return { active, inTransit, atStops, exceptions, dueToday, deliveredWeek, paperwork, recent };
}
