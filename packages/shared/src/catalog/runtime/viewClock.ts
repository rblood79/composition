/**
 * ADR-343 Decision 5 — the one clock a binding view runs with. The run reads time in two grains:
 * a value-less `validAt` asks about this instant (`instant`), `withinLast` · `withinNext` and the
 * relative-date tokens read only the viewer's day (`date`); a view that reads neither has no clock.
 * The result memo's key carries the grain — the instant (ms) · the local date · nothing — so a rows
 * array read again after the day turned (or, for an instant view, the clock moved) is a new run, and
 * a view that does not read the clock keeps its result.
 */
import type { ViewCondition, ViewQuery } from "../document/types";
import { resolveScheduleTimeZone } from "../../collections/scheduleTimeZone";
import { scheduleWallOf } from "../../collections/scheduleSpan";
import { sessionNow } from "../../collections/sessionClock";
import { viewValueIsEmpty } from "../../collections/view/comparison";
import { isRelativeDateOp } from "../../collections/view/comparison";
import { catalogConditionHasRelativeDate } from "./filterRelativeDates";

export interface CatalogViewClock {
  /** The reference instant (ms). */
  now: number;
  timeZone: string;
  /** The viewer's day at `now` (`YYYY-MM-DD`). */
  today: string;
  /** What the result memo adds to its key (`""` = the view reads no clock). */
  key: string;
}

type Grain = "instant" | "date" | undefined;

function grainOf(
  queries: readonly ViewQuery[],
  resolve: (value: unknown) => { value: unknown } | undefined,
): Grain {
  let grain: Grain;
  const visit = (items: ViewQuery["where"]["items"]): void => {
    for (const item of items) {
      if ("items" in item) {
        visit(item.items);
        continue;
      }
      const condition: ViewCondition = item;
      if (condition.period !== undefined) {
        // (`overlaps` reads no clock; a value-less `validAt` is 「now」.)
        if (condition.op === "validAt") {
          const read = viewValueIsEmpty(condition.value)
            ? { value: undefined }
            : resolve(condition.value);
          if (read && viewValueIsEmpty(read.value)) grain = "instant";
        }
      } else if (
        isRelativeDateOp(condition.op) ||
        catalogConditionHasRelativeDate(condition)
      )
        grain ??= "date";
    }
  };
  for (const query of queries) visit(query.where.items);
  return grain;
}

/** The clock a view runs with (`nowOverride` = the session's reference instant). */
export function catalogViewClock(
  queries: readonly ViewQuery[],
  resolve: (value: unknown) => { value: unknown } | undefined,
  nowOverride?: number,
): CatalogViewClock {
  const now = nowOverride ?? sessionNow();
  const timeZone = resolveScheduleTimeZone(undefined);
  const today = new Date(scheduleWallOf(now, timeZone))
    .toISOString()
    .slice(0, 10);
  const grain = grainOf(queries, resolve);
  return {
    now,
    timeZone,
    today,
    key: grain === "instant" ? `@${now}` : grain === "date" ? `@${today}` : "",
  };
}
