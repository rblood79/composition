import type {
  CatalogReader,
  NodeId,
} from "../../../../../packages/shared/src/catalog/document/types";
import type { CatalogDefinitionViewId } from "./session";
import type { CatalogWorkspace } from "./workspace";

/** The body of what the Canvas shows: a page's first child, a definition's template root. */
export function catalogViewBodyId(
  graph: CatalogReader,
  id: string,
): NodeId | undefined {
  const entry = graph.getEntry(id);
  if (entry?.kind === "page") return entry.children[0];
  return entry?.kind === "definition" ? entry.templateRootId : undefined;
}

/** The drawn record of that body. */
export function catalogViewBodyRecord(
  workspace: CatalogWorkspace,
  id: string | undefined,
): string | undefined {
  const body = id && catalogViewBodyId(workspace.runtime.graph, id);
  return body ? workspace.root.recordsOfSource(body)[0] : undefined;
}

/**
 * The page's or layout's selection: its body (Layers row · Canvas frame · the Design panel's page
 * settings, or the layout's preset and slots). Nothing for a components page.
 */
export function selectCatalogViewBody(
  workspace: CatalogWorkspace,
  id: string,
): void {
  const body = catalogViewBodyId(workspace.runtime.graph, id);
  if (body) workspace.session.select(workspace.itemsOfNode(body, 1));
}

/** Open a Navigator list entry. The body is selected after the view: it replaces the root. */
export function openCatalogDefinition(
  workspace: CatalogWorkspace,
  id: CatalogDefinitionViewId,
): void {
  workspace.showDefinition(id);
  selectCatalogViewBody(workspace, id);
}
