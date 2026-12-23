import { collectionHierarchies } from "../../../../../../../packages/shared/src/collections/hierarchy";
import { endpointAnswersByParent } from "../../../../../../../packages/shared/src/collections/wholeRead";
import type { ApiEndpointDefinition } from "../../../../../../../packages/shared/src/types/collection.types";
import type {
  ApiEndpoint,
  DataStoreState,
  DataTable,
} from "../../../../types/builder/data.types";
import { computeSourceRev, receivedFields } from "./sourceRev";

/**
 * ADR-350 Decision 7 (판독 MEDIUM-3 2026-12-22) — what a collection's API rows were read by: the
 * request (`computeSourceRev` without secret revisions), how its answer is read (the response
 * mapping and query format — the end, the pages) and the fields it was read into. A 「whole」 mark
 * holds only while they still say it (`basisHolds`): an edit to the endpoint, a field the rows were
 * not read into or one of another type makes the rows not known whole.
 */
export function runtimeReadBasis(
  endpoint: ApiEndpoint,
  { schema, keyField }: Pick<DataTable, "schema" | "keyField">,
): string {
  // (ADR-351 Decision 7 — an endpoint that answers by parent was walked by a hierarchy: its parent,
  //  key and 「has children」 field are what the rows were read by. Its name · kind are not.)
  const walked = endpointAnswersByParent(
    endpoint as unknown as ApiEndpointDefinition,
  )
    ? [
        keyField ?? null,
        collectionHierarchies(schema).map((item) => [
          item.fieldId,
          item.keyField,
          item.childFlag?.id ?? null,
          item.parentFromRequest,
          item.computed,
        ]),
      ]
    : null;
  return JSON.stringify({
    read: [
      walked,
      computeSourceRev({ endpoint, secretRevisions: new Map() }),
      endpoint.responseMapping ?? null,
      (endpoint as { querySerialization?: unknown }).querySerialization ?? null,
    ],
    fields: receivedFields(schema),
  });
}

/**
 * Whether what rows were read by still says what the table reads now: the same request, reading and
 * walk, and no received field they were not read into. A field taken away since leaves the rows —
 * and the values of the ones left — as they were read.
 */
export function basisHolds(read: string | undefined, now: string): boolean {
  if (read === now) return true;
  if (!read) return false;
  const [before, after] = [read, now].map(
    (basis) => JSON.parse(basis) as { read?: unknown; fields?: unknown[] },
  );
  // (A stored basis of another shape says nothing of the rows: they stay, not known whole.)
  if (!Array.isArray(before!.fields)) return false;
  const known = new Set(before!.fields.map((field) => JSON.stringify(field)));
  return (
    JSON.stringify(before!.read) === JSON.stringify(after!.read) &&
    after!.fields!.every((field) => known.has(JSON.stringify(field)))
  );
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

/** Whether an API table's rows are known whole now (their mark's basis still holds). */
export function runtimeRowsWhole(
  state: Pick<DataStoreState, "runtimeReads" | "collections" | "apiEndpoints">,
  id: string,
): boolean {
  const read = state.runtimeReads.get(id);
  if (!read?.complete) return false;
  const table = state.collections.get(id);
  const endpoint =
    table && endpointFillingTable(state.apiEndpoints.values(), table);
  return (
    !!endpoint && basisHolds(read.basis, runtimeReadBasis(endpoint, table))
  );
}

/** The API tables whose rows are known whole now. */
export function wholeRuntimeTables(
  state: Pick<DataStoreState, "runtimeReads" | "collections" | "apiEndpoints">,
): string[] {
  return [...state.runtimeReads.keys()]
    .filter((id) => runtimeRowsWhole(state, id))
    .sort();
}
