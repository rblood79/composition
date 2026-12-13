/**
 * ADR-342 Decision 1 · 2 · 3 — which rows of a hierarchy a total · a group's aggregate · a parent
 * row's sub-aggregate reads. The scope is the original hierarchy's, not the filtered one's: `leaves`
 * = rows with no child row, `top` = rows with no parent, `all` = every row. A search · filter keeps
 * only the rows that passed it inside that scope — a row kept as the path to a match (its
 * ancestor) is never added (사용자 결정 2).
 *
 * One function decides: every place that totals over a tree (the totals row, a group row's
 * aggregates, a parent row's sub-aggregate) goes through `catalogTreeScopeHolds`
 * (`adr342TreeAggregate.static.test.ts`).
 */

/** A Table's (or a Column's) 「합계 대상」 — Decision 1. */
export const CATALOG_TREE_SCOPES = ["leaves", "top", "all"] as const;
export type CatalogTreeScope = (typeof CATALOG_TREE_SCOPES)[number];
/** 사용자 결정 1 — 「맨 아래 단계만」. */
export const CATALOG_TREE_SCOPE_DEFAULT: CatalogTreeScope = "leaves";

/** A prop value as a scope (an unknown value is the default). */
export function catalogTreeScopeOf(value: unknown): CatalogTreeScope {
  return (CATALOG_TREE_SCOPES as readonly unknown[]).includes(value)
    ? (value as CatalogTreeScope)
    : CATALOG_TREE_SCOPE_DEFAULT;
}

/**
 * A Column's scope: its own, else the Table's, else 「맨 아래 단계만」 (a Column that does not name
 * one — the empty value or 「표 설정대로」 — reads the Table's).
 */
export function catalogTreeColumnScope(
  column: unknown,
  table: unknown,
): CatalogTreeScope {
  return (CATALOG_TREE_SCOPES as readonly unknown[]).includes(column)
    ? (column as CatalogTreeScope)
    : catalogTreeScopeOf(table);
}

/** A row's place in its original hierarchy. */
export interface CatalogTreePlace {
  /** No parent row. */
  readonly top: boolean;
  /** No child row. */
  readonly leaf: boolean;
}

/** The one decision: does a row of this place belong to the scope? */
export function catalogTreeScopeHolds(
  scope: CatalogTreeScope,
  place: CatalogTreePlace,
): boolean {
  return scope === "all" || (scope === "top" ? place.top : place.leaf);
}

/** A hierarchy as indexes (`catalogRowTreeIndex`): the top rows and each row's child rows. */
export interface CatalogTreeShape {
  readonly roots: readonly number[];
  readonly children: readonly (readonly number[] | undefined)[];
}

/**
 * The rows a scope reads, as row numbers. `size` = the rows' count; `isHit` = the rows that passed
 * the search · filters (none = every row). Whole hierarchy: each row's place is its own. `under`
 * (a parent row): its branch — `top` = its direct child rows, `leaves` = the branch's bottom rows,
 * `all` = every row under it.
 */
export function catalogTreeAggregateRows(
  shape: CatalogTreeShape,
  size: number,
  isHit: ((index: number) => boolean) | undefined,
  scope: CatalogTreeScope,
  under?: number,
): number[] {
  const out: number[] = [];
  if (under === undefined) {
    const top = new Set(shape.roots);
    for (let index = 0; index < size; index += 1)
      if (
        (!isHit || isHit(index)) &&
        catalogTreeScopeHolds(scope, {
          top: top.has(index),
          leaf: !shape.children[index],
        })
      )
        out.push(index);
    return out;
  }
  const direct = new Set(shape.children[under] ?? []);
  const stack = [...(shape.children[under] ?? [])].reverse();
  while (stack.length) {
    const index = stack.pop()!;
    const below = shape.children[index];
    if (
      (!isHit || isHit(index)) &&
      catalogTreeScopeHolds(scope, { top: direct.has(index), leaf: !below })
    )
      out.push(index);
    if (below)
      for (let at = below.length - 1; at >= 0; at -= 1) stack.push(below[at]!);
  }
  return out;
}
