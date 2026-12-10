import { hasFormula } from "../../../../../packages/shared/src/collections/formula/compute";
import { fieldReferenceOf } from "../../../../../packages/shared/src/collections/fieldReference";

/** Whether a field of the table points at one of these collections (a 「Page」 field at Pages). */
const pointsAt = (table: unknown, ids: readonly string[]): boolean =>
  (
    table as { schema?: readonly Parameters<typeof fieldReferenceOf>[0][] }
  ).schema?.some((field) => {
    const target = fieldReferenceOf(field)?.collectionId;
    return !!target && ids.includes(target);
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
  if (next === previous) return [];
  const changed = [...new Set([...next.keys(), ...previous.keys()])].filter(
    (id) => next.get(id) !== previous.get(id),
  );
  // (ADR-284 — a collection whose reference field points at a changed one reads it: a Users view
  // over `team.name` runs again when Teams changes.)
  const referring = [...next.entries()].flatMap(([id, table]) =>
    !changed.includes(id) && pointsAt(table, changed) ? [id] : [],
  );
  return [...changed, ...referring];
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
  const changed = [...new Set([...next.keys(), ...previous.keys()])].filter(
    (id) => next.get(id) !== previous.get(id),
  );
  if (!changed.length) return [];
  const referring = [...tables.entries()].flatMap(([id, table]) =>
    !changed.includes(id) && pointsAt(table, changed) ? [id] : [],
  );
  return [...changed, ...referring];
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
