/**
 * ADR-284 Decision 6 — the local view evaluator: a pure function (a view chain + values + rows →
 * rows), shared by the Builder Canvas, the Preview and Publish (`catalogBoundRows` — one module, no
 * branch). It runs on the source's whole rows; the display window comes after (Decision 3 — a
 * match past the 100th row is a match).
 *
 * Order per view: conditions → group · aggregate → sort. A derived view runs on its source view's
 * result and reads its schema (a grouped view's rows are its group fields and its aggregates — the
 * sort and the next view name them by id). The reference examples' shape (연구 §2):
 * `items.filter(…conditions with empty values passing…).toSorted(collator…)`, a count is
 * `reduce`.
 */
import type { FieldEncoding } from "../intake/encoding";
import type {
  CatalogDataField,
  CatalogFieldLimit,
  CatalogFieldLimitPart,
  CatalogFieldRollup,
  CollectionPeriod,
  DataFieldPath,
  ViewAggregate,
  ViewCondition,
  ViewConditionGroup,
  ViewQuery,
} from "../../catalog/document/types";
import {
  VIEW_EMPTY_KEY,
  viewCompare,
  viewConditionSkips,
  viewEqualityKeys,
  viewFieldKind,
  viewTextIndex,
  viewValueIsEmpty,
  type ViewFieldKind,
  type ViewTextIndex,
} from "./comparison";
import { viewSortOrder } from "./sortOrder";
import {
  PERIOD_EMPTY,
  PERIOD_UNREADABLE,
  periodRangeOf,
  periodSpanOf,
  periodValidAt,
  periodWindowOf,
} from "../period";
import { sessionNow } from "../sessionClock";
import { resolveScheduleTimeZone } from "../scheduleTimeZone";
import { fieldReferenceOf } from "../fieldReference";
import {
  aggregateReadsUnit,
  fieldAggregateRefusal,
  fieldOptionSortOf,
  fieldOrderedAggregate,
  unitStateOf,
} from "../fieldMeaning";
import type { FieldOption } from "../../catalog/document/types";
import { VIEW_SEARCH_CONDITION_ID, viewReadsShownCell } from "./cellReading";
import { withComputedCells } from "../formula/compute";
import { resolveCollectionSnapshot } from "../collectionSnapshot";
import type { CollectionState } from "../../types/collection.types";

/** A source schema field (the data's `DataField` — `id` without the `data:field:` prefix). */
export interface ViewRunField {
  id: string;
  key: string;
  type?: string;
  /** ADR-284 Decision 4 — a reference field: its value is a key of `collectionId`'s `keyField`. */
  reference?: { collectionId: string; keyField: string };
  /** A field read through references (`team.name`): the target row's value, not `row[key]`. */
  read?: (row: unknown) => unknown;
  /**
   * ADR-291 Decision 2 · 3 — a computed field: its json-formula expression over field ids
   * (`'f-price' * 'f-qty'`), written onto the rows before the views read them (`withComputedCells`).
   */
  formula?: string;
  /** ADR-343 Decision 6 — a related-rows aggregate: derived (never sent · stored), read as a cell. */
  rollup?: CatalogFieldRollup;
  /** ADR-343 Decision 8 — the limits a value field is read against · the part a derived field gives. */
  limit?: CatalogFieldLimit;
  limitPart?: CatalogFieldLimitPart;
  /** ADR-313 — how the source carries the field: a value sent to the server is written back with it. */
  encoding?: FieldEncoding;
  /** ADR-341 — a choice field's order (a sort · a group follow the choices, not the texts). */
  order?: { key: string; rank: (value: unknown) => number };
  /** A choice aggregate ignores unlisted values even though a sort keeps them at the end. */
  orderedAggregate?: (
    fn: string,
    values: readonly unknown[],
  ) => ReturnType<typeof fieldOrderedAggregate>;
  /**
   * ADR-341 Decision 1 — the field's aggregate constraints (a blocked field · an identifier · a
   * paired unit, a choice field's least · most by order): a fold over related rows reads them too.
   */
  aggregate?: CatalogDataField["aggregate"];
  role?: CatalogDataField["role"];
  unit?: CatalogDataField["unit"];
  /** ADR-347 Decision 5 — a number's Intl unit (`style: "unit"`) is a fixed unit too. */
  numberFormat?: CatalogDataField["numberFormat"];
  options?: CatalogDataField["options"];
}

/** A referenced collection as the run reads it (the target of a reference field). */
export interface ViewRunCollection {
  rows: readonly unknown[];
  schema: readonly ViewRunField[];
  /** `false` = an endpoint's collection whose rows are not here yet (no row is 「gone」 then). */
  loaded?: boolean;
  /** Not every row came: a key found in none of them is not a gone one. */
  partial?: boolean;
  /** ADR-343 — the collection's periods (a rollup's `period` over its rows names one). */
  periods?: readonly CollectionPeriod[];
}

/** The same rows may acquire a schema edit or transition from loading to complete. */
export function sameViewCollection(
  a: ViewRunCollection | undefined,
  b: ViewRunCollection | undefined,
): boolean {
  return (
    a === b ||
    (a?.rows === b?.rows &&
      a?.schema === b?.schema &&
      a?.periods === b?.periods &&
      a?.loaded === b?.loaded &&
      a?.partial === b?.partial)
  );
}

/** Element-wise `sameViewCollection` for a cache key made of several collections. */
export function sameViewCollections(
  a: readonly (ViewRunCollection | undefined)[],
  b: readonly (ViewRunCollection | undefined)[],
): boolean {
  return (
    a.length === b.length &&
    a.every((collection, at) => sameViewCollection(collection, b[at]))
  );
}

export interface ViewRunInput {
  /** The views from the source collection's to the bound one (a derived view's sources first). */
  queries: readonly ViewQuery[];
  schema: readonly ViewRunField[];
  /**
   * A value as the run reads it: a reference (`!var.<id>` · `!event.<arg>`) to its current value,
   * a literal to itself; undefined = a reference that does not resolve.
   */
  resolve(value: unknown): { value: unknown } | undefined;
  locale?: string;
  /** Today as `YYYY-MM-DD` (`withinLast`); absent = the clock's. */
  today?: string;
  /** The collections reference fields point at (a path through one reads its rows). */
  references?: (collectionId: string) => ViewRunCollection | undefined;
  /** ADR-343 — the source collection's periods (the ids a period condition names). */
  periods?: readonly CollectionPeriod[];
  /**
   * ADR-343 Decision 5 — the session's reference instant (ms): a value-less `validAt` reads it and
   * so does `today` when it is absent; absent = the clock's (`sessionClock.ts`).
   */
  now?: number;
  /** The viewer's IANA zone periods read in; absent = the device's. */
  timeZone?: string;
}

export interface ViewRunResult {
  rows: readonly unknown[];
  /** The result rows' fields: the source's, or a grouped view's group fields and aggregates. */
  schema: readonly ViewRunField[];
  /** Conditions whose field or reference does not resolve: skipped, and shown as broken. */
  broken: readonly string[];
  /** Conditions that applied (not skipped) over the whole chain — 「적용 조건 수」. */
  applied: number;
}

/**
 * ADR-315 Phase 3 — the id of the condition a Table's search is in its view (`tableStateQuery.ts`
 * — one `contains` over the searchable Columns' fields): a `suffix` format sends it as its
 * `searchParam`, and it is never a column's own condition (a candidate-values view keeps it).
 */
// (a re-export, not a constant of this module: a Publish tab without data reads the id from
//  `cellReading.ts` and never receives this module — ADR-353 Phase 4)
export { VIEW_SEARCH_CONDITION_ID as VIEW_SEARCH_CONDITION } from "./cellReading";

/** A condition's verdict on a row: it holds · it does not · it is skipped (passes every row). */
export type ViewVerdict = "match" | "miss" | "skip";

const fieldId = (id: string) => id.replace(/^data:field:/, "");

const NO_FIELDS: readonly ViewRunField[] = [];
const runSchemas = new WeakMap<object, readonly ViewRunField[]>();
/** A data schema as the run reads it (fields with ids; a reference keeps its target). */
/** A choice field's order for a sort (ADR-341 — none for a field without choices). */
function orderOf(field: Parameters<typeof fieldOptionSortOf>[0]) {
  const order = fieldOptionSortOf(field);
  return order
    ? {
        order,
        orderedAggregate: (fn: string, values: readonly unknown[]) =>
          fieldOrderedAggregate(field, fn, values),
      }
    : {};
}

export function viewRunSchema(
  schema:
    | readonly {
        id?: string;
        key: string;
        type?: string;
        reference?: { collectionId: string; keyField: string };
        formula?: string;
        rollup?: CatalogFieldRollup;
        limit?: CatalogFieldLimit;
        limitPart?: CatalogFieldLimitPart;
        encoding?: FieldEncoding;
        options?: readonly FieldOption[];
        aggregate?: CatalogDataField["aggregate"];
        role?: CatalogDataField["role"];
        unit?: CatalogDataField["unit"];
        numberFormat?: CatalogDataField["numberFormat"];
      }[]
    | undefined,
): readonly ViewRunField[] {
  if (!schema) return NO_FIELDS;
  // (Every read of a bound list asks for it: kept by the schema — an edit makes a new one.)
  let fields = runSchemas.get(schema);
  if (fields) return fields;
  fields = schema.flatMap((field) =>
    field.id && field.key
      ? [
          {
            id: field.id,
            key: field.key,
            ...(field.type ? { type: field.type } : {}),
            // (ADR-338 — a page field reads the Pages system collection: `[menu, name]`.)
            ...(fieldReferenceOf(field)
              ? { reference: fieldReferenceOf(field)! }
              : {}),
            ...(field.formula ? { formula: field.formula } : {}),
            ...(field.rollup ? { rollup: field.rollup } : {}),
            ...(field.limit ? { limit: field.limit } : {}),
            ...(field.limitPart ? { limitPart: field.limitPart } : {}),
            ...(field.encoding ? { encoding: field.encoding } : {}),
            ...(field.aggregate ? { aggregate: field.aggregate } : {}),
            ...(field.role ? { role: field.role } : {}),
            ...(field.unit ? { unit: field.unit } : {}),
            ...(field.numberFormat ? { numberFormat: field.numberFormat } : {}),
            ...(field.options ? { options: field.options } : {}),
            ...orderOf(field as Parameters<typeof fieldOptionSortOf>[0]),
          },
        ]
      : [],
  );
  runSchemas.set(schema, fields);
  return fields;
}

/** The collections a run's reference fields reach, from the loaded collections (by data id). */
const EMPTY_REFERENCE_ROWS: readonly unknown[] = [];

export function viewRunReferences(
  collections: readonly {
    id?: string;
    schema?: Parameters<typeof viewRunSchema>[0];
    mockData?: readonly unknown[];
    runtimeData?: readonly unknown[];
    useMockData?: boolean;
    status?: CollectionState["status"];
    referenceRows?: { rows?: readonly unknown[]; partial?: boolean };
    periods?: readonly CollectionPeriod[];
  }[],
  /**
   * ADR-343 Phase 5 — what more a target's rows carry when a run reads them (a limit part's cells:
   * a rollup over a child's grade reads the child's rows with them). Gets the rows with their
   * computed cells, the schema, and the same reader for the targets of the target.
   */
  derive?: (
    rows: readonly unknown[],
    schema: readonly ViewRunField[],
    targets: NonNullable<ViewRunInput["references"]>,
    /** The target is filled by an API: a value its server gave stands. */
    options: { readonly serverFirst?: boolean },
  ) => readonly unknown[],
): NonNullable<ViewRunInput["references"]> {
  const read = new Map<string, ViewRunCollection | undefined>();
  const building = new Set<string>();
  const targets: NonNullable<ViewRunInput["references"]> = (collectionId) => {
    const id = collectionId.replace(/^data:collection:/, "");
    if (!read.has(id)) {
      const source = collections.find((item) => item.id === id);
      const snapshot = source && resolveCollectionSnapshot(source);
      const whole = source?.referenceRows;
      const rows = whole?.rows ?? snapshot?.data;
      const loaded = whole ? !!whole.rows : snapshot?.status === "success";
      const schema = viewRunSchema(source?.schema);
      // (A target that reads the one asking — two tables' limits reading each other — stops here: its
      //  derived cells are empty rather than endless.)
      const deriving = !!derive && !building.has(id);
      if (deriving) building.add(id);
      const computed = rows?.length
        ? withComputedCells(rows, schema)
        : undefined;
      read.set(
        id,
        source
          ? {
              // (ADR-338 — with the target's own computed cells, as its own lists show them.)
              rows: computed
                ? deriving
                  ? derive!(computed, schema, targets, {
                      serverFirst: !source.useMockData,
                    })
                  : computed
                : EMPTY_REFERENCE_ROWS,
              schema,
              ...(loaded ? {} : { loaded: false }),
              ...(whole?.partial ? { partial: true } : {}),
              ...(source.periods?.length ? { periods: source.periods } : {}),
            }
          : undefined,
      );
      if (deriving) building.delete(id);
    }
    return read.get(id);
  };
  return targets;
}

/** The steps of a path in its field's id (a grouped row's field by a path). */
export const VIEW_PATH_JOIN = "__";

/**
 * ADR-347 Decision 1 — what a reference's value finds among a target's rows: the one row holding that
 * key, none (`missing` — an empty value too), the target not here yet (`pending`), or more than one
 * row holding it (`ambiguous` — not the first of them: ADR-338 Decision 2 changed, 사용자 결정 1).
 */
export type ViewTargetMatch =
  | { readonly kind: "row"; readonly row: unknown }
  | { readonly kind: "missing" }
  | { readonly kind: "pending" }
  | { readonly kind: "ambiguous"; readonly rows: number };

const MISSING: ViewTargetMatch = Object.freeze({ kind: "missing" });
const PENDING: ViewTargetMatch = Object.freeze({ kind: "pending" });

/**
 * A target's rows by their key field's value (one index per rows and key field): a key met once holds
 * its row, a key met again holds the ambiguity — the match objects are made here, a lookup makes none.
 */
const keyIndexes = new WeakMap<
  object,
  Map<string, Map<string, ViewTargetMatch>>
>();
function keyIndex(
  rows: readonly unknown[],
  key: ViewRunField,
): Map<string, ViewTargetMatch> {
  let byField = keyIndexes.get(rows);
  if (!byField) keyIndexes.set(rows, (byField = new Map()));
  let index = byField.get(key.key);
  if (!index) {
    index = new Map();
    for (const row of rows) {
      const value = cellOf(row, key);
      if (value === undefined || value === null || value === "") continue;
      const text = String(value);
      const held = index.get(text);
      index.set(
        text,
        held === undefined
          ? { kind: "row", row }
          : {
              kind: "ambiguous",
              rows: held.kind === "ambiguous" ? held.rows + 1 : 2,
            },
      );
    }
    byField.set(key.key, index);
  }
  return index;
}

/**
 * The field a path names: one step is a schema field; more steps go through reference fields
 * (`[teamId, name]` = the Teams row whose key is the row's `teamId`, its `name` — `team.name`).
 * A step that does not resolve (no field · not a reference · no target) is undefined (the
 * condition is broken); a row whose key finds no target row reads an empty value (「없음」).
 */
export function viewFieldOf(
  path: DataFieldPath,
  schema: readonly ViewRunField[],
  references?: ViewRunInput["references"],
): ViewRunField | undefined {
  if (!path.length) return undefined;
  const id = fieldId(path[0]!);
  const first = schema.find((field) => field.id === id);
  if (!first || path.length === 1) return first;
  const reference = fieldReferenceOf(first);
  const target = reference && references?.(reference.collectionId);
  if (!target) return undefined;
  const matchOf = viewTargetMatch(target, reference.keyField);
  const rest = viewFieldOf(path.slice(1), target.schema, references);
  if (!matchOf || !rest) return undefined;
  return {
    // (A grouped view's field id of a path — `__` joins the steps: a data id has no dot.)
    id: path.map(fieldId).join(VIEW_PATH_JOIN),
    key: `${first.key}.${rest.key}`,
    ...(rest.type ? { type: rest.type } : {}),
    // (ADR-347 Decision 2 — a key more than one target row holds reads as no target value.)
    read: (row) => {
      const hit = viewMatchedRow(matchOf(cellOf(row, first)));
      return hit === undefined ? undefined : cellOf(hit, rest);
    },
  };
}

/**
 * ADR-347 Decision 1 (ADR-338 Decision 2 changed) — the one rule of what a reference's value finds:
 * the row whose key field holds that value when exactly one row does (`String` comparison; an empty
 * value finds none). A view's path, a reference cell, a rule's value, a limit's step and a rollup's
 * parent read it. Undefined = the target has no such key field. A target not loaded yet is `pending`;
 * one that came in part (`partial`) answers from the rows it has — a caller does not count its
 * `missing` as gone.
 */
export function viewTargetMatch(
  target: ViewRunCollection,
  keyField: string,
): ((value: unknown) => ViewTargetMatch) | undefined {
  const keyId = fieldId(keyField);
  const key = target.schema.find((field) => field.id === keyId);
  if (!key) return undefined;
  if (target.loaded === false) return () => PENDING;
  let index: Map<string, ViewTargetMatch> | undefined;
  return (value) =>
    value === undefined || value === null || value === ""
      ? MISSING
      : ((index ??= keyIndex(target.rows, key)).get(String(value)) ?? MISSING);
}

/** The row a match found (undefined = none · not here · more than one). */
export const viewMatchedRow = (match: ViewTargetMatch): unknown =>
  match.kind === "row" ? match.row : undefined;

/**
 * ADR-338 Decision 3 — the field as a run-time reader `id` compares it: a Table's column menu · its
 * search read the cell the rows hold (`referenceCells.ts` wrote it under the path's flat key), any
 * other reads through the reference.
 */
function fieldReadBy(
  id: string,
  field: ViewRunField | undefined,
): ViewRunField | undefined {
  if (!field?.read || !viewReadsShownCell(id)) return field;
  const { read: _read, ...cell } = field;
  return cell;
}

/** A row's value of a field: through its references, or by its key (`a.b` — a grouped row's). */
/** A row's cell of a field as the views read it (a path through a reference: the target row's). */
export function viewCellOf(row: unknown, field: ViewRunField): unknown {
  return cellOf(row, field);
}
function cellOf(row: unknown, field: ViewRunField): unknown {
  if (field.read) return field.read(row);
  if (row === null || typeof row !== "object") return undefined;
  const record = row as Record<string, unknown>;
  if (field.key in record || !field.key.includes(".")) return record[field.key];
  let value: unknown = record;
  for (const step of field.key.split(".")) {
    if (value === null || typeof value !== "object") return undefined;
    value = (value as Record<string, unknown>)[step];
  }
  return value;
}

const PROTOTYPE_STEPS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Write a grouped row's field: `team.name` both as itself (a binding's field role reads the key)
 * and nested (`{ team: { name } }` — what a `{team.name}` template reads).
 */
function setCell(row: Record<string, unknown>, key: string, value: unknown) {
  row[key] = value;
  if (!key.includes(".")) return;
  const steps = key.split(".");
  // (A project file names the key: a `__proto__` step would walk out of the row into the shared
  //  prototype. Such a key stays flat.)
  if (steps.some((step) => PROTOTYPE_STEPS.has(step))) return;
  let at = row;
  for (const step of steps.slice(0, -1)) {
    const next = at[step];
    at = (at[step] =
      next !== null && typeof next === "object" ? next : {}) as Record<
      string,
      unknown
    >;
  }
  at[steps[steps.length - 1]!] = value;
}

/** A condition with its value read once per run (not per row). */
interface PreparedCondition {
  kind: "condition";
  id: string;
  skip: boolean;
  fields: { field: ViewRunField; kind: ViewFieldKind }[];
  condition: ViewCondition;
  value: unknown;
  /** ADR-343 — a period condition: the span's two fields and the window it asks at. */
  period?: {
    start: ViewRunField;
    end: ViewRunField;
    endIncluded: boolean;
    timeZone: string;
    window: { start: number; end: number };
  };
  /** ADR-347 — a relation condition whose outer key more than one target row holds: no row passes. */
  ambiguous?: true;
}
interface PreparedGroup {
  kind: "group";
  id: string;
  op: "and" | "or";
  items: (PreparedCondition | PreparedGroup)[];
}

function prepare(
  group: ViewConditionGroup,
  input: ViewRunInput,
  broken: string[],
): PreparedGroup {
  return {
    kind: "group",
    id: group.id,
    op: group.op,
    items: group.items.map((item) =>
      "items" in item
        ? prepare(item, input, broken)
        : prepareCondition(item, input, broken),
    ),
  };
}

/**
 * A condition as a run reads it once: its fields, whether it applies (`enabled` · the skip value ·
 * an empty value) and its value with references read. `broken` = a field or a reference that does
 * not resolve (the condition is skipped and shown as broken). The local evaluator and the API
 * serializer read the same answer (ADR-284 R1 — one skip rule for both).
 */
export function readViewCondition(
  condition: ViewCondition,
  input: Pick<ViewRunInput, "schema" | "resolve" | "references">,
):
  | { skip: true; broken: boolean }
  | { skip: false; fields: ViewRunField[]; value: unknown } {
  const fields = condition.fields.map((path) =>
    fieldReadBy(
      condition.id,
      viewFieldOf(path, input.schema, input.references),
    ),
  );
  if (fields.some((field) => !field)) return { skip: true, broken: true };
  // 적용 여부 — a Checkbox's 「closed 제외」: false (or not set) skips.
  if (condition.enabled !== undefined) {
    const enabled = input.resolve(condition.enabled);
    if (!enabled) return { skip: true, broken: true };
    if (enabled.value !== true && enabled.value !== "true")
      return { skip: true, broken: false };
  }
  let value: unknown;
  if (condition.op !== "exists" && condition.op !== "notExists") {
    // (A list value — `oneOf` · `between` — may hold references in its cells.)
    const read = Array.isArray(condition.value)
      ? condition.value.map((cell) => input.resolve(cell))
      : input.resolve(condition.value);
    if (Array.isArray(read)) {
      if (read.some((cell) => !cell)) return { skip: true, broken: true };
      value = read.map((cell) => cell!.value);
    } else {
      if (!read) return { skip: true, broken: true };
      value = read.value;
    }
    // (`between` with both ends empty · a Selection of "all" pass every row.)
    if (viewConditionSkips(condition.op, value, condition.skip))
      return { skip: true, broken: false };
  }
  return { skip: false, fields: fields as ViewRunField[], value };
}

/**
 * ADR-343 Decision 4 — a period condition as a run reads it once: the period's two fields, the
 * viewer's zone, and the window it asks at (`validAt` — no value = now · a date = that day · a time;
 * `overlaps` — `[from, to)`, an empty end open). Both ends empty skip. `broken` = a period or field
 * that does not resolve, a reference that does not, or a value that is no date.
 */
export function readPeriodCondition(
  condition: ViewCondition,
  input: Pick<
    ViewRunInput,
    "schema" | "resolve" | "periods" | "now" | "timeZone"
  >,
):
  | { skip: true; broken: boolean }
  | {
      skip: false;
      start: ViewRunField;
      end: ViewRunField;
      endIncluded: boolean;
      timeZone: string;
      window: { start: number; end: number };
      /** The period's flags (`dateOnly` · `asOfServer`) and the values as read (an empty one = open · now). */
      period: CollectionPeriod;
      asked: { value?: unknown; range?: readonly [unknown, unknown] };
      now: number;
    } {
  const period = input.periods?.find((item) => item.id === condition.period);
  const start = period
    ? input.schema.find((field) => field.id === fieldId(period.start))
    : undefined;
  const end = period
    ? input.schema.find((field) => field.id === fieldId(period.end))
    : undefined;
  if (!period || !start || !end) return { skip: true, broken: true };
  if (condition.enabled !== undefined) {
    const enabled = input.resolve(condition.enabled);
    if (!enabled) return { skip: true, broken: true };
    if (enabled.value !== true && enabled.value !== "true")
      return { skip: true, broken: false };
  }
  const timeZone = resolveScheduleTimeZone(input.timeZone);
  const now = input.now ?? sessionNow();
  const raw = condition.value;
  let window: { start: number; end: number } | undefined;
  let asked: { value?: unknown; range?: readonly [unknown, unknown] };
  if (condition.op === "overlaps") {
    const list = Array.isArray(raw) ? raw : [raw, undefined];
    const read = list.map((cell) =>
      viewValueIsEmpty(cell) ? { value: undefined } : input.resolve(cell),
    );
    if (read.some((cell) => !cell)) return { skip: true, broken: true };
    const [from, to] = read.map((cell) => cell!.value);
    if (viewValueIsEmpty(from) && viewValueIsEmpty(to))
      return { skip: true, broken: false };
    window = periodRangeOf(from, to, timeZone);
    asked = { range: [from, to] };
  } else {
    const read = viewValueIsEmpty(raw)
      ? { value: undefined }
      : input.resolve(raw);
    if (!read) return { skip: true, broken: true };
    window = periodWindowOf(read.value, now, timeZone);
    asked = { value: read.value };
  }
  if (!window) return { skip: true, broken: true };
  return {
    skip: false,
    start,
    end,
    endIncluded: !!period.endIncluded,
    timeZone,
    window,
    period,
    asked,
    now,
  };
}

/**
 * ADR-347 Decision 2 (리뷰 Round 1 h1) — a stored relation read: an `equals` on one reference field F
 * whose value is the outer row's key field — `!row.<K>` with K = F's target key field (what 「Related
 * list」 stores, `dataBinding.ts` `related`). The answer names F's target and key field; undefined =
 * any other condition (a user's filter is no relation).
 */
export function viewRelationReadOf(
  condition: Pick<ViewCondition, "op" | "fields" | "value">,
  schema: readonly ViewRunField[],
): { collectionId: string; keyField: string } | undefined {
  if (condition.op !== "equals" || condition.fields.length !== 1)
    return undefined;
  const [path] = condition.fields;
  if (path?.length !== 1 || typeof condition.value !== "string")
    return undefined;
  const outer = /^!row\.(.+)$/.exec(condition.value)?.[1];
  const field = schema.find((item) => item.id === fieldId(path[0]!));
  const reference = fieldReferenceOf(field);
  return outer && reference && fieldId(outer) === fieldId(reference.keyField)
    ? reference
    : undefined;
}

/**
 * ADR-347 Decision 2 — whether a relation condition's outer key is one more than one row of its
 * target holds (the same rule a reference cell reads — the target's received rows). The view run
 * and a served list (`dataBinding.ts`) both judge through this.
 */
export function viewRelationAmbiguous(
  condition: ViewCondition,
  value: unknown,
  input: Pick<ViewRunInput, "schema" | "references">,
): boolean {
  const relation = viewRelationReadOf(condition, input.schema);
  const target = relation && input.references?.(relation.collectionId);
  if (!relation || !target) return false;
  return (
    viewTargetMatch(target, relation.keyField)?.(value).kind === "ambiguous"
  );
}

function prepareCondition(
  condition: ViewCondition,
  input: ViewRunInput,
  broken: string[],
): PreparedCondition {
  if (condition.period !== undefined) {
    const read = readPeriodCondition(condition, input);
    if (read.skip) {
      if (read.broken) broken.push(condition.id);
      return {
        kind: "condition",
        id: condition.id,
        skip: true,
        fields: [],
        condition,
        value: undefined,
      };
    }
    return {
      kind: "condition",
      id: condition.id,
      skip: false,
      fields: [],
      condition,
      value: undefined,
      period: {
        start: read.start,
        end: read.end,
        endIncluded: read.endIncluded,
        timeZone: read.timeZone,
        window: read.window,
      },
    };
  }
  const read = readViewCondition(condition, input);
  if (read.skip) {
    if (read.broken) broken.push(condition.id);
    return {
      kind: "condition",
      id: condition.id,
      skip: true,
      fields: [],
      condition,
      value: undefined,
    };
  }
  const ambiguous = viewRelationAmbiguous(condition, read.value, input);
  return {
    kind: "condition",
    id: condition.id,
    skip: false,
    fields: read.fields.map((field) => ({
      field,
      kind: viewFieldKind(field.type),
    })),
    condition,
    value: read.value,
    ...(ambiguous ? { ambiguous: true as const } : {}),
  };
}

function judge(
  item: PreparedCondition | PreparedGroup,
  row: unknown,
  input: ViewRunInput,
): ViewVerdict {
  if (item.kind === "condition") {
    if (item.skip) return "skip";
    if (item.period) {
      const span = periodSpanOf(
        cellOf(row, item.period.start),
        cellOf(row, item.period.end),
        {
          endIncluded: item.period.endIncluded,
          timeZone: item.period.timeZone,
        },
      );
      return span !== PERIOD_EMPTY &&
        span !== PERIOD_UNREADABLE &&
        periodValidAt(span, item.period.window)
        ? "match"
        : "miss";
    }
    // (ADR-347 — the outer key is no one target row's: no child is that row's.)
    if (item.ambiguous) return "miss";
    const { condition } = item;
    // (Several fields: any field matching is a match — `name` OR `scientific` contains the search.)
    return item.fields.some(({ field, kind }) =>
      viewCompare(condition.op, cellOf(row, field), item.value, {
        kind,
        ...(condition.sensitivity
          ? { sensitivity: condition.sensitivity }
          : {}),
        ...(condition.unit ? { unit: condition.unit } : {}),
        ...(input.locale ? { locale: input.locale } : {}),
        ...(input.today ? { today: input.today } : {}),
      }),
    )
      ? "match"
      : "miss";
  }
  let applied = false;
  for (const child of item.items) {
    const verdict = judge(child, row, input);
    if (verdict === "skip") continue;
    applied = true;
    if (item.op === "and" && verdict === "miss") return "miss";
    if (item.op === "or" && verdict === "match") return "match";
  }
  // (A group whose items all skip is skipped; `and` with no miss matches, `or` with no match misses.)
  if (!applied) return "skip";
  return item.op === "and" ? "match" : "miss";
}

/**
 * 「적용 조건 수」 — the view's top-level conditions that apply: a nested group (「또는 조건」 — a search
 * over two names) is one condition, applying when anything in it does.
 */
function countApplied(group: PreparedGroup): number {
  return group.items.filter((item) => appliesAny(item)).length;
}
const appliesAny = (item: PreparedCondition | PreparedGroup): boolean =>
  item.kind === "group" ? item.items.some(appliesAny) : !item.skip;

/** A view's sort entries as the run reads them (a variable holds `{column, direction}`). */
export interface ViewRunSort {
  field: ViewRunField;
  direction: "ascending" | "descending";
  empty?: "first" | "last";
}
function sortsOf(
  query: ViewQuery,
  input: ViewRunInput,
  schema: readonly ViewRunField[],
): ViewRunSort[] {
  const out: ViewRunSort[] = [];
  for (const sort of query.sort ?? []) {
    if ("field" in sort) {
      const field = viewFieldOf(sort.field, schema, input.references);
      if (field)
        out.push({
          field,
          direction: sort.direction,
          ...(sort.empty ? { empty: sort.empty } : {}),
        });
      continue;
    }
    const value = input.resolve(`!var.${sort.variableId}`)?.value;
    if (!value || typeof value !== "object") continue;
    const { column, direction } = value as Record<string, unknown>;
    if (direction !== "ascending" && direction !== "descending") continue;
    const name = String(column ?? "");
    const field = schema.find(
      (item) => item.id === fieldId(name) || item.key === name,
    );
    if (field) out.push({ field, direction });
  }
  return out;
}

/**
 * ADR-315 Phase 2 — the numbers of `rows` in the order of `sorts`: the view's sort and a Table's
 * header sort are this one function (`viewSortOrder` — each field's values by its type). `cache`
 * = the rows are held between calls (a column's ranks are kept per rows — `sortOrder.ts`).
 */
export function viewRowsOrder(
  rows: readonly unknown[],
  sorts: readonly ViewRunSort[],
  cache = false,
): Uint32Array {
  return viewSortOrder(
    rows.length,
    sorts.map((sort) => ({
      valueAt: (index: number) => cellOf(rows[index], sort.field),
      direction: sort.direction,
      ...(sort.field.type !== undefined ? { type: sort.field.type } : {}),
      ...(sort.empty ? { empty: sort.empty } : {}),
      ...(sort.field.order ? { order: sort.field.order } : {}),
      // (A field read through a function — a reference path · a role — has no name to keep by.)
      ...(cache && !sort.field.read
        ? { cache: { rows, name: sort.field.key } }
        : {}),
    })),
  );
}

/** The broken marks of a grouping · an aggregate whose field does not resolve. */
export const VIEW_GROUP_BROKEN = "groupBy";
export const viewAggregateBroken = (aggregate: ViewAggregate) =>
  `aggregate:${aggregate.as}`;

/**
 * A grouped view's result fields: its group fields as the source has them, then each aggregate
 * (`id` = `key` = its `as`; a count · sum · mean · median · uniqueCount is a number, a min · max ·
 * first · last keeps its field's type, a unique · extent is a list).
 * A view without grouping or aggregates keeps the source's.
 */
export function viewResultSchema(
  query: ViewQuery,
  schema: readonly ViewRunField[],
  references?: ViewRunInput["references"],
): readonly ViewRunField[] {
  if (!query.groupBy && !query.aggregates) return schema;
  const fields: ViewRunField[] = [];
  for (const path of query.groupBy ?? []) {
    const field = viewFieldOf(path, schema, references);
    // (A grouped row holds the value itself — a path's `team.name` as `{ team: { name } }`.)
    if (field) {
      const { read: _read, ...own } = field;
      fields.push(own);
    }
  }
  for (const aggregate of query.aggregates ?? []) {
    const source =
      aggregate.field && AGGREGATES_KEEPING_TYPE.has(aggregate.fn)
        ? viewFieldOf(aggregate.field, schema, references)
        : undefined;
    fields.push({
      id: aggregate.as,
      key: aggregate.as,
      type:
        aggregate.fn === "unique" || aggregate.fn === "extent"
          ? "array"
          : (source?.type ?? "number"),
    });
  }
  return fields;
}

/** The result columns of a grouped view its fields refuse whatever the rows hold: always blank. */
export function viewRefusedAggregates(
  query: ViewQuery,
  schema: readonly ViewRunField[],
  references?: ViewRunInput["references"],
): ReadonlySet<string> {
  return new Set(
    (query.aggregates ?? []).flatMap(({ fn, field, as }) =>
      field &&
      ((field.length > 1 && viewAggregateCrossed(fn)) ||
        fieldAggregateRefusal(viewFieldOf(field, schema, references), fn))
        ? [as]
        : [],
    ),
  );
}

/**
 * ADR-355 R20 — a server's answer to a grouped view, with the aggregates its fields refuse blank as
 * the run here has them (what the field alone says: the server's rows hold no units).
 */
export function withoutRefusedAggregates(
  rows: readonly unknown[],
  query: ViewQuery,
  schema: readonly ViewRunField[],
  references?: ViewRunInput["references"],
): readonly unknown[] {
  const refused = viewRefusedAggregates(query, schema, references);
  if (!refused.size) return rows;
  const blank = Object.fromEntries([...refused].map((as) => [as, null]));
  return rows.map((row) =>
    row !== null && typeof row === "object" ? { ...row, ...blank } : row,
  );
}

const groupKeyOf = (value: unknown) =>
  JSON.stringify(value === undefined ? null : value);

/**
 * ADR-320 사용자 결정 9 — a candidate-values chain as a server's candidate-values request reads it:
 * the views before the candidate-values view with its skipped conditions left out (the same rule as
 * here — `withoutOwnConditions`), the candidate-values view itself not sent (the request's `facet`
 * names its field).
 */
export function viewFacetRequestQueries(
  queries: readonly ViewQuery[],
): readonly ViewQuery[] {
  return withoutOwnConditions(queries).filter((query) => query.facet !== true);
}

/**
 * ADR-315 Phase 3 — a view chain as its candidate-values views (`facet`) read it: the views such
 * a view reads skip their conditions on its own group fields (TanStack faceting — 「그 열의 필터만 뺀
 * 결과」). Only conditions joined by `and` are skipped (an `or` group is one condition of several
 * fields), never the Table's search, and only back to the last view that groups (before it the
 * fields are another schema's). No facet view = the chain itself.
 */
function withoutOwnConditions(
  queries: readonly ViewQuery[],
): readonly ViewQuery[] {
  let out: ViewQuery[] | undefined;
  queries.forEach((query, index) => {
    if (query.facet !== true || !query.groupBy?.length) return;
    const own = new Set(query.groupBy.map((path) => JSON.stringify(path)));
    const skip = query.facetSkip;
    if (skip === null) return;
    // (ADR-320 Decision 9 — a session's candidate values of one condition being edited: that
    //  condition alone leaves, wherever it is; a group it empties leaves with it.)
    const stripOne = (group: ViewConditionGroup): ViewConditionGroup => ({
      ...group,
      items: group.items.flatMap(
        (item): (ViewCondition | ViewConditionGroup)[] => {
          if (!("items" in item)) return item.id === skip ? [] : [item];
          const inner = stripOne(item);
          return inner.items.length ? [inner] : [];
        },
      ),
    });
    const strip = (group: ViewConditionGroup): ViewConditionGroup =>
      skip !== undefined
        ? stripOne(group)
        : group.op !== "and"
          ? group
          : {
              ...group,
              items: group.items.flatMap(
                (item): (ViewCondition | ViewConditionGroup)[] =>
                  "items" in item
                    ? [strip(item)]
                    : item.id !== VIEW_SEARCH_CONDITION_ID &&
                        item.fields.length > 0 &&
                        item.fields.every((path) =>
                          own.has(JSON.stringify(path)),
                        )
                      ? []
                      : [item],
              ),
            };
    let start = 0;
    for (let at = 0; at < index; at += 1)
      if (queries[at]!.groupBy || queries[at]!.aggregates) start = at + 1;
    for (let at = start; at < index; at += 1) {
      out ??= [...queries];
      out[at] = { ...out[at]!, where: strip(out[at]!.where) };
    }
  });
  return out ?? queries;
}

/**
 * A candidate-values view's groups: the rows by their group fields' values as `equals` holds them
 * the same (`viewEqualityKeys`), in first-seen order — each group's values are its first row's (an
 * empty value: `null`). A list cell of the one group field gives a group an element (a row counts
 * once in each — what a filter choosing that element keeps).
 */
function facetGroups(
  rows: readonly unknown[],
  fields: readonly ViewRunField[],
  locale: string | undefined,
): { values: unknown[]; rows: unknown[] }[] {
  const entries: { row: unknown; values: unknown[] }[] = [];
  for (const row of rows) {
    const cells = fields.map((field) => cellOf(row, field));
    if (fields.length === 1 && Array.isArray(cells[0])) {
      const list = cells[0] as unknown[];
      for (const element of list.length ? list : [null])
        entries.push({ row, values: [element] });
    } else entries.push({ row, values: cells });
  }
  const keys = fields.map((field, at) =>
    viewEqualityKeys(
      entries.map((entry) => entry.values[at]),
      {
        // (A list's elements compare as text — `containsAny`.)
        kind: field.type === "array" ? "text" : viewFieldKind(field.type),
        ...(locale ? { locale } : {}),
      },
    ),
  );
  const groups = new Map<string, { values: unknown[]; rows: unknown[] }>();
  entries.forEach((entry, index) => {
    const key = keys.map((list) => list[index]).join("\u0001");
    let group = groups.get(key);
    if (!group)
      groups.set(
        key,
        (group = {
          values: entry.values.map((value, at) =>
            keys[at]![index] === VIEW_EMPTY_KEY ? null : value,
          ),
          rows: [],
        }),
      );
    // (A row whose list holds the value twice is one row of it.)
    if (group.rows[group.rows.length - 1] !== entry.row)
      group.rows.push(entry.row);
  });
  return [...groups.values()];
}

const CELL_COLLATOR = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});
/** Two cells of a `min` · `max`: numbers by value, the rest by their text (digits by value). */
function cellCompare(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number")
    return Number.isNaN(a) || Number.isNaN(b) ? 0 : a - b;
  return CELL_COLLATOR.compare(String(a), String(b));
}

/** The aggregates whose result is one of the field's own cells (the result field keeps its type). */
const AGGREGATES_KEEPING_TYPE: ReadonlySet<ViewAggregate["fn"]> = new Set([
  "min",
  "max",
  "first",
  "last",
]);

/** The least and the greatest of non-empty cells (`cellCompare`), or undefined for none. */
function cellExtent(cells: readonly unknown[]): [unknown, unknown] | undefined {
  if (!cells.length) return undefined;
  let low = cells[0];
  let high = cells[0];
  for (const cell of cells) {
    if (cellCompare(cell, low) < 0) low = cell;
    if (cellCompare(cell, high) > 0) high = cell;
  }
  return [low, high];
}

/**
 * One aggregate over a group's rows. Empty cells are not values (a min · a mean · a unique skip
 * them) except for `first` · `last`, which are the first · last row's cell as it is (TanStack's).
 * ADR-315 사용자 결정 4 — `median` · `unique` · `uniqueCount` · `extent` · `first` · `last` are
 * TanStack's built-ins: `unique` keeps first-seen order, values the same exactly (`groupKeyOf` —
 * `"A"` and `"a"` are two, as a grouping holds them).
 */
export function viewAggregateOf(
  fn: ViewAggregate["fn"],
  cellsOf: () => readonly unknown[],
  rowCount: number,
  sourceApplied = 0,
): unknown {
  if (fn === "count") return rowCount;
  if (fn === "applied") return sourceApplied;
  const all = cellsOf();
  if (fn === "first") return all.length ? (all[0] ?? null) : null;
  if (fn === "last") return all.length ? (all[all.length - 1] ?? null) : null;
  const cells = all.filter((cell) => !viewValueIsEmpty(cell));
  if (fn === "valueCount") return cells.length;
  if (fn === "min" || fn === "max") {
    const extent = cellExtent(cells);
    return extent ? extent[fn === "min" ? 0 : 1] : null;
  }
  if (fn === "extent") return cellExtent(cells) ?? null;
  if (fn === "unique" || fn === "uniqueCount") {
    const seen = new Map<string, unknown>();
    for (const cell of cells) {
      const key = groupKeyOf(cell);
      if (!seen.has(key)) seen.set(key, cell);
    }
    return fn === "uniqueCount" ? seen.size : [...seen.values()];
  }
  // (`sum` · `mean` · `median` read numbers — Chart `budgetAggregate`'s; a text cell that is a
  //  number counts.)
  const numbers = cells
    .map((cell) => (typeof cell === "number" ? cell : Number(cell)))
    .filter((cell) => Number.isFinite(cell));
  // (Binary sums of decimals carry noise — 0.1 + 0.2 = 0.30000000000000004, a group's amount
  //  453013.2899999999 in a live Table, 2026-11-21. A sum of cells with at most d decimals has at
  //  most d: it is rounded to them — exact. A mean · median is that sum (two cells) divided once,
  //  its last-bits noise only snapped (`withoutFloatNoise`): 400 / 15 stays 26.666666666666668 —
  //  a server's mean (ADR-291 G5), not a display rounding.)
  const decimals = Math.min(
    12,
    numbers.reduce((most, cell) => Math.max(most, decimalsOf(cell)), 0),
  );
  const exact = (value: number) => Number(value.toFixed(decimals));
  if (fn === "median") {
    if (!numbers.length) return null;
    const sorted = numbers.sort((a, b) => a - b);
    const middle = sorted.length >> 1;
    return sorted.length % 2
      ? sorted[middle]!
      : withoutFloatNoise(exact(sorted[middle - 1]! + sorted[middle]!) / 2);
  }
  const sum = exact(numbers.reduce((total, cell) => total + cell, 0));
  if (fn === "sum") return sum;
  return numbers.length ? withoutFloatNoise(sum / numbers.length) : null;
}

/**
 * A quotient's binary noise snapped to its shortest decimal: within 4 ulps of a 15-digit decimal
 * (0.6 / 3 = 0.19999999999999998 → 0.2), else as it is (400 / 15 = 26.666666666666668 — its
 * 15-digit decimal is farther: the value, not noise).
 */
function withoutFloatNoise(value: number): number {
  const short = Number(value.toPrecision(15));
  return Math.abs(short - value) <= 4 * Number.EPSILON * Math.abs(value)
    ? short
    : value;
}

/** A finite number's decimals as written (`1.25` → 2, `1e-7` → 7). */
function decimalsOf(value: number): number {
  if (Number.isInteger(value)) return 0;
  const [digits, exponent] = String(value).split("e");
  const fraction = digits!.split(".")[1]?.length ?? 0;
  return Math.max(0, fraction - Number(exponent ?? 0));
}

/** The folds a reference path may not feed (ADR-343 Decision 7). */
export const viewAggregateCrossed = (fn: ViewAggregate["fn"]): boolean =>
  fn === "sum" || fn === "mean" || fn === "median";

function aggregateOf(
  aggregate: ViewAggregate,
  field: ViewRunField | undefined,
  rows: readonly unknown[],
  sourceApplied: number,
  schema: readonly ViewRunField[],
): unknown {
  if (aggregate.fn === "count" || aggregate.fn === "applied")
    return viewAggregateOf(aggregate.fn, () => [], rows.length, sourceApplied);
  if (!field) return null;
  // (ADR-343 Decision 7 — a value read through a reference is repeated once for each row pointing at
  //  its target: its sum · mean · median is not the target's — blank, never a wrong number.)
  if (field.read && viewAggregateCrossed(aggregate.fn)) return null;
  // (ADR-355 R20 — the judgement an element's aggregate and a rollup pass: a field that is not added
  //  up — a rate — or units that do not go together are blank here too. The unit of a value read
  //  through a reference is the target's: its rows do not hold it.)
  const unitState =
    !field.read && aggregateReadsUnit(field, schema, aggregate.fn)
      ? unitStateOf(
          field,
          schema,
          rows as readonly Readonly<Record<string, unknown>>[],
        )
      : undefined;
  if (fieldAggregateRefusal(field, aggregate.fn, unitState)) return null;
  return viewAggregateOf(
    aggregate.fn,
    () => rows.map((row) => cellOf(row, field)),
    rows.length,
  );
}

/**
 * Group · aggregate (Decision 3): one row per distinct group value (in first-seen order) with the
 * group fields and the aggregates; aggregates without grouping are one row (a list's result count).
 * A group with no rows is not a row — unless `emptyGroups: "all"`: every value the field has in
 * the data (the collection's rows — a kanban column stays while a search empties it) is a row (a
 * count of 0).
 */
function groupRows(
  query: ViewQuery,
  rows: readonly unknown[],
  sourceRows: readonly unknown[],
  schema: readonly ViewRunField[],
  references: ViewRunInput["references"],
  broken: string[],
  /** The conditions the source views applied (the `applied` aggregate). */
  sourceApplied: number,
  locale?: string,
): readonly unknown[] {
  const keys = (query.groupBy ?? []).map((path) =>
    fieldReadBy(query.where.id, viewFieldOf(path, schema, references)),
  );
  if (keys.some((field) => !field)) broken.push(VIEW_GROUP_BROKEN);
  const fields = keys.filter((field): field is ViewRunField => !!field);
  const aggregates = (query.aggregates ?? []).map((aggregate) => {
    const field = aggregate.field
      ? viewFieldOf(aggregate.field, schema, references)
      : undefined;
    if (aggregate.field && !field) broken.push(viewAggregateBroken(aggregate));
    return { aggregate, field };
  });
  const groups = new Map<string, { values: unknown[]; rows: unknown[] }>();
  const groupOf = (row: unknown) => {
    const values = fields.map((field) => cellOf(row, field) ?? null);
    const key = groupKeyOf(values);
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { values, rows: [] }));
    return group;
  };
  if (query.emptyGroups === "all" && fields.length)
    sourceRows.forEach((row) => groupOf(row));
  if (!fields.length) groups.set("", { values: [], rows: [...rows] });
  else if (query.facet !== true)
    rows.forEach((row) => groupOf(row).rows.push(row));
  const grouped =
    query.facet === true && fields.length
      ? facetGroups(rows, fields, locale)
      : [...groups.values()];
  return grouped.map((group) => {
    const row: Record<string, unknown> = {};
    fields.forEach((field, index) =>
      setCell(row, field.key, group.values[index]),
    );
    for (const { aggregate, field } of aggregates)
      row[aggregate.as] = aggregateOf(
        aggregate,
        field,
        group.rows,
        sourceApplied,
        schema,
      );
    return row;
  });
}

/** One view over rows: its conditions, its group · aggregates, then its sort (stable). */
/**
 * ADR-343 Decision 2 — the rows a view's `equals` on a text field can keep, from an index of that
 * column (one per rows array and field — a related list asks the same child rows once per outer
 * item): a superset the full conditions then judge, so the answer is the one the row-by-row run
 * gives. `undefined` = no such condition (or too few rows to be worth it) — judge every row.
 */
const EQUALS_INDEX_MIN_ROWS = 64;
const equalsIndexes = new WeakMap<object, Map<string, ViewTextIndex | null>>();
function equalsCandidates(
  where: PreparedGroup,
  rows: readonly unknown[],
  input: ViewRunInput,
): readonly unknown[] | undefined {
  if (where.op !== "and" || rows.length < EQUALS_INDEX_MIN_ROWS)
    return undefined;
  const item = where.items.find(
    (entry): entry is PreparedCondition =>
      entry.kind === "condition" &&
      !entry.skip &&
      entry.condition.op === "equals" &&
      entry.fields.length === 1 &&
      entry.fields[0]!.kind === "text" &&
      !entry.fields[0]!.field.read,
  );
  if (!item) return undefined;
  const { field } = item.fields[0]!;
  const sensitivity = item.condition.sensitivity;
  const name = `${field.id}|${field.key}|${input.locale ?? ""}|${sensitivity ?? ""}`;
  let byField = equalsIndexes.get(rows);
  if (!byField) equalsIndexes.set(rows, (byField = new Map()));
  let index = byField.get(name);
  if (index === undefined) {
    index =
      viewTextIndex(
        rows.map((row) => cellOf(row, field)),
        {
          ...(input.locale ? { locale: input.locale } : {}),
          ...(sensitivity ? { sensitivity } : {}),
        },
      ) ?? null;
    byField.set(name, index);
  }
  return index?.rowsEqualTo(item.value).map((at) => rows[at]);
}

function runQuery(
  query: ViewQuery,
  rows: readonly unknown[],
  /** Every value a group field has (`emptyGroups`): the collection's rows, else these rows. */
  dataRows: readonly unknown[],
  schema: readonly ViewRunField[],
  input: ViewRunInput,
  broken: string[],
  sourceApplied: number,
): {
  rows: readonly unknown[];
  schema: readonly ViewRunField[];
  applied: number;
} {
  const stage = { ...input, schema };
  const where = prepare(query.where, stage, broken);
  const applied = countApplied(where);
  let out = applied
    ? (equalsCandidates(where, rows, stage) ?? rows).filter(
        (row) => judge(where, row, stage) !== "miss",
      )
    : rows;
  const resultSchema = viewResultSchema(query, schema, input.references);
  if (query.groupBy || query.aggregates)
    out = groupRows(
      query,
      out,
      dataRows,
      schema,
      input.references,
      broken,
      sourceApplied,
      input.locale,
    );
  const sorts = sortsOf(query, input, resultSchema);
  if (sorts.length) {
    const sorted = out;
    out = Array.from(viewRowsOrder(sorted, sorts), (index) => sorted[index]);
  }
  return { rows: out, schema: resultSchema, applied };
}

/** The view chain over a source's whole rows. */
export function runViewQueries(
  rows: readonly unknown[],
  input: ViewRunInput,
): ViewRunResult {
  const broken: string[] = [];
  // (ADR-291 Decision 3 — computed cells exist before the first view reads a row.)
  rows = withComputedCells(rows, input.schema, input);
  let out = rows;
  let schema = input.schema;
  // (The conditions the views before this one applied — a derived view's `applied` aggregate.)
  let sourceApplied = 0;
  let grouped = false;
  // (ADR-315 Phase 3 — a candidate-values view's sources skip their conditions on its fields.)
  for (const query of withoutOwnConditions(input.queries)) {
    // (Until a view groups, the collection's rows hold every value of a field.)
    const result = runQuery(
      query,
      out,
      grouped ? out : rows,
      schema,
      input,
      broken,
      sourceApplied,
    );
    grouped ||= !!(query.groupBy || query.aggregates);
    out = result.rows;
    schema = result.schema;
    sourceApplied += result.applied;
  }
  return { rows: out, schema, broken, applied: sourceApplied };
}

/** The fields the view at `queryIndex` reads: its source's result fields. */
export function viewSchemaAt(
  input: Pick<ViewRunInput, "queries" | "schema" | "references">,
  queryIndex: number,
): readonly ViewRunField[] {
  let schema = input.schema;
  for (const query of input.queries.slice(0, queryIndex))
    schema = viewResultSchema(query, schema, input.references);
  return schema;
}

/**
 * Each condition's verdict on one row (the run explanation — Decision 11): the same prepared
 * conditions and the same judge as the run, for the view at `queryIndex` of the chain.
 */
export function explainViewRow(
  row: unknown,
  input: ViewRunInput,
  queryIndex = input.queries.length - 1,
): ReadonlyMap<string, ViewVerdict> {
  const verdicts = new Map<string, ViewVerdict>();
  const query = input.queries[queryIndex];
  if (!query) return verdicts;
  // (ADR-291 — the row the run judges: its computed cells written, as `runViewQueries` does.)
  [row] = withComputedCells([row], input.schema, input);
  const stage = { ...input, schema: viewSchemaAt(input, queryIndex) };
  const visit = (item: PreparedCondition | PreparedGroup): ViewVerdict => {
    const verdict = judge(item, row, stage);
    verdicts.set(item.id, verdict);
    if (item.kind === "group") item.items.forEach(visit);
    return verdict;
  };
  visit(prepare(query.where, stage, []));
  return verdicts;
}
