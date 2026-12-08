import type { CatalogReader, LibraryTemplateId } from "../document/types";
import { ganttNavWords } from "../document/ganttNavLabels";
import {
  ganttAxisAnchor,
  ganttAxisWindow,
} from "../runtime/tableTimelineDates";
import { TABLE_TIMELINE_SCALES } from "../runtime/tableState";
import { resolveScheduleTimeZone } from "../../collections/scheduleSpan";
import {
  catalogTimelineSourceOf,
  type TimelineTableSource,
} from "./tableTimelineSource";
import type { ResolvedCatalogNode } from "./resolver";

export function ganttNavigationProps(language?: string) {
  return {
    catalogGanttNavigation: true,
    "aria-label": language?.startsWith("ko") ? "간트 탐색" : "Gantt navigation",
  };
}

/** An EventCalendar's header toolbar (사용자 지적 2026-12-08 — the Gantt toolbar's pattern). */
export function eventCalendarNavigationProps(language?: string) {
  return {
    catalogEventCalendarNavigation: true,
    "aria-label": language?.startsWith("ko")
      ? "달력 탐색"
      : "Calendar navigation",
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

/**
 * ADR-334 — the RAC `slot` a Gantt toolbar part is linked by (`slot` on the Gantt's Button ·
 * Heading · Select contexts): its template id no longer names it.
 */
export function ganttSlotOf(node: {
  readonly props: Readonly<Record<string, unknown>>;
}): string | undefined {
  const slot = node.props.slot;
  return typeof slot === "string" ? slot : undefined;
}

/**
 * ADR-334 — a Gantt's Table among its parts: the part whose `catalogTimelineSource` is set, on
 * the Table instance or on its collapsed template root (the part's first child). `part` = the
 * Gantt's child, `table` = the node holding the axis. Resolved nodes and DOM records alike.
 */
export function ganttAxisPart<T>(
  parts: readonly T[],
  propsOf: (node: T) => Readonly<Record<string, unknown>> | undefined,
  firstChildOf: (node: T) => T | undefined,
): { part: T; table: T } | undefined {
  const timed = (node: T | undefined): node is T =>
    node !== undefined &&
    typeof propsOf(node)?.catalogTimelineSource === "string";
  for (const part of parts) {
    if (timed(part)) return { part, table: part };
    const root = firstChildOf(part);
    if (timed(root)) return { part, table: root };
  }
  return undefined;
}

/** The `addTask` button's DialogTrigger (the toolbar's add-task part — 332's dialog opener). */
export function ganttAddTaskTrigger(
  children: readonly { readonly props: Readonly<Record<string, unknown>> }[],
): boolean {
  return children.some((child) => ganttSlotOf(child) === "addTask");
}

/**
 * The add-task trigger of a resolved node — by its resolved children, or (a re-resolve of the
 * trigger alone leaves them out — and a re-resolve of a part in its open dialog keeps only the
 * Modal on its path) by the children its source authors: a library template's, a project node's
 * (an owned · unlocked copy).
 */
export function ganttAddTaskNode(
  reader: CatalogReader,
  node: ResolvedCatalogNode,
): boolean {
  if (ganttAddTaskTrigger(node.children)) return true;
  // (Only a DialogTrigger can be it — every body's children are asked: no document reads for the rest.)
  if (node.definitionId !== "lib:definition:type-DialogTrigger") return false;
  const authored = (id: string) =>
    id.startsWith("lib:template:")
      ? reader.library.templates.get(id as LibraryTemplateId)
      : reader.getEntry(id);
  const source = authored(node.sourceId);
  if (!source || !("children" in source) || !("props" in source)) return false;
  return source.children.some((id) => {
    const child = authored(id);
    if (!child || !("props" in child)) return false;
    // (A document node's props are writes — `{ kind: "set", value }`; a template's are values.)
    const slot = child.props.slot as unknown;
    return (
      slot === "addTask" ||
      (typeof slot === "object" &&
        slot !== null &&
        (slot as { value?: unknown }).value === "addTask")
    );
  });
}

/**
 * The Gantt's data-dependent toolbar values, written on the parts its slots name before Canvas and
 * DOM consume the same tree (the DOM's Provider reads the same `ganttAxisText`).
 */
export function projectGanttNav(
  children: readonly ResolvedCatalogNode[],
  reader: CatalogReader,
  language?: string,
) {
  // (The Gantt's Table is an instance of its Table origin: the axis sits on the instance or on its
  //  collapsed template root.)
  const axis = ganttAxisPart(
    children,
    (node) => node.props,
    (node) => node.children[0],
  );
  const tablePart = axis?.part;
  const table = axis?.table;
  const locale = language || "en-US";
  const words = locale.startsWith("ko") ? ganttNavWords.ko : ganttNavWords.en;
  // (A Gantt whose time axis is gone — its timeline Column made a Text one — keeps the toolbar:
  //  the icon-only buttons' names are not the axis', only the period · scale text is.)
  const source = table && catalogTimelineSourceOf(table.props);
  const axisText = source && ganttAxisText(source, locale);
  const labels: Record<string, keyof typeof words> = {
    previous: "prev",
    next: "next",
    zoomIn: "plus",
    zoomOut: "minus",
  };
  function project(
    node: ResolvedCatalogNode,
    inScale = false,
  ): ResolvedCatalogNode {
    // (An overlay body is not the toolbar's: the scale list, the add-task dialog — its `title` is
    //  the dialog's, RAC Dialog's own Heading slot.)
    if (
      node.definitionId === "lib:definition:type-Popover" ||
      node.definitionId === "lib:definition:type-Modal"
    )
      return node;
    const slot = ganttSlotOf(node);
    let props = node.props;
    // (The period heading — a Calendar's `CalendarHeading` outside a Calendar: its text is the
    //  Gantt's period, not RAC's month.)
    if (axisText && slot === "title")
      props = {
        ...props,
        children: axisText.period,
        catalogGanttPeriodLabel: true,
      };
    // (The connected scale Select: the DOM's value is the Gantt's `SelectContext` — its own
    //  running value would win over it — `catalogGanttScale`; the Canvas draws this start value.)
    if (slot === "scale")
      props = {
        ...props,
        catalogGanttScale: true,
        ...(axisText ? { defaultValue: axisText.scale } : {}),
      };
    if (
      axisText &&
      inScale &&
      node.definitionId === "lib:definition:type-SelectValue"
    )
      props = { ...props, children: words[axisText.scale] };
    const label = slot ? labels[slot] : undefined;
    if (!node.children.length && props === node.props && !label) return node;
    return {
      ...node,
      props,
      ...(label && !node.ariaLabel ? { ariaLabel: words[label] } : {}),
      children: node.children
        .filter(shown)
        .map((child) => project(child, inScale || slot === "scale")),
    };
  }
  // (A part the Gantt's view leaves out: the add-task trigger of a read-only Gantt, the zoom
  //  buttons while 「zoomControl」 is hidden — gone in the Canvas and the DOM alike.)
  const zoomHidden = source?.hidden?.includes("zoomControl") === true;
  function shown(node: ResolvedCatalogNode) {
    const slot = ganttSlotOf(node);
    if (zoomHidden && (slot === "zoomIn" || slot === "zoomOut")) return false;
    return !(source?.readOnly && ganttAddTaskNode(reader, node));
  }
  // (Every part of the Gantt outside its Table — wherever its toolbar's parts sit.)
  return children
    .filter(shown)
    .map((child) => (child === tablePart ? child : project(child)));
}
