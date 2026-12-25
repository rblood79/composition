/**
 * ADR-320 — a filter scope's condition tree: the one run-time filter of a target (Decision 1 —
 * HC3). Its value is a view's condition group as it is (`ViewConditionGroup`, the root an `and`):
 * a Table's column menu reads and writes the root's condition of that Column
 * (`table-filter:<Column key>`), a filter bar edits the whole tree, and the rows read it joined to
 * the authored view's conditions by `and` (`catalogTableStateQueries`).
 *
 * This module holds the tree's shape and its edits. What a scope accepts (the request must carry
 * the condition — Decision 4) is judged where the tree is assigned, with these functions.
 */
import {
  VIEW_COMPARISONS,
  type DataFieldId,
  type DataFieldPath,
  type ViewComparison,
  type ViewCondition,
  type ViewConditionGroup,
} from "../document/types";
import {
  VIEW_COLUMN_CONDITION_PREFIX,
  VIEW_SEARCH_CONDITION_ID,
} from "../../collections/view/cellReading";

/** The id of a scope tree's root group. */
export const CATALOG_FILTER_TREE_ID = "filter-scope";

/**
 * ADR-327 Decision 10b — the id of a scoped Table's search in its scope's tree: one root item, the
 * search text over the Table's searchable Columns' fields (사용자 결정 5). The same id as a Table's
 * own search condition (`VIEW_SEARCH_CONDITION` — kept apart so this module does not import the
 * evaluator): a request carries it as the Table's search parameter (`serialize.ts`).
 */
// (a re-export — ADR-353 Phase 4: the first load reads the id without receiving this module)
export { VIEW_SEARCH_CONDITION_ID as CATALOG_SCOPE_SEARCH_ID } from "../../collections/view/cellReading";

/**
 * ADR-327 Decision 10c — the scope's search condition: a view condition with the Table's
 * `searchMatch` as a run-time field (`match`), read only on this id (`conditionOf`) and handed to
 * the row tests (`rowTests.ts` → `ViewRowTest.search`). No request · address · memory carries it.
 */
export type CatalogScopeSearchCondition = ViewCondition & {
  readonly match?: "fuzzy";
};
/** The id of a Table Column's condition in the tree (`table-filter:<Column key>`). */
export const catalogColumnFilterConditionId = (column: string) =>
  `${VIEW_COLUMN_CONDITION_PREFIX}${column}`;

/** A Column filter's condition as its dialog writes it (the Column names the field). */
export type CatalogColumnFilterCondition = Pick<
  ViewCondition,
  "op" | "value" | "sensitivity" | "unit"
>;

/** The deepest nesting a tree read from outside may have (a guard, not the UI's limit). */
const MAX_DEPTH = 16;
const SENSITIVITIES = ["base", "accent", "case", "variant"];
const UNITS = ["day", "week", "month", "year"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const isScalar = (value: unknown): value is string | number | boolean =>
  typeof value === "string" ||
  typeof value === "number" ||
  typeof value === "boolean";

function conditionOf(
  value: Record<string, unknown>,
): CatalogScopeSearchCondition | undefined {
  const { id, fields, op, skip, enabled, sensitivity, unit } = value;
  if (typeof id !== "string" || !id) return undefined;
  if (!(VIEW_COMPARISONS as readonly unknown[]).includes(op)) return undefined;
  if (
    !Array.isArray(fields) ||
    !fields.length ||
    !fields.every(
      (path) =>
        Array.isArray(path) &&
        path.length > 0 &&
        path.every(
          (step) => typeof step === "string" && step.startsWith("data:field:"),
        ),
    )
  )
    return undefined;
  const compared = value.value;
  if (
    compared !== undefined &&
    !isScalar(compared) &&
    !(Array.isArray(compared) && compared.every(isScalar))
  )
    return undefined;
  if (skip !== undefined && !isScalar(skip)) return undefined;
  // (A run-time tree holds what applies as a value — no reference to a variable.)
  if (enabled !== undefined && typeof enabled !== "boolean") return undefined;
  if (
    sensitivity !== undefined &&
    !SENSITIVITIES.includes(sensitivity as string)
  )
    return undefined;
  if (unit !== undefined && !UNITS.includes(unit as string)) return undefined;
  return {
    id,
    fields: (fields as string[][]).map((path) => [...path] as DataFieldId[]),
    op: op as ViewComparison,
    ...(compared !== undefined
      ? { value: compared as ViewCondition["value"] }
      : {}),
    ...(skip !== undefined ? { skip: skip as ViewCondition["skip"] } : {}),
    ...(enabled !== undefined ? { enabled } : {}),
    ...(sensitivity !== undefined
      ? { sensitivity: sensitivity as ViewCondition["sensitivity"] }
      : {}),
    ...(unit !== undefined ? { unit: unit as ViewCondition["unit"] } : {}),
    // (ADR-327 Decision 10c — the search's match, on the search condition only.)
    ...(id === VIEW_SEARCH_CONDITION_ID && value.match === "fuzzy"
      ? { match: "fuzzy" as const }
      : {}),
  };
}

function groupOf(
  value: Record<string, unknown>,
  depth: number,
): ViewConditionGroup | undefined {
  const { id, op, items } = value;
  if (typeof id !== "string" || !id) return undefined;
  if (op !== "and" && op !== "or") return undefined;
  if (!Array.isArray(items) || depth > MAX_DEPTH) return undefined;
  const out: (ViewCondition | ViewConditionGroup)[] = [];
  for (const item of items) {
    if (!isRecord(item)) return undefined;
    if ("items" in item) {
      const inner = groupOf(item, depth + 1);
      if (!inner) return undefined;
      // (A group with nothing in it says nothing — the stored form refuses an empty `or`.)
      if (inner.items.length) out.push(inner);
    } else {
      const condition = conditionOf(item);
      if (!condition) return undefined;
      out.push(condition);
    }
  }
  return { id, op, items: out };
}

/**
 * A value from outside the session (a rule's Do · the browser's memory · an address · a filter
 * bar's authored start) as a scope tree — `undefined` = not a tree (nothing is written), `null` =
 * an empty tree (no filter). The root is an `and`: an `or` given as the root is its one item. A
 * root item named again (a Column filtered again) is its later value, at its first place.
 */
export function catalogFilterTreeRead(
  value: unknown,
): ViewConditionGroup | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  const read = groupOf(value, 0);
  if (!read) return undefined;
  const root: ViewConditionGroup =
    read.op === "and"
      ? read
      : { id: CATALOG_FILTER_TREE_ID, op: "and", items: [read] };
  const byId = new Map<string, ViewCondition | ViewConditionGroup>();
  for (const item of root.items) byId.set(item.id, item);
  const items = [...byId.values()];
  return items.length ? { ...root, items } : null;
}

type FilterItem = ViewCondition | ViewConditionGroup;

/** ADR-327 — a scope tree's search (its root item `table-search`), if it has one. */
export function catalogFilterTreeSearch(
  tree: ViewConditionGroup | undefined,
): CatalogScopeSearchCondition | undefined {
  const item = tree?.items.find(
    (entry) => entry.id === VIEW_SEARCH_CONDITION_ID,
  );
  return item && !("items" in item) ? item : undefined;
}

/**
 * ADR-327 — a scope tree as its filter bar · the address · the browser's memory hold it: without
 * the search (사용자 결정 2026-12-02 — the search is the Table's search box's, never a chip, and it
 * is not remembered — Decision 10d). Undefined = nothing else.
 */
export function catalogFilterTreeWithoutSearch(
  tree: ViewConditionGroup | undefined,
): ViewConditionGroup | undefined {
  if (!tree?.items.some((item) => item.id === VIEW_SEARCH_CONDITION_ID))
    return tree;
  const items = tree.items.filter(
    (item) => item.id !== VIEW_SEARCH_CONDITION_ID,
  );
  return items.length ? { ...tree, items } : undefined;
}

/**
 * ADR-327 — a tree with the search given (last — the items before it are judged first) in place of
 * any it had; `undefined` = no search. Null = an empty tree.
 */
export function catalogFilterTreeWithSearch(
  tree: ViewConditionGroup | undefined,
  search: CatalogScopeSearchCondition | undefined,
): ViewConditionGroup | null {
  const items = [
    ...(catalogFilterTreeWithoutSearch(tree)?.items ?? []),
    ...(search ? [search] : []),
  ];
  return items.length
    ? { id: tree?.id ?? CATALOG_FILTER_TREE_ID, op: "and", items }
    : null;
}

/** Replace matching items at any depth. Empty groups disappear, untouched items keep their identity. */
export function catalogFilterMapItems(
  items: readonly FilterItem[],
  replace: (item: FilterItem) => readonly FilterItem[] | undefined,
): FilterItem[] {
  return items.flatMap((item): FilterItem[] => {
    const replacement = replace(item);
    if (replacement) return [...replacement];
    if (!("items" in item)) return [item];
    const inner = catalogFilterMapItems(item.items, replace);
    if (
      inner.length === item.items.length &&
      inner.every((child, i) => child === item.items[i])
    )
      return [item];
    return inner.length ? [{ ...item, items: inner }] : [];
  });
}

export const catalogFilterItemIds = (item: FilterItem): string[] =>
  "items" in item
    ? [item.id, ...item.items.flatMap(catalogFilterItemIds)]
    : [item.id];

/** Every condition of a tree, in order (the groups walked through). */
export function catalogFilterTreeConditions(
  tree: ViewConditionGroup | undefined,
): ViewCondition[] {
  const out: ViewCondition[] = [];
  const walk = (group: ViewConditionGroup) => {
    for (const item of group.items)
      if ("items" in item) walk(item);
      else out.push(item);
  };
  if (tree) walk(tree);
  return out;
}

/** A Table Column's own condition: the root's item of that Column, if it is a condition. */
export function catalogFilterColumnCondition(
  tree: ViewConditionGroup | undefined,
  column: string,
): ViewCondition | undefined {
  const id = catalogColumnFilterConditionId(column);
  const item = tree?.items.find((entry) => entry.id === id);
  return item && !("items" in item) ? item : undefined;
}

/**
 * The tree with a Table Column's condition written (in place of the one it had, else last) or
 * dropped (`undefined`). The other items — a filter bar's conditions and groups, on that field or
 * any other — stay as they are. The result may have no item (the caller's slice rule removes it).
 */
export function catalogFilterTreeWithColumn(
  tree: ViewConditionGroup | undefined,
  column: string,
  field: DataFieldPath | undefined,
  condition: CatalogColumnFilterCondition | undefined,
): ViewConditionGroup {
  const id = catalogColumnFilterConditionId(column);
  const entry: ViewCondition | undefined = condition &&
    field && {
      id,
      fields: [field],
      op: condition.op,
      ...(condition.value !== undefined ? { value: condition.value } : {}),
      ...(condition.sensitivity ? { sensitivity: condition.sensitivity } : {}),
      ...(condition.unit ? { unit: condition.unit } : {}),
    };
  const held = tree?.items ?? [];
  const items = held.some((item) => item.id === id)
    ? held.flatMap((item) => (item.id !== id ? [item] : entry ? [entry] : []))
    : entry
      ? [...held, entry]
      : [...held];
  return { id: tree?.id ?? CATALOG_FILTER_TREE_ID, op: "and", items };
}

/**
 * ADR-320 §5.3 — which root items of a tree a scope takes, in order: an item is left out whole when
 * one of its conditions names a field the rows do not have (`fieldReadable`), or the rows' request
 * cannot carry it with the items taken before it (`refusedBy` — the request's limits name one of its
 * conditions, or the request cannot be sent at all). A group is one item (taking a condition out of
 * an `or` would change what the rest means — the root is an `and`, so leaving an item out only
 * widens the result). The Preview's assignment (`catalogTableController`) and the panel's warning
 * read this one judgment.
 */
export function catalogJudgeFilterItems(
  tree: ViewConditionGroup,
  check: {
    readonly fieldReadable: (path: ViewCondition["fields"][number]) => boolean;
    readonly refusedBy: (
      items: readonly (ViewCondition | ViewConditionGroup)[],
      ids: ReadonlySet<string>,
    ) => boolean;
  },
): {
  taken: (ViewCondition | ViewConditionGroup)[];
  refused: (ViewCondition | ViewConditionGroup)[];
} {
  const conditionsOf = (
    item: ViewCondition | ViewConditionGroup,
  ): ViewCondition[] =>
    "items" in item ? item.items.flatMap(conditionsOf) : [item];
  const taken: (ViewCondition | ViewConditionGroup)[] = [];
  const refused: (ViewCondition | ViewConditionGroup)[] = [];
  for (const item of tree.items) {
    if (
      conditionsOf(item).some((condition) =>
        condition.fields.some((path) => !check.fieldReadable(path)),
      ) ||
      check.refusedBy([...taken, item], new Set(catalogFilterItemIds(item)))
    ) {
      refused.push(item);
      continue;
    }
    taken.push(item);
  }
  return { taken, refused };
}

/**
 * ADR-320 Phase 5 — the root items that apply (the named state 「적용된 조건 수」 counts them, When
 * 「필터 변경」 follows them): a condition switched on with its value (or a comparison that takes
 * none), a group with one such inside. A condition still being entered applies nothing.
 */
export function catalogFilterTreeApplied(
  tree: ViewConditionGroup | undefined,
): (ViewCondition | ViewConditionGroup)[] {
  const applies = (item: ViewCondition | ViewConditionGroup): boolean =>
    "items" in item
      ? item.items.some(applies)
      : item.enabled !== false &&
        (item.op === "exists" ||
          item.op === "notExists" ||
          !(
            item.value === undefined ||
            item.value === "" ||
            (Array.isArray(item.value) &&
              (item.value.length === 0 ||
                item.value.every((end) => end === "" || end === undefined)))
          ));
  // (ADR-327 사용자 결정 2026-12-02 — a scoped Table's search is not a filter bar condition: not
  //  counted, and typing it is no 「필터 변경」.)
  return (catalogFilterTreeWithoutSearch(tree)?.items ?? []).filter(applies);
}
