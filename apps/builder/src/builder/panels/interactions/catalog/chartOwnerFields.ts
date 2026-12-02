import { resolveComponentRule } from "@composition/shared";
import {
  CHART_DEFAULT_SERIES_COUNT,
  CHART_DERIVED_ITEM_FIELDS,
  chartItemFields,
  chartLegendToggleItems,
  resolveChartPalette,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";

/**
 * ADR-327 Phase 3 — a Chart's `!item` fields (`chartItemFields` — the item a mark names: a row's
 * columns, a group's · a bin's computed ones), not its collection's columns (리뷰 m4). A column keeps
 * its type; a computed bin field is a number.
 */
export function chartOwnerFields(
  props: Readonly<Record<string, unknown>>,
  columns: readonly { key: string; type: string }[],
): { key: string; type: string }[] {
  const typeOf = new Map(columns.map((column) => [column.key, column.type]));
  const derived = new Set<string>(CHART_DERIVED_ITEM_FIELDS);
  return chartItemFields(
    props as unknown as ChartProps,
    columns.map((column) => column.key),
  ).map((key) => ({
    key,
    type: typeOf.get(key) ?? (derived.has(key) ? "number" : "string"),
  }));
}

/**
 * ADR-327 Phase 4 — a Chart target's legend items (`chartLegendToggleItems` — the identities its legend
 * toggle hides): the 「Hide series」 · 「Show series」 Do's choices. The record's `data` is its drawn rows
 * (a bound Chart's records — resolver). No toggleable legend → none.
 */
export function chartLegendChoices(
  props: Readonly<Record<string, unknown>>,
): { value: string; label: string }[] {
  const chart = props as unknown as ChartProps;
  const rows = Array.isArray(props.data)
    ? (props.data as readonly ChartRow[])
    : [];
  const paletteLength =
    resolveChartPalette(
      resolveComponentRule("Chart")?.chart,
      typeof props.palette === "string" ? props.palette : undefined,
    ).length || CHART_DEFAULT_SERIES_COUNT;
  return chartLegendToggleItems(chart, rows, paletteLength).map((item) => ({
    value: item.id,
    label: item.label,
  }));
}
