/**
 * ADR-284 — what a binding's view reads, resolved once per row request: the view chain (a shared
 * view's source views first, then the bound one — or the binding's built-in view) and the current
 * value of every reference it holds (`!var.<id>[.path]` — the bound node's page variable or the
 * project's; runtime values in the Preview · Publish, defaults on the Canvas). The row source
 * (`catalogBoundRows`) runs it with `runViewQueries` — the same function in every consumer.
 */
import type { CatalogGraph } from "../document/graph";
import type {
  DataBindingRef,
  ViewCondition,
  ViewConditionGroup,
  ViewQuery,
} from "../document/types";
import { resolveFieldRef } from "@composition/rendering";
import { parseRuleValueRef } from "../../interactions/valueRef";
import {
  CATALOG_PARAMS_ROOT,
  catalogVariableValue,
  type CatalogStateSource,
} from "./stateTemplate";
import { catalogTableSortOf } from "./tableSort";

/** A binding's view as the row source runs it. */
export interface CatalogRowQuery {
  queries: readonly ViewQuery[];
  /** Each reference the queries hold → its current value (absent = it does not resolve). */
  values: Readonly<Record<string, unknown>>;
  /** The variable names the queries read (a write to one of them shows the rows again). */
  names: readonly string[];
  /**
   * ADR-343 Decision 5 — the session's reference instant (ms) the run reads time from (a value-less
   * `validAt` · `withinLast` · `withinNext` · relative-date tokens); absent = the device clock.
   */
  now?: number;
  /**
   * ADR-284 Decision 6 — set by the Preview · Publish session when the rows are the server's answer
   * to this view (the request carried it): the view does not run on them again. `complete` = no
   * further page; `total` = the server's count for the query; `warnings` = conditions the request
   * could not carry (the result holds rows they would have left out).
   */
  served?: {
    complete: boolean;
    total?: number;
    warnings?: number;
    /**
     * The views the server answered (the chain's first `depth`; absent = all): the rest are counts
     * of that answer (「결과 수 표시」 — `catalogCountOnlyView`), the server's total when it gave one.
     */
    depth?: number;
    /** ADR-291 Decision 5 — the answer's shape: the view's rows, or its grouped result (`group` sent). */
    mode?: "rows" | "aggregate";
    /**
     * ADR-315 Phase 2 · 3 — the request carried the bound Table's state (the query's last view
     * holds its sort · search · column filters): the answer is those rows in that order and is
     * not filtered · sorted here again.
     */
    state?: true;
  };
  /**
   * ADR-343 사용자 결정 2 — the Canvas (no route): `!params` references the view did not read from a
   * route — `read` = the page's sample item stood for them, otherwise skipped (「표본」 shown).
   */
  sampled?: { read: readonly string[]; skipped: readonly string[] };
  /** The session's load of an API collection the view runs on locally: `complete` = no further page. */
  loaded?: { complete: boolean };
  /**
   * ADR-284 Decision 5 — the sort variable's value as written (a Table's RAC `SortDescriptor`, its
   * column the Column's RAC key): what a Table sorted by the variable shows as its `sortDescriptor`.
   * `values` holds it with the column as its field (what the view sorts by).
   */
  sort?: { column: string; direction: "ascending" | "descending" };
}

/** The query of a binding without a view (a Table's state — a sort · a search — gives it one). */
export const CATALOG_NO_VIEW_QUERY: CatalogRowQuery = Object.freeze({
  queries: [],
  values: {},
  names: [],
});

/**
 * ADR-284 G4 — a view that only counts its source's rows (「결과 수 표시」's derived view) or its
 * applied conditions (「적용 조건 수 표시」): no condition, grouping or sort. Over a view the server
 * answered, its count is the server's total.
 */
export function catalogCountOnlyView(query: ViewQuery): boolean {
  return (
    !query.where.items.length &&
    !query.groupBy &&
    !query.sort?.length &&
    !!query.aggregates?.length &&
    query.aggregates.every(
      (aggregate) => aggregate.fn === "count" || aggregate.fn === "applied",
    )
  );
}

/**
 * A view chain without its trailing count-only views and candidate-values views (ADR-315 Phase 3
 * — `facet`: a filter control's items read the list's own request, never a second one) — the part
 * a request can carry.
 */
export function catalogCountlessViews(
  queries: readonly ViewQuery[],
): readonly ViewQuery[] {
  let end = queries.length;
  while (
    end > 1 &&
    (catalogCountOnlyView(queries[end - 1]!) ||
      queries[end - 1]!.facet === true)
  )
    end -= 1;
  return queries.slice(0, end);
}

/** The views a binding reads, its shared view's sources first; undefined = none. */
export function catalogBindingViews(
  graph: Pick<CatalogGraph, "getEntry">,
  binding: DataBindingRef,
): ViewQuery[] | undefined {
  if (binding.view) return [binding.view];
  if (!binding.viewId) return undefined;
  const chain: ViewQuery[] = [];
  const seen = new Set<string>();
  for (let id: string | undefined = binding.viewId; id && !seen.has(id);) {
    seen.add(id);
    const view = graph.getEntry(id as never);
    if (view?.kind !== "view") return undefined;
    chain.unshift(view);
    id = "viewId" in view.source ? view.source.viewId : undefined;
  }
  return chain;
}

/** Every reference string a view chain holds (condition values · `enabled` · a sort variable). */
export function catalogViewReferences(queries: readonly ViewQuery[]): string[] {
  const refs = new Set<string>();
  const add = (value: unknown) => {
    if (parseRuleValueRef(value)) refs.add(value as string);
  };
  const visit = (item: ViewCondition | ViewConditionGroup) => {
    if ("items" in item) {
      item.items.forEach(visit);
      return;
    }
    if (Array.isArray(item.value)) item.value.forEach(add);
    else add(item.value);
    add(item.enabled);
  };
  for (const query of queries) {
    visit(query.where);
    for (const sort of query.sort ?? [])
      if ("variableId" in sort) refs.add(`!var.${sort.variableId}`);
  }
  return [...refs];
}

/** Request/response identity includes resolved references, not only the authored view tree. */
export function catalogRowQueryKey(
  query: CatalogRowQuery,
  depth = query.queries.length,
): string {
  const queries = query.queries.slice(0, depth);
  return JSON.stringify([
    queries.map(({ where, sort, groupBy, aggregates, facet }) => ({
      where,
      sort,
      groupBy,
      aggregates,
      facet,
    })),
    catalogViewReferences(queries)
      .sort()
      .map((ref) => [
        ref,
        Object.prototype.hasOwnProperty.call(query.values, ref),
        query.values[ref],
      ]),
  ]);
}

/**
 * ADR-343 Decision 1 — the item around a list, as a view's `!row.<fieldId>[.<targetFieldId>]` reads
 * it: the row's values by field key (a reference field's target values sit beside it as
 * `<key>.<targetKey>` — ADR-338's cells). A field id the index does not know reads as a key.
 */
export interface CatalogOuterRow {
  readonly values: Readonly<Record<string, unknown>>;
}

/** What `!row.<field>[.<target>]` reads in the outer row (undefined = it holds no such field). */
export function catalogOuterRowValue(
  row: CatalogOuterRow,
  field: string,
  path: readonly string[],
): unknown {
  const id = (name: string) => name.replace(/^data:field:/, "");
  const first = resolveFieldRef(`#${id(field)}`) ?? id(field);
  if (!path.length) return row.values[first];
  const flat =
    resolveFieldRef(`#${id(field)}.#${id(path[0]!)}`) ??
    `${first}.${id(path[0]!)}`;
  return row.values[flat];
}

/** Whether a view chain reads the item around the list (`!row`) — its rows depend on that item. */
export const catalogViewReadsOuterRow = (queries: readonly ViewQuery[]) =>
  catalogViewReferences(queries).some(
    (ref) => parseRuleValueRef(ref)?.from === "row",
  );

/** A binding's view with its references read for `ownerId`; undefined = the binding has none. */
export function catalogBindingQuery(
  graph: CatalogGraph,
  binding: DataBindingRef,
  ownerId: string | undefined,
  source: CatalogStateSource | undefined,
  /** A Table's RAC column key → the field it shows (a sort variable a Table's rule wrote). */
  columnField?: (columnKey: string) => string | undefined,
  /** ADR-294 — the bound node's instance path (an origin's input variable reads its instance). */
  instancePath?: readonly string[],
  /** ADR-343 — the item around the list (`!row`): the nearest repeated row · a one-item binding's item. */
  outerRow?: CatalogOuterRow,
  /** ADR-343 — the Canvas's sample route params (a detail page's first item), read only when needed. */
  sampleParams?: () => Readonly<Record<string, string>> | undefined,
): CatalogRowQuery | undefined {
  const queries = catalogBindingViews(graph, binding);
  if (!queries) return undefined;
  const values: Record<string, unknown> = {};
  const names = new Set<string>();
  const sampledRead: string[] = [];
  const sampledSkipped: string[] = [];
  for (const ref of catalogViewReferences(queries)) {
    // (A view runs outside any event: variables · route params · the item around the list resolve —
    //  `!event` · `!item` stay broken.)
    const parsed = parseRuleValueRef(ref);
    if (parsed?.from === "params") {
      // (The Canvas has no route — the ref stays absent from `values`: the view skips it.)
      const routed = source?.params?.();
      const params = routed ?? sampleParams?.();
      if (!params || !(parsed.name in params)) {
        if (!routed && sampleParams) sampledSkipped.push(ref);
        continue;
      }
      if (!routed) sampledRead.push(ref);
      names.add(CATALOG_PARAMS_ROOT);
      let value: unknown = params[parsed.name];
      for (const segment of parsed.path)
        value =
          value !== null && typeof value === "object"
            ? (value as Record<string, unknown>)[segment]
            : undefined;
      values[ref] = value;
      continue;
    }
    if (parsed?.from === "row") {
      if (!outerRow) continue;
      values[ref] = catalogOuterRowValue(outerRow, parsed.field, parsed.path);
      continue;
    }
    if (parsed?.from !== "var") continue;
    const variable = catalogVariableValue(
      graph,
      parsed.variableId,
      ownerId,
      source,
      instancePath,
    );
    if (!variable) continue;
    names.add(variable.name);
    let value = variable.value;
    for (const segment of parsed.path)
      value =
        value !== null && typeof value === "object"
          ? (value as Record<string, unknown>)[segment]
          : undefined;
    // (A RAC `Selection` written by a rule: a `Set` reads as its keys.)
    values[ref] = value instanceof Set ? [...value] : value;
  }
  // (A sort variable a Table's `onSortChange` rule wrote names its Column by RAC key: the view sorts
  // by that Column's field. A rule's text value `<key>:<direction>` reads the same.)
  let sort: CatalogRowQuery["sort"];
  for (const query of queries)
    for (const entry of query.sort ?? []) {
      if (!("variableId" in entry)) continue;
      const ref = `!var.${entry.variableId}`;
      const raw = catalogTableSortOf(values[ref]);
      if (!raw) continue;
      sort = raw;
      values[ref] = {
        column: columnField?.(raw.column) ?? raw.column,
        direction: raw.direction,
      };
    }
  return {
    queries,
    values,
    names: [...names],
    ...(source?.now ? { now: source.now() } : {}),
    ...(sort ? { sort } : {}),
    ...(sampledRead.length || sampledSkipped.length
      ? { sampled: { read: sampledRead, skipped: sampledSkipped } }
      : {}),
  };
}

/** The run's reader of a query's values: a reference to its value, a literal to itself. */
export function catalogRowQueryResolve(
  query: CatalogRowQuery,
): (value: unknown) => { value: unknown } | undefined {
  return (value) =>
    parseRuleValueRef(value)
      ? Object.prototype.hasOwnProperty.call(query.values, value as string)
        ? { value: query.values[value as string] }
        : undefined
      : { value };
}

/**
 * ADR-343 Phase 2 후속 — a view that reads the item around its list by one `equals` condition
 * (`<field> equals !row.<field>`), as a request for many items at once: the views of the repeated
 * rows differ only in that value, so the server can be asked `<field> oneOf [the values]` once.
 * Only a view whose answer splits back exactly by that field: one `!row` reference held by one
 * condition under `and` groups only (an `or` · a skip · an `enabled` change what a row's list is),
 * and no grouping · aggregate that merges rows across items.
 */
export interface CatalogRowBatch {
  /** The view with the item's value left out — views of one shape are one request. */
  readonly shape: string;
  /** The `!row.<field>` reference · the condition that reads it · the field it compares. */
  readonly ref: string;
  readonly conditionId: string;
  readonly field: string;
  /** The item's value (a text or a number — what the condition compares). */
  readonly value: string | number;
}

export function catalogRowBatchOf(
  query: CatalogRowQuery,
): CatalogRowBatch | undefined {
  const rowRefs = catalogViewReferences(query.queries).filter(
    (ref) => parseRuleValueRef(ref)?.from === "row",
  );
  if (rowRefs.length !== 1) return undefined;
  const ref = rowRefs[0]!;
  if (!Object.prototype.hasOwnProperty.call(query.values, ref))
    return undefined;
  const value = query.values[ref];
  if (
    !(typeof value === "string" && value !== "") &&
    !(typeof value === "number" && Number.isFinite(value))
  )
    return undefined;
  let found: ViewCondition | undefined;
  let reads = 0;
  const visit = (item: ViewCondition | ViewConditionGroup, safe: boolean) => {
    if ("items" in item) {
      for (const child of item.items) visit(child, safe && item.op === "and");
      return;
    }
    if (item.value === ref || item.enabled === ref) {
      reads += 1;
      if (
        safe &&
        item.value === ref &&
        item.op === "equals" &&
        item.enabled === undefined &&
        item.skip === undefined &&
        item.fields.length === 1 &&
        item.fields[0]!.length === 1
      )
        found = item;
    }
  };
  for (const stage of query.queries) {
    if (
      stage.groupBy?.length ||
      stage.aggregates?.length ||
      stage.facet ||
      stage.emptyGroups
    )
      return undefined;
    visit(stage.where, true);
  }
  if (!found || reads !== 1) return undefined;
  return {
    shape: catalogRowQueryKey({
      ...query,
      values: { ...query.values, [ref]: "\u0000batch" },
    }),
    ref,
    conditionId: found.id,
    field: String(found.fields[0]![0]),
    value,
  };
}

/** The shape's request for several items at once: that one condition reads the list of their values. */
export function catalogRowBatchQuery(
  query: CatalogRowQuery,
  batch: CatalogRowBatch,
  values: readonly (string | number)[],
): CatalogRowQuery {
  const rewrite = (
    item: ViewCondition | ViewConditionGroup,
  ): ViewCondition | ViewConditionGroup =>
    "items" in item
      ? { ...item, items: item.items.map(rewrite) }
      : item.id === batch.conditionId
        ? { ...item, op: "oneOf" }
        : item;
  return {
    ...query,
    queries: query.queries.map((stage) => ({
      ...stage,
      where: rewrite(stage.where) as ViewConditionGroup,
    })),
    values: { ...query.values, [batch.ref]: [...values] },
  };
}
