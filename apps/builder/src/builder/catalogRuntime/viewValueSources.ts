/**
 * ADR-343 Phase 1 — what a view condition's value can name beyond a literal and a variable, for the
 * list at `listId`: the `:name`s of the page's route (`!params.<name>`) and the fields of the item
 * around the list (`!row.<fieldId>` — the nearest ancestor bound to a collection, else the detail
 * page's item). The panel lists them; the view reads them (`viewQuery.ts`).
 */
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import { catalogPageRecordOf } from "../../../../../packages/shared/src/catalog/document/pageRecord";
import { catalogRouteParams } from "../../../../../packages/shared/src/catalog/document/routeParams";
import type {
  CollectionEntry,
  NodeId,
} from "../../../../../packages/shared/src/catalog/document/types";
import { dataCollectionIdOf } from "../../../../../packages/shared/src/catalog/runtime/dataBinding";
import { catalogNodePage } from "./stateVariables";

export interface CatalogViewValueSources {
  routeParams: readonly string[];
  /** The collection of the item around the list (its data id — no document prefix), if any. */
  outerCollectionId?: string;
  rowFields: readonly { id: string; name: string; type: string }[];
}

export function catalogViewValueSources(
  graph: CatalogGraph,
  listId: NodeId,
): CatalogViewValueSources {
  const pageId = catalogNodePage(graph, listId);
  const page = pageId ? graph.getEntry(pageId) : undefined;
  const routeParams =
    page?.kind === "page" ? catalogRouteParams(page.route) : [];
  let collection: CollectionEntry | undefined;
  for (let id = graph.ownerOf(listId); id; id = graph.ownerOf(id)) {
    const entry = graph.getEntry(id as never);
    const bound =
      entry?.kind === "node" && entry.binding
        ? graph.getEntry(entry.binding.collectionId as never)
        : undefined;
    if (bound?.kind === "collection") {
      collection = bound;
      break;
    }
  }
  if (!collection && pageId) {
    const item = catalogPageRecordOf(graph, pageId);
    const detail = item && graph.getEntry(item.collectionId as never);
    if (detail?.kind === "collection") collection = detail;
  }
  return {
    routeParams,
    ...(collection
      ? { outerCollectionId: dataCollectionIdOf(collection.id) }
      : {}),
    rowFields: (collection?.schema ?? []).flatMap((field) =>
      field.id
        ? [{ id: field.id, name: field.key, type: field.type ?? "string" }]
        : [],
    ),
  };
}
