import {
  GANTT_GROUP_PARTS,
  GANTT_NAV_ID,
  GANTT_VIEW_ID,
  ganttNavPart,
} from "../document/ganttOrigins";
import { ganttWords } from "../document/ganttLabels";
import {
  ganttAxisAnchor,
  ganttAxisWindow,
} from "../runtime/tableTimelineDates";
import { TABLE_TIMELINE_SCALES } from "../runtime/tableState";
import { resolveScheduleTimeZone } from "../../collections/scheduleSpan";
import type { TimelineTableSource } from "./tableTimelineSource";
import type { ResolvedCatalogNode } from "./resolver";

export function ganttNavigationProps(language?: string) {
  return {
    catalogGanttNavigation: true,
    "aria-label": language?.startsWith("ko") ? "간트 탐색" : "Gantt navigation",
  };
}

/** Resolve the toolbar's data-dependent parts before Canvas and DOM consume the same tree. */
export function projectGanttNav(
  children: readonly ResolvedCatalogNode[],
  language?: string,
) {
  const view = children.find(
    (part) =>
      part.definitionId === GANTT_VIEW_ID ||
      typeof part.props.catalogTimelineSource === "string",
  );
  const table = view?.props.catalogTimelineSource
    ? view
    : view?.children.find(
        (part) => typeof part.props.catalogTimelineSource === "string",
      );
  if (!table) return children;
  const source = JSON.parse(
    String(table.props.catalogTimelineSource),
  ) as TimelineTableSource;
  const locale = language || "en-US";
  const words = locale.startsWith("ko") ? ganttWords.ko : ganttWords.en;
  const scale =
    TABLE_TIMELINE_SCALES.find((key) => key === source.scale) ?? "day";
  const zone = resolveScheduleTimeZone(source.timeZone);
  const anchor = ganttAxisAnchor(source.start, source.end, zone, Date.now());
  const { axis } = ganttAxisWindow(
    scale,
    anchor,
    source.zoom ?? 1,
    source.offset,
    zone,
    locale,
    source.hidden?.includes("infinite"),
  );
  const period = new Intl.DateTimeFormat(locale, {
    timeZone: zone,
    month: "long",
    year: "numeric",
  }).format((axis.start + axis.end) / 2);
  function project(
    node: ResolvedCatalogNode,
    periodButton = false,
  ): ResolvedCatalogNode {
    const key = ganttNavPart(node.sourceId);
    if (
      key === "scale-popover" ||
      key === "date-popover" ||
      key === "settings-popover"
    )
      return node;
    let props = node.props;
    if (periodButton && props.slot === "label" && props.children === "Date")
      props = { ...props, children: period, catalogGanttPeriodLabel: true };
    if (key === "scale") props = { ...props, defaultValue: scale };
    if (key === "scale-value") props = { ...props, children: words[scale] };
    const label = (
      ["prev", "next", "plus", "minus", "settings", "create"] as const
    ).find((control) => control === key);
    if (!node.children.length && props === node.props && !label) return node;
    const children =
      source.readOnly && node.props.catalogGanttNavigation
        ? node.children.filter(
            (child) =>
              !["create", "addTask"].includes(
                ganttNavPart(child.sourceId) ?? "",
              ),
          )
        : node.children;
    return {
      ...node,
      props,
      ...(label && !node.ariaLabel ? { ariaLabel: words[label] } : {}),
      children: children.map((child) =>
        project(child, periodButton || key === "period"),
      ),
    };
  }
  return children.map((child) =>
    child.definitionId === GANTT_NAV_ID || child.props.catalogGanttNavigation
      ? project(child)
      : child,
  );
}

/** Older documents have an authored Gantt Table with no surrounding group. Project the
 * same library parts while keeping its record path, saved view state and override addresses. */
export function legacyGanttGroup(
  view: ResolvedCatalogNode,
  nav: ResolvedCatalogNode | undefined,
  language?: string,
): ResolvedCatalogNode {
  const [group, , , viewPart] = GANTT_GROUP_PARTS;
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
    children: projectGanttNav(
      [
        ...(nav ? [nav] : []),
        {
          ...view,
          sizing: {},
          visual: viewPart.visual,
          layout: viewPart.layout,
          authoredLayout: viewPart.layout,
          children: [inner, ...view.children.slice(1)],
        },
      ],
      language,
    ),
  };
}
