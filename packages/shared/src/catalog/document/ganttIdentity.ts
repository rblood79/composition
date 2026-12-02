import type { CatalogReader, EditTarget, NodeEntry } from "./types";
export const GANTT_GROUP_ID = "lib:definition:origin-component-gantt-chart";
export const GANTT_VIEW_ID = "lib:definition:origin-component-gantt";
export const GANTT_NAV_ID = "lib:definition:gantt-nav";
export const GANTT_GROUP_TEMPLATE = "lib:template:component-gantt-chart";
export const GANTT_NAV_TEMPLATE = "lib:template:gantt-nav";
export function ganttNavPart(sourceId: string) {
  const prefix = GANTT_NAV_TEMPLATE + "__";
  return sourceId.startsWith(prefix)
    ? sourceId.slice(prefix.length)
    : undefined;
}

/** The Gantt view that owns an authored task, including rows in its TableBody slot. */
export function authoredGanttViewOf(
  reader: CatalogReader,
  target: EditTarget,
): NodeEntry | undefined {
  let id: string | undefined =
    target.kind === "node" ? target.id : target.ownerId;
  while (id) {
    const node = reader.getEntry(id);
    if (node?.kind !== "node") return;
    if (node.definitionId === GANTT_VIEW_ID)
      return node.binding ? undefined : node;
    id = reader.ownerOf(id);
  }
}
