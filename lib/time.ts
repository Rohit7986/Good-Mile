/*
 * Good Mile works in Pacific time (Elk Grove, CA). Staff type dates in Pacific time,
 * the database stores UTC, and every screen shows Pacific time with a "PT" label.
 */

export const BUSINESS_TZ = "America/Los_Angeles";

function offsetMinutes(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return (asUtc - date.getTime()) / 60000;
}

/** "2026-12-10T14:30" typed in Pacific time -> Date (UTC). Empty -> null. */
export function parseLocalDateTime(value: string | null | undefined, timeZone = BUSINESS_TZ): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value.trim());
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let result = guess - offsetMinutes(new Date(guess), timeZone) * 60000;
  // Second pass handles the hour around daylight saving changes.
  result = guess - offsetMinutes(new Date(result), timeZone) * 60000;
  return new Date(result);
}

/** Date -> "2026-12-10T14:30" in Pacific time, for datetime-local inputs. */
export function toLocalInput(date: Date | null | undefined, timeZone = BUSINESS_TZ): string {
  if (!date) return "";
  const shifted = new Date(date.getTime() + offsetMinutes(date, timeZone) * 60000);
  return shifted.toISOString().slice(0, 16);
}

export function formatDateTime(date: Date | null | undefined, timeZone = BUSINESS_TZ): string {
  if (!date) return "";
  return (
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date) + " PT"
  );
}

export function formatDate(date: Date | null | undefined, timeZone = BUSINESS_TZ): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(date);
}

/** Start and end of "today" in Pacific time, as UTC Dates. */
export function businessDayBounds(now = new Date(), timeZone = BUSINESS_TZ): { start: Date; end: Date } {
  const day = toLocalInput(now, timeZone).slice(0, 10);
  const start = parseLocalDateTime(`${day}T00:00`, timeZone)!;
  const end = new Date(start.getTime() + 24 * 3600 * 1000);
  return { start, end };
}
