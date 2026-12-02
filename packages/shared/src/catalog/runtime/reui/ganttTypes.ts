// Adapted from keenthemes/reui (067aa0d), MIT. See LICENSE.md.
interface GanttDateRange {
  start: Date;
  end: Date;
}

type GanttWeekday = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";

interface GanttRecurrenceRule {
  freq: "daily" | "weekly" | "monthly" | "yearly";
  interval?: number;
  count?: number;
  /** Inclusive, unlike the exclusive `end` of a range. */
  until?: Date;
  byWeekday?: Array<GanttWeekday | { day: GanttWeekday; ordinal: number }>;
  byMonthDay?: number[];
  byMonth?: number[];
  weekStart?: GanttWeekday;
  exDates?: Date[];
  rDates?: Date[];
}

interface GanttEvent<TData = unknown> {
  id: string;
  title: string;
  /** Plain instants, not ISO strings. `end` is exclusive and must be >= start. */
  start: Date;
  end: Date;
  allDay?: boolean;
  /** Structured rule or a raw "RRULE:..." line. */
  recurrence?: GanttRecurrenceRule | string;
  /** An edited single occurrence of that series; `originalStart` is the RECURRENCE-ID it replaces. */
  recurringEventId?: string;
  originalStart?: Date;
  /** Token or css color; flows to the --gantt-event-color css var. */
  color?: string;
  /** Vetoes only, ANDed with interactions.drag / .resize: readOnly blocks both, draggable/resizable one each. */
  readOnly?: boolean;
  draggable?: boolean;
  resizable?: boolean;
  /** Feeds the default getEventPriority; higher orders and packs first. */
  priority?: number;
  /** Completion 0-100, not 0-1. */
  progress?: number;
  /**
   * Planned (as-built baseline) window, drawn behind the bar so the actual
   * start/end read against it. Half-open like start/end; set both or
   * neither. Equal instants mark a planned milestone. A recurring series
   * has no single planned window, so events with `recurrence` render none.
   */
  baselineStart?: Date;
  baselineEnd?: Date;
  /** Explicit stacking override; wins over the computed z. */
  zIndex?: number;
  resourceId?: string;
  /**
   * Ids of the events this one waits on (finish-to-start). The view draws an
   * elbow arrow from each named event's end into this one's start; unknown
   * ids, recurring series, and endpoints on hidden rows are skipped.
   * Rendering only - the gantt never reschedules dependents; enforcement
   * stays consumer territory (canDropEvent/onEventUpdate).
   */
  dependencies?: string[];
  data?: TData;
}

interface GanttOccurrence<TData = unknown> {
  /** Stable per instance: `${event.id}::${startISO}`. */
  key: string;
  eventId: string;
  event: GanttEvent<TData>;
  start: Date;
  end: Date;
  allDay: boolean;
  isRecurring: boolean;
  recurrenceIndex?: number;
}

export type {
  GanttDateRange,
  GanttEvent,
  GanttOccurrence,
  GanttRecurrenceRule,
  GanttWeekday,
};
