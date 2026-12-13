/**
 * ADR-315 Phase 3 — a bound Table's data slices as its rows read them (each Column as its field):
 * what the resolver hands the rows' source with a Table's state (`CatalogRowSource`'s `slices`),
 * and the first step of the state's translation (`tableStateQuery.ts`). Kept apart from that file:
 * the resolver reads this one, and must not bring the request serializer with it.
 */
import {
  VIEW_AGGREGATE_FNS,
  type ViewAggregateFn,
  type ViewConditionGroup,
} from "../document/types";
import {
  columnAggregateOf,
  fieldOptionSortOf,
  type FieldMeaningSource,
} from "../../collections/fieldMeaning";
import { resolveField } from "../../collections/resolveBoundCollection";
import {
  catalogTreeColumnScope,
  type CatalogTreeScope,
} from "./treeAggregateScope";
import type { CatalogRowSort, CatalogRowSorts } from "./tableSort";
import type { CatalogTableState } from "./tableState";

/**
 * ADR-315 Phase 5 — the key suffix of the child a collapsed group holds in place of its rows
 * (never drawn — the group is closed; `catalogGroupBoundRows` · a windowed Table's DOM).
 */
export const CATALOG_GROUP_PLACEHOLDER_SUFFIX = "/collapsed";

export type CatalogTreeIssue = "mismatch" | "failed" | "capped";
/**
 * ADR-315 Phase 5 증분 5g — the count a server's group row carries (`count` — its rows: the group
 * row's 「(N)」 and whether an open group's rows are all there, §4.3.2).
 */
export const CATALOG_GROUP_ROW_COUNT = "groupRowCount";
/** ADR-315 Phase 5 증분 5e — the key suffix of an open row's detail row (`catalogDetailRows`). */
export const CATALOG_DETAIL_ROW_SUFFIX = "/detail";

/**
 * A Table's Column as its state's data slices read it: its Column key, where its sort puts its
 * empty values (`sortEmptyValues`) and whether the Table's search reads it (`allowsSearching` —
 * every Column unless it says no; hiding a Column does not change it, breakdown §4.4).
 */
export interface CatalogTableStateColumn {
  readonly key: string;
  readonly sortEmptyValues?: unknown;
  readonly allowsSearching?: unknown;
  /**
   * ADR-315 Phase 5 — the author groups the Table by it (`defaultGrouped`): the grouping a state
   * without that slice has, in column order.
   */
  readonly defaultGrouped?: unknown;
  /** ADR-315 Phase 5 — what its group rows show of it (`aggregate` — a `ViewAggregateFn`). */
  readonly aggregate?: unknown;
  /** ADR-342 Decision 1 — which rows of a hierarchy its totals · aggregates read (none = the Table's). */
  readonly treeTotals?: unknown;
}

/** A bound Table's search as its rows read it: the text over the searchable Columns' fields. */
export interface CatalogRowSearch {
  readonly text: string;
  readonly keys: readonly string[];
  /** 사용자 결정 2 — the Table's `searchMatch`: graded matches (`fuzzy.ts`); absent = 「포함」. */
  readonly match?: "fuzzy";
}
/**
 * ADR-315 Phase 5 — a bound Table's grouping as its rows read it: the fields grouped by (outer
 * first), each Column's aggregate its group rows show, and the group rows expanded (their keys —
 * `catalogTableGroupKey`; `"all"` = every one). A collapsed group's rows are not read out.
 */
export interface CatalogRowGroups {
  readonly keys: readonly string[];
  readonly aggregates: readonly {
    readonly key: string;
    readonly fn: ViewAggregateFn;
    /** ADR-341 Phase 4 — the field it reads and the schema (a unit field's definition). */
    readonly field?: FieldMeaningSource;
    readonly fields?: readonly FieldMeaningSource[];
    /** ADR-342 Decision 1 · 3 — over a hierarchy's rows: the rows of a group it reads. */
    readonly tree?: CatalogTreeScope;
  }[];
  readonly expanded: "all" | readonly string[];
  /**
   * ADR-341 Decision 4 — a grouped choice field's groups stand in the choices' order (by Column key):
   * the rank of a group value (an empty value · a value outside the choices last).
   */
  readonly orders?: Readonly<Record<string, (value: unknown) => number>>;
  /**
   * `false` — a closed group holds no child (the Builder's Canvas: no RAC to open it, and a child
   * Row would be drawn inside its group's row). Absent = its one placeholder child (the DOM).
   */
  readonly closedChild?: false;
  /**
   * ADR-315 Phase 5 증분 5g — a server's groups (its group query answered the rows: they are the
   * top level's group rows — values · `CATALOG_GROUP_ROW_COUNT` · aggregates by Column key) and
   * its answers to an open group's rows (`groupOf`, §4.3.2): by the group's values (outer first),
   * the next level's group rows or the group's rows, and the rows' count the server gave when it
   * is not the group's (said on the group row). Undefined = not answered yet.
   */
  readonly served?: (path: readonly unknown[]) =>
    | {
        readonly rows: readonly unknown[];
        readonly mismatch?: number;
      }
    | undefined;
}
/**
 * ADR-315 Phase 5 증분 5d — a bound Table whose binding names its rows' child rows (the binding's
 * children field or parent ID field — `fieldMap.children` · `parentId`, a Tree's roles): the rows
 * expanded (their row keys; `"all"` = every one). A collapsed row's child rows are not read out —
 * it holds one placeholder child, as a collapsed group does (`closedChild` the same).
 */
export interface CatalogRowTree {
  readonly expanded: "all" | readonly string[];
  readonly closedChild?: false;
  /**
   * ADR-342 §4.3 — a server that answers a parent's child rows (`childrenOf`): the rows the
   * collection holds are the top level, each parent's answered children are here by its item key.
   * A row with no answer yet (not opened · in flight) stands as a parent while it says it has
   * children; an empty answer makes it a leaf. Nothing here is searched · sorted · totalled — the
   * server's answer is the rows (HC7).
   */
  readonly served?: {
    readonly children: ReadonlyMap<string, readonly unknown[]>;
    readonly issues?: ReadonlyMap<string, CatalogTreeIssue>;
  };
  /**
   * ADR-342 Decision 2 — 「Show sub-aggregates」: a parent row's empty cell of a Column with an
   * aggregate shows that aggregate of its branch (marked as a reference — display only).
   */
  readonly parentAggregates?: readonly {
    readonly key: string;
    readonly fn: ViewAggregateFn;
    readonly field?: FieldMeaningSource;
    readonly fields?: readonly FieldMeaningSource[];
    readonly tree: CatalogTreeScope;
  }[];
}
/**
 * ADR-315 Phase 5 증분 5f — a bound Table's pinned rows (the state's `pinnedRows`, item keys in
 * order): the rows source puts them first · last, out of the other rows' sort and cut. A pinned row
 * the search · filters leave out is not shown (TanStack `keepPinnedRows: false` — the Table's
 * default) unless `keep` (the Table's 「Keep pinned rows」). Not under a grouping or a tree.
 */
export interface CatalogRowPins {
  readonly top: readonly string[];
  readonly bottom: readonly string[];
  readonly keep?: true;
  /**
   * ADR-315 Phase 5 증분 5g — a server's answer to the pinned rows' request (`keys.only`): the
   * pinned rows come from it, and the rows are the server's page without them (`keys.except`) —
   * neither is searched · cut here. Absent = the pinned rows are read out of the rows (local).
   */
  readonly rows?: readonly unknown[];
}
/** A bound Table's data slices as its rows read them (each Column as its field). */
export interface CatalogRowSlices {
  /** ADR-315 Phase 5 증분 5f — its pinned rows. */
  readonly pins?: CatalogRowPins;
  readonly sorts?: CatalogRowSorts;
  readonly search?: CatalogRowSearch;
  /**
   * ADR-320 Decision 1 · 2 — the scope's filter tree as its rows read it: a view's condition group
   * (fields by their data id), joined to the authored view's conditions by `and`.
   */
  readonly where?: ViewConditionGroup;
  readonly groups?: CatalogRowGroups;
  /** ADR-315 Phase 5 증분 5d — the rows' child rows (a grouping stands over it — no tree then). */
  readonly tree?: CatalogRowTree;
  /**
   * ADR-315 Phase 5 증분 5c — a totals row (the Table's footer): each Column's aggregate over every
   * row the slices keep (searched · filtered — before a window · page cuts them). Every Column
   * is listed: one without an aggregate is an empty cell.
   */
  readonly totals?: readonly {
    readonly key: string;
    readonly fn?: ViewAggregateFn;
    readonly field?: FieldMeaningSource;
    readonly fields?: readonly FieldMeaningSource[];
    /** ADR-342 Decision 1 — over a hierarchy's rows: the rows of it the total reads. */
    readonly tree?: CatalogTreeScope;
  }[];
  /**
   * ADR-315 Phase 5 증분 5g — the totals row a server answered (a group query without fields —
   * its one row's aggregates by Column key): it stands in for the totals over the rows here.
   */
  readonly servedTotals?: Readonly<Record<string, unknown>>;
  /**
   * ADR-342 §4.3 — the hierarchy's parent field key when the Table's tree is answered by parent: a
   * totals · group request names it beside an aggregate's scope (`tree: { by, scope }`).
   */
  readonly treeBy?: string;
  /**
   * ADR-326 §4.7 — a Cascader's start keys and their ancestors' (the Builder's sample window): the
   * rows carrying them — and a root holding one below it — stay past the window, in their place.
   */
  readonly keepKeys?: readonly string[];
  /**
   * ADR-326 §4.7 — a Cascader level's own table: every row (each item above finds its rows among
   * all of them, then the height sample cuts — a branch keeps a child row).
   */
  readonly whole?: boolean;
}

/**
 * ADR-315 Phase 5 — the Column keys a Table is grouped by: its state's `grouping`, else the
 * Columns its author grouped by (`defaultGrouped`, in column order). Only its own Columns.
 */
export function catalogTableGrouping(
  state: CatalogTableState | undefined,
  columns: readonly CatalogTableStateColumn[],
): readonly string[] {
  const has = (key: string) => columns.some((column) => column.key === key);
  return state?.grouping
    ? state.grouping.filter(has)
    : columns
        .filter((column) => column.defaultGrouped === true)
        .map((column) => column.key);
}

/**
 * ADR-315 Phase 5 — a group row's key: its group values from the outer level in, as JSON (exact
 * equality — the grouping's: `"A"` · `"a"` and `null` · `""` are two groups). A data row's key is
 * its item key — a JSON list after `group:` is not one an author writes.
 */
export function catalogTableGroupKey(values: readonly unknown[]): string {
  return `group:${JSON.stringify(values.map((value) => value ?? null))}`;
}

/**
 * A Table state's sort as its rows read it: each entry's Column as its field, with where that
 * Column puts its empty values. An entry of no Column is dropped.
 */
export function catalogTableStateRowSorts(
  sort: CatalogTableState["sort"],
  columns: readonly CatalogTableStateColumn[],
): CatalogRowSorts {
  return (sort ?? []).flatMap((entry): CatalogRowSort[] => {
    const column = columns.find((item) => item.key === entry.column);
    return column
      ? [
          {
            key: entry.column,
            direction: entry.direction,
            ...(column.sortEmptyValues === "first"
              ? { empty: "first" as const }
              : {}),
          },
        ]
      : [];
  });
}

/** The choice order of each grouped field that has choices (ADR-341 Decision 4). */
function groupOrders(
  keys: readonly string[],
  fields: readonly FieldMeaningSource[] | undefined,
): { orders?: NonNullable<CatalogRowGroups["orders"]> } {
  if (!fields) return {};
  const orders: Record<string, (value: unknown) => number> = {};
  for (const key of keys) {
    const order = fieldOptionSortOf(resolveField(fields, key) ?? undefined);
    if (order) orders[key] = order.rank;
  }
  return Object.keys(orders).length ? { orders } : {};
}

/**
 * A Table state's data slices as its rows read them; undefined = none (the rows as their view
 * gives them). `table` = the Table's own props (`searchMatch`).
 */
export function catalogTableStateRowSlices(
  state: CatalogTableState | undefined,
  columns: readonly CatalogTableStateColumn[],
  table?: {
    readonly searchMatch?: unknown;
    /** ADR-315 Phase 5 증분 5c — the Table has a totals row (its footer). */
    readonly totals?: boolean;
    /** ADR-315 Phase 5 증분 5d — its binding names its rows' child rows (`CatalogRowTree`). */
    readonly nested?: boolean;
    /** ADR-315 Phase 5 증분 5f — the Table's 「Keep pinned rows」 (`CatalogRowPins.keep`). */
    readonly keepPinnedRows?: unknown;
    /** ADR-342 Decision 1 — the Table's default 「합계 대상」 (a Column's own wins). */
    readonly treeTotals?: unknown;
    /** ADR-342 Decision 2 — 「빈 부모 칸에 하위 집계」. */
    readonly showParentAggregates?: unknown;
    /** ADR-342 §4.3 — the hierarchy's parent field key (a tree its server answers by parent). */
    readonly treeBy?: unknown;
  },
  /** ADR-341 Phase 4 — the rows' schema: a Column's empty aggregate is its field's default. */
  fields?: readonly FieldMeaningSource[],
): CatalogRowSlices | undefined {
  if (!state) return undefined;
  // (The Columns' 「Aggregate」 — a group row's and the totals row's.)
  // (ADR-341 Phase 4 — a Column without one reads its field's declared default aggregate.)
  const aggregates = columns.flatMap((column) => {
    const field =
      (fields ? resolveField(fields, column.key) : undefined) ?? undefined;
    const declared = columnAggregateOf(column.aggregate, field);
    return declared &&
      declared !== "none" &&
      declared !== "applied" &&
      (VIEW_AGGREGATE_FNS as readonly string[]).includes(declared)
      ? [
          {
            key: column.key,
            fn: declared as ViewAggregateFn,
            ...(field && fields ? { field, fields } : {}),
            // (ADR-342 — over a hierarchy: the Column's scope, else the Table's, else the bottom.)
            ...(table?.nested
              ? {
                  tree: catalogTreeColumnScope(
                    column.treeTotals,
                    table.treeTotals,
                  ),
                }
              : {}),
          },
        ]
      : [];
  });
  const sorts = catalogTableStateRowSorts(state.sort, columns);
  const keys = columns
    .filter((column) => column.allowsSearching !== false)
    .map((column) => column.key);
  const search =
    state.search && keys.length
      ? {
          text: state.search,
          keys,
          ...(table?.searchMatch === "fuzzy"
            ? { match: "fuzzy" as const }
            : {}),
        }
      : undefined;
  const where = state.filters?.items.length ? state.filters : undefined;
  // (ADR-315 Phase 5 — the grouping: a grouped Column's sort entry stands first, breakdown §4.4 —
  //  the groups follow it; the aggregates are the Columns' 「Aggregate」.)
  const grouping = catalogTableGrouping(state, columns);
  const groups: CatalogRowGroups | undefined = grouping.length
    ? {
        keys: grouping,
        aggregates,
        expanded: state.expandedKeys ?? [],
        // (A grouped Column the Table is sorted by already stands in that sort — choices' order and
        //  direction both; only an unsorted one is put in the choices' order here.)
        ...groupOrders(
          grouping.filter(
            (key) => !state.sort?.some((entry) => entry.column === key),
          ),
          fields,
        ),
      }
    : undefined;
  const ordered = groups
    ? [
        ...sorts.filter((entry) => grouping.includes(entry.key)),
        ...sorts.filter((entry) => !grouping.includes(entry.key)),
      ]
    : sorts;
  // (ADR-315 Phase 5 증분 5d — a grouped Table's groups hold its rows; the rows' own child rows
  //  are not shown under a grouping.)
  const tree: CatalogRowTree | undefined =
    table?.nested && !groups
      ? {
          expanded: state.expandedKeys ?? [],
          ...(table.showParentAggregates === true &&
          aggregates.some((entry) => entry.tree)
            ? {
                parentAggregates: aggregates.flatMap((entry) =>
                  entry.tree ? [{ ...entry, tree: entry.tree }] : [],
                ),
              }
            : {}),
        }
      : undefined;
  const totals = table?.totals
    ? columns.map((column) => ({
        key: column.key,
        ...(aggregates.find((entry) => entry.key === column.key) ?? {}),
      }))
    : undefined;
  // (ADR-315 Phase 5 증분 5f — pinned rows: a flat Table's — a group · a tree row holds rows.)
  const pins: CatalogRowPins | undefined =
    state.pinnedRows &&
    !groups &&
    !tree &&
    (state.pinnedRows.top.length || state.pinnedRows.bottom.length)
      ? {
          top: state.pinnedRows.top,
          bottom: state.pinnedRows.bottom,
          ...(table?.keepPinnedRows === true ? { keep: true as const } : {}),
        }
      : undefined;
  if (
    !ordered.length &&
    !search &&
    !where &&
    !groups &&
    !tree &&
    !totals &&
    !pins
  )
    return undefined;
  return {
    ...(pins ? { pins } : {}),
    ...(ordered.length ? { sorts: ordered } : {}),
    ...(search ? { search } : {}),
    ...(where ? { where } : {}),
    ...(groups ? { groups } : {}),
    ...(tree ? { tree } : {}),
    ...(totals ? { totals } : {}),
    ...(typeof table?.treeBy === "string" ? { treeBy: table.treeBy } : {}),
  };
}
