import {
  CHART_DERIVED_ITEM_FIELDS,
  chartItemFields,
  type ChartProps,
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
