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
