/**
 * ADR-327 Decision 10b — which of a Table's search Columns keep its search from its filter scope.
 *
 * A scope's search is a view condition every list of the scope reads — a Chart reads the collection
 * itself, not the Table's cells. So the search goes to the scope only when every searchable Column
 * key is a field of the rows (`catalogFieldPathOf`) and none is a role's name (`label` · `value` … —
 * the role's value even when the schema has a field of that name). Otherwise the whole search stays
 * the Table's own. One rule, read by the session (`catalogTableController.ts`) and the Builder's
 * Table panel (the notice).
 */
import type { DataFieldPath } from "../document/types";
import { catalogRowKeyIsRoleValue } from "./dataBinding";
import { catalogFieldPathOf, type CatalogRowField } from "./tableStateQuery";

/** The searchable Column keys a scope's search cannot read (a role's name · no field of the rows). */
export function catalogScopeSearchBlockers(
  keys: readonly string[],
  fields: readonly CatalogRowField[],
): string[] {
  return keys.filter(
    (key) => catalogRowKeyIsRoleValue(key) || !catalogFieldPathOf(fields, key),
  );
}

/** The fields a scope's search reads; undefined = the search stays the Table's own. */
export function catalogScopeSearchFields(
  keys: readonly string[],
  fields: readonly CatalogRowField[],
): DataFieldPath[] | undefined {
  if (!keys.length || catalogScopeSearchBlockers(keys, fields).length)
    return undefined;
  return keys.map((key) => catalogFieldPathOf(fields, key)!);
}
