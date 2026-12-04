import { catalogPartSource } from "../document/originFork";
import type { CatalogLibrary } from "../document/types";
import {
  GANTT_GROUP_PARTS,
  GANTT_NAV_ID,
  GANTT_VIEW_ID,
  ganttNavPart,
} from "../document/ganttOrigins";
import { ganttNavWords } from "../document/ganttNavLabels";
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

/** The toolbar's text read from the time axis: the scale and the period (month · year) shown. */
function ganttAxisText(source: TimelineTableSource, locale: string) {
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
  return { scale, period };
}

/** Resolve the toolbar's data-dependent parts before Canvas and DOM consume the same tree. */
export function projectGanttNav(
  children: readonly ResolvedCatalogNode[],
  library: CatalogLibrary,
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
  const locale = language || "en-US";
  const words = locale.startsWith("ko") ? ganttNavWords.ko : ganttNavWords.en;
  // (A Gantt whose time axis is gone — its timeline Column made a Text one — keeps the toolbar:
  //  the icon-only buttons' names are not the axis', only the period · scale text is.)
  const source = table
    ? (JSON.parse(
        String(table.props.catalogTimelineSource),
      ) as TimelineTableSource)
    : undefined;
  const axisText = source && ganttAxisText(source, locale);
  function project(node: ResolvedCatalogNode): ResolvedCatalogNode {
    const key = ganttNavPart(catalogPartSource(library, node.sourceId));
    if (key === "scale-popover") return node;
    let props = node.props;
    // (The period heading — a Calendar's `CalendarHeading` outside a Calendar: its text is the
    //  Gantt's period, not RAC's month.)
    if (axisText && key === "period")
      props = {
        ...props,
        children: axisText.period,
        catalogGanttPeriodLabel: true,
      };
    if (axisText && key === "scale")
      props = { ...props, defaultValue: axisText.scale };
    if (axisText && key === "scale-value")
      props = { ...props, children: words[axisText.scale] };
    const label = (["prev", "next", "plus", "minus"] as const).find(
      (control) => control === key,
    );
    if (!node.children.length && props === node.props && !label) return node;
    const children =
      source?.readOnly && node.props.catalogGanttNavigation
        ? node.children.filter(
            (child) =>
              ganttNavPart(catalogPartSource(library, child.sourceId)) !==
              "create",
          )
        : node.children;
    return {
      ...node,
      props,
      ...(label && !node.ariaLabel ? { ariaLabel: words[label] } : {}),
      children: children.map((child) => project(child)),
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
  library: CatalogLibrary,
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
      library,
      language,
    ),
  };
}
