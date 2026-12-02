import { DEFAULT_SANS_STACK } from "@composition/rendering/primitives/spectrumFonts";
import { radius } from "@composition/rendering/primitives/radius";

/** Gantt 시간축 열의 CSS px 치수. DOM과 Skia가 같은 열·행 안에서 사용한다.
 *  막대 · 요약선 · 눈금 글자는 ReUI Gantt 블록 (reui.io/blocks/application/gantt — 2026-12-03 실측:
 *  막대 20px · 이름 12px/500 · 밖 이름 간격 8px · 요약선 6px + 끝 표시 2×12 · 눈금 12px/400) 을 따른다.
 *  모서리는 ReUI 6px 대신 저장소 radius 단계 `sm` (4px). */
export const GANTT_METRICS = {
  taskHeight: 20,
  taskRadius: radius.sm,
  labelFont: 12,
  labelWeight: 500,
  labelInset: 5,
  outsideLabelGap: 8,
  autoLabelWidth: 112,
  summaryHeight: 6,
  summaryCapWidth: 2,
  summaryCapHeight: 12,
  milestoneBounds: 8 * Math.SQRT2,
  tickInset: 3,
  tickFont: 12,
  // Pretendard 400 at 12px: the widest weekday · day label is 41.43px in en-US ("28 Wed" — ko-KR
  // "30일 (금)" is 46.49px); with both insets the en-US one fits from 48px on.
  compactTickWidth: 48,
  // Pretendard 400 at 12px: the widest of 00:00–23:59 measures 32.66px.
  // Round up to the next 4px and leave the insets outside this text budget.
  hourLabelWidth: 36,
  hourFontFamily: DEFAULT_SANS_STACK,
  tickWeight: 400,
  offscreenChip: 20,
  offscreenChipInset: 4,
} as const;

/** Where a task's name stands before the user picks one: inside its bar, after the bar once the
 *  bar is narrower than `autoLabelWidth` (ReUI's blocks keep short bars' names readable). */
export const GANTT_DEFAULT_BAR_LABEL = "auto" as const;

/** Whether a task's name stands after its bar (px along the time axis). `auto` moves it out of a
 *  narrow bar only while the room after the bar is wider than the room inside it — a short bar at
 *  the axis' end edge keeps its name inside rather than losing it past the edge. */
export function ganttLabelOutside(
  mode: "inside" | "outside" | "auto",
  barStart: number,
  barWidth: number,
  axisWidth: number,
) {
  if (mode !== "auto") return mode === "outside";
  if (barWidth >= GANTT_METRICS.autoLabelWidth) return false;
  const after =
    axisWidth - (barStart + barWidth) - GANTT_METRICS.outsideLabelGap;
  return after > barWidth - 2 * GANTT_METRICS.labelInset;
}

/** ReUI off-day backdrop, in CSS pixels along the 135-degree gradient axis. */
export const GANTT_OFF_DAY = {
  angle: 135,
  period: 6,
  stripeWidth: 1,
  headerOpacity: 0.4,
  bodyOpacity: 0.25,
  stripeOpacity: 0.35,
} as const;

export const GANTT_HOUR_TICK_WIDTH =
  GANTT_METRICS.hourLabelWidth + 2 * GANTT_METRICS.tickInset;

/** Panning can expose only the trailing or leading sliver of a time cell. */
export function ganttTickText(
  tick: { label: string; compact: string; clippedHour?: boolean },
  width: number,
) {
  if (tick.clippedHour && width < GANTT_HOUR_TICK_WIDTH - 0.01) return "";
  return width < GANTT_METRICS.compactTickWidth ? tick.compact : tick.label;
}

export function ganttLaneHeight(lanes: number) {
  return lanes > 1 ? lanes * (GANTT_METRICS.taskHeight + 4) + 4 : 0;
}
