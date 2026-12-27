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
import {
  chartDrawnTargets,
  chartShown,
} from "../../components/chart/drawnTargets";

export function catalogChartItems(
  props: Readonly<Record<string, unknown>>,
  keys: readonly string[] | "all",
  /** The Chart's record — the rows it shows may not be its record's (`chartShown`). */
  id = "",
): readonly unknown[] | undefined {
  const shown = chartShown(id);
  if (shown?.dataKeys) props = { ...props, dataKeys: shown.dataKeys };
  const data = shown?.rows ?? props.data;
  if (!Array.isArray(data)) return undefined;
  const rows = data as readonly ChartRow[];
  // (No `chartType` reads as a bar — `chartForms`' own fallback, the Chart's default type.)
  return chartItemsOf(
    props as unknown as ChartProps,
    rows,
    keys,
    shown?.whole ? undefined : chartDrawnTargets(rows),
  );
}
