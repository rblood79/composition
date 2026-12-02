import { readScheduleInstant } from "../../collections/scheduleSpan";

interface DatedItem {
  key: string;
  start: unknown;
  end?: unknown;
}

/** Touching half-open spans share a lane. A milestone occupies its instant. */
export function ganttLanes<T extends DatedItem>(
  items: readonly T[],
  zone: string,
) {
  const sorted = items
    .flatMap((item) => {
      const start = readScheduleInstant(item.start, zone)?.instant;
      if (start === undefined) return [];
      return [
        {
          item,
          start,
          end: readScheduleInstant(item.end, zone)?.instant ?? start,
        },
      ];
    })
    .sort((a, b) => a.start - b.start || a.item.key.localeCompare(b.item.key));
  const ends: number[] = [];
  const lanes = new Map<string, number>();
  for (const { item, start, end } of sorted) {
    const free = ends.findIndex((value) => value <= start);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = Math.max(start + 1, end);
    lanes.set(item.key, lane);
  }
  return { lanes, count: Math.max(1, ends.length) };
}
