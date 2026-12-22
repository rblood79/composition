import type { ApiEndpointDefinition } from "../types/collection.types";
import {
  catalogEndpointDeclaresPages,
  catalogEndpointInfersNextPage,
} from "../catalog/runtime/endpointEnd";
import {
  endpointReadsTemplate,
  loadCollectionEndpoint,
  type EndpointFetch,
  type EndpointRequestExtra,
  type EndpointTemplateResolver,
} from "./executeCollectionEndpoint";
import {
  catalogCompletePages,
  CatalogPagesIncompleteError,
  CatalogPagesOverCapError,
} from "../catalog/runtime/wholePages";
import { VIEW_LOCAL_LOAD_CAP } from "./view/loadCap";
import { endpointUrlKeys, serializeViewQueries } from "./view/serialize";

/**
 * ADR-350 Decision 7 — what the Preview session and the Builder's 「Read all」 judge alike of an
 * endpoint's pages: whether an answer is whole, whether a cursor has a place in the request, the
 * page part of a request with no view, and whether the endpoint answers by parent.
 */

/**
 * ADR-325 Decision 6 — whether an answer holds every row of its query: its total says so, or the
 * endpoint declares its pages (a cursor · a page number) and the last page named no next one. An
 * answer with neither is not known to be whole (a server may cut it at its default size).
 */
export function endpointAnswerComplete(
  endpoint: ApiEndpointDefinition | undefined,
  cursor: string | undefined,
  total: number | undefined,
  count: number,
): boolean {
  if (total !== undefined) return count >= total;
  if (!endpoint) return true;
  // (A declaration that names the next page — `endpointEnd.ts`: a template that reads a cursor no
  //  response gives says nothing of the end.)
  return catalogEndpointDeclaresPages(endpoint) && cursor === undefined;
}

/**
 * ADR-342 §4.7 — an endpoint that answers a parent's children (a `body` format's `childRows`, a
 * `suffix` format's parent parameters · template field): its plain pages are the top level only.
 */
export function endpointAnswersByParent(
  endpoint: Pick<ApiEndpointDefinition, "querySerialization">,
): boolean {
  const format = endpoint.querySerialization as
    | {
        kind?: string;
        childRows?: boolean;
        childParentParams?: Readonly<Record<string, string>>;
        childTemplateField?: string;
      }
    | undefined;
  if (!format) return false;
  return format.kind === "suffix"
    ? Object.keys(format.childParentParams ?? {}).length > 0 ||
        typeof format.childTemplateField === "string"
    : format.kind !== "none" && format.childRows === true;
}

/**
 * Whether a next page's request carries its cursor (2026-12-14): the endpoint's address reads
 * `{{ cursor }}`, the cursor is an address to follow, or the parts a view · a page format add for
 * it differ from the first page's (a body only where the method sends one).
 */
export function cursorHasPlace(
  endpoint: ApiEndpointDefinition,
  cursor: string,
  extraAt: (cursor?: string) => EndpointRequestExtra | undefined,
): boolean {
  if (endpointReadsTemplate(endpoint, "cursor") || /^(https?:)?\//.test(cursor))
    return true;
  const sendsBody = !["GET", "HEAD"].includes(
    (endpoint.method ?? "GET").toUpperCase(),
  );
  const sent = (extra: EndpointRequestExtra | undefined) =>
    JSON.stringify([extra?.query ?? [], sendsBody ? extra?.body : undefined]);
  return sent(extraAt(cursor)) !== sent(extraAt(undefined));
}

/**
 * ADR-327 수리 검증 (Codex 판독 H2) — the page part of a request that carries no view: a `suffix`
 * format that declares its page size carries the page number even with no condition to send. A
 * cursor format's page goes by `{{ cursor }}` · the address, not here. `whole`: the rows are read
 * whole (ADR-338 — a `body` format read whole asks for its pages too, where an answer names the next).
 */
export function endpointPageRequest(
  endpoint: ApiEndpointDefinition | undefined,
  page: { cursor?: string } | undefined,
  whole: boolean,
): EndpointRequestExtra | undefined {
  const format = endpoint?.querySerialization;
  if (!endpoint || !format || format.kind === "none") return undefined;
  if (
    format.kind === "suffix"
      ? format.pageSize === undefined
      : !whole ||
        !endpoint.responseMapping?.cursorPath ||
        ["GET", "HEAD"].includes((endpoint.method ?? "GET").toUpperCase())
  )
    return undefined;
  const { params, body } = serializeViewQueries(
    format,
    { queries: [], schema: [], resolve: () => undefined },
    endpoint.method,
    page,
    undefined,
    endpointUrlKeys(endpoint),
  );
  return params.length || body
    ? { query: params, ...(body ? { body } : {}) }
    : undefined;
}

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
        | "unmapped"
        | "failed";
    };

/**
 * ADR-350 Decision 7 — every page of an endpoint read with no view (the collection's own rows, as a
 * table holds them), by the shared whole read (`catalogCompletePages` — the one a Chart's · a
 * schedule's query reads with). `fetcher` sends each request (the Builder's: its secrets and
 * proxy); `rowsOf` turns the items into the collection's rows (the intake). An endpoint that answers
 * a parent's children is not read: its pages are the top level only, and its levels need the
 * hierarchy a bound Table · Tree names (ADR-350 사용자 결정 2026-12-22).
 */
export async function readEndpointWhole(options: {
  endpoint: ApiEndpointDefinition;
  signal: AbortSignal;
  resolve: (cursor: string | undefined) => EndpointTemplateResolver;
  rowsOf: (items: unknown) => Promise<Record<string, unknown>[]>;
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
  if (endpointAnswersByParent(endpoint)) return stopped("treeLevels");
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
