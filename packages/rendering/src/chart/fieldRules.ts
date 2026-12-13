/**
 * ADR-341 Phase 4 · 사용자 결정 12 — what the data fields say of folding their values, applied where both
 * legs read one model (`resolveChartModel`). A grid cell (value field × category × series) that folds two or
 * more rows is a sum (the Chart's way, unchanged); when its field blocks aggregates, or its unit is mixed or
 * unknown, the measure is not drawn and the settings say why (a refused sum is a wrong picture). A field
 * default the budget cannot take (a count of folded categories is not a count of rows) refuses the aggregate
 * only when the budget really folds categories.
 */
import type { ChartDiagnostic, ChartProps, ChartRow } from "./types";
import { resolveFieldRef } from "../data/fieldIdIndex";
import { seriesCellRows, type SeriesGrid } from "./series";

export interface ChartFieldRule {
  readonly key: string;
  /** Aggregates blocked (a field that blocks them · a code-like text). */
  readonly blocked?: boolean;
  /** The row's unit field (a paired quantity) — its values decide the folded cell's unit state. */
  readonly unitKey?: string;
  /** The field's default aggregate cannot fold categories (and the Chart names none). */
  readonly budget?: boolean;
}

export function chartFieldRulesOf(
  props: Pick<ChartProps, "dataFieldRules">,
): ReadonlyMap<string, ChartFieldRule> {
  const rules = new Map<string, ChartFieldRule>();
  for (const text of props.dataFieldRules ?? []) {
    try {
      const rule = JSON.parse(text) as ChartFieldRule;
      if (rule && typeof rule.key === "string") rules.set(rule.key, rule);
    } catch {
      // (not a rule — skipped; the resolver writes them)
    }
  }
  return rules;
}

const blank = (value: unknown) =>
  value === null || value === undefined || value === "";

const WORDS = {
  forbidden: "This field blocks aggregation — the measure is not drawn",
  mixed: "Mixed units in one cell — the measure is not drawn",
  unknown: "Unit unknown in one cell — the measure is not drawn",
  budget:
    "The field's default aggregate cannot fold chart categories — choose the Chart's Aggregate",
} as const;

/** The metric field key of a series (`group`: the Chart's metric · `columns`: the series' own field). */
function seriesField(
  props: Pick<ChartProps, "dataMode" | "metric">,
  seriesKey: string,
): string | undefined {
  return props.dataMode === "columns"
    ? seriesKey
    : props.metric !== undefined
      ? (resolveFieldRef(props.metric) ?? props.metric)
      : undefined;
}

/** Cells that fold two rows or more, against what their fields refuse (errors — the settings are wrong). */
export function chartFoldDiagnostics(
  props: ChartProps,
  grid: SeriesGrid,
  rows: readonly ChartRow[],
  rules = chartFieldRulesOf(props),
): ChartDiagnostic[] {
  if (!rules.size) return [];
  const out: ChartDiagnostic[] = [];
  const said = new Set<string>();
  const say = (code: ChartDiagnostic["code"], key: string, text: string) => {
    if (said.has(`${code}:${key}`)) return;
    said.add(`${code}:${key}`);
    out.push({ code, severity: "error", message: text, value: key });
  };
  // (One cell's rows against one field's rule — the same for a series' grid cell and a layer's category.)
  const checkCell = (
    key: string,
    rule: ChartFieldRule,
    at: readonly number[],
  ) => {
    const folded = at.filter((index) => !blank(rows[index]?.[key]));
    if (folded.length < 2) return;
    if (rule.blocked) {
      say("measure.aggregate.forbidden", key, WORDS.forbidden);
      return;
    }
    if (!rule.unitKey) return;
    const units = new Set<unknown>();
    let empty = false;
    for (const index of folded) {
      const unit = rows[index]?.[rule.unitKey];
      if (blank(unit)) empty = true;
      else units.add(unit);
    }
    if (units.size >= 2) say("measure.unit.mixed", key, WORDS.mixed);
    else if (!(units.size === 1 && !empty))
      say("measure.unit.unknown", key, WORDS.unknown);
  };
  grid.series.forEach((series, si) => {
    const key = seriesField(props, series.key);
    const rule = key !== undefined ? rules.get(key) : undefined;
    if (!key || !rule || (!rule.blocked && !rule.unitKey)) return;
    for (const ci of series.values.keys())
      checkCell(key, rule, seriesCellRows(grid, rows, props, ci, si));
  });
  // (A layer's value field: its category's rows are summed — `rowsAt`, no series.)
  for (const layer of props.layers ?? []) {
    const key = resolveFieldRef(layer.value) ?? layer.value;
    const rule = rules.get(key);
    if (!rule || (!rule.blocked && !rule.unitKey)) continue;
    grid.categories.forEach((_, ci) =>
      checkCell(key, rule, grid.rowsAt?.[ci] ?? []),
    );
  }
  return out;
}

/**
 * When the budget really folds categories (aggregate · the rest grouped): a measure whose field blocks
 * aggregates is refused whatever the Chart names (the constraint wins — 사용자 결정 7), and a default
 * the budget cannot take is refused when the Chart names no aggregate (사용자 결정 12).
 */
export function chartBudgetDiagnostics(
  props: ChartProps,
  grid: SeriesGrid,
  rows: readonly ChartRow[],
): ChartDiagnostic[] {
  const rules = chartFieldRulesOf(props);
  if (!rules.size) return [];
  const out: ChartDiagnostic[] = [];
  const measures = [
    ...grid.series.map((series) => seriesField(props, series.key)),
    ...(props.layers ?? []).map(
      (layer) => resolveFieldRef(layer.value) ?? layer.value,
    ),
  ];
  for (const key of new Set(measures)) {
    const rule = key ? rules.get(key) : undefined;
    if (!key || !rule) continue;
    if (rule.blocked)
      out.push({
        code: "measure.aggregate.forbidden",
        severity: "error",
        message: WORDS.forbidden,
        value: key,
      });
    else if (rule.budget && props.budgetAggregate === undefined)
      out.push({
        code: "measure.aggregate.unsupported",
        severity: "error",
        message: WORDS.budget,
        value: key,
      });
  }
  // A bucket, widened window or "others" can combine cells that were individually valid.
  // Their rowsAt indices still refer to the original capped rows, including each series' key.
  return out.length ? out : chartFoldDiagnostics(props, grid, rows, rules);
}
