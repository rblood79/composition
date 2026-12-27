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
  /**
   * ADR-327 Phase 2 — the rows the scene was drawn from when they are not `rows` (a zoom keeps some
   * of them): a target's row numbers point into these, and are turned to `rows` numbers.
   */
  drawnFrom?: readonly ChartRow[],
): void {
  if (!targets) {
    drawn.delete(rows);
    return;
  }
  if (!drawnFrom || drawnFrom === rows) {
    drawn.set(rows, targets);
    return;
  }
  const at = new Map(rows.map((row, i) => [row, i]));
  drawn.set(
    rows,
    targets.map((target) => ({
      ...target,
      rows: target.rows.flatMap((r) => {
        const i = at.get(drawnFrom[r]!);
        return i === undefined ? [] : [i];
      }),
    })),
  );
}

export function chartDrawnTargets(
  rows: readonly ChartRow[],
): readonly ChartTarget[] | undefined {
  return drawn.get(rows);
}

/**
 * ADR-352 Phase 4 — the rows a Chart shows when they are not its record's (a paused revision, a
 * kept history, a data file): held by the Chart's record while it is mounted, so `!item` reads what
 * the viewer sees and two Charts of one source never answer for each other.
 */
export interface ChartShown {
  rows: readonly ChartRow[];
  dataKeys?: readonly string[];
  /** Every row is a mark to pick, though not each is drawn (a large file). */
  whole?: boolean;
}
const shownBy = new Map<string, ChartShown>();

export function rememberChartShown(id: string, shown: ChartShown): () => void {
  shownBy.set(id, shown);
  return () => {
    if (shownBy.get(id) === shown) shownBy.delete(id);
  };
}
export const chartShown = (id: string): ChartShown | undefined =>
  shownBy.get(id);
