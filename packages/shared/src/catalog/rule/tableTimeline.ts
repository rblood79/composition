/** Gantt 시간축 열의 CSS px 치수. DOM과 Skia가 같은 열·행 안에서 사용한다. */
export const GANTT_METRICS = {
  navButton: 24,
  navToday: 46,
  navScale: 66,
  navGap: 4,
  taskHeight: 18,
  autoLabelWidth: 112,
  summaryHeight: 6,
  milestoneBounds: 8 * Math.SQRT2,
  tickInset: 3,
  tickFont: 10,
  compactTickWidth: 38,
} as const;

export function ganttLaneHeight(lanes: number) {
  return lanes > 1 ? lanes * (GANTT_METRICS.taskHeight + 4) + 4 : 0;
}
