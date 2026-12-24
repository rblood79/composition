import type { ApiEndpointDefinition } from "../types/collection.types";
import { catalogEndpointInfersNextPage } from "../catalog/runtime/endpointEnd";
import {
  loadCollectionEndpoint,
  type EndpointFetch,
  type EndpointTemplateResolver,
} from "./executeCollectionEndpoint";
import {
  catalogCompletePages,
  CatalogPagesIncompleteError,
  CatalogPagesOverCapError,
} from "../catalog/runtime/wholePages";
import { VIEW_LOCAL_LOAD_CAP } from "./view/loadCap";
import { collectionRowKeyOf } from "../catalog/runtime/cascaderLevels";
import { resolveField } from "./resolveBoundCollection";
import type { CollectionDataSource } from "./resolveCollectionItems";
import {
  cursorHasPlace,
  endpointAnswerComplete,
  endpointAnswersByParent,
  endpointPageRequest,
} from "./wholeRead";
import {
  readTreeWhole,
  treeLoadWithoutScreen,
  type TreeWalkFailure,
} from "./wholeTree";

/*
 * The Builder's 「Read all」 — loaded when it runs (`dataActions`). Apart from `wholeRead.ts`: the
 * Builder's first screen reads those judgments, and the hierarchy's walk (`wholeTree.ts`) does too.
 */

/** What `readEndpointWhole` found. */
export type EndpointWholeRead =
  | { complete: true; rows: Record<string, unknown>[]; requests: number }
  | {
      complete: false;
      rows: Record<string, unknown>[];
      requests: number;
      reason:
        | "refused"
        | "incomplete"
        | "noProgress"
        | "cursorUnsendable"
        | "treeLevels"
        | Exclude<TreeWalkFailure, "incomplete">
        | "unmapped"
        | "failed";
    };

/**
 * ADR-350 Decision 7 — every page of an endpoint read with no view (the collection's own rows, as a
 * table holds them), by the shared whole read (`catalogCompletePages` — the one a Chart's · a
 * schedule's query reads with). `fetcher` sends each request (the Builder's: its secrets and
 * proxy); `rowsOf` turns the items into the collection's rows (the intake). An endpoint that answers
 * by parent is walked down the hierarchy its table declares (ADR-351 Decision 7 — `readTreeWhole`,
 * the Preview's own walk); with no table to ask, it is not read: its pages are the top level only.
 */
export async function readEndpointWhole(options: {
  endpoint: ApiEndpointDefinition;
  signal: AbortSignal;
  resolve: (
    cursor: string | undefined,
    /** An address read one parent at a time: the parent asked for. */
    parentKey?: string,
  ) => EndpointTemplateResolver;
  rowsOf: (items: unknown) => Promise<Record<string, unknown>[]>;
  /** The table the rows are for: its hierarchies and its key. */
  table?: Pick<CollectionDataSource, "schema" | "keyField">;
  fetcher?: EndpointFetch;
  cap?: number;
}): Promise<EndpointWholeRead> {
  const { endpoint, signal } = options;
  let requests = 0;
  const stopped = (
    reason: Exclude<EndpointWholeRead, { complete: true }>["reason"],
    items: unknown = [],
  ) =>
    options.rowsOf(items).then((rows): EndpointWholeRead => ({
      complete: false,
      rows,
      requests,
      reason,
    }));
  if (endpointAnswersByParent(endpoint)) {
    const { table } = options;
    if (!table) return stopped("treeLevels");
    const load = treeLoadWithoutScreen(table.schema, endpoint);
    if ("refuse" in load) return stopped(load.refuse);
    const read = await readTreeWhole({
      endpoint,
      load,
      schema: table.schema,
      keyField: resolveField(table.schema, table.keyField)?.key,
      keyOf: collectionRowKeyOf(table),
      signal,
      resolve: options.resolve,
      rowsOf: options.rowsOf,
      fetcher: options.fetcher,
    });
    requests = read.requests;
    if ("failed" in read) return stopped(read.failed);
    const { rows } = read;
    if (rows.length > (options.cap ?? VIEW_LOCAL_LOAD_CAP))
      return { complete: false, rows, requests, reason: "refused" };
    return read.complete
      ? { complete: true, rows, requests }
      : { complete: false, rows, requests, reason: "incomplete" };
  }
  const extraAt = (cursor?: string) =>
    endpointPageRequest(
      endpoint,
      cursor === undefined ? undefined : { cursor },
      true,
    );
  const ask = (cursor?: string) => {
    requests += 1;
    return loadCollectionEndpoint(
      endpoint,
      signal,
      options.resolve(cursor),
      cursor,
      extraAt(cursor),
      options.fetcher,
    );
  };
  const first = await ask();
  // (A page whose items are not a list: the response path (`dataPath`) does not name the rows — a
  //  read of it would take the whole answer for one row. No rows, the reason.)
  if (!Array.isArray(first.items)) return stopped("unmapped");
  // (ADR-320 Decision 4 — a cursor the request has no place for would ask the first page again.)
  const unsendable = (cursor: string | undefined) =>
    cursor !== undefined && !cursorHasPlace(endpoint, cursor, extraAt);
  if (unsendable(first.cursor)) return stopped("cursorUnsendable", first.items);
  let page;
  try {
    page = await catalogCompletePages(
      first,
      options.cap ?? VIEW_LOCAL_LOAD_CAP,
      async (cursor) => {
        const next = await ask(cursor);
        if (!Array.isArray(next.items))
          throw new CatalogPagesIncompleteError("unmapped");
        if (unsendable(next.cursor))
          throw new CatalogPagesIncompleteError("cursorUnsendable");
        return next;
      },
      { inferredNextPage: catalogEndpointInfersNextPage(endpoint) },
    );
  } catch (error) {
    if (signal.aborted) throw error;
    return stopped(
      error instanceof CatalogPagesOverCapError
        ? "refused"
        : error instanceof CatalogPagesIncompleteError
          ? error.message === "cursorUnsendable"
            ? "cursorUnsendable"
            : error.message === "unmapped"
              ? "unmapped"
              : "incomplete"
          : error instanceof Error && /진행되지 않습니다/.test(error.message)
            ? "noProgress"
            : "failed",
      first.items,
    );
  }
  const rows = await options.rowsOf(page.items);
  // (No next page named: whole only when the endpoint says where its answer ends — an endpoint that
  //  declares neither pages nor a total may be cut at the server's default size.)
  if (!endpointAnswerComplete(endpoint, undefined, page.total, rows.length))
    return { complete: false, rows, requests, reason: "incomplete" };
  return { complete: true, rows, requests };
}
