import type { TokenRef } from "@composition/rendering";
import { ganttBadgeColors, ganttBarColor } from "./ganttBarColors";

/**
 * EventCalendar 일정 색 (Gantt 막대와 같은 색 이름): Badge 색 이름 → 그 토큰, 그 밖의 글자는 CSS 색
 * 그대로, 없으면 accent.
 */
export function scheduleEventColor(
  value: string | undefined,
  resolve: (ref: TokenRef) => string,
) {
  if (!value) return resolve("{color.accent}");
  return ganttBadgeColors().includes(value)
    ? ganttBarColor(value, resolve)
    : value;
}
