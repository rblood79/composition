import type { CollectionDataSource } from "../../collections/resolveCollectionItems";
import { collectionHierarchies } from "../../collections/hierarchy";
import {
  relationDiagnostics,
  relationRowsSnapshot,
  type RelationDiagnostic,
} from "../../collections/relationConstraints";
import { catalogLimitCheckInputs } from "./dataBinding";

type Table = Parameters<typeof relationDiagnostics>[0] & CollectionDataSource;

/**
 * ADR-351 Decision 6 — a table's relation lines, over the rows a screen reads: a hierarchy whose
 * parent is computed is judged by its computed cells (made by the bound rows' own steps), not by the
 * stored ones that hold none. The column editor and the data check both ask this.
 */
export function catalogRelationDiagnostics(
  table: Table,
  tables: readonly Table[],
  timeZone: string,
): RelationDiagnostic[] {
  if (!collectionHierarchies(table.schema).some((item) => item.computed))
    return relationDiagnostics(table, tables, timeZone);
  const observed = relationRowsSnapshot(table).rows;
  const shown = {
    ...table,
    ...(table.useMockData ? {} : { runtimeData: observed as never }),
  } as Table;
  const { rows } = catalogLimitCheckInputs(
    shown,
    tables.map((item) => (item.id === table.id ? shown : item)),
    Number.MAX_SAFE_INTEGER,
  );
  return relationDiagnostics(table, tables, timeZone, rows);
}
