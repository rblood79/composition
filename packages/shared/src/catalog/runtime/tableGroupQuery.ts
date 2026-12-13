/**
 * ADR-315 Phase 5 증분 5g — a Table's grouping · totals row as the group queries its server answers
 * (breakdown §4.3.2): a level of the grouping (by its field — each group's row count and its
 * Columns' aggregates), a totals row (a group query without fields). Read by the Preview session
 * only — kept out of `tableStateQuery.ts`, which the Builder's panels read on the first screen.
 */
import {
  aggregateReadsUnit,
  unitFieldOf,
} from "../../collections/fieldMeaning";
import type { ViewAggregate, ViewQuery } from "../document/types";
import {
  CATALOG_TABLE_STATE_VIEW_ID,
  catalogFieldPathOf,
  type CatalogRowField,
} from "./tableStateQuery";
import {
  CATALOG_GROUP_ROW_COUNT,
  type CatalogRowGroups,
  type CatalogRowSlices,
} from "./tableRowSlices";

/** A grouping's level · a totals row as the view that groups the rows (`groupBy` · aggregates). */
export type CatalogTableGroupView = Required<
  Pick<ViewQuery, "groupBy" | "aggregates">
>;

/**
 * ADR-315 Phase 5 증분 5g — a grouping's level as a group query (breakdown §4.3.2): by that
 * level's field, the group's row count and each Column's aggregate (as the Column key — a group
 * row's values are its Columns'). Undefined = a key names no field of the rows.
 */
export function catalogRowGroupLevelView(
  groups: CatalogRowGroups,
  level: number,
  schema: readonly CatalogRowField[],
  /** ADR-342 §4.3 — the hierarchy's parent field key, when the Table is a tree. */
  treeBy?: string,
  /** ADR-342 §4.3 — the endpoint answers a unit field's companion aggregates (`unitStates`). */
  unitStates = false,
): CatalogTableGroupView | undefined {
  const key = groups.keys[level];
  const field = key === undefined ? undefined : catalogFieldPathOf(schema, key);
  if (!field) return undefined;
  const aggregates = aggregatesOf(
    groups.aggregates.map(withUnit),
    schema,
    treeBy,
    unitStates,
  );
  return (
    aggregates && {
      groupBy: [field],
      aggregates: [{ fn: "count", as: CATALOG_GROUP_ROW_COUNT }, ...aggregates],
    }
  );
}

/** ADR-315 Phase 5 증분 5g — a totals row as a group query without fields (one row, §4.3.2). */
export function catalogRowTotalsView(
  totals: NonNullable<CatalogRowSlices["totals"]>,
  schema: readonly CatalogRowField[],
  /** ADR-342 §4.3 — the hierarchy's parent field key, when the Table is a tree. */
  treeBy?: string,
  /** ADR-342 §4.3 — the endpoint answers a unit field's companion aggregates (`unitStates`). */
  unitStates = false,
): CatalogTableGroupView | undefined {
  const entries = totals.flatMap((entry) =>
    entry.fn ? [withUnit({ ...entry, fn: entry.fn })] : [],
  );
  const aggregates = aggregatesOf(entries, schema, treeBy, unitStates);
  return aggregates && { groupBy: [], aggregates };
}

/** An aggregate entry with the key of its quantity's unit field (a paired unit), when it has one. */
function withUnit<
  T extends {
    key: string;
    fn: ViewAggregate["fn"];
    field?: Parameters<typeof aggregateReadsUnit>[0];
    fields?: Parameters<typeof aggregateReadsUnit>[1];
  },
>(entry: T): T & { unitKey?: string } {
  return aggregateReadsUnit(entry.field, entry.fields, entry.fn)
    ? { ...entry, unitKey: unitFieldOf(entry.field, entry.fields!)!.key }
    : entry;
}

function aggregatesOf(
  entries: readonly {
    key: string;
    fn: ViewAggregate["fn"];
    tree?: "leaves" | "top" | "all";
    unitKey?: string;
  }[],
  schema: readonly CatalogRowField[],
  treeBy?: string,
  unitStates = false,
): ViewAggregate[] | undefined {
  const out: ViewAggregate[] = [];
  const by =
    treeBy === undefined ? undefined : catalogFieldPathOf(schema, treeBy);
  let unscopedUnit = false;
  for (const entry of entries) {
    const field = catalogFieldPathOf(schema, entry.key);
    if (!field) return undefined;
    // (ADR-342 §4.3 — a scope other than every level goes with the hierarchy's parent field; the
    //  parent field being no field of the rows is a request that cannot say its scope.)
    const scoped = entry.tree === "leaves" || entry.tree === "top";
    if (scoped && !by) return undefined;
    const tree = scoped
      ? { tree: { by: by!, scope: entry.tree as "leaves" | "top" } }
      : {};
    out.push({ fn: entry.fn, field, as: entry.key, ...tree });
    // (ADR-342 §4.3 — a quantity of a paired unit: the unit field's companions, over the same rows —
    //  only an endpoint that answers them (`unitStates`) is asked; else the judgment loads whole.)
    if (entry.unitKey !== undefined && unitStates) {
      const unit = catalogFieldPathOf(schema, entry.unitKey);
      if (!unit) return undefined;
      out.push(
        {
          fn: "uniqueCount",
          field: unit,
          as: `unitCount:${entry.key}`,
          ...tree,
        },
        { fn: "min", field: unit, as: `unitMin:${entry.key}`, ...tree },
        {
          fn: "valueCount",
          field: unit,
          as: `unitValues:${entry.key}`,
          ...tree,
        },
      );
      // (The rows to match `unitValues` against: a scope's own count; every row = the group's.)
      if (scoped)
        out.push({ fn: "count", as: `unitRows:${entry.key}`, ...tree });
      else unscopedUnit = true;
    }
  }
  if (unscopedUnit && !out.some((item) => item.as === CATALOG_GROUP_ROW_COUNT))
    out.push({ fn: "count", as: CATALOG_GROUP_ROW_COUNT });
  return out;
}

/**
 * ADR-315 Phase 5 증분 5g — a view chain grouped as `view` (a level · a totals row): its last view
 * groups (a chain without one: the state's view alone).
 */
export function catalogTableGroupedQueries(
  queries: readonly ViewQuery[] | undefined,
  view: CatalogTableGroupView,
): readonly ViewQuery[] {
  const last: ViewQuery = queries?.at(-1) ?? {
    where: { id: CATALOG_TABLE_STATE_VIEW_ID, op: "and", items: [] },
  };
  return [...(queries?.slice(0, -1) ?? []), { ...last, ...view }];
}
