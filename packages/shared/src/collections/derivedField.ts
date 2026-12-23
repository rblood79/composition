/**
 * ADR-343 Decision 9 — what makes a field derived, in one place: a field whose cells are computed
 * when the rows are read and never stored — a computed field (`formula`, ADR-291) or a related-rows
 * aggregate (`rollup`). A reader that asks 「may this value be written · sent · imported · edited」
 * asks this, not `field.formula` (which missed every kind after the first). Reading the formula text
 * itself (the engine · the Code view's expression) stays `field.formula`.
 */
import { fieldReferenceOf } from "./fieldReference";
import type { CatalogDataField } from "../catalog/document/types";
import {
  fieldUnitSource,
  sameUnit,
  type FieldMeaningSource,
} from "./fieldMeaning";
import { resolveField } from "./resolveBoundCollection";
import { formulaRuntimeSync } from "./formula/engine";

export interface DerivedFieldLike {
  readonly formula?: unknown;
  readonly rollup?: unknown;
  readonly limitPart?: unknown;
}

export const isRollupField = (
  field: DerivedFieldLike | null | undefined,
): boolean => !!field?.rollup;

export const isLimitPartField = (
  field: DerivedFieldLike | null | undefined,
): boolean => !!field?.limitPart;

export const isDerivedField = (
  field: DerivedFieldLike | null | undefined,
): boolean =>
  !!field && (!!field.formula || !!field.rollup || !!field.limitPart);

/** What the cross-collection check reads of a collection (a document entry or a data table). */
interface DefinitionCollection {
  readonly id: string;
  readonly schema?: readonly {
    readonly id?: string;
    readonly key: string;
    readonly rollup?: {
      readonly from: { readonly collectionId: string; readonly field: string };
      readonly fn: string;
      readonly field?: string;
      readonly orderBy?: { readonly field: string };
      readonly where?: unknown;
      readonly period?: string;
      readonly asOf?: string | { readonly field: string };
    };
    readonly formula?: unknown;
    readonly reference?: {
      readonly collectionId: string;
      readonly keyField: string;
      readonly constraints?: { readonly noOverlap?: string };
      readonly hierarchy?: import("./fieldReference").FieldHierarchy;
    };
    readonly limit?: LimitLike;
    readonly limitPart?: { readonly of: string; readonly part: string };
    readonly type?: string;
    readonly unit?: CatalogDataField["unit"];
    readonly numberFormat?: CatalogDataField["numberFormat"];
  }[];
  readonly periods?: readonly { readonly id: string }[];
  /** The collection's declared key (ADR-347) — what a hierarchy's parent value names. */
  readonly keyField?: string;
}

/** A limit declaration as the check reads it (values: a number or a path of field ids). */
interface LimitLike {
  readonly max: number | readonly string[];
  readonly min?: number | readonly string[];
  readonly warn?: {
    readonly at: number | readonly string[];
    readonly as?: string;
  };
  readonly action?: {
    readonly at: number | readonly string[];
    readonly as?: string;
  };
}

export interface DerivedFieldRefusal {
  readonly code: string;
  readonly at: string;
  /** What the notice names (ADR-347 — the field `<collection>.<key>` and the two units). */
  readonly params?: Readonly<Record<string, string>>;
}

const raw = (id: string) =>
  id.replace(/^data:collection:/, "").replace(/^data:field:/, "");

/** The `where` condition fields (one step — the shape check made sure) a rollup names. */
function whereFields(node: unknown, out: string[] = []): string[] {
  const item = node as { items?: unknown[]; fields?: unknown[][] } | undefined;
  if (!item) return out;
  if (Array.isArray(item.items))
    item.items.forEach((child) => whereFields(child, out));
  else
    for (const path of item.fields ?? [])
      if (path[0]) out.push(raw(String(path[0])));
  return out;
}

/**
 * ADR-343 Decision 6 — the part of a rollup's definition that needs the other collection: it exists,
 * its `from.field` is a reference to the collection holding this field, its input · order · `where`
 * fields exist and are plain (never a rollup — 「집계의 집계」 is refused, and a path never reaches
 * here: the fields are ids), its `period` is one of its `periods`. Cycles (`DERIVED_CYCLE`): with a
 * rollup's input never derived by a rollup, no cycle runs through rollups; the graph a limit field
 * (Phase 5) opens is that phase's.
 */
export function derivedFieldProblem(
  collections: readonly DefinitionCollection[],
): DerivedFieldRefusal | undefined {
  const byId = new Map(collections.map((item) => [raw(item.id), item]));
  const hierarchy = hierarchyProblem(collections);
  if (hierarchy) return hierarchy;
  for (const parent of collections) {
    for (const field of parent.schema ?? []) {
      const overlapPeriod = fieldReferenceOf(field)?.constraints?.noOverlap;
      if (
        overlapPeriod &&
        !parent.periods?.some((period) => period.id === overlapPeriod)
      )
        return {
          code: "RELATION_PERIOD_MISSING",
          at: `${parent.id}.${field.key}.reference.constraints.noOverlap`,
        };
      const rollup = field.rollup;
      if (!rollup) continue;
      const at = `${parent.id}.${field.key}.rollup`;
      if (
        typeof rollup.asOf === "object" &&
        !parent.schema?.some(
          (candidate) =>
            raw(candidate.id ?? candidate.key) ===
              raw((rollup.asOf as { field: string }).field) &&
            candidate.type === "date" &&
            !candidate.rollup &&
            !candidate.limitPart,
        )
      )
        return { code: "ROLLUP_ASOF_FIELD", at };
      const child = byId.get(raw(rollup.from.collectionId));
      if (!child) return { code: "ROLLUP_TARGET_MISSING", at };
      const ref = child.schema?.find(
        (item) => item.id === raw(rollup.from.field),
      );
      const target = fieldReferenceOf(ref);
      if (!target || raw(target.collectionId) !== raw(parent.id))
        return { code: "ROLLUP_REFERENCE_INVALID", at };
      const named: [string, string | undefined][] = [
        ["field", rollup.field],
        ["orderBy", rollup.orderBy?.field],
        ...whereFields(rollup.where).map((id): [string, string] => [
          "where",
          id,
        ]),
      ];
      for (const [role, id] of named) {
        if (id === undefined) continue;
        const input = child.schema?.find((item) => item.id === raw(id));
        if (!input)
          return { code: "ROLLUP_FIELD_MISSING", at: `${at}.${role}` };
        if (input.rollup)
          return { code: "ROLLUP_OF_ROLLUP", at: `${at}.${role}` };
      }
      if (
        rollup.period !== undefined &&
        !child.periods?.some((period) => period.id === rollup.period)
      )
        return { code: "ROLLUP_PERIOD_MISSING", at: `${at}.period` };
    }
  }
  return limitAndGraphProblem(collections, byId);
}

/**
 * ADR-351 Decision 1 · 사용자 결정 2 — a reference to its own collection is a hierarchy and only
 * that: it carries the mark, finds rows by the collection's declared key, and its 「has children」
 * field is one of the collection's boolean fields. A mark stands on no other reference.
 */
function hierarchyProblem(
  collections: readonly DefinitionCollection[],
): DerivedFieldRefusal | undefined {
  for (const parent of collections)
    for (const field of parent.schema ?? []) {
      const reference = fieldReferenceOf(field);
      if (!reference) continue;
      const self = raw(reference.collectionId) === raw(parent.id);
      const at = `${parent.id}.${field.key}.reference`;
      const params = { field: `${raw(parent.id)}.${field.key}` };
      if (!reference.hierarchy) {
        if (self) return { code: "HIERARCHY_REQUIRED", at, params };
        continue;
      }
      if (!self) return { code: "HIERARCHY_NOT_SELF", at, params };
      if (
        !parent.keyField ||
        raw(parent.keyField) !== reference.keyField ||
        reference.keyField === field.id
      )
        return { code: "HIERARCHY_KEY", at, params };
      const flag = reference.hierarchy.hasChildren;
      if (flag === undefined) continue;
      if (parent.schema?.find((item) => item.id === flag)?.type !== "boolean")
        return { code: "HIERARCHY_CHILD_FLAG", at, params };
    }
  return undefined;
}

/**
 * ADR-351 Decision 1 — a definition that needs the formula engine before it can be judged: rows are
 * grouped, dated or folded by a computed field, so a cycle runs through the formula's own reads. Async
 * entry points (`prepareDerivedCheck`) load the engine; without it the definition is not accepted.
 */
export function derivedCheckNeedsEngine(
  collections: readonly DefinitionCollection[],
): boolean {
  const byId = new Map(collections.map((item) => [raw(item.id), item]));
  const computed = (collection: string, id: string) =>
    typeof byId
      .get(raw(collection))
      ?.schema?.find((field) => field.id === raw(id))?.formula === "string";
  return collections.some((parent) =>
    parent.schema?.some(
      (field) =>
        field.rollup &&
        (computed(field.rollup.from.collectionId, field.rollup.from.field) ||
          (field.rollup.field !== undefined &&
            computed(field.rollup.from.collectionId, field.rollup.field)) ||
          (typeof field.rollup.asOf === "object" &&
            computed(parent.id, field.rollup.asOf.field))),
    ),
  );
}

// ── limits and the graph of derived fields (ADR-343 Phase 5 · Decision 6 · 8) ──────────────────

type DefinitionField = NonNullable<DefinitionCollection["schema"]>[number];
const nodeOf = (collection: string, field: string) =>
  `${raw(collection)}\u0000${field}`;
const labelOf = (node: string) => node.replace("\u0000", ".");

/** What the part (grade · remaining · ratio) a rollup reads can be folded by — the closed table. */
const LIMIT_PART_FNS: Readonly<Record<string, readonly string[]>> = {
  level: ["min", "max", "uniqueCount", "first", "last"],
  ratio: ["min", "max", "first", "last"],
  remaining: ["min", "max", "first", "last"],
};

/** The limit values a declaration names (numbers are not nodes). */
export function limitPaths(limit: LimitLike): (readonly string[])[] {
  return [limit.max, limit.min, limit.warn?.at, limit.action?.at].filter(
    (value): value is readonly string[] => Array.isArray(value),
  );
}

/** A limit's steps by name. */
export type LimitStepName = "max" | "min" | "warn" | "action";

/**
 * ADR-347 Decision 6 — the steps whose unit is compared with the value's, and where each reads: a
 * percent step is a ratio of the span (no unit of its own). The document check, the row verdict and
 * the Code view read this one list.
 */
export function limitUnitSteps(
  limit: LimitLike,
): readonly (readonly [
  LimitStepName,
  number | readonly string[] | undefined,
])[] {
  return [
    ["max", limit.max],
    ["min", limit.min],
    ["warn", limit.warn?.as === "percent" ? undefined : limit.warn?.at],
    ["action", limit.action?.as === "percent" ? undefined : limit.action?.at],
  ];
}

type ReadableCollection = Pick<DefinitionCollection, "schema" | "periods">;
/**
 * The fields a rollup or a limit part reads (not a formula's — the engine tells those): the graph
 * check walks them for a loop, a rollup asks them whether a computed cell is among its inputs.
 */
export function derivedReads(
  collectionId: string,
  field: DefinitionField,
  collectionOf: (id: string) => ReadableCollection | undefined,
): { collectionId: string; field: string }[] {
  const out: { collectionId: string; field: string }[] = [];
  const add = (collection: string, id: string | undefined) => {
    if (id) out.push({ collectionId: raw(collection), field: raw(id) });
  };
  if (field.rollup) {
    const child = field.rollup.from.collectionId;
    // (ADR-351 Decision 1 — the field the rows are grouped by is read too: a computed parent
    //  that reads its own children is a loop.)
    for (const id of [
      field.rollup.from.field,
      field.rollup.field,
      field.rollup.orderBy?.field,
      ...whereFields(field.rollup.where),
    ])
      add(child, id);
    if (typeof field.rollup.asOf === "object")
      add(collectionId, field.rollup.asOf.field);
    const period = collectionOf(child)?.periods?.find(
      (item) => item.id === field.rollup!.period,
    ) as { start?: string; end?: string } | undefined;
    add(child, period?.start);
    add(child, period?.end);
  } else if (field.limitPart) {
    const schema = collectionOf(collectionId)?.schema;
    add(collectionId, field.limitPart.of);
    const value = schema?.find((item) => item.id === field.limitPart!.of);
    for (const path of value?.limit ? limitPaths(value.limit) : []) {
      add(collectionId, path[0]);
      const reference =
        path.length === 2
          ? fieldReferenceOf(schema?.find((item) => item.id === path[0]))
          : undefined;
      if (reference) add(reference.collectionId, path[1]);
    }
  }
  return out;
}

/**
 * ADR-343 Decision 6 · 8 — what the whole set of definitions says that no entry can: a limit's path
 * names fields that are there (its reference step a reference), and the derived fields — formulas ·
 * rollups · limit parts, across the collections they read — make no loop (`DERIVED_CYCLE`) and a
 * rollup's input does not read a rollup however far its dependencies unfold (a grade of a limit that
 * reads a rollup, summed again, is an aggregate of an aggregate: `ROLLUP_OF_ROLLUP`).
 *
 * A formula's reads are the engine's (`rootsOf`): until it is loaded a formula is a leaf — its loop
 * shows when the engine is there (the run's order still ends: the stages are fixed).
 */
function limitAndGraphProblem(
  collections: readonly DefinitionCollection[],
  byId: ReadonlyMap<string, DefinitionCollection>,
): DerivedFieldRefusal | undefined {
  const fieldOf = (
    collection: string,
    id: string,
  ): DefinitionField | undefined =>
    byId.get(raw(collection))?.schema?.find((field) => field.id === id);
  // 0 · ADR-347 Decision 3 — a reference's key field is a plain field of its target (사용자 결정 7)
  for (const parent of collections)
    for (const field of parent.schema ?? []) {
      const reference = fieldReferenceOf(field);
      const target = reference && byId.get(raw(reference.collectionId));
      if (!reference || !target) continue;
      // (Found the way the run reads it — the prefix stripped, then by id, then by key.)
      const key = resolveField(target.schema, reference.keyField);
      if (!key || isDerivedField(key))
        return {
          code: "REFERENCE_KEY_FIELD",
          at: `${parent.id}.${field.key}.reference`,
          params: { field: `${raw(parent.id)}.${field.key}` },
        };
    }
  // 1 · the paths of a limit
  for (const parent of collections)
    for (const field of parent.schema ?? []) {
      if (!field.limit) continue;
      const at = `${parent.id}.${field.key}.limit`;
      for (const path of limitPaths(field.limit)) {
        const first = parent.schema?.find((item) => item.id === path[0]);
        if (!first) return { code: "LIMIT_PATH_INVALID", at };
        if (path.length === 1) continue;
        const reference = fieldReferenceOf(first);
        if (!reference || !fieldOf(reference.collectionId, path[1]!))
          return { code: "LIMIT_PATH_INVALID", at };
      }
      // (ADR-347 Decision 6 · 사용자 결정 6 — a fixed unit against a fixed unit of another name is
      //  refused here; the row verdict reads 「unknown」 whatever was checked.)
      const units = parent.schema as readonly FieldMeaningSource[];
      const value = fieldUnitSource(field as FieldMeaningSource, units);
      if (value.kind !== "fixed") continue;
      for (const [step, path] of limitUnitSteps(field.limit)) {
        if (path === undefined || typeof path === "number") continue;
        const first = parent.schema?.find((item) => item.id === path[0]);
        const reference =
          path.length === 2 ? fieldReferenceOf(first) : undefined;
        const read =
          path.length === 1
            ? first
            : reference && fieldOf(reference.collectionId, path[1]!);
        const readUnits = (
          path.length === 1
            ? parent.schema
            : reference && byId.get(raw(reference.collectionId))?.schema
        ) as readonly FieldMeaningSource[] | undefined;
        const unit = fieldUnitSource(
          read as FieldMeaningSource | undefined,
          readUnits ?? [],
        );
        if (unit.kind === "fixed" && !sameUnit(value.unit, unit.unit))
          return {
            code: "LIMIT_UNIT_MISMATCH",
            at: `${at}.${step} · ${value.unit} · ${unit.unit}`,
            params: {
              field: `${raw(parent.id)}.${field.key}`,
              value: value.unit,
              limit: unit.unit,
            },
          };
      }
    }
  // 2 · the graph
  const runtime = formulaRuntimeSync();
  if (!runtime && derivedCheckNeedsEngine(collections))
    return { code: "DERIVED_ENGINE_NOT_READY", at: "collections" };
  const edges = new Map<string, string[]>();
  const kind = new Map<string, "formula" | "rollup" | "limitPart">();
  for (const parent of collections)
    for (const field of parent.schema ?? []) {
      if (!field.id) continue;
      const node = nodeOf(parent.id, field.id);
      const out = derivedReads(parent.id, field, (id) => byId.get(raw(id))).map(
        (read) => nodeOf(read.collectionId, read.field),
      );
      if (field.rollup) kind.set(node, "rollup");
      else if (field.limitPart) kind.set(node, "limitPart");
      else if (typeof field.formula === "string" && runtime) {
        kind.set(node, "formula");
        for (const id of runtime.rootsOf(runtime.engine, field.formula))
          out.push(nodeOf(parent.id, id));
      }
      if (out.length) edges.set(node, out);
    }
  // (the value field of a limit part is read through its own edges — a rollup · a formula value.)
  const state = new Map<string, "visiting" | "done">();
  const walk = (node: string, path: string[]): string[] | undefined => {
    if (state.get(node) === "done") return undefined;
    if (state.get(node) === "visiting") return [...path, node];
    state.set(node, "visiting");
    for (const next of edges.get(node) ?? []) {
      const loop = walk(next, [...path, node]);
      if (loop) return loop;
    }
    state.set(node, "done");
    return undefined;
  };
  for (const node of edges.keys()) {
    const loop = walk(node, []);
    if (loop)
      return {
        code: "DERIVED_CYCLE",
        at: loop.map(labelOf).join(" → "),
      };
  }
  // 3 · a rollup's input: a limit part folds by the closed table, and nothing it reads unfolds to a rollup
  const unfoldsToRollup = (start: string): boolean => {
    const seen = new Set<string>();
    const visit = (node: string): boolean => {
      if (seen.has(node)) return false;
      seen.add(node);
      if (kind.get(node) === "rollup") return true;
      return (edges.get(node) ?? []).some(visit);
    };
    return (edges.get(start) ?? []).some(visit);
  };
  for (const parent of collections)
    for (const field of parent.schema ?? []) {
      const rollup = field.rollup;
      if (!rollup) continue;
      const at = `${parent.id}.${field.key}.rollup`;
      if (
        typeof rollup.asOf === "object" &&
        !parent.schema?.some(
          (candidate) =>
            raw(candidate.id ?? candidate.key) ===
              raw((rollup.asOf as { field: string }).field) &&
            candidate.type === "date" &&
            !candidate.rollup &&
            !candidate.limitPart,
        )
      )
        return { code: "ROLLUP_ASOF_FIELD", at };
      const child = rollup.from.collectionId;
      const roles: [string, string | undefined][] = [
        ["field", rollup.field],
        ["orderBy", rollup.orderBy?.field],
        ...whereFields(rollup.where).map((id): [string, string] => [
          "where",
          id,
        ]),
      ];
      for (const [role, id] of roles) {
        if (id === undefined) continue;
        const input = fieldOf(child, raw(id));
        if (!input) continue;
        if (input.limitPart && role === "field") {
          const allowed = LIMIT_PART_FNS[input.limitPart.part] ?? [];
          if (!allowed.includes(rollup.fn))
            return { code: "ROLLUP_LIMIT_FN", at: `${at}.fn` };
        }
        if (
          (input.limitPart || typeof input.formula === "string") &&
          unfoldsToRollup(nodeOf(child, raw(id)))
        )
          return { code: "ROLLUP_OF_ROLLUP", at: `${at}.${role}` };
      }
    }
  return undefined;
}
