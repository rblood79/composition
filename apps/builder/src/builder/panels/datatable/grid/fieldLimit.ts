/**
 * ADR-343 Decision 8 — what the column editor's 「한계」 form decides without drawing anything: the
 * fields a limit may be read from, the patch that writes a limit, the derived fields (grade ·
 * remaining · ratio) one action creates, and the folds a rollup over a limit part may use. Pure —
 * the section (`FieldLimitSection.tsx`) and the tests read the same functions.
 */
import type { DataOp } from "@composition/shared";
import type {
  CatalogFieldLimit,
  CatalogLimitLevel,
  CatalogLimitPart,
  CatalogRollupFn,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { CATALOG_ROLLUP_FNS } from "../../../../../../../packages/shared/src/catalog/document/types";
import { fieldReferenceOf } from "../../../../../../../packages/shared/src/collections/fieldReference";
import {
  fieldAggregateRefusal,
  fieldUnitSource,
  sameUnit,
  type FieldMeaningSource,
} from "../../../../../../../packages/shared/src/collections/fieldMeaning";
import { limitLevelOptions } from "../../../../../../../packages/shared/src/collections/limitLevel";
import type {
  DataField,
  DataTable,
} from "../../../../types/builder/data.types";

/** A place a limit's value may be read from: this table's own field · one reference step. */
export interface LimitPathOption {
  readonly path: string[];
  /** Field names as the author sees them (`model › life`). */
  readonly steps: readonly string[];
  /** ADR-347 Decision 6 — the field's fixed unit (shown beside it); absent = paired or none. */
  readonly fixedUnit?: string;
  /**
   * ADR-347 사용자 결정 6 — a fixed unit other than the value's fixed unit: not offered (the
   * document check refuses it), shown with the reason.
   */
  readonly unitConflict?: true;
}

export const limitPathKey = (path: readonly string[]) => path.join("|");

/** Number fields a limit may name: derived limit parts are left out (a limit never reads a limit). */
const readable = (field: DataField) =>
  !!field.id && field.type === "number" && !field.limitPart;

/**
 * The paths offered for a limit of `self`: this table's other number fields, and for each reference
 * field of this table the number fields of the table it points at (a table not here is not offered —
 * the document check refuses a path that does not resolve).
 */
export function limitPathOptions(
  table: DataTable,
  tables: ReadonlyMap<string, DataTable>,
  self: DataField,
): LimitPathOption[] {
  const out: LimitPathOption[] = [];
  const own = fieldUnitSource(
    self as FieldMeaningSource,
    table.schema as readonly FieldMeaningSource[],
  );
  // (The same unit rule as the document check and the row verdict — `fieldUnitSource` · `sameUnit`.)
  const unitOf = (field: DataField, schema: readonly DataField[]) => {
    const source = fieldUnitSource(
      field as FieldMeaningSource,
      schema as readonly FieldMeaningSource[],
    );
    if (source.kind !== "fixed") return {};
    return {
      fixedUnit: source.unit,
      ...(own.kind === "fixed" && !sameUnit(own.unit, source.unit)
        ? { unitConflict: true as const }
        : {}),
    };
  };
  for (const field of table.schema) {
    if (field.id && field.id !== self.id && readable(field))
      out.push({
        path: [field.id],
        steps: [field.key],
        ...unitOf(field, table.schema),
      });
    const reference = fieldReferenceOf(field);
    if (!field.id || !reference) continue;
    const target = tables.get(reference.collectionId);
    for (const item of target?.schema ?? [])
      if (readable(item) && !item.rollup)
        out.push({
          path: [field.id, item.id!],
          steps: [field.key, item.key],
          ...unitOf(item, target!.schema),
        });
  }
  return out;
}

/** The patch that writes (or clears: `null`) a field's limit — one `update_field`, one undo. */
export const limitFieldPatch = (limit: CatalogFieldLimit | null) => ({
  limit,
});

/** The limit a switch turns on: a ceiling of 100 over a floor of 0, accumulating. */
export const DEFAULT_LIMIT: CatalogFieldLimit = { max: 100 };

const PART_SUFFIX: Record<CatalogLimitPart, string> = {
  level: "Level",
  remaining: "Left",
  ratio: "Ratio",
};

/** A key free in the table (`hoursLevel`, then `hoursLevel2` …). */
export function uniqueFieldKey(
  taken: ReadonlySet<string>,
  base: string,
): string {
  if (!taken.has(base)) return base;
  let at = 2;
  while (taken.has(`${base}${at}`)) at += 1;
  return `${base}${at}`;
}

/** The parts a value field has as derived fields already. */
export const limitPartsOf = (
  table: Pick<DataTable, "schema">,
  value: DataField,
): ReadonlySet<CatalogLimitPart> =>
  new Set(
    table.schema
      .filter((field) => field.limitPart && field.limitPart.of === value.id)
      .map((field) => field.limitPart!.part),
  );

/**
 * The `add_field` ops (one command) that create the derived fields of a value field's limit: the
 * parts asked for that it does not have yet, named after the field (`hoursLevel` …) and free in the
 * table. The grade's choices are ADR-341's: the five, in order, with the author's language's names.
 */
export function limitPartOps(
  table: Pick<DataTable, "id" | "schema">,
  value: DataField,
  parts: readonly CatalogLimitPart[],
  labels: Partial<Record<CatalogLimitLevel, string>>,
): DataOp[] {
  if (!value.id || !value.limit) return [];
  const have = limitPartsOf(table, value);
  const taken = new Set(table.schema.map((field) => field.key));
  const ops: DataOp[] = [];
  for (const part of parts) {
    if (have.has(part)) continue;
    const key = uniqueFieldKey(taken, `${value.key}${PART_SUFFIX[part]}`);
    taken.add(key);
    const field: DataField =
      part === "level"
        ? {
            key,
            type: "string",
            options: limitLevelOptions(labels),
            limitPart: { of: value.id, part },
          }
        : { key, type: "number", limitPart: { of: value.id, part } };
    ops.push({ op: "add_field", collectionId: table.id, field } as DataOp);
  }
  return ops;
}

/**
 * Breakdown Phase 5 — what a rollup may fold when its input is a limit part: a grade by the least ·
 * the most · how many kinds · the first · the last, a ratio · a remaining by the least · the most ·
 * the first · the last. Any other input keeps the full list.
 */
const LIMIT_PART_FNS: Readonly<
  Record<CatalogLimitPart, readonly CatalogRollupFn[]>
> = {
  level: ["min", "max", "uniqueCount", "first", "last"],
  ratio: ["min", "max", "first", "last"],
  remaining: ["min", "max", "first", "last"],
};
export function rollupFnsFor(
  input:
    | (Pick<DataField, "limitPart"> &
        Partial<Pick<FieldMeaningSource, "aggregate" | "role" | "options">>)
    | undefined,
): readonly CatalogRollupFn[] {
  const fns = input?.limitPart
    ? LIMIT_PART_FNS[input.limitPart.part]
    : CATALOG_ROLLUP_FNS;
  // (ADR-341 Decision 1 — a fold the input field refuses (a blocked field · an identifier) is not
  //  offered; the run leaves such a cell empty. A paired unit is judged per parent at run time.)
  return input
    ? fns.filter(
        (fn) => !fieldAggregateRefusal(input as FieldMeaningSource, fn),
      )
    : fns;
}

/** The label key of a fold: a grade's `max` is 「the most urgent」, its `min` 「the least」. */
export function rollupFnLabelKey(
  fn: CatalogRollupFn,
  input: Pick<DataField, "limitPart"> | undefined,
): string {
  return input?.limitPart?.part === "level" && (fn === "max" || fn === "min")
    ? `rollup.fn.${fn}.level`
    : `rollup.fn.${fn}`;
}
