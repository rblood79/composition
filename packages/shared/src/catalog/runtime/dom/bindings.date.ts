// ADR-353 Phase 2 — DOM bindings of the `date` family (calendarmonth · calendarheader · calendarheading · calendargrid · calendarcell · calendarheadercell · datesegment · calendarmonthpicker · calendaryearpicker).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement, type ElementType } from "react";
import * as RAC from "react-aria-components";
import {
  catalogCalendarMonthPickerFormat,
  catalogCalendarVisibleYears,
} from "../calendarModel";
import {
  type CatalogCalendarPickerAria,
  CatalogCalendarPickerContext,
} from "../calendarPickerContext";
import {
  CatalogCalendarCell,
  CatalogCalendarHeaderCell,
  CatalogCalendarHeading,
  CatalogDateSegment,
} from "../domBinding.components";
import { CalendarMonthOffset } from "../domBinding.base";
import { CatalogCalendarGrid, type DomBinding } from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

export const BINDINGS_DATE: Readonly<Record<string, DomBinding>> = {
  // ADR-256 Phase 9 · S2 1.8.2 `Calendar.tsx` (2026-11-18): a calendar's parts — `header > div (one
  // heading group per shown month: Button[previous] + CalendarHeading + Button[next]) + div >
  // CalendarGrid (one per shown month) > CalendarCell`. A heading group · grid is one copy per shown
  // month (the resolver's — its `monthIndex`); its heading · grid show the month at that offset.
  calendarmonth: (node, style, children) =>
    createElement(
      CalendarMonthOffset.Provider,
      { key: node.id, value: node.monthIndex ?? 0 },
      createElement(
        "div",
        { "data-catalog-id": node.id, className: "month", style },
        ...children,
      ),
    ),
  calendarheader: (node, style, children) =>
    createElement(
      "header",
      { key: node.id, "data-catalog-id": node.id, style },
      ...children,
    ),
  calendarheading: (node, style) =>
    createElement(CatalogCalendarHeading, { key: node.id, node, style }),
  // (A grid repeated on its own in the grid row — S2's, 2026-11-18 — is its own month's copy.)
  calendargrid: (node, style, children) => {
    const grid = createElement(CatalogCalendarGrid, {
      key: node.id,
      node,
      style,
      parts: children,
    });
    return node.monthIndex === undefined
      ? grid
      : createElement(
          CalendarMonthOffset.Provider,
          { key: node.id, value: node.monthIndex },
          grid,
        );
  },
  calendarcell: (node, style, children) =>
    createElement(CatalogCalendarCell, {
      key: node.id,
      node,
      style,
      cellChildren: children,
    }),
  // The weekday cell · date segment templates (Decision 13): RAC draws them per day · segment.
  calendarheadercell: (node, style, children) =>
    createElement(CatalogCalendarHeaderCell, {
      key: node.id,
      node,
      style,
      cellChildren: children,
    }),
  datesegment: (node, style) =>
    createElement(CatalogDateSegment, { key: node.id, node, style }),
  // RAC's month · year pickers (no element): their render props reach their Select (its name,
  // value and move) and its ListBox (the items — `CatalogCalendarPickerContext`).
  calendarmonthpicker: (node, _style, children) =>
    createElement(RAC.CalendarMonthPicker as ElementType, {
      key: node.id,
      format: catalogCalendarMonthPickerFormat(node.props.format),
      children: (aria: CatalogCalendarPickerAria) =>
        createElement(
          CatalogCalendarPickerContext.Provider,
          { value: { ownerId: node.id, aria } },
          ...children,
        ),
    } satisfies Forwarded<"CalendarMonthPicker">),
  calendaryearpicker: (node, _style, children) =>
    createElement(RAC.CalendarYearPicker as ElementType, {
      key: node.id,
      visibleYears: catalogCalendarVisibleYears(node.props.visibleYears),
      children: (aria: CatalogCalendarPickerAria) =>
        createElement(
          CatalogCalendarPickerContext.Provider,
          { value: { ownerId: node.id, aria } },
          ...children,
        ),
    } satisfies Forwarded<"CalendarYearPicker">),
};
