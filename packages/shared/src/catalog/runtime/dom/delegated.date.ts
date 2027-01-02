// ADR-353 Phase 2 — delegated DOM bindings of the `date` family (datepicker · daterangepicker · datefield · timefield · calendar · rangecalendar).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { scheduleWeekDay } from "../schedulePeriod";
import { catalogUnavailableDateTest } from "../unavailableDates";
import { catalogCalendarCellSize } from "../../resolvers/resolveCatalogRuleCanvasBox";
import { getLocalTimeZone, today } from "@internationalized/date";
import {
  createElement,
  type ElementType,
  type ReactElement,
  useContext,
} from "react";
import { Calendar as RacCalendar } from "react-aria-components/Calendar";
import { DateField as AriaDateField } from "react-aria-components/DateField";
import {
  DatePicker as AriaDatePicker,
  DatePickerStateContext,
} from "react-aria-components/DatePicker";
import {
  DateRangePicker as AriaDateRangePicker,
  DateRangePickerStateContext,
} from "react-aria-components/DateRangePicker";
import { RangeCalendar as RacRangeCalendar } from "react-aria-components/RangeCalendar";
import {
  TimeField as AriaTimeField,
  TimeFieldContext,
} from "react-aria-components/TimeField";
import {
  catalogCalendarFirstDate,
  catalogCalendarOverride,
  catalogCalendarValue,
  catalogDateRange,
  catalogDateStartValue,
  catalogDateValue,
  catalogTimeValue,
} from "../dateValueRead";
import { catalogCalendarDurationFits } from "../../document/valueType";
import { type CatalogConsumerNode } from "../compositionRoot";
import { FOCUSED_VALUE, VALUE } from "../runtimeStateProps";
import {
  catalogPickerTimeFieldOf,
  catalogPickerTimeGranularity,
} from "../presence";
import {
  bool,
  catalogTypeName,
  type DelegatedDomInput,
  marker,
  renderAll,
  str,
} from "../delegatedDom.base";
import {
  catalogCalendarPicker,
  controlled,
  hiddenRacProps,
  num,
  openState,
  opt,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import { nodeTreeField, withI18n } from "./delegated.shared.withI18n";
import type { Forwarded } from "../forwarded";

/** A TimeField node's picker and place in a DatePicker's · DateRangePicker's Popover Dialog. */
function pickerTimeFieldOf(input: DelegatedDomInput) {
  return catalogPickerTimeFieldOf(
    input.node,
    (id) => input.root.domInputs.get(id),
    (record) => catalogTypeName(input.root, record),
  );
}

/**
 * S2 `DatePicker` · `DateRangePicker` (2026-11-18): their Popover's TimeField shows and sets the
 * picker's time — `state.timeValue` · `setTimeValue` (a range: `timeRange.start|end` ·
 * `setTime('start'|'end')`), through RAC's `TimeFieldContext` (the element carries no value of its
 * own there).
 */
function PickerTimeFieldValue({
  end,
  children,
}: {
  end: boolean;
  children: ReactElement;
}): ReactElement {
  const single = useContext(DatePickerStateContext);
  const range = useContext(DateRangePickerStateContext);
  const value = single
    ? single.timeValue
    : ((end ? range?.timeRange?.end : range?.timeRange?.start) ?? null);
  return createElement(
    TimeFieldContext.Provider,
    {
      value: {
        value: value ?? null,
        onChange: (next: unknown) => {
          if (single) single.setTimeValue(next as never);
          else range?.setTime(end ? "end" : "start", next as never);
        },
      },
    },
    children,
  );
}

/** The TimeField binding, a picker's time field bound to the picker's time (`PickerTimeFieldValue`). */
function pickerTimeField(binding: DelegatedDomBinding): DelegatedDomBinding {
  return {
    ...binding,
    render: (input) => {
      const element = binding.render(input);
      const at = pickerTimeFieldOf(input);
      return at && element
        ? createElement(PickerTimeFieldValue, {
            key: input.node.id,
            end: at.index === 1,
            children: element as ReactElement,
          })
        : element;
    },
  };
}

/** A whole count ≥ 1 (RAC `weeksInMonth`), else unset. */
const wholeCount = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 1
    ? value
    : undefined;

/** S2 `firstDayOfWeek` — one of RAC's day names, else unset (the locale's own first day). */
const firstDayOfWeek = scheduleWeekDay;

/**
 * A placeholder date the document wrote as text (`2030-03-15`), at the field's granularity: RAC
 * throws on a date-only value at a time granularity, so a time field's placeholder is that day at
 * midnight (ADR-309 — `catalogDateValue`, the same fit as the value's).
 */
const placeholderDate = (value: unknown, granularity: unknown) =>
  catalogDateValue(value, granularity);

/** A date prop the document wrote as text (`2026-10-08`), parsed for RAC (ADR-309 — one reader). */
const dateValue = (value: unknown, granularity?: unknown) =>
  catalogDateValue(value, granularity);

/** ADR-280 — a RAC date · time value as the record's runtime `value` (its ISO text). */
const dateToOverride = (next: unknown) => (next == null ? null : String(next));

/** A date range as RAC takes it (`{ start, end }` of dates), else none (`null`). */
const dateRangeValue = (value: unknown, granularity?: unknown) =>
  catalogDateRange(value, granularity);

const dateRangeToOverride = (next: unknown) => {
  if (!next || typeof next !== "object") return null;
  const { start, end } = next as { start?: unknown; end?: unknown };
  return start && end ? { start: String(start), end: String(end) } : null;
};

const GRANULARITIES = ["day", "hour", "minute", "second"] as const;

const isGranularity = (
  value: unknown,
): value is (typeof GRANULARITIES)[number] =>
  (GRANULARITIES as readonly string[]).includes(String(value));

/** A DatePicker's · DateRangePicker's own RAC props (the parts take theirs from its context). */
const datePickerProps = (props: CatalogConsumerNode["props"]) => ({
  granularity: isGranularity(props.granularity) ? props.granularity : "day",
  minValue: dateValue(props.minValue),
  maxValue: dateValue(props.maxValue),
  hideTimeZone: props.hideTimeZone === true,
  shouldForceLeadingZeros: props.shouldForceLeadingZeros !== false,
  shouldCloseOnSelect: props.shouldCloseOnSelect !== false,
  pageBehavior:
    props.pageBehavior === "single" ? ("single" as const) : undefined,
  // (RAC hands it to the picker's calendar — `calendarProps`.)
  firstDayOfWeek: firstDayOfWeek(props.firstDayOfWeek),
  // S2 `isDateUnavailable` from data (S2 체크리스트 부록 D.3 2단계): its calendar's too.
  isDateUnavailable: catalogUnavailableDateTest(props),
  // No value of its own: the date its calendar opens on (as DateField's).
  placeholderValue: placeholderDate(props.placeholderValue, props.granularity),
  validationBehavior: props.validationBehavior || undefined,
});

/**
 * A time prop the document wrote as text, parsed for RAC (ADR-309 — one reader): a time
 * (`10:30`), or the time of a date and time (RAC's `TimeValue` takes it as it is — the old
 * `HH:MM` split read `2026-11-12T10:30` as hour 2026).
 */
const timeValue = (value: unknown) => catalogTimeValue(value);

/**
 * A Calendar's · RangeCalendar's RAC element. In a DatePicker · DateRangePicker
 * (`catalogCalendarPicker` — ADR-256 Phase 6e) RAC's calendar context gives its value, bounds,
 * state, focus, paging and first day: the node's own values stay unset so they do not override it
 * (a calendar has no size — the picker's size is its field's). Its `visibleDuration` ·
 * `weeksInMonth` stay the node's (ADR-256 Phase 9 — the context carries neither, `useDatePicker` `calendarProps`).
 */
/**
 * RAC Calendar.md "Focused value" — in a running Preview the calendar's focused date (the month it
 * shows) is the record's runtime `focusedValue`: a rule's `focusDate` writes it, the user's
 * navigation (`onFocusChange`) too. Controlled from the first render (ADR-280 Decision 4) — it
 * starts where RAC would: the authored focused date, the value, else today.
 */
function focusedDateProps(
  input: DelegatedDomInput,
  value: unknown,
): Record<string, unknown> {
  if (!input.setRuntimeProps) return {};
  const props = input.node.props;
  return controlled(
    input,
    FOCUSED_VALUE,
    dateValue(props.focusedValue) ??
      dateValue(props.defaultFocusedValue) ??
      dateValue(value) ??
      today(getLocalTimeZone()),
    dateToOverride,
  );
}

function calendarElement(
  input: DelegatedDomInput,
  Component: ElementType,
  name: string,
  extra: Record<string, unknown>,
): ReactElement {
  const props = input.node.props;
  const picker = catalogCalendarPicker(input.root, input.node);
  const own = <T>(value: T) => (picker ? undefined : value);
  const element = createElement(
    Component,
    {
      ...marker(input),
      ...hiddenRacProps(input),
      // ADR-345: the day cell's side from the CalendarGrid rule (the Canvas reads the same) — the grid, its
      //   weekday row and the nav Buttons size by it.
      style: {
        "--calendar-cell": `${catalogCalendarCellSize(7) ?? 30}px`,
        ...input.style,
      },
      "data-variant": str(props.variant || "default"),
      // (No `data-size` — the calendar has no size, 2026-10-13: its month follows its width.)
      "aria-label":
        typeof props["aria-label"] === "string"
          ? props["aria-label"]
          : own(name),
      isDisabled: own(bool(props.isDisabled)),
      isReadOnly: own(bool(props.isReadOnly)),
      isInvalid: own(bool(props.isInvalid)),
      pageBehavior: own(props.pageBehavior === "single" ? "single" : "visible"),
      firstDayOfWeek: own(firstDayOfWeek(props.firstDayOfWeek)),
      minValue: own(dateValue(props.minValue)),
      maxValue: own(dateValue(props.maxValue)),
      // S2 `isDateUnavailable` from data (S2 체크리스트 부록 D.3 2단계) — a picker's comes from it.
      isDateUnavailable: own(catalogUnavailableDateTest(props)),
      defaultFocusedValue: own(dateValue(props.defaultFocusedValue)),
      autoFocus: own(bool(props.autoFocus)),
      // (S2 · RAC `selectionAlignment` — the Canvas model aligns the same.)
      selectionAlignment: str(props.selectionAlignment) || undefined,
      visibleDuration: catalogCalendarDurationFits(props.visibleDuration)
        ? props.visibleDuration
        : undefined,
      weeksInMonth: wholeCount(props.weeksInMonth),
      ...extra,
      // (Unchecked: `style` carries a CSS variable; `selectionAlignment` is the document's text.)
    } satisfies Forwarded<"Calendar", "style" | "selectionAlignment">,
    ...renderAll(input),
  );
  return withI18n(element, props.locale, props.calendarSystem);
}

export const DELEGATED_DATE: Record<string, DelegatedDomBinding> = {
  // ADR-256 Phase 6e: the reference's tree — `DatePicker > Label + Group(DateInput + Button) +
  // Text[description] + FieldError + Popover > Calendar` (a DateRangePicker's pair of DateInputs and
  // RangeCalendar), each part in RAC's picker context (its Popover takes the Group as trigger and its
  // place — `PopoverContext`; its calendar the value · `pageBehavior` — `CalendarContext`).
  datepicker: nodeTreeField(
    AriaDatePicker,
    "DatePicker",
    (props) =>
      ({
        ...datePickerProps(props),
        // (ADR-309 Decision 1 — the start value: `value`, else `defaultValue`, at the granularity.)
        defaultValue:
          dateValue(catalogDateStartValue(props), props.granularity) ?? null,
        hourCycle: num(props.hourCycle),
        "aria-label": str(props.label).trim() ? undefined : "Date Picker",
        // (Unchecked: a number not narrowed to 12 | 24, and the document's value reaches RAC as it is.)
      }) satisfies Forwarded<"DatePicker", "hourCycle" | "validationBehavior">,
    (props) => [props.locale, props.calendarSystem],
    undefined,
    dateToOverride,
    openState,
  ),
  daterangepicker: nodeTreeField(
    AriaDateRangePicker,
    "DateRangePicker",
    (props) =>
      ({
        ...datePickerProps(props),
        defaultValue: dateRangeValue(
          catalogDateStartValue(props),
          props.granularity,
        ),
        hourCycle: num(props.hourCycle),
        allowsNonContiguousRanges: bool(props.allowsNonContiguousRanges),
        startName: opt(props.startName),
        endName: opt(props.endName),
        "aria-label": str(props.label).trim() ? undefined : "Date Range",
        // (Unchecked: a number not narrowed to 12 | 24, and the document's value reaches RAC as it is.)
      }) satisfies Forwarded<
        "DateRangePicker",
        "hourCycle" | "validationBehavior"
      >,
    (props) => [props.locale, props.calendarSystem],
    undefined,
    dateRangeToOverride,
    openState,
  ),
  datefield: nodeTreeField(
    AriaDateField,
    "DateField",
    (props) =>
      ({
        defaultValue:
          dateValue(catalogDateStartValue(props), props.granularity) ?? null,
        hideTimeZone: props.hideTimeZone === true,
        shouldForceLeadingZeros: props.shouldForceLeadingZeros !== false,
        minValue: dateValue(props.minValue),
        maxValue: dateValue(props.maxValue),
        // S2 `isDateUnavailable` from data — an unavailable date typed in is invalid (RAC).
        isDateUnavailable: catalogUnavailableDateTest(props),
        // No value of its own: the empty segments (RAC · RSP — the Canvas draws the same).
        placeholderValue: placeholderDate(
          props.placeholderValue,
          props.granularity,
        ),
        granularity: isGranularity(props.granularity)
          ? props.granularity
          : "day",
        hourCycle: num(props.hourCycle),
        // (Unchecked: a number, not narrowed to 12 | 24 — the document's value reaches RAC as it is.)
      }) satisfies Forwarded<"DateField", "hourCycle">,
    (props) => [props.locale, props.calendarSystem],
    undefined,
    dateToOverride,
  ),
  timefield: pickerTimeField(
    nodeTreeField(
      AriaTimeField,
      "TimeField",
      (props, input) => {
        // (A picker's time field — S2 `CalendarPopover`'s TimeField, 2026-11-18: the picker's time
        //  granularity, hour cycle, time zone and time bounds; its value the picker's state's —
        //  `PickerTimeFieldValue`.)
        const picker = input && pickerTimeFieldOf(input)?.picker;
        if (picker) {
          const own = picker.props;
          const timeBound = (value: unknown) =>
            typeof value === "string" && value.includes("T")
              ? timeValue(value)
              : undefined;
          return {
            hourCycle: num(own.hourCycle),
            placeholderValue: timeBound(own.placeholderValue),
            minValue: timeBound(own.minValue),
            maxValue: timeBound(own.maxValue),
            hideTimeZone: own.hideTimeZone === true,
            shouldForceLeadingZeros: own.shouldForceLeadingZeros !== false,
            granularity: catalogPickerTimeGranularity(picker) ?? "minute",
            // (Unchecked: the picker's `hourCycle`, a number not narrowed to 12 | 24.)
          } satisfies Forwarded<"TimeField", "hourCycle">;
        }
        return {
          defaultValue: timeValue(catalogDateStartValue(props)) ?? null,
          hourCycle: num(props.hourCycle) ?? 24,
          placeholderValue: timeValue(props.placeholderValue),
          minValue: timeValue(props.minValue),
          maxValue: timeValue(props.maxValue),
          hideTimeZone: props.hideTimeZone === true,
          shouldForceLeadingZeros: props.shouldForceLeadingZeros !== false,
          granularity:
            isGranularity(props.granularity) && props.granularity !== "day"
              ? props.granularity
              : "minute",
          // (Unchecked: a number not narrowed to 12 | 24.)
        } satisfies Forwarded<"TimeField", "hourCycle">;
      },
      (props) => [props.locale],
      undefined,
      dateToOverride,
    ),
  ),
  // ADR-256 Phase 9: RAC Calendar · RangeCalendar drawing their node tree — the reference
  // starter's `div.months > div.month (repeated) > header (Button[previous] + CalendarHeading +
  // Button[next]) + CalendarGrid > CalendarCell` (each part its own binding in RAC's calendar
  // context), then the error text RAC names (`Text slot="errorMessage"`).
  calendar: {
    render: (input) => {
      const props = input.node.props;
      return calendarElement(input, RacCalendar, "Calendar", {
        selectionMode: catalogCalendarPicker(input.root, input.node)
          ? undefined
          : props.selectionMode === "multiple"
            ? "multiple"
            : "single",
        // (A running Preview: controlled from the record's runtime `value` — ADR-280; a picker's
        // calendar takes the picker's value from RAC's context.)
        ...(catalogCalendarPicker(input.root, input.node)
          ? {}
          : {
              // (ADR-309 Decision 1 — the start value in the selection mode: a date, or the dates
              //  of `multiple`, read and written as lists; RAC focuses the first.)
              ...controlled(
                input,
                VALUE,
                catalogCalendarValue(
                  catalogDateStartValue(props),
                  props.selectionMode,
                ),
                (next) => catalogCalendarOverride(next, props.selectionMode),
              ),
              ...focusedDateProps(
                input,
                catalogCalendarFirstDate(catalogDateStartValue(props)),
              ),
            }),
      });
    },
  },
  rangecalendar: {
    render: (input) =>
      calendarElement(input, RacRangeCalendar, "Range Calendar", {
        // (In a DateRangePicker RAC's context gives the picker's — a `false` here would override
        // it: RAC merges a defined own value over the context's.)
        allowsNonContiguousRanges: catalogCalendarPicker(input.root, input.node)
          ? undefined
          : bool(input.node.props.allowsNonContiguousRanges),
        ...(catalogCalendarPicker(input.root, input.node)
          ? {}
          : {
              ...controlled(
                input,
                VALUE,
                dateRangeValue(catalogDateStartValue(input.node.props)),
                dateRangeToOverride,
              ),
              ...focusedDateProps(
                input,
                dateRangeValue(catalogDateStartValue(input.node.props))?.start,
              ),
            }),
      }),
  },
};
