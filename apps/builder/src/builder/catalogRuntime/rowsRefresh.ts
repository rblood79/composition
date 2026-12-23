import { hasFormula } from "../../../../../packages/shared/src/collections/formula/compute";
import { fieldReferenceOf } from "../../../../../packages/shared/src/collections/fieldReference";

/** Whether a field of the table points at one of these collections (a 「Page」 field at Pages). */
const pointsAt = (table: unknown, ids: ReadonlySet<string>): boolean =>
  (
    table as { schema?: readonly Parameters<typeof fieldReferenceOf>[0][] }
  ).schema?.some((field) => {
    const target = fieldReferenceOf(field)?.collectionId;
    return !!target && ids.has(target);
  }) ?? false;

/**
 * The data-store collections whose table object changed between two snapshots (added, removed or
 * replaced — the store replaces a table on every change). The Builder refreshes the bound rows of
 * exactly these (`workspace.refreshRows(ids)`).
 *
 * **Why (2026-10-21)**: the Builder refreshed every bound collection unconditionally when the
 * workspace mounted, although the root had already resolved its rows from the data store that
 * the boot initializes before opening it — a second whole resolve of every page root with a bound
 * owner (7,731 of 10,664 records on a 22-page document: ~125 ms of the first frame, ~520 ms at a
 * 4× CPU throttle — `.agent/runs/2026-10-21-canvas-perf-regression/lever3/`). The mount now
 * refreshes only what changed since the root read the store.
 */
export function changedCollectionIds<T>(
  next: ReadonlyMap<string, T>,
  previous: ReadonlyMap<string, T>,
): string[] {
  return changedRuntimeCollectionIds(next, previous, next);
}

/** What the Canvas draws of the store: the API rows, and the tables known to hold every row. */
export interface DrawnRows {
  readonly rows: ReadonlyMap<string, unknown>;
  readonly whole: readonly string[];
}
/**
 * ADR-351 — the collections to draw again between two reads: their API rows changed, or they became
 * known whole or stopped being. A count of a hierarchy's own rows is drawn only while they are known
 * to be every row, and that mark changes without the rows — an edit to the endpoint, its undo.
 */
export function changedDrawnIds(
  next: DrawnRows,
  previous: DrawnRows,
  tables: ReadonlyMap<string, unknown>,
): string[] {
  const marks = (ids: readonly string[]) =>
    new Map(ids.map((id) => [id, true]));
  return [
    ...new Set([
      ...changedRuntimeCollectionIds(next.rows, previous.rows, tables),
      ...changedRuntimeCollectionIds(
        marks(next.whole),
        marks(previous.whole),
        tables,
      ),
    ]),
  ];
}

/**
 * ADR-286 — the collections whose API rows (`runtimeRows`, not the document) changed between two
 * snapshots, and the collections whose reference field reads one of them. A definition change is a
 * document step and its consume plan redraws; only these follow a store change.
 */
export function changedRuntimeCollectionIds(
  next: ReadonlyMap<string, unknown>,
  previous: ReadonlyMap<string, unknown>,
  tables: ReadonlyMap<string, unknown>,
): string[] {
  if (next === previous) return [];
  const changed = new Set<string>();
  for (const [id, value] of next)
    if (previous.get(id) !== value) changed.add(id);
  for (const [id, value] of previous)
    if (value !== undefined && !next.has(id)) changed.add(id);
  const result = [...changed];
  if (
    !changed.size ||
    (tables === next && changed.size === next.size && !previous.size)
  )
    return result;
  // References are one hop only. A referring table is not itself a changed table.
  for (const [id, table] of tables)
    if (!changed.has(id) && pointsAt(table, changed)) result.push(id);
  return result;
}

/**
 * ADR-291 — the collections whose computed cells a formula engine load reads again (a cell read
 * before the engine landed is `null`). Read from the document's tables: the data store's
 * projection loads after the first paint, the engine can land before it.
 */
export function formulaCollectionIds(
  tables: readonly { id: string; schema: readonly { formula?: string }[] }[],
): string[] {
  return tables
    .filter((table) => table.schema.some(hasFormula))
    .map((table) => table.id);
}
