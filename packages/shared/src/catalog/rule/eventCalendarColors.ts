import type { TokenRef } from "@composition/rendering";
import { ganttBadgeColors, ganttBarColor } from "./ganttBarColors";
import { isCssColorText } from "./cssColorText";

/**
 * EventCalendar 일정 색 (Gantt 막대와 같은 색 이름): Badge 색 이름 → 그 토큰, CSS 색은 그대로, 없거나
 * 색이 아닌 글자 (색을 정하지 않은 선택지의 저장값) 면 accent.
 */
export function scheduleEventColor(
  value: string | undefined,
  resolve: (ref: TokenRef) => string,
) {
  return value && (ganttBadgeColors().includes(value) || isCssColorText(value))
    ? ganttBarColor(value, resolve)
    : resolve("{color.accent}");
}
