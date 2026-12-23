/**
 * ADR-341 Phase 4 — a Column's aggregate as its group row · totals row shows it: the evaluator's
 * (`viewAggregateOf`) value, then the field's meaning on top — a blocked field or a mixed · unknown
 * unit shows its words in place of a number (사용자 결정 7 · 14), a formatted number its format and
 * unit, a choice field's least · most the choice (by its order). A field without a declared meaning
 * is the evaluator's value as it was (HC6). Group rows · totals rows are display, never a value
 * place (HC4), so the shown text replaces the number there.
 */
import {
  FIELD_AGGREGATE_REFUSAL_TEXT,
  fieldAggregateDisplay,
  fieldAggregateRefusal,
  fieldOrderedAggregate,
  unitFieldOf,
  unitStateFromServer,
  unitStateFromTotals,
  unitStateOf,
  type FieldMeaningSource,
  type UnitState,
} from "../../collections/fieldMeaning";
import { viewAggregateOf } from "../../collections/view/evaluate";
import type { ViewAggregateFn } from "../document/types";

/** A Column's aggregate with the field it reads (the schema's — absent = no meaning to apply). */
export interface CatalogAggregateSpec {
  readonly key: string;
  readonly fn: ViewAggregateFn;
  readonly field?: FieldMeaningSource;
  readonly fields?: readonly FieldMeaningSource[];
  /** ADR-342 — the scope of a hierarchy the aggregate reads (set = its rows are a tree's). */
  readonly tree?: unknown;
}

const shownOf = (shown: string | undefined, value: unknown): unknown =>
  shown === undefined ? value : shown;

/** An aggregate over the rows here (a group's · the totals' — local: the rows loaded). */
export function catalogAggregateValue(
  spec: CatalogAggregateSpec,
  cellsOf: () => readonly unknown[],
  rowCount: number,
  recordsOf: () => readonly Readonly<Record<string, unknown>>[],
): unknown {
  const { field, fields, fn } = spec;
  if (!field || !fields) return viewAggregateOf(fn, cellsOf, rowCount);
  const unitState = unitStateOf(field, fields, recordsOf());
  const refusal = fieldAggregateRefusal(
    field,
    fn,
    unitState,
    spec.tree === undefined ? undefined : { fields },
  );
  if (refusal) return FIELD_AGGREGATE_REFUSAL_TEXT[refusal];
  // (Only a least / most can order by choices — the others need no cells here.)
  const ordered =
    fn === "min" || fn === "max"
      ? fieldOrderedAggregate(field, fn, cellsOf())
      : undefined;
  const value = ordered
    ? ordered.value
    : viewAggregateOf(fn, cellsOf, rowCount);
  return shownOf(fieldAggregateDisplay(field, fn, value, unitState), value);
}

/** A server's group row · totals row value: the server's number, shown with the field's meaning. */
export function catalogServedAggregateValue(
  spec: CatalogAggregateSpec,
  record: Readonly<Record<string, unknown>>,
  /** A group row: the unit companions (`unitCount:<key>` …) and the row count; a totals row: none. */
  rowsOf?: unknown,
): unknown {
  const { field, fields, fn, key } = spec;
  const value = record[key];
  if (!field || !fields) return value;
  const unitField = unitFieldOf(field, fields);
  let unitState: UnitState | undefined;
  if (unitField) {
    // (ADR-342 §4.3 — the unit's companion aggregates: a group row's, or a totals query's — the rows
    //  to match are the scope's own (`unitRows`), else the group's · the query's `groupRowCount`.)
    const companions = record[`unitCount:${key}`] !== undefined;
    const rows =
      record[`unitRows:${key}`] ??
      (rowsOf !== undefined ? rowsOf : record.groupRowCount);
    unitState =
      companions || rowsOf !== undefined
        ? unitStateFromServer(field, fields, {
            unitCount: record[`unitCount:${key}`],
            unitMin: record[`unitMin:${key}`],
            unitValues: record[`unitValues:${key}`],
            rows,
          })
        : // (A totals object: the unit field's key, a value or a list of them.)
          unitStateFromTotals(field, fields, record[unitField.key]);
  }
  return shownOf(fieldAggregateDisplay(field, fn, value, unitState), value);
}
