/**
 * ADR-327 Decision 5 — the targets a drawn Chart's scene gave for its rows: the `!item` provider
 * (`catalogChartItems`) reads a computed mark's item (a histogram bin — `ChartTarget.item`) from
 * the Chart as drawn — the session does not compute the Chart's model again. Held by the rows
 * array the Chart drew (the record's `data`) — a Chart drawn no more lets them go.
 */
import type { ChartRow, ChartTarget } from "@composition/rendering";

const drawn = new WeakMap<readonly ChartRow[], readonly ChartTarget[]>();

export function rememberChartTargets(
  rows: readonly ChartRow[],
  targets: readonly ChartTarget[] | undefined,
): void {
  if (targets) drawn.set(rows, targets);
  else drawn.delete(rows);
}

export function chartDrawnTargets(
  rows: readonly ChartRow[],
): readonly ChartTarget[] | undefined {
  return drawn.get(rows);
}
