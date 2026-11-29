import type { InteractionConcept } from "./types";

/** ADR-323. The view follows the header's selection; the reference is a Gregorian calendar day. */
export interface ScheduleStateProps {
  calendarView?: string;
  referenceDate?: string;
  defaultDate?: string;
  onViewChange?: (view: string) => void;
  onPeriodChange?: (date: string, start: string, end: string) => void;
  onEventChange?: (key: string, start: string, end: string) => void;
  onSlotSelect?: (key: null, start: string, end: string) => void;
}
export const scheduleView = {
  id: "scheduleView",
  racDoc: "ADR-323 — calendar view",
  racType: "ScheduleStateProps",
  events: ["onViewChange", "onEventChange", "onSlotSelect"],
  args: {
    onViewChange: ["view"],
    onEventChange: ["key", "start", "end"],
    onSlotSelect: ["key", "start", "end"],
  },
  state: {
    prop: "calendarView",
    callback: "onViewChange",
    valueType: "string",
  },
  conditions: [],
  capabilities: {
    setCalendarView: {
      labelKey: "capabilities.setCalendarView",
      value: "!param",
      param: { kind: "text", labelKey: "capabilities.paramValue" },
    },
  },
} as const satisfies InteractionConcept;
export const schedulePeriod = {
  id: "schedulePeriod",
  racDoc: "ADR-323 — calendar reference date",
  racType: "ScheduleStateProps",
  events: ["onPeriodChange"],
  args: { onPeriodChange: ["date", "start", "end"] },
  state: {
    prop: "referenceDate",
    defaultProp: "defaultDate",
    callback: "onPeriodChange",
    valueType: "string",
  },
  conditions: [],
  capabilities: {
    goToDate: {
      labelKey: "capabilities.focusDate",
      value: "!param",
      param: { kind: "date", labelKey: "capabilities.paramDate" },
    },
    goToToday: { labelKey: "capabilities.goToToday", value: "!today" },
  },
} as const satisfies InteractionConcept;

export const scheduleTaskChange = {
  id: "scheduleTaskChange",
  racDoc: "ADR-323 Table timeline",
  racType: "ScheduleStateProps",
  events: ["onEventChange"],
  args: { onEventChange: ["key", "start", "end"] },
  conditions: [],
  capabilities: {},
} as const satisfies InteractionConcept;
