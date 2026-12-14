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
import { limitPaths } from "./derivedField";
import { fieldReferenceOf } from "./fieldReference";
import { formulaRuntimeSync } from "./formula/engine";
import {
  computedCopyOf,
  hasFormula,
  withComputedCells,
} from "./formula/compute";
import {
  LIMIT_TARGET_GONE,
  LIMIT_TARGET_PENDING,
  limitOutcome,
  limitPartOf,
  type LimitCell,
  type LimitOutcome,
} from "./limitLevel";
import {
  sameViewCollections,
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
    targets: readonly (ViewRunCollection | undefined)[];
    /** Whether the formula engine was loaded (a computed value reads empty before it is). */
    engine: boolean;
    serverFirst: boolean;
    rows: readonly unknown[];
  }
>();

/**
 * A part follows the parts its value and bounds read, regardless of column order. A formula
 * between two parts needs a new formula pass over the preceding parts. Direct dependencies can
 * share a single pass over the rows. The document check rejects cycles.
 */
function orderedLimitPasses(
  plans: readonly LimitPlan[],
  schema: readonly ViewRunField[],
): LimitPlan[][] {
  if (plans.length < 2) return [[...plans]];
  const byId = new Map(plans.map((plan) => [plan.field.id, plan]));
  const formulas = new Map(
    schema.filter(hasFormula).map((field) => [field.id, field.formula]),
  );
  const runtime = formulaRuntimeSync();
  const passes: LimitPlan[][] = [];
  const visited = new Map<string, number>();
  // The first pass in which a consumer may read this field.
  function visit(id: string): number {
    const seen = visited.get(id);
    if (seen !== undefined) return seen;
    visited.set(id, 0);
    const plan = byId.get(id);
    let pass = 0;
    if (plan) {
      if (plan.value) pass = visit(plan.value.id);
      if (plan.limit)
        for (const path of limitPaths(plan.limit))
          pass = Math.max(pass, visit(fieldId(path[0]!)));
      (passes[pass] ??= []).push(plan);
    } else {
      const expression = formulas.get(id);
      if (expression && runtime)
        for (const root of runtime.rootsOf(runtime.engine, expression))
          pass = Math.max(pass, visit(root) + (byId.has(root) ? 1 : 0));
    }
    visited.set(id, pass);
    return pass;
  }
  for (const plan of plans) visit(plan.field.id);
  return passes;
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
    for (const value of plan.limit ? limitPaths(plan.limit) : []) {
      if (value.length !== 2) continue;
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
      if (!reference) return undefined;
      if (key === undefined || key === null || key === "")
        return LIMIT_TARGET_GONE;
      const target = targets(reference.collectionId);
      // (ADR-343 Decision 8 — a target not here yet: the cell is pending, not an absent step. A target
      //  that came in part gives the rows it has; a key in none of them is not 「gone」, but its value
      //  cannot be read either — 「unknown」.)
      if (!target || target.loaded === false) return LIMIT_TARGET_PENDING;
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
  /** Rows an API fills: a part the server put on a row stands (ADR-343 Decision 6 — as a rollup's). */
  options: { readonly serverFirst?: boolean } = {},
): readonly unknown[] {
  const serverFirst = !!options.serverFirst;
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
  const engine = formulaRuntimeSync() !== undefined;
  if (
    held &&
    held.schema === schema &&
    held.engine === engine &&
    held.serverFirst === serverFirst &&
    sameViewCollections(held.targets, loaded)
  )
    return held.rows;
  const readOf = limitReaderOf(schema, targets);
  let out = rows;
  for (const pass of orderedLimitPasses(plans, schema)) {
    const reads = withComputedCells(out, schema);
    out = reads.map((row) => {
      if (row === null || typeof row !== "object") return row;
      const next: Record<string, unknown> = {
        ...(row as Record<string, unknown>),
      };
      const outcomes = new Map<string, LimitReading | undefined>();
      for (const plan of pass) {
        const given = (row as Record<string, unknown>)[plan.field.key];
        if (serverFirst && given !== undefined) {
          next[plan.field.key] = given;
          continue;
        }
        const valueId = plan.value?.id;
        if (!valueId || !plan.limit) {
          next[plan.field.key] = null;
          continue;
        }
        if (!outcomes.has(valueId))
          outcomes.set(valueId, readOf(next, plan.value!));
        const read = outcomes.get(valueId);
        next[plan.field.key] = read
          ? limitPartOf(read.outcome, plan.field.limitPart!.part)
          : null;
      }
      return computedCopyOf(row, next);
    });
  }
  cache.set(rows, { schema, targets: loaded, engine, serverFirst, rows: out });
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
