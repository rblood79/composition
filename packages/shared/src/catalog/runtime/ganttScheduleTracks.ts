import { ganttLanes } from "./ganttLanes";
import {
  readScheduleInstant,
  scheduleWallOf,
} from "../../collections/scheduleSpan";
import type { TimelineTask } from "../resolution/tableTimelineSource";
import { expandRecurrence, GanttRecurrenceError } from "./reui/ganttRecurrence";

/** A recurring occurrence has its own gesture identity and keeps the series' collection key. */
export interface TrackTask extends TimelineTask {
  track: string;
  trackIndex: number;
  lane: number;
  lanes: number;
  series?: string;
  occurrenceStart?: string;
}

export function ganttScheduleTracks(
  tracks: readonly TimelineTask[],
  start: number,
  end: number,
  zone: string,
) {
  const tasks: TrackTask[] = [];
  const exceptions = new Map<string, Set<number>>();
  for (const row of tracks)
    for (const event of row.events ?? [row]) {
      if (event.excludedStarts) {
        const dates = exceptions.get(event.key) ?? new Set<number>();
        for (const value of event.excludedStarts) {
          const date = readScheduleInstant(value, zone);
          if (date) dates.add(date.instant);
        }
        exceptions.set(event.key, dates);
      }
      const origin = readScheduleInstant(event.originalStart, zone);
      if (!event.recurringEventId || !origin) continue;
      const dates = exceptions.get(event.recurringEventId) ?? new Set<number>();
      dates.add(origin.instant);
      exceptions.set(event.recurringEventId, dates);
    }
  tracks.forEach((row, trackIndex) => {
    const items: TrackTask[] = [];
    for (const event of row.events ?? [row]) {
      const task = { ...event, track: row.key, trackIndex, lanes: 1, lane: 0 };
      const from = readScheduleInstant(task.start, zone);
      if (!task.recurrence || !from) {
        items.push(task);
        continue;
      }
      const to = readScheduleInstant(task.end, zone) ?? from;
      try {
        const occurrences = expandRecurrence(
          {
            id: task.key,
            title: task.title,
            recurrence: task.recurrence,
            start: new Date(from.instant),
            end: new Date(to.instant),
            allDay: from.dateOnly,
          },
          { start: new Date(start), end: new Date(end) },
          { timeZone: zone },
        );
        for (const occurrence of occurrences) {
          if (exceptions.get(task.key)?.has(occurrence.start.getTime()))
            continue;
          items.push({
            ...task,
            key: occurrence.key,
            series: task.key,
            occurrenceStart: occurrence.start.toISOString(),
            start: from.dateOnly
              ? new Date(scheduleWallOf(occurrence.start.getTime(), zone))
                  .toISOString()
                  .slice(0, 10)
              : occurrence.start.toISOString(),
            end: to.dateOnly
              ? new Date(scheduleWallOf(occurrence.end.getTime(), zone))
                  .toISOString()
                  .slice(0, 10)
              : occurrence.end.toISOString(),
            predecessors: undefined,
          });
        }
      } catch (error) {
        if (!(error instanceof GanttRecurrenceError)) throw error;
        items.push({ ...task, readOnly: true });
      }
    }
    if (items.length > 1) {
      const { lanes, count } = ganttLanes(items, zone);
      for (const task of items) {
        task.lane = lanes.get(task.key) ?? 0;
        task.lanes = count;
      }
    }
    tasks.push(...items);
  });
  return tasks;
}
