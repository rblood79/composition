// ADR-353 Phase 2 — the `date` DOM family: 날짜 · 시간 필드와 달력.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import {
  INHERITED_ALL,
  INHERITED_EDITABLE,
  catalogProviderRow,
} from "../providerContexts";
import { BINDINGS_DATE } from "./bindings.date";
import { DELEGATED_DATE } from "./delegated.date";
import { CatalogCalendarError } from "../calendarError.components";
import {
  CalendarCell,
  CalendarContext,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
} from "react-aria-components/Calendar";
import {
  DateField,
  DateFieldContext,
  DateInput,
  DateSegment,
} from "react-aria-components/DateField";
import { DatePickerContext } from "react-aria-components/DatePicker";
import { DateRangePickerContext } from "react-aria-components/DateRangePicker";
import { RangeCalendarContext } from "react-aria-components/RangeCalendar";
import { TimeField, TimeFieldContext } from "react-aria-components/TimeField";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "date",
  delegated: DELEGATED_DATE,
  bindings: BINDINGS_DATE,
  rac: {
    DateField,
    TimeField,
  },
  slotContexts: {
    DateField: DateFieldContext,
    Calendar: CalendarContext,
    DatePicker: DatePickerContext,
    DateRangePicker: DateRangePickerContext,
    TimeField: TimeFieldContext,
    RangeCalendar: RangeCalendarContext,
  },
  providerRows: [
    catalogProviderRow("DateField", DateFieldContext, INHERITED_ALL),
    catalogProviderRow("TimeField", TimeFieldContext, INHERITED_ALL),
    catalogProviderRow("DatePicker", DatePickerContext, INHERITED_ALL),
    catalogProviderRow(
      "DateRangePicker",
      DateRangePickerContext,
      INHERITED_ALL,
    ),
    catalogProviderRow("Calendar", CalendarContext, INHERITED_EDITABLE),
    catalogProviderRow(
      "RangeCalendar",
      RangeCalendarContext,
      INHERITED_EDITABLE,
    ),
  ],
  parts: {
    CatalogCalendarError,
    RacCalendarCell: CalendarCell,
    RacCalendarGrid: CalendarGrid,
    RacCalendarGridBody: CalendarGridBody,
    RacCalendarGridHeader: CalendarGridHeader,
    RacDateInput: DateInput,
    RacDateSegment: DateSegment,
  },
};
