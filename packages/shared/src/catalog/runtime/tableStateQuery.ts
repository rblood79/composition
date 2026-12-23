/**
 * ADR-315 Phase 2 · 3 — a Table state's data slices as the view query that runs them (HC2): one
 * translation, read by the local run (`catalogBoundRows` — the views' `viewSortOrder` ·
 * `viewRowsPassing`, on row numbers) and by the request (`serializeViewQueries`). Only the data
 * slices are its input — the column slices (hidden · order · pinned · widths) are not in its
 * types, so a column change gives the same query, the same request and the same rows (HC4).
 *
 * State entries (Column keys) → the rows' slices (`catalogTableStateRowSlices` — each Column's
 * field: the sort with where the Column puts its empty values, the search over the searchable
 * Columns, the column filters) → the view's sort · conditions (`catalogRowSlicesView`) → the
 * binding's view chain with them (`catalogTableStateQueries` — the conditions joined to the
 * authored ones by `and`, the sort in place of the authored one).
 *
 * Where a slice runs (`catalogTableSliceServable`, breakdown §4.3.1): a Table whose rows are the
 * server's pages runs a slice only when the request carries the whole of it — a part is never
 * sent and made up for here (the server cuts the page: rows a second sort would have brought are
 * not in the answer). What the request cannot carry is not accepted into the state.
 */
import {
  VIEW_EXTENDED_AGGREGATES,
  type DataFieldPath,
  type ViewAggregateFn,
  type ViewComparison,
  type ViewCondition,
  type ViewConditionGroup,
  type ViewQuery,
  type ViewSort,
} from "../document/types";
// (Not from `view/serialize`: the Builder's panels read this module on the first screen, and the
//  serializer brings the row intake with it — `tableStateQueryImports.static.test.ts`.)
import {
  VIEW_COLUMN_FACET_ID,
  viewReadsShownCell,
} from "../../collections/view/cellReading";
import { VIEW_SEARCH_CONDITION } from "../../collections/view/evaluate";
import { DEFAULT_QUERY_SUFFIXES } from "../../collections/view/querySuffixes";
import { catalogFilterMapItems } from "./filterScope";
import type { CatalogRowSlices } from "./tableRowSlices";

/** A Table state's sort · conditions as a view holds them. */
/**
 * The query format of a JSON body (`querySerialization.kind`) — not a page's `body` element type
 * (the domain-predicate ratchet counts that name).
 */
export const CATALOG_BODY_FORMAT = "body" as const;

export interface CatalogTableStateView {
  readonly sort?: readonly ViewSort[];
  /** The search's condition, then the scope's filter tree's root items (conditions · groups). */
  readonly where?: readonly (ViewCondition | ViewConditionGroup)[];
}

/**
 * The rows' slices as a view's: each key as the field of that key in `schema` (the fields the
 * Table's rows have — the collection's, or its view's result fields). The search is one condition
 * over its fields (`contains` — a request carries no grades: a fuzzy search is the server's
 * 「포함」 where the server answers). Undefined = a key names no field (a role's value · a key the
 * data's schema does not have): the slices are not a view's — they run on the rows here only,
 * and no request carries them.
 */
export function catalogRowSlicesView(
  slices: CatalogRowSlices | undefined,
  schema: readonly CatalogRowField[],
): CatalogTableStateView | undefined {
  if (!slices) return undefined;
  const fieldOf = (key: string) => catalogFieldPathOf(schema, key);
  const sort: ViewSort[] = [];
  for (const entry of slices.sorts ?? []) {
    const field = fieldOf(entry.key);
    if (!field) return undefined;
    sort.push({
      field,
      direction: entry.direction,
      ...(entry.empty === "first" ? { empty: "first" as const } : {}),
    });
  }
  const where: (ViewCondition | ViewConditionGroup)[] = [];
  if (slices.search) {
    const fields = slices.search.keys.map(fieldOf);
    if (fields.some((field) => !field)) return undefined;
    where.push({
      id: VIEW_SEARCH_CONDITION,
      fields: fields as DataFieldPath[],
      op: "contains",
      value: slices.search.text,
    });
  }
  // (ADR-320 Decision 2 — the scope's filter tree: its root items as they are, a Column's
  //  condition under its id `table-filter:<Column key>`. The root is an `and`.)
  where.push(...(slices.where?.items ?? []));
  if (!sort.length && !where.length) return undefined;
  return {
    ...(sort.length ? { sort } : {}),
    ...(where.length ? { where } : {}),
  };
}

/**
 * A field of a Table's rows: the collection's (its `id`), or a reference cell — the target's field
 * beside its reference field (`path` — the two ids, ADR-338; it has no id of its own).
 */
export interface CatalogRowField {
  readonly id?: string;
  readonly key?: string;
  readonly path?: readonly string[];
}

/**
 * ADR-338 — the slices as a server is asked for them: its request names the collection's own fields
 * only, so the search reads those and a sort by a reference cell is not in it (the Table reads every
 * row then — `tableReadsWhole` — and the slices run here whole). One reference cell never takes the
 * other fields' conditions out of the request.
 */
export function catalogOwnFieldSlices(
  slices: CatalogRowSlices,
  cells: ReadonlySet<string>,
): CatalogRowSlices {
  const { search, sorts } = slices;
  if (
    !cells.size ||
    !(
      search?.keys.some((key) => cells.has(key)) ||
      sorts?.some((sort) => cells.has(sort.key))
    )
  )
    return slices;
  const keys = search?.keys.filter((key) => !cells.has(key)) ?? [];
  return {
    ...slices,
    search: search && keys.length ? { ...search, keys } : undefined,
    sorts: sorts?.filter((sort) => !cells.has(sort.key)),
  };
}

/**
 * ADR-338 — whether a sort · a search runs here for the reference cells it reads: no request carries
 * a path through a reference. A search does only where it has no own field to ask the server for. The
 * Table's groups and totals are then of the rows here too — a server's are of other rows (it knows
 * nothing of that search), so both the request and the Table's reading ask this one.
 */
export function catalogRowsReadCells(
  sortKeys: readonly string[],
  searchKeys: readonly string[],
  cells: ReadonlySet<string>,
): boolean {
  return (
    sortKeys.some((key) => cells.has(key)) ||
    (!!searchKeys.length && searchKeys.every((key) => cells.has(key)))
  );
}

/** The path a view names a key's field by, in `schema` (the rows' fields). */
export function catalogFieldPathOf(
  schema: readonly CatalogRowField[],
  key: string,
): DataFieldPath | undefined {
  const field = schema.find(
    (item) => (item.id || item.path) && item.key === key,
  );
  return field
    ? ((field.id ? [field.id] : field.path!).map((id) =>
        id.startsWith("data:field:") ? id : `data:field:${id}`,
      ) as unknown as DataFieldPath)
    : undefined;
}

/** The id of the view a Table state adds to a binding that has none. */
export const CATALOG_TABLE_STATE_VIEW_ID = "table-state";

/**
 * A binding's view chain with a Table state's slices: the bound (last) view sorts by the state's
 * sort — the state is the run layer's value, the authored sort the default it stands in for
 * (breakdown §4.2) — and its conditions get the state's, joined by `and` (§4.3). A binding
 * without a view gets one of the state's alone. No slice = the chain as authored.
 */
export function catalogTableStateQueries(
  authored: readonly ViewQuery[] | undefined,
  view: CatalogTableStateView | undefined,
): readonly ViewQuery[] | undefined {
  if (!view?.sort?.length && !view?.where?.length) return authored;
  const last = authored?.at(-1) ?? {
    where: { id: CATALOG_TABLE_STATE_VIEW_ID, op: "and" as const, items: [] },
  };
  const where = view.where?.length
    ? last.where.op === "and"
      ? { ...last.where, items: [...last.where.items, ...view.where] }
      : {
          id: CATALOG_TABLE_STATE_VIEW_ID,
          op: "and" as const,
          items: [last.where, ...view.where],
        }
    : last.where;
  return [
    ...(authored?.slice(0, -1) ?? []),
    { ...last, where, ...(view.sort?.length ? { sort: view.sort } : {}) },
  ];
}

/** The count's name in a candidate-values view's rows. */
export const CATALOG_FACET_COUNT = "count";

/**
 * ADR-315 Phase 3 — a Table Column's candidate values as a view chain: the binding's views with
 * the Table's state (`catalogTableStateQueries`), then a candidate-values view of that Column's
 * field (`facet`). ADR-320 Decision 9: the views before it leave out the one condition being
 * edited (`skip` — a Column's filter `table-filter:<key>`, a filter bar's chip), wherever it is;
 * every other condition stays (another on that field, the author's, the search). The one
 * evaluator runs it (HC2).
 */
export function catalogTableFacetQueries(
  authored: readonly ViewQuery[] | undefined,
  state: CatalogTableStateView | undefined,
  field: DataFieldPath,
  skip: string,
): readonly ViewQuery[] {
  return [
    ...(catalogTableStateQueries(
      authored,
      state?.where
        ? {
            ...state,
            where: catalogFilterMapItems(state.where, (item) =>
              item.id === skip ? [] : undefined,
            ),
          }
        : state,
    ) ?? []),
    {
      // (ADR-338 Decision 3 — a Column's own menu counts the values its cells show; a filter bar's
      //  chip the values its condition reads.)
      where: {
        id: viewReadsShownCell(skip) ? VIEW_COLUMN_FACET_ID : "table-facet",
        op: "and",
        items: [],
      },
      groupBy: [field],
      aggregates: [{ fn: "count", as: CATALOG_FACET_COUNT }],
      facet: true,
      facetSkip: null,
    },
  ];
}

/** How a Table's rows are served, as the judgment reads it. */
export interface CatalogTableRowService {
  /** ADR-342 Decision 15 — an unprovable unit alone must not reject a large table. */
  readonly overLocalCap?: boolean;
  /** The rows load from an endpoint (not the collection's own rows). */
  readonly remote: boolean;
  /**
   * ADR-342 §4.3 — the endpoint's response carries a totals row (`responseMapping.totalsPath`): the
   * Table's totals row is that answer, over the scope the server reads.
   */
  readonly totalsPath?: boolean;
  /** The endpoint's URL · body reads `{{ sortDescriptor }}` (`load({sortDescriptor})`) — one sort. */
  readonly readsSortTemplate?: boolean;
  /** The endpoint's query format (`querySerialization`). */
  readonly format?: {
    readonly kind?: unknown;
    readonly multiSort?: unknown;
    /** ADR-342 Decision 6 — `suffix`: how the sort goes (`pair` · `joined` · `none`). */
    readonly sortStyle?: unknown;
    /** `suffix`: the parameter the Table's search text goes in (json-server `q`). */
    readonly searchParam?: unknown;
    /** `suffix`: the comparisons it names a parameter suffix for (absent = the default table). */
    readonly suffixes?: Readonly<Record<string, unknown>>;
    /** ADR-315 Phase 5 증분 5g — `body`: the server answers `keys` (`only` · `except`). */
    readonly keyRows?: unknown;
    /** ADR-315 Phase 5 증분 5g — `body`: the server answers `groupOf` (a group's rows). */
    readonly groupRows?: unknown;
    /** ADR-315 사용자 결정 4 — `body`: the server runs the aggregates added after ADR-291. */
    readonly extendedAggregates?: unknown;
    /** ADR-315 Phase 5 증분 5g — `suffix`: the parameters of the keys to answer · to leave out. */
    readonly keyOnlyParam?: unknown;
    readonly keyExceptParam?: unknown;
    /** ADR-342 §4.1 — `body`: the server answers a parent's children (`childrenOf`). */
    readonly childRows?: unknown;
    /** ADR-342 §4.1 — `suffix`: each hierarchy's parent field → the parameter its children go in. */
    readonly childParentParams?: Readonly<Record<string, unknown>>;
    /** ADR-342 §4.1 — the one parent field a `{{ parentKey }}` endpoint's template answers. */
    readonly childTemplateField?: unknown;
    /** ADR-342 §4.1 — `suffix`: the parameter that asks the top level (a string, or a value per field). */
    readonly childTopParam?: unknown;
    /** ADR-342 §4.1 — `suffix`: the reserved parent-parameter value that asks the top level. */
    readonly childTopValue?: unknown;
    /** ADR-342 §4.3 — `body`: the server reads an aggregate's hierarchy scope (`tree: { by, scope }`). */
    readonly treeAggregates?: unknown;
    /** ADR-342 §4.3 — `body`: the server answers the unit field's companion aggregates (`unitCount` …). */
    readonly unitStates?: unknown;
    /**
     * ADR-342 §4.2 — the endpoint keeps the rows a condition matches and their ancestors in every
     * level's answer (a child-presence flag counted under the same condition).
     */
    readonly treeFilter?: unknown;
  };
  /**
   * ADR-342 §4.4 — what the Table's tree reads: the facts of its binding · its view that the tree
   * line of the judgment needs (absent = a Table with no tree facts; the old answer).
   */
  readonly hierarchy?: {
    /** The key of the parent field the tree is by (a flat hierarchy). */
    readonly parentField?: string;
    /** The binding names a nested `children` field (rows hold their children). */
    readonly nested?: boolean;
    /** The binding names a child-presence field (`hasChildren`). */
    readonly hasChildrenField?: boolean;
    /** The endpoint declares an item's key unique across the whole hierarchy. */
    readonly keysUnique?: boolean;
    /** A non-mock endpoint that reads `{{ parentKey }}` (the Cascader's level template). */
    readonly readsParentKeyTemplate?: boolean;
    /** The parent field is a computed field (ADR-291 `COMPUTED`). */
    readonly parentComputed?: boolean;
    /** The view · the sort now run over every row here (`viewRunsOverEveryRow`), never per parent. */
    readonly viewRunsHere?: boolean;
    /** The authored view carries a condition (a search · a column filter is not authored). */
    readonly viewHasConditions?: boolean;
    /** A filter bar's scope (a search · conditions) reads this list — a Tree carries none to its requests. */
    readonly scopeHasConditions?: boolean;
    /** The Table shows a totals row · is grouped (the grouping · totals slices judge those). */
    readonly totalsRow?: boolean;
    /** The totals row's aggregates the endpoint answers (`catalogTableSliceServable` totals `whole`). */
    readonly totalsServed?: boolean;
    readonly grouped?: boolean;
    /** The grouping's group queries the endpoint answers (`catalogTableSliceServable` grouping `whole`). */
    readonly groupingServed?: boolean;
  };
}

/**
 * A slice a Table state holds that a request may have to carry: the sort, the search, or a column
 * filter of a comparison. ADR-315 Phase 5 증분 5g — and the slices that read every row: a
 * grouping, a totals row, a tree (its rows' child rows by a parent field · a children field).
 */
export type CatalogTableServedSlice =
  | "sort"
  | "search"
  | { readonly filter: ViewComparison }
  | "grouping"
  | "totals"
  | "tree"
  | "pins";

/** What of a slice a Table accepts into its state. */
export type CatalogTableSliceAccepts =
  | { readonly accepts: "whole" }
  | {
      readonly accepts: "one";
      readonly reason: "sortTemplate" | "suffixSingle";
    }
  | {
      readonly accepts: "none";
      readonly reason:
        | "suffixNoSearch"
        /** ADR-342 Decision 6 — `sortStyle: none`: the endpoint takes no sort at all. */
        | "suffixNoSort"
        | "suffixComparison"
        /** ADR-315 Phase 5 증분 5g — the endpoint names no request for rows by key (pins). */
        | "noKeyRows"
        /**
         * ADR-342 §4.4 · 사용자 결정 13 — a `{{ parentKey }}` template endpoint without
         * `childTemplateField` answers the top level only: the hierarchy is refused (no rows) and
         * the panel asks for the declaration.
         */
        | "treeTemplateUndeclared"
        /** ADR-342 §4.4 — a server-run tree takes no search · column filter without `treeFilter`. */
        | "treeNoFilter";
    }
  /**
   * ADR-315 Phase 5 증분 5g — accepted, run here over every row: the collection loads whole
   * (`VIEW_LOCAL_LOAD_CAP`; past it the Table shows nothing and says so) — `rowsSplit` · the
   * endpoint's pages split what a grouping · a totals row reads; `treeIndex` · a tree's rows are
   * indexed by their parent across every row (§4.3.1).
   */
  | {
      readonly accepts: "loaded";
      /** `aggregateNotRun` — an aggregate the server does not run (사용자 결정 4). */
      readonly reason:
        | "rowsSplit"
        | "treeIndex"
        | "aggregateNotRun"
        /**
         * ADR-342 Decision 1 · 3 — a hierarchy's totals / group aggregates read a scope other than
         * every level (the default 「bottom rows」): the server's sum has no scope, so the rows
         * load whole and add up here until the endpoint declares it reads one (`treeAggregates`).
         */
        | "treeNoTotals"
        | "treeNoGroupScope"
        /**
         * ADR-342 §4.3 — a quantity of a paired unit whose unit state the endpoint cannot prove
         * (`unitStates` undeclared): the rows load whole and the state is read here.
         */
        | "unitNoAggregates"
        /**
         * ADR-342 §4.4 — a hierarchy's rows the server cannot answer by parent (the endpoint maps
         * no such hierarchy · the rows carry no child-presence field · the parent is computed ·
         * a condition would need a tree filter): the rows load whole and the tree runs here.
         */
        | "treeHierarchyUnmapped"
        | "treeNoChildFlag"
        | "treeComputed"
        | "treeViewHere"
        | "treeNoFilter";
    };

/**
 * What of a slice a Table accepts into its state (breakdown §4.3.1) — `whole`; for the sort `one`
 * entry with why (`sortTemplate` — the endpoint's own `{{ sortDescriptor }}` names one column;
 * `suffixSingle` — a flat parameter format that does not take a sort list); for the search · a
 * column filter `none` with why (`suffixNoSearch` — a flat parameter format with no search
 * parameter: a condition over several fields is not a parameter; `suffixComparison` — the format
 * names no suffix for that comparison). A `body` format carries every slice; rows that are all
 * here (a local collection · an endpoint without a query format) run every slice here. The
 * session (a header press · a rule's Do · the browser's memory) and the panel read this one
 * judgment.
 */
export function catalogTableSliceServable(
  service: CatalogTableRowService,
  slice: CatalogTableServedSlice,
  /**
   * A grouping's · a totals row's aggregates (the Columns' 「Aggregate」): each its function, or
   * `{ fn, tree }` — over a hierarchy, with the scope it reads (ADR-342).
   */
  aggregates: readonly unknown[] = [],
): CatalogTableSliceAccepts {
  if (!service.remote) return { accepts: "whole" };
  // (ADR-315 Phase 5 증분 5g — the rows a server pages are part of the data: a grouping · a
  //  totals row · a tree over them is over every row, loaded here. Never the loaded part's.)
  // (… unless the endpoint answers a group's rows (`groupOf`): the groups · the totals are its —
  //  a group query, and an open group's rows a request of their own, §4.3.2.)
  // (A tree format — not `suffix` · not `none`, as the serializer reads it.)
  const tree =
    !!service.format &&
    service.format.kind !== "suffix" &&
    service.format.kind !== "none";
  // (ADR-342 — an aggregate is its function, or with the hierarchy's scope it reads.)
  const fnOf = (entry: unknown): unknown =>
    entry !== null && typeof entry === "object"
      ? (entry as { fn?: unknown }).fn
      : entry;
  const unitPaired = aggregates.some(
    (entry) =>
      entry !== null &&
      typeof entry === "object" &&
      (entry as { unit?: unknown }).unit === true,
  );
  const scoped = aggregates.some(
    (entry) =>
      entry !== null &&
      typeof entry === "object" &&
      !!(entry as { tree?: unknown }).tree &&
      (entry as { tree?: unknown }).tree !== "all",
  );
  // (ADR-342 §4.3 — a totals row the response carries: the server's, whatever the format.)
  if (slice === "totals" && service.totalsPath) return { accepts: "whole" };
  if (slice === "grouping" || slice === "totals")
    return !tree || service.format!.groupRows !== true
      ? { accepts: "loaded", reason: "rowsSplit" }
      : scoped && service.format!.treeAggregates !== true
        ? {
            accepts: "loaded",
            reason: slice === "totals" ? "treeNoTotals" : "treeNoGroupScope",
          }
        : unitPaired &&
            !service.overLocalCap &&
            service.format!.unitStates !== true
          ? { accepts: "loaded", reason: "unitNoAggregates" }
          : service.format!.extendedAggregates !== true &&
              aggregates.some((entry) =>
                VIEW_EXTENDED_AGGREGATES.has(fnOf(entry) as ViewAggregateFn),
              )
            ? { accepts: "loaded", reason: "aggregateNotRun" }
            : { accepts: "whole" };
  if (slice === "tree") return treeSliceServable(service);
  const suffix = service.format?.kind === "suffix";
  // (ADR-315 Phase 5 증분 5g — a pinned row may be on another page: the pinned rows are a request
  //  of their own (`keys.only`) and the page leaves them out (`keys.except`) — only where the
  //  endpoint names those requests, §4.3.3. Never a condition on the key field: a key differing
  //  in case only would be pinned with it.)
  if (slice === "pins") {
    const format = service.format;
    const named = (value: unknown) => typeof value === "string" && !!value;
    return (tree && format!.keyRows === true) ||
      (suffix && named(format!.keyOnlyParam) && named(format!.keyExceptParam))
      ? { accepts: "whole" }
      : { accepts: "none", reason: "noKeyRows" };
  }
  if (slice === "sort") {
    if (service.readsSortTemplate)
      return { accepts: "one", reason: "sortTemplate" };
    // (ADR-342 — `none`: no sort is sent; `joined`: Spring `Pageable` takes the whole list.)
    if (suffix && service.format!.sortStyle === "none")
      return { accepts: "none", reason: "suffixNoSort" };
    if (
      suffix &&
      service.format!.multiSort !== true &&
      service.format!.sortStyle !== "joined"
    )
      return { accepts: "one", reason: "suffixSingle" };
    return { accepts: "whole" };
  }
  // (ADR-342 §4.4 — the search · a column filter over a tree the server answers by parent: the
  //  rows of a parent's request are not the rows that match — no tree filter, no such slice.)
  //  (… unless the endpoint declares it answers a condition that way — `treeFilter`, §4.2: a level's
  //  answer is then the children that match or have a matching descendant, so the condition rides
  //  every level's request.)
  if (
    service.hierarchy &&
    service.format?.treeFilter !== true &&
    treeSliceServable(service).accepts === "whole"
  )
    return { accepts: "none", reason: "treeNoFilter" };
  if (!suffix) return { accepts: "whole" };
  if (slice === "search")
    return typeof service.format!.searchParam === "string" &&
      service.format!.searchParam
      ? { accepts: "whole" }
      : { accepts: "none", reason: "suffixNoSearch" };
  const suffixes: Readonly<Record<string, unknown>> =
    service.format!.suffixes ?? DEFAULT_QUERY_SUFFIXES;
  const carried =
    slice.filter === "between"
      ? suffixes.gte !== undefined && suffixes.lte !== undefined
      : suffixes[slice.filter] !== undefined;
  return carried
    ? { accepts: "whole" }
    : { accepts: "none", reason: "suffixComparison" };
}

/**
 * ADR-342 §4.4 — the tree slice (one function, the lines top to bottom): where a hierarchy's
 * rows come from. `whole` = the server answers a parent's children (the rows of a parent are a
 * request of their own); `loaded` = the collection loads whole and the tree is indexed here;
 * `none` = refused (a `{{ parentKey }}` template that cannot say which hierarchy it answers).
 */
function treeSliceServable(
  service: CatalogTableRowService,
): CatalogTableSliceAccepts {
  const facts = service.hierarchy;
  const format = service.format;
  const field = facts?.parentField;
  // (A `{{ parentKey }}` endpoint answers the top level only — never read past it, whatever the
  //  view is. A nested `children` Table has no parent field to ask by.)
  if (
    facts?.readsParentKeyTemplate &&
    field &&
    typeof format?.childTemplateField !== "string"
  )
    return { accepts: "none", reason: "treeTemplateUndeclared" };
  const loaded = (
    reason: Extract<CatalogTableSliceAccepts, { accepts: "loaded" }>["reason"],
  ): CatalogTableSliceAccepts => ({ accepts: "loaded", reason });
  if (!facts || !format || !field || facts.nested || facts.grouped)
    return loaded("treeIndex");
  const body = format.kind === CATALOG_BODY_FORMAT;
  const params = format.childParentParams ?? {};
  if (!answersByParent(format, facts)) return loaded("treeIndex");
  // (Another binding reading the same collection does not stop it: this tree's top level is a
  //  request of its own — a view list beside the collection's own load (ADR-325 Decision 6, user
  //  decision 2026-12-14) — so a top-level-only answer never stands as the others' whole.)
  const mapped =
    (body && format.childRows === true) ||
    params[field] !== undefined ||
    format.childTemplateField === field;
  if (!mapped || !topRequestsDiffer(format, field))
    return loaded("treeHierarchyUnmapped");
  if (!facts.hasChildrenField || facts.keysUnique !== true)
    return loaded("treeNoChildFlag");
  if (facts.parentComputed) return loaded("treeComputed");
  if (facts.viewRunsHere) return loaded("treeViewHere");
  // (Phase 4 carries a condition · a totals row the server runs — until the endpoint declares it
  //  reads them, they run over every row here, never over the rows a parent's request answered.)
  if (facts.viewHasConditions && format.treeFilter !== true)
    return loaded("treeNoFilter");
  if (facts.scopeHasConditions) return loaded("treeNoFilter");
  if (facts.totalsRow && facts.totalsServed !== true)
    return loaded("treeNoTotals");
  return { accepts: "whole" };
}

/**
 * Whether the endpoint says how it answers a parent's children: a body format's child rows, a
 * parameter format's parent parameters — or, whatever the format, the hierarchy its `{{ parentKey }}`
 * address answers (ADR-351 Decision 1).
 */
function answersByParent(
  format: NonNullable<CatalogTableRowService["format"]>,
  facts: NonNullable<CatalogTableRowService["hierarchy"]>,
): boolean {
  const template = typeof format.childTemplateField === "string";
  if (template && facts.readsParentKeyTemplate) return true;
  if (format.kind === CATALOG_BODY_FORMAT) return format.childRows === true;
  return (
    format.kind === "suffix" &&
    (template || Object.keys(format.childParentParams ?? {}).length > 0)
  );
}

/**
 * ADR-342 §4.1 — the top level of a hierarchy is one request that differs from every other
 * hierarchy's (a single mapped hierarchy need name none).
 */
function topRequestsDiffer(
  format: NonNullable<CatalogTableRowService["format"]>,
  field: string,
): boolean {
  const params = format.childParentParams;
  const fields = params ? Object.keys(params) : [];
  if (format.kind !== "suffix" || fields.length < 2) return true;
  // (The request asks `childTopParam` when both are given — the serializer's choice, one rule.)
  const top = format.childTopParam as { value?: unknown } | null | undefined;
  if (!top)
    return format.childTopValue !== undefined && format.childTopValue !== "";
  const value = top.value;
  if (value === null || typeof value !== "object") return false;
  const map = value as Record<string, unknown>;
  const texts = fields.map((name) => map[name]);
  return (
    typeof map[field] === "string" &&
    texts.every((text) => typeof text === "string") &&
    new Set(texts).size === texts.length
  );
}

/**
 * ADR-342 §4.7 — a tree the rows of which load whole and run here, over an endpoint that answers a
 * parent's children: the hierarchy to follow (`field`), or why the view is refused (`refuse`).
 * Undefined = the tree needs no traversal (the server runs it by parent · the endpoint declares no
 * child rows — the plain pages are every row, as before, HC5).
 */
export type CatalogTreeLoad =
  | { readonly field: string }
  | {
      readonly refuse: "treeTemplateUndeclared" | "treeHierarchyUnmapped";
    };
export function catalogTreeLoad(
  service: CatalogTableRowService,
): CatalogTreeLoad | undefined {
  const facts = service.hierarchy;
  if (!service.remote || !facts?.parentField || facts.nested) return undefined;
  const judged = treeSliceServable(service);
  if (judged.accepts === "none") return { refuse: "treeTemplateUndeclared" };
  if (judged.accepts === "whole") return undefined;
  const format = service.format;
  const params = format?.childParentParams ?? {};
  const template =
    typeof format?.childTemplateField === "string"
      ? format.childTemplateField
      : undefined;
  if (!format || !answersByParent(format, facts)) return undefined;
  if (format.kind === CATALOG_BODY_FORMAT && format.childRows === true)
    return { field: facts.parentField };
  const candidates = [
    ...Object.keys(params),
    ...(template !== undefined && !(template in params) ? [template] : []),
  ];
  const own = facts.parentField;
  if (candidates.includes(own) && topRequestsDiffer(format, own))
    return { field: own };
  // (A hierarchy the endpoint does not map for this Table: any declared one holds every row.)
  return candidates.length === 1 ||
    (candidates.length > 1 && topRequestsDiffer(format, candidates[0]!))
    ? { field: candidates[0]! }
    : { refuse: "treeHierarchyUnmapped" };
}
