import type { CatalogGraph } from "../document/graph";
import type { DefinitionEntry } from "../document/types";

/** The page layout a page body is an instance of; none for a plain body. */
export function catalogPageLayoutOf(
  graph: CatalogGraph,
  bodyId: string,
): DefinitionEntry | undefined {
  const entry = graph.getEntry(bodyId as never);
  if (entry?.kind !== "node") return undefined;
  const definition = graph.getEntry(entry.definitionId as never);
  return definition?.kind === "definition" && definition.usage === "layout"
    ? definition
    : undefined;
}

/**
 * Where what the user did to a record is kept: its own id — except under a page layout, where a node
 * is a new record on every page and keeps it across them (the layout's place: the same id with the
 * page body replaced by the layout).
 */
export function catalogLayoutStateKey(
  graph: CatalogGraph | null | undefined,
  id: string,
  record: { readonly instancePath?: readonly string[] } | undefined,
): string {
  const body = record?.instancePath?.[0];
  const layout = body && graph ? catalogPageLayoutOf(graph, body) : undefined;
  return layout ? `${layout.id}${id.slice(body!.length)}` : id;
}
