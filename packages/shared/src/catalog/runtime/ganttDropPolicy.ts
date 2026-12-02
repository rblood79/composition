import {
  readScheduleInstant,
  scheduleWallDay,
  scheduleWallDayStart,
  scheduleWallOf,
  SCHEDULE_DAY_MS,
} from "../../collections/scheduleSpan";
import { timelineDayText } from "./tableTimelineDates";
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

/** A whole-day move preserves its number of working days across weekends, holidays and DST. */
export function workingDayMove(
  scene: GanttScene,
  original: Interval,
  proposedStart: number,
): Interval {
  const zone = scene.zone,
    day = (n: number) => scheduleWallDay(scheduleWallOf(n, zone));
  const off = (d: number) =>
    scene.nonWorkingDays.includes(new Date(d).getUTCDay()) ||
    scene.holidays.includes(timelineDayText(d));
  const first = day(original.start),
    last = day(original.end);
  let from = day(proposedStart);
  while (off(from)) from += SCHEDULE_DAY_MS;
  let days = 0;
  for (let d = first; d < last; d += SCHEDULE_DAY_MS) if (!off(d)) ++days;
  let to = from;
  while (days > 0) {
    if (!off(to)) --days;
    to += SCHEDULE_DAY_MS;
  }
  return {
    start: scheduleWallDayStart(from, zone),
    end: scheduleWallDayStart(to, zone),
  };
}
