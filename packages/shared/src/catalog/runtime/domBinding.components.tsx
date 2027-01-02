import {
  createElement,
  useContext,
  type CSSProperties,
  type ElementType,
  type ReactElement,
} from "react";

import * as RAC from "react-aria-components";

import { type CatalogConsumerNode } from "./compositionRoot";

import { catalogStateChildren } from "./stateFrames";

import {
  CalendarCellDate,
  CalendarMonthOffset,
  CalendarWeekday,
  DateSegmentPart,
} from "./domBinding.base";
import type { Forwarded } from "./forwarded";

/** RAC `CalendarHeading` at its month block's offset (RAC writes the month · the day range). */
export function CatalogCalendarHeading({
  node,
  style,
}: {
  node: CatalogConsumerNode;
  style: CSSProperties;
}): ReactElement {
  const offset = useContext(CalendarMonthOffset);
  // Outside a Calendar there is no RAC calendar state (a Gantt's period heading — `scheduleHeaderTitle`
  // gives its text; none while the Gantt has no timeline column): the element RAC's
  // `CalendarHeading` renders — its `Heading` with the same class (RAC Calendar's level, 2). RAC's
  // own reads the state and throws without one.
  const calendar = useContext(RAC.CalendarStateContext);
  const range = useContext(RAC.RangeCalendarStateContext);
  // (ADR-334 — a Gantt's period heading takes the Gantt's `title` slot: its live period. Its own
  //  text — the resolver's, the Canvas' — would win over the context, so it is the fallback.)
  const slots = (
    useContext(RAC.HeadingContext) as {
      slots?: Record<string, { children?: unknown }>;
    } | null
  )?.slots;
  // (An EventCalendar's period heading — `slot="title"`, 2026-12-08 — takes the calendar's the same way.)
  const period =
    node.props.slot === "title" ? slots?.title?.children : undefined;
  if (!calendar && !range)
    return createElement(
      RAC.Heading,
      {
        "data-catalog-id": node.id,
        className: "react-aria-CalendarHeading",
        level: 2,
        style,
      } satisfies Forwarded<"Heading"> as RAC.HeadingProps,
      typeof period === "string"
        ? period
        : // (Before the root's slot gives its live period — its lazy controller — the start
          //  period the record derives, as the Canvas draws: ADR-336 F5.)
          typeof node.derivedProps?.children === "string"
          ? node.derivedProps.children
          : typeof node.props.children === "string"
            ? node.props.children
            : "",
    );
  return createElement(RAC.CalendarHeading, {
    "data-catalog-id": node.id,
    ...(offset ? { offset: { months: offset } } : {}),
    style,
  } satisfies Forwarded<"CalendarHeading"> as RAC.CalendarHeadingProps);
}

/** RAC `CalendarHeaderCell` for the weekday its grid draws it for (RAC's day name, or its children). */
export function CatalogCalendarHeaderCell({
  node,
  style,
  cellChildren,
}: {
  node: CatalogConsumerNode;
  style: CSSProperties;
  cellChildren: ReactElement[];
}): ReactElement | null {
  const day = useContext(CalendarWeekday);
  if (day === null) return null;
  return createElement(
    RAC.CalendarHeaderCell as ElementType,
    {
      "data-catalog-id": node.id,
      style,
    } satisfies Forwarded<"CalendarHeaderCell">,
    ...(cellChildren.length ? cellChildren : [day]),
  );
}

/** RAC `DateSegment` for the segment its DateInput draws it for. */
export function CatalogDateSegment({
  node,
  style,
}: {
  node: CatalogConsumerNode;
  style: CSSProperties;
}): ReactElement | null {
  const segment = useContext(DateSegmentPart);
  if (!segment) return null;
  return createElement(RAC.DateSegment as ElementType, {
    "data-catalog-id": node.id,
    segment,
    style,
  } satisfies Forwarded<"DateSegment">);
}

/** RAC `CalendarCell` for the date its grid draws it for; its children (if any) in RAC's frame. */
export function CatalogCalendarCell({
  node,
  style,
  cellChildren,
}: {
  node: CatalogConsumerNode;
  style: CSSProperties;
  cellChildren: ReactElement[];
}): ReactElement | null {
  const date = useContext(CalendarCellDate);
  // (Outside a grid's date — a cell drawn on its own — RAC has no date to show.)
  if (!date) return null;
  return createElement(RAC.CalendarCell, {
    "data-catalog-id": node.id,
    date,
    style,
    ...(cellChildren.length
      ? { children: catalogStateChildren(node.id, () => cellChildren) }
      : {}),
  } satisfies Forwarded<"CalendarCell"> as RAC.CalendarCellProps);
}

/**
 * RAC `Autocomplete` with the reference's filter (`useFilter({sensitivity: "base"}).contains`); a
 * server-filtered one (its list's endpoint reads `{{ filterText }}`) has none — the reference's
 * async example: the list shows what the server gave for the text.
 */
export function CatalogAutocomplete({
  serverFiltered,
  commandFilter,
  commandKeywords,
  ...props
}: Omit<RAC.AutocompleteProps<unknown>, "filter"> & {
  serverFiltered?: boolean;
  commandFilter?: unknown;
  commandKeywords?: ReadonlyMap<string, readonly string[]>;
}): ReactElement {
  const { contains, startsWith } = RAC.useFilter({ sensitivity: "base" });
  const filter: RAC.AutocompleteProps<unknown>["filter"] = (
    text,
    query,
    node,
  ) => {
    const terms = [text, ...(commandKeywords?.get(String(node.key)) ?? [])];
    if (commandFilter === "startsWith")
      return terms.some((term) => startsWith(term, query));
    if (commandFilter !== "fuzzy")
      return terms.some((term) => contains(term, query));
    const letters = [...normalizeCommandText(query)];
    return terms.some((term) => {
      let index = 0;
      for (const letter of normalizeCommandText(term))
        if (letter === letters[index]) index++;
      return index === letters.length;
    });
  };
  return createElement(
    RAC.Autocomplete,
    serverFiltered || commandFilter === "none"
      ? props
      : { ...props, filter: commandFilter ? filter : contains },
  );
}

function normalizeCommandText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLocaleLowerCase();
}
