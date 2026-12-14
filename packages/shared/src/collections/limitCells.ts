/**
 * ADR-343 Decision 8 — the cells of `limitPart` fields: a value field read against its `limit`, one
 * part (grade · remaining · ratio) per field. Where the rows are read for a list (after the
 * reference cells · the rollup cells), on copies of the rows — never stored. A grade is the choice
 * value (`normal` … `over`, ADR-341's choice shape), the others numbers; a cell with nothing to say
 * is `null` (a row not measured · a part with no limit · a limit that cannot be read).
 *
 * A limit is read from the row itself (a number written in the declaration · the row's own field ·
 * the field of the one row a reference field points at). A value that is itself computed (a formula)
 * is read from the rows with their computed cells (a pre-pass) — the later pass of the formulas gives
 * the same cells; a rollup value is read from the rows the rollup cells were written on.
 */
import type {
  CatalogFieldLimit,
  CatalogLimitValue,
} from "../catalog/document/types";
import { fieldReferenceOf } from "./fieldReference";
import { formulaEngineSync } from "./formula/engine";
import {
  computedCopyOf,
  hasFormula,
  withComputedCells,
} from "./formula/compute";
import {
  LIMIT_TARGET_GONE,
  limitOutcome,
  limitPartOf,
  type LimitCell,
  type LimitOutcome,
} from "./limitLevel";
import {
  viewCellOf,
  viewTargetRowOf,
  type ViewRunCollection,
  type ViewRunField,
} from "./view/evaluate";

export type LimitTargets = (
  collectionId: string,
) => ViewRunCollection | undefined;

const fieldId = (id: string) =>
  id.replace(/^data:field:/, "").replace(/^data:collection:/, "");

/** Whether the schema holds a limit part (the read paths skip everything else when not). */
export const hasLimitParts = (schema: readonly ViewRunField[] | undefined) =>
  !!schema?.some((field) => field.limitPart);

interface LimitPlan {
  readonly field: ViewRunField;
  readonly value: ViewRunField | undefined;
  readonly limit: CatalogFieldLimit | undefined;
}

const cache = new WeakMap<
  readonly unknown[],
  {
    schema: readonly ViewRunField[];
    targets: readonly (readonly unknown[] | undefined)[];
    /** Whether the formula engine was loaded (a computed value reads empty before it is). */
    engine: boolean;
    rows: readonly unknown[];
  }
>();

/** The limit values a declaration names, in one list (the cache key reads their targets). */
function limitValues(limit: CatalogFieldLimit): CatalogLimitValue[] {
  return [limit.max, limit.min, limit.warn?.at, limit.action?.at].filter(
    (value): value is CatalogLimitValue => value !== undefined,
  );
}

/** The target collections a schema's limit paths read (a path of two steps). */
function pathTargets(
  schema: readonly ViewRunField[],
  plans: readonly LimitPlan[],
  targets: LimitTargets,
): (ViewRunCollection | undefined)[] {
  const seen = new Set<string>();
  const out: (ViewRunCollection | undefined)[] = [];
  for (const plan of plans)
    for (const value of plan.limit ? limitValues(plan.limit) : []) {
      if (typeof value === "number" || value.length !== 2) continue;
      const reference = schema.find(
        (field) => field.id === fieldId(value[0]!),
      )?.reference;
      if (!reference || seen.has(reference.collectionId)) continue;
      seen.add(reference.collectionId);
      out.push(targets(reference.collectionId));
    }
  return out;
}

/** A value field read against its limit: the answer, and the floor · ceiling it was read against. */
export interface LimitReading {
  readonly outcome: LimitOutcome;
  /** The floor · ceiling as numbers — only when both are readable and the ceiling is above the floor. */
  readonly min?: number;
  readonly max?: number;
}

const numberOf = (cell: unknown): number | undefined => {
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : undefined;
  if (typeof cell === "string" && cell.trim() !== "") {
    const number = Number(cell);
    return Number.isFinite(number) ? number : undefined;
  }
  return undefined;
};

/**
 * The one reader of a limit against a row (the limit parts' cells and an element's definition read
 * it): `(row, value field) → reading`. A limit is a number written in the declaration, the row's own
 * field, or the field of the one row a reference field points at.
 */
export function limitReaderOf(
  schema: readonly ViewRunField[],
  targets: LimitTargets,
): (row: unknown, value: ViewRunField) => LimitReading | undefined {
  return (row, valueField) => {
    const limit = valueField.limit;
    if (!limit) return undefined;
    const cellOf = (
      at: CatalogLimitValue | undefined,
      from: unknown,
    ): LimitCell => {
      if (at === undefined) return undefined;
      if (typeof at === "number") return at;
      const first = schema.find((field) => field.id === fieldId(at[0]!));
      if (!first) return undefined;
      if (at.length === 1) return viewCellOf(from, first);
      const reference = fieldReferenceOf(first);
      const key = viewCellOf(from, first);
      if (!reference || key === undefined || key === null || key === "")
        return undefined;
      const target = targets(reference.collectionId);
      // (A target not here yet · not whole: no row is 「gone」 — the cell is just not read.)
      if (!target || target.loaded === false || target.partial)
        return undefined;
      const rowOf = viewTargetRowOf(target, reference.keyField);
      if (!rowOf) return LIMIT_TARGET_GONE;
      const found = rowOf(key);
      if (found === undefined) return LIMIT_TARGET_GONE;
      const read = target.schema.find((field) => field.id === fieldId(at[1]!));
      return read ? viewCellOf(found, read) : LIMIT_TARGET_GONE;
    };
    const reading = {
      value: viewCellOf(row, valueField),
      max: cellOf(limit.max, row),
      min: cellOf(limit.min, row),
      warn: cellOf(limit.warn?.at, row),
      action: cellOf(limit.action?.at, row),
    };
    const outcome = limitOutcome(reading, {
      ...(limit.direction ? { direction: limit.direction } : {}),
      ...(limit.warn?.as ? { warnAs: limit.warn.as } : {}),
      ...(limit.action?.as ? { actionAs: limit.action.as } : {}),
    });
    const top = numberOf(reading.max);
    const bottom =
      reading.min === undefined || reading.min === null || reading.min === ""
        ? 0
        : numberOf(reading.min);
    return top !== undefined && bottom !== undefined && top > bottom
      ? { outcome, min: bottom, max: top }
      : { outcome };
  };
}

/**
 * The list reading's mark: these row values (a bound row's) read their limits by this reader, for
 * the elements bound to them (`limitDerivedProps`). Made when the row is asked, not when marked.
 */
const registered = new WeakMap<
  object,
  {
    readonly read: (
      row: unknown,
      value: ViewRunField,
    ) => LimitReading | undefined;
    readonly fields: readonly ViewRunField[];
    readonly item: unknown;
  }
>();
export function registerRowLimits(
  values: object,
  item: unknown,
  schema: readonly ViewRunField[],
  read: (row: unknown, value: ViewRunField) => LimitReading | undefined,
): void {
  registered.set(values, { read, fields: schema, item });
}
/** The row values' value field (by id or key) and its reading — undefined = no limit to read. */
export function rowLimitReading(
  values: object,
  field: { id?: string; key?: string },
): { field: ViewRunField; reading: LimitReading } | undefined {
  const held = registered.get(values);
  if (!held) return undefined;
  const found = held.fields.find((item) =>
    field.id !== undefined ? item.id === field.id : item.key === field.key,
  );
  if (!found?.limit) return undefined;
  const reading = held.read(held.item, found);
  return reading ? { field: found, reading } : undefined;
}
/** The schema fields a row's values were marked with (a token names one by id or key). */
export const rowLimitFields = (
  values: object,
): readonly ViewRunField[] | undefined => registered.get(values)?.fields;

/**
 * The rows with their limit cells. `targets` = the collections a path of two steps reads (their rows
 * with their computed cells — `viewRunReferences`).
 */
export function withLimitCells(
  rows: readonly unknown[],
  schema: readonly ViewRunField[],
  targets: LimitTargets,
): readonly unknown[] {
  const fields = schema.filter((field) => field.limitPart);
  if (!fields.length) return rows;
  const plans: LimitPlan[] = fields.map((field) => {
    const value = schema.find(
      (item) => item.id === fieldId(field.limitPart!.of),
    );
    return { field, value, limit: value?.limit };
  });
  const loaded = pathTargets(schema, plans, targets);
  const held = cache.get(rows);
  const targetRows = loaded.map((target) => target?.rows);
  const engine = formulaEngineSync() !== undefined;
  if (
    held &&
    held.schema === schema &&
    held.engine === engine &&
    held.targets.length === targetRows.length &&
    held.targets.every((at, index) => at === targetRows[index])
  )
    return held.rows;
  // (A computed value · a computed limit field is read from the rows with their computed cells.)
  const reads = schema.some(hasFormula)
    ? withComputedCells(rows, schema)
    : rows;
  const readOf = limitReaderOf(schema, targets);
  const out = rows.map((row, at) => {
    if (row === null || typeof row !== "object") return row;
    const source = reads[at] ?? row;
    const next: Record<string, unknown> = {
      ...(row as Record<string, unknown>),
    };
    const outcomes = new Map<string, LimitReading | undefined>();
    for (const plan of plans) {
      const valueId = plan.value?.id;
      if (!valueId || !plan.limit) {
        next[plan.field.key] = null;
        continue;
      }
      if (!outcomes.has(valueId))
        outcomes.set(valueId, readOf(source, plan.value!));
      const read = outcomes.get(valueId);
      next[plan.field.key] = read
        ? limitPartOf(read.outcome, plan.field.limitPart!.part)
        : null;
    }
    return computedCopyOf(row, next);
  });
  cache.set(rows, { schema, targets: targetRows, engine, rows: out });
  return out;
}

/** Why a limit part's cells are empty for the whole field (undefined = they are read). */
export type LimitBlank = "no-limit" | "value-missing";
export function limitBlankOf(
  schema: readonly ViewRunField[],
  field: ViewRunField,
): LimitBlank | undefined {
  if (!field.limitPart) return undefined;
  const value = schema.find((item) => item.id === fieldId(field.limitPart!.of));
  if (!value) return "value-missing";
  return value.limit ? undefined : "no-limit";
}
