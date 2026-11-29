import { getLocalTimeZone, today } from "@internationalized/date";

const zoneCache = new Map<string, boolean>();

/** Whether `zone` is an IANA zone this runtime knows (`Intl` accepts it). */
function zoneKnown(zone: string): boolean {
  let known = zoneCache.get(zone);
  if (known === undefined) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: zone });
      known = true;
    } catch {
      known = false;
    }
    zoneCache.set(zone, known);
  }
  return known;
}

/** 사용자 결정 7 — the component's `timeZone` when known, else the browser's zone. */
export function resolveScheduleTimeZone(timeZone: unknown): string {
  if (typeof timeZone === "string") {
    const zone = timeZone.trim();
    if (zone !== "" && zoneKnown(zone)) return zone;
  }
  return getLocalTimeZone();
}

/** Today in the component's zone (`resolveScheduleTimeZone`) as an ISO day — an EventCalendar's start. */
export function scheduleToday(timeZone: unknown): string {
  return today(resolveScheduleTimeZone(timeZone)).toString();
}
