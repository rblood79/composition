import type {
  ApiEndpoint,
  DataStoreState,
  DataTable,
} from "../../../../types/builder/data.types";
import { computeSourceRev } from "./sourceRev";

/**
 * ADR-350 Decision 7 (판독 MEDIUM-3 2026-12-22) — what a collection's API rows were read by: the
 * request (`computeSourceRev` without secret revisions), how its answer is read (the response
 * mapping and query format — the end, the pages) and the table's fields. A 「whole」 mark holds only
 * while this is unchanged: an edit to the endpoint or the fields makes the rows not known whole.
 */
export function runtimeReadBasis(
  endpoint: ApiEndpoint,
  schema: DataTable["schema"],
): string {
  return JSON.stringify([
    computeSourceRev({ endpoint, schema, secretRevisions: new Map() }),
    endpoint.responseMapping ?? null,
    (endpoint as { querySerialization?: unknown }).querySerialization ?? null,
  ]);
}

/** The endpoint that fills a table (the first, as the session's `endpointFilling`). */
export function endpointFillingTable(
  endpoints: Iterable<ApiEndpoint>,
  table: DataTable,
): ApiEndpoint | undefined {
  for (const endpoint of endpoints)
    if (
      endpoint.targetCollectionId === table.id ||
      (!endpoint.targetCollectionId && endpoint.targetCollection === table.name)
    )
      return endpoint;
  return undefined;
}

/** The API tables whose rows are known whole now (their mark's basis is still the current one). */
export function wholeRuntimeTables(
  state: Pick<DataStoreState, "runtimeReads" | "collections" | "apiEndpoints">,
): string[] {
  const ids: string[] = [];
  for (const [id, read] of state.runtimeReads) {
    if (!read.complete) continue;
    const table = state.collections.get(id);
    const endpoint =
      table && endpointFillingTable(state.apiEndpoints.values(), table);
    if (
      table &&
      endpoint &&
      read.basis === runtimeReadBasis(endpoint, table.schema)
    )
      ids.push(id);
  }
  return ids.sort();
}
