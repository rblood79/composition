/**
 * ADR-327 Decision 5 (F8) — `!item` on a Chart: the items of the marks the Chart drew, not the
 * collection's — read from the Chart's own rows (its record's `data` — a view's · a scope's rows,
 * or an unbound Chart's sample) and, for a computed mark, the targets its scene gave
 * (`chartDrawnTargets`). The key kinds · item fields are the role table's (`chartItemsOf`).
 */
import {
  chartItemsOf,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import { chartDrawnTargets } from "../../components/chart/drawnTargets";

export function catalogChartItems(
  props: Readonly<Record<string, unknown>>,
  keys: readonly string[] | "all",
): readonly unknown[] | undefined {
  const data = props.data;
  if (!Array.isArray(data)) return undefined;
  const rows = data as readonly ChartRow[];
  // (No `chartType` reads as a bar — `chartForms`' own fallback, the Chart's default type.)
  return chartItemsOf(
    props as unknown as ChartProps,
    rows,
    keys,
    chartDrawnTargets(rows),
  );
}
