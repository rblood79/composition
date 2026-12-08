/**
 * ADR-336 Phase 2 (F5) — the texts a schedule root's header shows on the Canvas: the period title
 * (`slot="title"`) and the unit Select's value text, derived when the record is read (`presence.ts`)
 * for the Gantt and the EventCalendar alike — one mechanism. The Gantt's come from its Table's time
 * axis (`catalogTimelineSource`), the calendar's from its root props and its header's view
 * controls. The run's heading is the roots' `title` slot (the DOM's HeadingContext).
 */
import { CATALOG_SCHEDULE_ROOT_TYPES } from "../document/sizePropagation";
import { ganttAxisPart, ganttAxisText } from "../resolution/ganttGroup";
import { catalogTimelineSourceOf } from "../resolution/tableTimelineSource";
import type { CatalogConsumerNode } from "./compositionRoot";
import { eventCalendarTitle } from "./eventCalendar";
import { eventCalendarSelectedView } from "./eventCalendarSource";
import type { CatalogRecordLookup, CatalogTypeOf } from "./presence";

/** The header's wrappers between a header part and its root. */
const HEADER_PASSES: ReadonlySet<string> = new Set([
  "frame",
  "Toolbar",
  "CalendarHeader",
  "CalendarMonth",
]);

/** The schedule root (Gantt · EventCalendar) a header part sits in, past the header's wrappers. */
export function scheduleHeaderOwnerOf(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): CatalogConsumerNode | undefined {
  let parent = get(node.parentId);
  while (parent && HEADER_PASSES.has(typeOf(parent)))
    parent = get(parent.parentId);
  return parent && CATALOG_SCHEDULE_ROOT_TYPES.has(typeOf(parent))
    ? parent
    : undefined;
}

/** A Gantt's time-axis text (its scale · title), from its Table among its parts. */
function ganttText(
  gantt: CatalogConsumerNode,
  get: CatalogRecordLookup,
  locale: string,
) {
  const parts = gantt.children
    .map((id) => get(id))
    .filter((part): part is CatalogConsumerNode => !!part);
  const axis = ganttAxisPart(
    parts,
    (part) => part.props,
    (part) => get(part.children[0] ?? ""),
  );
  const source = axis && catalogTimelineSourceOf(axis.table.props);
  return source && ganttAxisText(source, locale);
}

/** The root's period title (undefined: a Gantt without its time axis — the heading keeps its own). */
export function scheduleHeaderTitle(
  owner: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
  locale?: string,
): string | undefined {
  if (typeOf(owner) === "EventCalendar")
    return eventCalendarTitle(
      owner.props,
      eventCalendarSelectedView(owner, get, typeOf).view,
      locale,
    );
  return ganttText(owner, get, locale || "en-US")?.period;
}

/** The unit the header's Select shows — its item key (the Gantt's scale · the calendar's period). */
export function scheduleHeaderUnit(
  owner: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
  locale?: string,
): string | undefined {
  if (typeOf(owner) === "EventCalendar")
    return eventCalendarSelectedView(owner, get, typeOf).parts.period;
  return ganttText(owner, get, locale || "en-US")?.scale;
}

/** The Gantt a part of it sits in — its Table, the Table instance's template root. */
export function scheduleGanttOf(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): CatalogConsumerNode | undefined {
  for (let at = get(node.parentId), hops = 0; at && hops < 2; hops++) {
    if (typeOf(at) === "Gantt") return at;
    at = get(at.parentId);
  }
  return undefined;
}

/** The header records whose texts the root's values decide (its title · its Select's value). */
export function scheduleHeaderTextParts(
  owner: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): CatalogConsumerNode[] {
  const out: CatalogConsumerNode[] = [];
  const visit = (node: CatalogConsumerNode, inUnit: boolean) => {
    for (const id of node.children) {
      const child = get(id);
      if (!child) continue;
      const type = typeOf(child);
      if (
        (type === "CalendarHeading" || type === "Heading") &&
        child.props.slot === "title"
      )
        out.push(child);
      else if (inUnit && type === "SelectValue") out.push(child);
      else if (HEADER_PASSES.has(type)) visit(child, false);
      else if (
        type === "Select" &&
        (child.props.slot === "scale" || child.props.slot === "view")
      )
        visit(child, true);
      else if (inUnit && type === "Button") visit(child, true);
    }
  };
  visit(owner, false);
  return out;
}
