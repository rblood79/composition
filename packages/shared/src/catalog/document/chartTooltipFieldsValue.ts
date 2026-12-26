/**
 * ADR-352 Phase 2 — a Chart's `tooltipFields` (the `chartTooltipFields` value type): rows only the
 * tooltip shows. Each is a flat record of a `field` reference and four optional cells, and the keys are
 * a closed list — an unknown key, an unknown aggregate or format, or more than the cap fails, in the
 * document and in Code view alike. A field the source does not have is the panel's and the tooltip's to
 * say (the row reads 「not available」); it is never read from another column.
 */
const AGGREGATES: ReadonlySet<unknown> = new Set(["sum", "mean", "min", "max"]);
const FORMATS: ReadonlySet<unknown> = new Set([
  "auto",
  "decimal",
  "currency",
  "percent",
]);
export const CHART_TOOLTIP_FIELDS_MAX = 12;

export function catalogChartTooltipFieldsFit(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length <= CHART_TOOLTIP_FIELDS_MAX &&
    value.every((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item))
        return false;
      const { field, label, aggregate, divideBy, format, ...rest } =
        item as Record<string, unknown>;
      return (
        typeof field === "string" &&
        field !== "" &&
        (label === undefined || typeof label === "string") &&
        (divideBy === undefined ||
          (typeof divideBy === "string" && divideBy !== "")) &&
        (aggregate === undefined || AGGREGATES.has(aggregate)) &&
        (format === undefined || FORMATS.has(format)) &&
        Object.keys(rest).length === 0
      );
    })
  );
}
