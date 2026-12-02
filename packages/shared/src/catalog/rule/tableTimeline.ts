import { DEFAULT_SANS_STACK } from "@composition/rendering/primitives/spectrumFonts";

/** Gantt 시간축 열의 CSS px 치수. DOM과 Skia가 같은 열·행 안에서 사용한다. */
export const GANTT_METRICS = {
  taskHeight: 18,
  autoLabelWidth: 112,
  summaryHeight: 6,
  milestoneBounds: 8 * Math.SQRT2,
  tickInset: 3,
  tickFont: 10,
  compactTickWidth: 38,
  // Pretendard 600 at 10px: the widest of 00:00–23:59 measures 28.48px.
  // Round up to the next 4px and leave the insets outside this text budget.
  hourLabelWidth: 32,
  hourFontFamily: DEFAULT_SANS_STACK,
  tickWeight: 600,
} as const;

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
