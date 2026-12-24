import type { ApiEndpointDefinition } from "../types/collection.types";
import { catalogEndpointDeclaresPages } from "../catalog/runtime/endpointEnd";
import {
  endpointReadsTemplate,
  type EndpointRequestExtra,
} from "./executeCollectionEndpoint";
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
  endpoint: ApiEndpointDefinition,
): boolean {
  // (ADR-351 Decision 1 — an address with the parent in it is one level's, whatever its format.)
  if (endpointReadsTemplate(endpoint, "parentKey")) return true;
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
