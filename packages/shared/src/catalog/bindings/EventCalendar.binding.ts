import type { PrimitiveBinding } from "../types";
import { ITEM_KEY_PROP_CONTRACT } from "../document/itemLinks";
import {
  DATE_CALENDAR_SYSTEM_PROP,
  DATE_LOCALE_PROP,
  FIRST_DAY_OF_WEEK_PROP,
} from "./dateLocaleProps";

export const eventCalendarBinding: PrimitiveBinding = {
  source: { kind: "internal", renderer: "eventcalendar" },
  props: {
    accepts: {
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
      defaultDate: { kind: "date", label: "Start date", section: "value" },
      timeZone: { kind: "string", label: "Time zone", section: "locale" },
      locale: DATE_LOCALE_PROP,
      calendarSystem: DATE_CALENDAR_SYSTEM_PROP,
      firstDayOfWeek: FIRST_DAY_OF_WEEK_PROP,
      dayStartHour: {
        kind: "number",
        label: "Day starts at",
        section: "appearance",
        default: 0,
        min: 0,
        max: 23,
      },
      dayEndHour: {
        kind: "number",
        label: "Day ends at",
        section: "appearance",
        default: 24,
        min: 1,
        max: 24,
      },
      slotDuration: {
        kind: "number",
        label: "Slot length (minutes)",
        section: "appearance",
        default: 30,
        min: 1,
        max: 1440,
      },
      snapDuration: {
        kind: "number",
        label: "Drag increment (minutes)",
        section: "behavior",
        min: 1,
        max: 1440,
        default: 15,
      },
      daysInView: {
        kind: "number",
        label: "Number of days",
        section: "appearance",
        default: 3,
        min: 1,
        max: 31,
      },
      showWeekends: {
        kind: "boolean",
        label: "Show weekends",
        section: "appearance",
        default: true,
      },
      showAgenda: {
        kind: "boolean",
        label: "Show agenda beside grid",
        section: "appearance",
        default: false,
      },
      isReadOnly: {
        kind: "boolean",
        label: "Read only",
        section: "state",
        default: false,
      },
      maxEventLines: {
        kind: "number",
        label: "Event lines per day",
        section: "appearance",
        min: 1,
        step: 1,
        default: 3,
      },
      size: {
        kind: "size",
        label: "Size",
        section: "appearance",
        default: "M",
      },
    },
    toRacProps: "default",
  },
};

export const eventCalendarViewBinding: PrimitiveBinding = {
  source: { kind: "internal", renderer: "eventcalendarview" },
  props: { accepts: {}, toRacProps: "default" },
};

export const eventCalendarEventBinding: PrimitiveBinding = {
  source: { kind: "internal", renderer: "eventcalendarevent" },
  props: {
    accepts: {
      id: ITEM_KEY_PROP_CONTRACT,
      label: { kind: "string", label: "Title", section: "content" },
      start: { kind: "string", label: "Start", section: "value" },
      end: { kind: "string", label: "End (exclusive)", section: "value" },
      resource: { kind: "string", label: "Resource", section: "content" },
      allDay: { kind: "boolean", label: "All day", section: "value" },
      color: { kind: "named-color", label: "Color", section: "appearance" },
    },
    toRacProps: "default",
  },
};
