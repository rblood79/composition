import { parseDateTime } from "@internationalized/date";
import type { DateAxisScale } from "@composition/rendering/schedule/dateAxis";

/** 월·분기는 실제 달력 단위로 이동한다. 말일은 이동한 달의 마지막 날에 맞춘다. */
export function shiftTimelineWall(
  wall: number,
  scale: DateAxisScale,
  steps: number,
): number {
  const date = parseDateTime(new Date(wall).toISOString().slice(0, -1));
  const duration =
    scale === "day"
      ? { days: steps }
      : scale === "week"
        ? { weeks: steps }
        : scale === "year"
          ? { years: steps }
          : { months: steps * (scale === "quarter" ? 3 : 1) };
  return Date.parse(date.add(duration).toString() + "Z");
}
