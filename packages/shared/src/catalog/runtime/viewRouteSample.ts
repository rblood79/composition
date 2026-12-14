/**
 * ADR-343 Decision 1 · 사용자 결정 2 — what a view's `!params.<name>` reads where there is no route
 * (the Canvas): a page declared as a detail page (ADR-339 — `catalogPageRecordOf`) shows its sample
 * item, the first row of its collection (what the page's own single-item binding shows), so the
 * list that follows the route reads the rows of that item. Any other page has no sample — the
 * condition is skipped and the query says so (`CatalogRowQuery.sampled`, shown as 「표본」).
 */
import type { CatalogGraph } from "../document/graph";
import { catalogPageRecordOf } from "../document/pageRecord";
import type { CatalogRowSource } from "../resolution/resolver";
import { catalogBindingKey, type CatalogStateSource } from "./stateTemplate";

/** The page a node stands on (owner chain), undefined for a node outside any page. */
function pageIdOf(graph: CatalogGraph, nodeId: string): string | undefined {
  for (let id: string | undefined = nodeId; id; id = graph.ownerOf(id))
    if (graph.getEntry(id as never)?.kind === "page") return id;
  return undefined;
}

/** The route params the sample item stands for — `{ [param]: key }`, undefined = no sample. */
export function catalogSampleParams(
  graph: CatalogGraph,
  ownerId: string | undefined,
  rows: CatalogRowSource,
): Readonly<Record<string, string>> | undefined {
  const pageId = ownerId && pageIdOf(graph, ownerId);
  const item = pageId ? catalogPageRecordOf(graph, pageId) : undefined;
  if (!item) return undefined;
  const [row] =
    rows({
      collectionId: item.collectionId,
      fieldMap: item.keyFieldId ? { value: item.keyFieldId } : {},
    }) ?? [];
  return row ? { [item.param]: row.key } : undefined;
}

/**
 * ADR-343 Decision 1 — the item around a list that stands in no repeated row · one-item binding: the
 * detail page's item (the row the route's param names; with no route, the sample — its first row).
 * Undefined = the page is no detail page, or the row is not here (yet).
 */
export function catalogDetailPageRow(
  graph: CatalogGraph,
  ownerId: string | undefined,
  source: CatalogStateSource | undefined,
  rows: CatalogRowSource,
): { readonly values: Readonly<Record<string, unknown>> } | undefined {
  const pageId = ownerId && pageIdOf(graph, ownerId);
  const item = pageId ? catalogPageRecordOf(graph, pageId) : undefined;
  if (!item || !ownerId) return undefined;
  const key = catalogBindingKey(
    graph,
    `{{ params.${item.param} }}`,
    ownerId as never,
    source,
  );
  const [row] =
    rows({
      collectionId: item.collectionId,
      fieldMap: item.keyFieldId ? { value: item.keyFieldId } : {},
      ...(key === undefined ? {} : { key }),
    }) ?? [];
  return row;
}
