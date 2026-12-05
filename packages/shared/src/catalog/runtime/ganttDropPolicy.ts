import {
  readScheduleInstant,
  scheduleWallDay,
  scheduleWallDayStart,
  scheduleWallOf,
  SCHEDULE_DAY_MS,
} from "../../collections/scheduleSpan";
import { ganttHolidayThrough } from "./tableTimelineDates";
import type { GanttScene } from "./tableTimelineEditing";

type Interval = { start: number; end: number };

/** Resource overlap is half-open. Existing conflicting source data remains visible. */
export function ganttDropRange(
  scene: GanttScene,
  track: string,
  key: string | undefined,
  proposal: Interval,
  mode: "move" | "start" | "end" | "create",
): Interval | undefined {
  const policy = scene.overlap;
  if (policy === "allow") return proposal;
  const neighbors = scene.tasks
    .filter((t) => t.track === track && t.key !== key)
    .flatMap((t) => {
      const start = readScheduleInstant(t.start, scene.zone)?.instant;
      const end = readScheduleInstant(t.end, scene.zone)?.instant ?? start;
      return start !== undefined && end !== undefined && end >= start
        ? [{ start, end }]
        : [];
    });
  const conflicts = (r: Interval) =>
    neighbors.some((n) => n.start < r.end && r.start < n.end);
  if (policy === "reject" || !key)
    return conflicts(proposal) ? undefined : proposal;
  const original = scene.tasks.find((t) => t.key === key);
  const anchor = readScheduleInstant(original?.start, scene.zone)?.instant;
  const until =
    readScheduleInstant(original?.end, scene.zone)?.instant ?? anchor;
  if (anchor == null || until == null) return;
  let floor = -Infinity,
    ceiling = Infinity;
  for (const neighbor of neighbors) {
    if (neighbor.end <= anchor) floor = Math.max(floor, neighbor.end);
    else if (neighbor.start >= until)
      ceiling = Math.min(ceiling, neighbor.start);
  }
  if (mode === "start")
    return {
      ...proposal,
      start: Math.min(proposal.end, Math.max(floor, proposal.start)),
    };
  if (mode === "end")
    return {
      ...proposal,
      end: Math.max(proposal.start, Math.min(ceiling, proposal.end)),
    };
  const duration = proposal.end - proposal.start;
  const start = Math.min(Math.max(proposal.start, floor), ceiling - duration);
  return start < floor ? undefined : { start, end: start + duration };
}

/** The last day a schedule date can name (ISO `YYYY-MM-DD` — a later day has no such text). */
const LAST_SCHEDULE_DAY = Date.parse("9999-12-31T00:00:00Z");

/**
 * A whole-day move preserves its number of working days across weekends, holidays and DST.
 * Undefined when no working day is left for it (holidays to 9999-12-31 — the move is refused, not
 * placed in a holiday: Codex 종료 리뷰 2026-12-05).
 */
export function workingDayMove(
  scene: GanttScene,
  original: Interval,
  proposedStart: number,
): Interval | undefined {
  const zone = scene.zone,
    day = (n: number) => scheduleWallDay(scheduleWallOf(n, zone));
  const weekdayOff = (d: number) =>
    scene.nonWorkingDays.includes(new Date(d).getUTCDay());
  // The first working day from `d` on — a holiday period is passed in one step.
  const working = (d: number): number | undefined => {
    for (;;) {
      if (d > LAST_SCHEDULE_DAY) return undefined;
      const through = ganttHolidayThrough(scene.holidays, d);
      if (through !== undefined) d = through + SCHEDULE_DAY_MS;
      else if (weekdayOff(d)) d += SCHEDULE_DAY_MS;
      else return d;
    }
  };
  const first = day(original.start),
    last = day(original.end);
  const from = working(day(proposedStart));
  if (from === undefined) return undefined;
  let days = 0;
  for (
    let d = working(first);
    d !== undefined && d < last;
    d = working(d + SCHEDULE_DAY_MS)
  )
    ++days;
  let to = from;
  for (; days > 0; --days) {
    const next = working(to);
    if (next === undefined) return undefined;
    to = next + SCHEDULE_DAY_MS;
  }
  // (The end is the day after the last one — after 9999-12-31 it has no date: refused.)
  if (to > LAST_SCHEDULE_DAY) return undefined;
  return {
    start: scheduleWallDayStart(from, zone),
    end: scheduleWallDayStart(to, zone),
  };
}
