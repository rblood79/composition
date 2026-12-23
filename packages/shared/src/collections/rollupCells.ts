import { periodWindowOf } from "./period";
import { cellProvenanceOf, setCellProvenance } from "./cellProvenance";
/**
 * ADR-343 Decision 6 — related-rows aggregate cells (`CatalogDataField.rollup`): where a collection's
 * rows are read for a list, each rollup field's value is written on copies of the rows — the rows of
 * another collection that point at the row (through its reference field), kept by `where` and
 * `period`, folded by `fn` over `field`. One step, never stored: a computed cell's twin (same
 * `computedCopyOf` copy — the store · the saves read the source rows), made before the formulas read
 * the rows (a formula over a rollup sees its value).
 *
 * The child rows are grouped by their reference value once per rows array (`childIndex` — one scan,
 * however many parent rows ask: the HC3 control). A child collection that is not whole here (not
 * loaded · a partial answer) leaves the cell empty — a count of the rows that came is not the count.
 */
import { formulaEngineSync } from "./formula/engine";
import type {
  CatalogFieldRollup,
  ViewConditionGroup,
  ViewQuery,
} from "../catalog/document/types";
import { computedCopyOf } from "./formula/compute";
import {
  fieldAggregateRefusal,
  fieldUnitSource,
  rowUnitOf,
  unitFieldOf,
  unitStateOf,
} from "./fieldMeaning";
import { setDerivedCellUnit } from "./derivedCellUnits";
import { derivedReads } from "./derivedField";
import { fieldReferenceOf } from "./fieldReference";
import { resolveScheduleTimeZone } from "./scheduleTimeZone";
import { sessionNow } from "./sessionClock";
import {
  runViewQueries,
  viewAggregateOf,
  sameViewCollections,
  viewCellOf,
  type ViewRunCollection,
  type ViewRunField,
  viewTargetMatch,
} from "./view/evaluate";

export type RollupTargets = (
  collectionId: string,
) => ViewRunCollection | undefined;

const fieldId = (id: string) =>
  id.replace(/^data:field:/, "").replace(/^data:collection:/, "");

/** A rollup cell that cannot be read: why (the panels say it), the cell is empty. */
export type RollupBlank = "child-missing" | "child-partial" | "definition";

interface RollupPlan {
  readonly field: ViewRunField;
  readonly rollup: CatalogFieldRollup;
  readonly child: ViewRunCollection | undefined;
  /** The child's reference field and the parent's key field it matches. */
  readonly ref?: ViewRunField;
  readonly parentKey?: ViewRunField;
  readonly input?: ViewRunField;
  readonly blank?: RollupBlank;
  /** The where · period · order the child rows run through; undefined = every row of the bucket. */
  readonly query?: ViewQuery;
}

const WHOLE: ViewConditionGroup = { id: "rollup", op: "and", items: [] };

/** Whether a rollup reads a computed (`formula`) cell of its children — itself or through others. */
function readsComputed(rollup: ViewRunField, targets: RollupTargets): boolean {
  const seen = new Set<string>();
  const reads = (collectionId: string, field: ViewRunField): boolean =>
    derivedReads(collectionId, field, targets).some((read) => {
      const key = `${read.collectionId}\u0000${read.field}`;
      if (seen.has(key)) return false;
      seen.add(key);
      const next = targets(read.collectionId)?.schema.find(
        (item) => item.id === read.field,
      );
      return !!next && (!!next.formula || reads(read.collectionId, next));
    });
  // (Its own collection is named only by `asOf` — an empty date there already empties the cell.)
  return reads("", rollup);
}

function planOf(
  schema: readonly ViewRunField[],
  field: ViewRunField,
  targets: RollupTargets,
): RollupPlan {
  const rollup = field.rollup!;
  const child = targets(fieldId(rollup.from.collectionId));
  const blank = (reason: RollupBlank): RollupPlan => ({
    field,
    rollup,
    child,
    blank: reason,
  });
  if (!child) return blank("child-missing");
  if (child.loaded === false) return blank("child-missing");
  if (child.partial) return blank("child-partial");
  const ref = child.schema.find(
    (item) => item.id === fieldId(rollup.from.field),
  );
  const keyId = fieldReferenceOf(ref)?.keyField;
  const parentKey = keyId
    ? schema.find((item) => item.id === fieldId(keyId))
    : undefined;
  const input = rollup.field
    ? child.schema.find((item) => item.id === fieldId(rollup.field!))
    : undefined;
  if (!ref || !parentKey || (rollup.fn !== "count" && !input))
    return blank("definition");
  // (A computed cell is empty until the formula engine is here — or for good when it cannot be
  //  loaded: the rows gathered by one, or its fold, are not known. A count of 0 would be a wrong one.)
  if (!formulaEngineSync() && readsComputed(field, targets))
    return blank("child-partial");
  const items: ViewConditionGroup["items"] = [
    ...(rollup.where?.items.length ? [rollup.where] : []),
    ...(rollup.period
      ? [
          {
            id: "rollup-period",
            fields: [],
            period: rollup.period,
            op: "validAt" as const,
          },
        ]
      : []),
  ];
  const order = rollup.orderBy
    ? [
        {
          field: [`data:field:${fieldId(rollup.orderBy.field)}`],
          direction: rollup.orderBy.direction,
        },
      ]
    : undefined;
  const query: ViewQuery | undefined =
    items.length || order
      ? {
          where: { ...WHOLE, items },
          ...(order ? { sort: order as never } : {}),
        }
      : undefined;
  return { field, rollup, child, ref, parentKey, input, query };
}

/** A child's rows grouped by one field's value (one scan per rows array and field). */
const childIndexes = new WeakMap<
  readonly unknown[],
  Map<string, Map<string, unknown[]>>
>();
function childIndex(
  rows: readonly unknown[],
  ref: ViewRunField,
): Map<string, unknown[]> {
  let byField = childIndexes.get(rows);
  if (!byField) childIndexes.set(rows, (byField = new Map()));
  let index = byField.get(ref.key);
  if (!index) {
    index = new Map();
    for (const row of rows) {
      const value = viewCellOf(row, ref);
      if (value === undefined || value === null || value === "") continue;
      const key = String(value);
      const held = index.get(key);
      if (held) held.push(row);
      else index.set(key, [row]);
    }
    byField.set(ref.key, index);
  }
  return index;
}

/** The cached copies of a rows array (kept while its children's rows and the clock stay). */
const cache = new WeakMap<
  readonly unknown[],
  {
    schema: readonly ViewRunField[];
    children: readonly (ViewRunCollection | undefined)[];
    clock: string;
    parents: readonly unknown[];
    rows: readonly unknown[];
  }
>();

/**
 * ADR-347 Decision 2 — cells left empty because the parent's key more than one of its collection's
 * rows holds: the children are no one parent's (not every such parent's).
 */
const ambiguousCounts = new WeakMap<readonly unknown[], number>();
export function rollupAmbiguousCells(rows: readonly unknown[]): number {
  return ambiguousCounts.get(rows) ?? 0;
}

/** Excluded choice values across the displayed collection's min/max cells. */
const outsideCounts = new WeakMap<readonly unknown[], number>();
export function rollupExcludedOptions(rows: readonly unknown[]): number {
  return outsideCounts.get(rows) ?? 0;
}

/**
 * Cells a field's aggregate constraint left empty (ADR-341 Decision 1 — a blocked field · a mixed ·
 * an unknown unit in the parent's bucket) across the displayed collection's rollup cells.
 */
const refusedCounts = new WeakMap<readonly unknown[], number>();
export function rollupRefusedCells(rows: readonly unknown[]): number {
  return refusedCounts.get(rows) ?? 0;
}

/** Whether the schema holds a rollup field (the read paths skip everything else when not). */
export const hasRollupFields = (schema: readonly ViewRunField[] | undefined) =>
  !!schema?.some((field) => field.rollup);

/**
 * ADR-347 Decision 2 — whether some rollup of `schema` reads a parent key more than one of `parents`
 * holds (that parent's cells are left empty — `rollupAmbiguousCells` counts them). A panel asks this
 * before it reads every rollup only to count them.
 */
export function rollupParentKeysShared(
  schema: readonly ViewRunField[],
  targets: RollupTargets,
  parents: readonly unknown[],
): boolean {
  for (const field of schema) {
    if (!field.rollup) continue;
    const { parentKey, blank } = planOf(schema, field, targets);
    if (blank || !parentKey) continue;
    const matchOf = viewTargetMatch({ rows: parents, schema }, parentKey.id);
    if (
      matchOf &&
      parents.some(
        (row) => matchOf(viewCellOf(row, parentKey)).kind === "ambiguous",
      )
    )
      return true;
  }
  return false;
}

/**
 * The rows with their rollup cells. `clock` = the grain the period reads (`@<ms>` · ``): a row set
 * read again at the same instant is the same array. `now` = the reference instant.
 */
export function withRollupCells(
  rows: readonly unknown[],
  schema: readonly ViewRunField[],
  targets: RollupTargets,
  clock: {
    now?: number;
    timeZone?: string;
    serverFirst?: boolean;
    /**
     * ADR-347 Decision 2 — the collection's received rows, where a parent's key is judged one row's
     * or more (rows that arrive apart — a server's pinned · grouped rows — have no siblings in
     * `rows`). Default `rows` (its own rows, whole).
     */
    parents?: readonly unknown[];
  } = {},
): readonly unknown[] {
  const fields = schema.filter((field) => field.rollup);
  if (!fields.length) return rows;
  const plans = fields.map((field) => planOf(schema, field, targets));
  const now = clock.now ?? sessionNow();
  const reads = plans.some((plan) => plan.rollup.period);
  // (ADR-343 — rows an API gave: a value the server put on a row stands, the cell is read only where it is not.)
  const timeZone = resolveScheduleTimeZone(clock.timeZone);
  const key = `${reads ? `@${now}:${timeZone}` : ""}${clock.serverFirst ? "|server" : ""}${formulaEngineSync() ? "|engine" : ""}`;
  const held = cache.get(rows);
  const children = plans.map((plan) => plan.child);
  const parents = clock.parents ?? rows;
  if (
    held &&
    held.schema === schema &&
    held.clock === key &&
    held.parents === parents &&
    sameViewCollections(held.children, children)
  )
    return held.rows;
  // (ADR-347 — the one rule: a parent key more than one row holds gathers no child for any of them.
  //  The rows judged are the collection's received rows, whatever a view shows of them.)
  const parentMatches = plans.map((plan) =>
    plan.parentKey
      ? viewTargetMatch({ rows: parents, schema }, plan.parentKey.id)
      : undefined,
  );

  let outside = 0;
  let refused = 0;
  let ambiguous = 0;
  const cellOf = (
    plan: RollupPlan,
    row: unknown,
    parentMatch: ReturnType<typeof viewTargetMatch>,
    output: object,
  ): unknown => {
    setCellProvenance(output, plan.field.key, {
      source: "local",
      operation: plan.rollup.fn,
      collectionId: plan.rollup.from.collectionId,
      field: plan.rollup.field,
      period: plan.rollup.period,
      ...(plan.rollup.asOf ? {} : { at: now }),
      timeZone,
      completeness: plan.blank ? "unknown" : "complete",
      ...(plan.blank ? { reason: plan.blank } : {}),
    });
    if (plan.blank || !plan.child || !plan.ref || !plan.parentKey)
      return undefined;
    const parent = viewCellOf(row, plan.parentKey);
    if (parentMatch?.(parent).kind === "ambiguous") {
      setCellProvenance(output, plan.field.key, {
        source: "local",
        operation: plan.rollup.fn,
        collectionId: plan.rollup.from.collectionId,
        completeness: "unknown",
        reason: "ambiguous",
      });
      ambiguous += 1;
      return undefined;
    }
    let bucket: readonly unknown[] =
      parent === undefined || parent === null || parent === ""
        ? []
        : (childIndex(plan.child.rows, plan.ref).get(String(parent)) ?? []);
    const asOf = plan.rollup.asOf;
    const dateField =
      typeof asOf === "object"
        ? schema.find((field) => field.id === fieldId(asOf.field))
        : undefined;
    const at =
      typeof asOf === "string"
        ? asOf
        : dateField
          ? viewCellOf(row, dateField)
          : undefined;
    if (
      asOf &&
      (typeof at !== "string" ||
        !at.trim() ||
        !periodWindowOf(at, now, timeZone))
    ) {
      setCellProvenance(output, plan.field.key, {
        source: "local",
        operation: plan.rollup.fn,
        completeness: "unknown",
        reason: "invalid-as-of",
      });
      return null;
    }
    const query =
      plan.query && asOf
        ? {
            ...plan.query,
            where: {
              ...plan.query.where!,
              items: plan.query.where!.items.map((item) =>
                item.id === "rollup-period"
                  ? {
                      ...item,
                      value:
                        typeof at === "string" && at.trim()
                          ? at
                          : "invalid-date",
                    }
                  : item,
              ),
            },
          }
        : plan.query;
    const before = bucket.length;
    if (query && bucket.length)
      bucket = runViewQueries(bucket, {
        queries: [query],
        schema: plan.child.schema,
        resolve: (value) => ({ value }),
        ...(plan.child.periods ? { periods: plan.child.periods } : {}),
        now,
        timeZone,
      }).rows;
    setCellProvenance(output, plan.field.key, {
      source: "local",
      operation: plan.rollup.fn,
      collectionId: plan.rollup.from.collectionId,
      field: plan.rollup.field,
      period: plan.rollup.period,
      ...(plan.rollup.asOf ? {} : { at: now }),
      timeZone,
      ...(typeof at === "string" ? { asOf: at } : {}),
      included: bucket.length,
      excluded: before - bucket.length,
      completeness: "complete",
    });
    const {
      input,
      rollup: { fn },
    } = plan;
    const cells = () =>
      input ? bucket.map((child) => viewCellOf(child, input)) : [];
    // (ADR-341 Decision 1 — the input field's constraints are no setting a rollup can lift: a blocked
    //  field, or a paired unit mixed · unknown among the rows this parent gathers — the cell is
    //  empty, never a number the units do not support. A choice's least · most stay, by order.)
    if (input) {
      const unitState =
        unitFieldOf(input, plan.child.schema) ||
        fieldUnitSource(input, plan.child.schema).kind === "derived"
          ? unitStateOf(
              input,
              plan.child.schema,
              bucket as readonly Readonly<Record<string, unknown>>[],
            )
          : undefined;
      const refusal = fieldAggregateRefusal(input, fn, unitState);
      if (refusal) {
        setCellProvenance(output, plan.field.key, {
          source: "local",
          operation: fn,
          collectionId: plan.rollup.from.collectionId,
          field: plan.rollup.field,
          completeness: "complete",
          reason: refusal,
          included: bucket.length,
          excluded: before - bucket.length,
          period: plan.rollup.period,
          ...(plan.rollup.asOf ? {} : { at: now }),
          timeZone,
        });
        refused += 1;
        return null;
      }
      if (fn !== "count" && fn !== "uniqueCount") {
        const source = fieldUnitSource(input, plan.child.schema);
        const quantityRows = bucket.filter((child) => {
          const value = viewCellOf(child, input);
          return value !== undefined && value !== null && value !== "";
        });
        const units = quantityRows.map((child) => rowUnitOf(source, child));
        const resultUnit =
          fn === "first" || fn === "last"
            ? rowUnitOf(source, fn === "first" ? bucket[0] : bucket.at(-1))
            : source.kind === "fixed"
              ? source.unit
              : units.length && units.every((unit) => unit === units[0])
                ? units[0]
                : null;
        setDerivedCellUnit(output, plan.field.key, resultUnit);
        const provenance = cellProvenanceOf(output, plan.field.key);
        if (provenance && typeof resultUnit === "string")
          setCellProvenance(output, plan.field.key, {
            ...provenance,
            unit: resultUnit,
          });
      }
    }
    if (input?.orderedAggregate && (fn === "min" || fn === "max")) {
      const result = input.orderedAggregate(fn, cells());
      if (result) {
        outside += result.outside;
        return result.value;
      }
    }
    return viewAggregateOf(fn, cells, bucket.length);
  };
  const out = rows.map((row) => {
    if (row === null || typeof row !== "object") return row;
    const next: Record<string, unknown> = {
      ...(row as Record<string, unknown>),
    };
    plans.forEach((plan, index) => {
      const given = (row as Record<string, unknown>)[plan.field.key];
      if (clock.serverFirst && given !== undefined)
        setCellProvenance(next, plan.field.key, {
          source: "server",
          operation: plan.rollup.fn,
          completeness: "unknown",
        });
      next[plan.field.key] =
        clock.serverFirst && given !== undefined
          ? given
          : (cellOf(plan, row, parentMatches[index], next) ?? null);
    });
    return computedCopyOf(row, next);
  });
  if (outside) outsideCounts.set(out, outside);
  if (refused) refusedCounts.set(out, refused);
  if (ambiguous) ambiguousCounts.set(out, ambiguous);
  cache.set(rows, { schema, children, clock: key, parents, rows: out });
  return out;
}

/** Why a rollup field's cells are empty (undefined = they are read). */
export function rollupBlankOf(
  schema: readonly ViewRunField[],
  field: ViewRunField,
  targets: RollupTargets,
): RollupBlank | undefined {
  return field.rollup ? planOf(schema, field, targets).blank : undefined;
}
