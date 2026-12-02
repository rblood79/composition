import { GANTT_GROUP_PARTS } from "../document/ganttOrigins";
import type { ResolvedCatalogNode } from "./resolver";

export function ganttNavigationProps(language?: string) {
  return {
    catalogGanttNavigation: true,
    "aria-label": language?.startsWith("ko") ? "간트 탐색" : "Gantt navigation",
  };
}

/** Older documents have an authored Gantt Table with no surrounding group. Project the
 * same library parts while keeping its record path, saved view state and override addresses. */
export function legacyGanttGroup(
  view: ResolvedCatalogNode,
  language?: string,
): ResolvedCatalogNode {
  const [group, , nav, viewPart] = GANTT_GROUP_PARTS;
  const table = view.children[0];
  if (!table) return view;
  const instancePath = view.instancePath;
  const inner: ResolvedCatalogNode = {
    ...table,
    sizing: {},
    visual: { ...table.visual, ...viewPart.visual },
    layout: { ...table.layout, ...viewPart.layout, position: "relative" },
    authoredLayout: viewPart.layout,
  };
  return {
    sourceId: group.id,
    instancePath,
    definitionId: group.definitionId,
    name: "Gantt",
    props: { "aria-label": "Gantt" },
    visual: {
      width: table.visual.width ?? group.visual.width,
      height: table.visual.height ?? group.visual.height,
    },
    sizing: table.sizing,
    layout: { ...view.layout, ...group.layout },
    authoredLayout: { ...view.authoredLayout, ...group.layout },
    children: [
      {
        sourceId: nav.id,
        instancePath,
        definitionId: nav.definitionId,
        name: "GanttNav",
        props: { ...nav.props, ...ganttNavigationProps(language) },
        visual: nav.visual,
        sizing: {},
        layout: nav.layout,
        authoredLayout: nav.layout,
        children: [],
      },
      {
        ...view,
        sizing: {},
        visual: viewPart.visual,
        layout: viewPart.layout,
        authoredLayout: viewPart.layout,
        children: [inner, ...view.children.slice(1)],
      },
    ],
  };
}
