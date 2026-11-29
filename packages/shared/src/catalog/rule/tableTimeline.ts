/** Gantt 시간축 열의 CSS px 치수. DOM과 Skia가 같은 열·행 안에서 사용한다. */
export const GANTT_METRICS = {
  taskHeight: 12,
  summaryHeight: 6,
  milestoneBounds: 8 * Math.SQRT2,
  tickInset: 3,
  tickFont: 10,
} as const;
