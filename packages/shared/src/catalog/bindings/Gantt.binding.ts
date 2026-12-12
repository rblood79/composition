import type { PrimitiveBinding } from "../types";
import { FIRST_DAY_OF_WEEK_PROP, TIME_ZONE_PROP } from "./dateLocaleProps";
import { UNAVAILABLE_DATES_PROP } from "./unavailableDatesProp";
import {
  GANTT_BAR_LABELS,
  GANTT_FEATURES,
  GANTT_TIMELINE_LINES,
  TABLE_TIMELINE_SCALES,
} from "../runtime/tableState";

/** 옵션 라벨은 i18n 키 (`properties.ganttOption.<group>.<value>`) — 패널이 번역한다. */
const options = (group: string, values: readonly string[]) =>
  values.map((value) => ({
    value,
    label: `properties.ganttOption.${group}.${value}`,
  }));

/**
 * ADR-334 — the Gantt root: every Gantt-wide prop (사용자 결정 2 「속성은 모두 루트」). The start
 * values are RAC's `default*` (사용자 결정 4); the run-time view lives in the Gantt's state. The
 * data source is shown here and stored on the Gantt's Table (사용자 결정 1).
 */
export const ganttBinding: PrimitiveBinding = {
  source: { kind: "internal", renderer: "gantt" },
  props: {
    accepts: {
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
      defaultScale: {
        kind: "enum",
        label: "Time scale",
        section: "timeline",
        default: "week",
        options: options("scale", TABLE_TIMELINE_SCALES),
      },
      defaultDate: { kind: "date", label: "Start date", section: "timeline" },
      defaultZoom: {
        kind: "number",
        label: "Initial zoom",
        section: "timeline",
        default: 1,
        min: 0.5,
        max: 3,
        step: 0.25,
      },
      timeZone: TIME_ZONE_PROP,
      // (ADR-336 사용자 결정 2 — the EventCalendar's field: the week the scale · title · axis use.)
      firstDayOfWeek: FIRST_DAY_OF_WEEK_PROP,
      showWeekends: {
        kind: "boolean",
        label: "Shade weekends",
        section: "timeline",
        default: true,
      },
      showToday: {
        kind: "boolean",
        label: "Today marker",
        section: "timeline",
        default: true,
      },
      isReadOnly: {
        kind: "boolean",
        label: "Read Only",
        section: "schedule",
        default: false,
      },
      scheduleMode: {
        kind: "enum",
        label: "Schedules per resource",
        section: "schedule",
        default: "multiple",
        options: [
          { value: "single", label: "Single" },
          { value: "multiple", label: "Multiple" },
        ],
      },
      overlapPolicy: {
        kind: "enum",
        label: "Overlapping schedules",
        section: "schedule",
        default: "allow",
        options: options("overlap", ["allow", "clamp", "reject"]),
      },
      workingDayMoves: {
        kind: "boolean",
        label: "Keep working-day duration when moving",
        section: "schedule",
      },
      // (The Calendar's 「Unavailable dates」 value and field — weekdays · days · periods; 2026-12-05
      //  user 「calendar 의 value section과 중복 … 공통화」. Replaces the two text fields.)
      // (The same field as a Calendar's — its label too, 사용자 2026-12-06 「label 통일」.)
      nonWorkingDays: { ...UNAVAILABLE_DATES_PROP, section: "schedule" },
      snapUnits: {
        kind: "number",
        label: "Drag increment (15 min in Day, days otherwise)",
        section: "schedule",
        default: 1,
        min: 1,
      },
      barLabel: {
        kind: "enum",
        label: "Bar label",
        section: "appearance",
        default: "auto",
        options: options("barLabel", GANTT_BAR_LABELS),
      },
      timelineLines: {
        kind: "enum",
        label: "Grid lines",
        section: "appearance",
        default: "vertical",
        options: options("lines", GANTT_TIMELINE_LINES),
      },
      // (One field for the 16 feature switches — 사용자 결정 4 「묶음 칸 하나」.)
      hiddenFeatures: {
        kind: "string-array",
        label: "Hidden features",
        section: "behavior",
        options: options("feature", GANTT_FEATURES),
      },
      defaultTreeWidth: {
        kind: "number",
        label: "List width",
        section: "appearance",
        min: 120,
      },
      // (2026-12-06, 사용자 「Gantt 에도 Line | Pill」 — the list · time axis boundary's handle, the
      //  Resizable Group's 「Handle: Line | Pill」: the whole boundary resizes the list (RAC's
      //  `ColumnResizer` down the Table — `rule/gantt.ts`), a pill marks its middle. Labels = i18n keys.)
      handleVariant: {
        kind: "enum",
        label: "Handle style",
        section: "appearance",
        default: "line",
        options: [
          { value: "line", label: "Line handle" },
          { value: "pill", label: "Pill" },
        ],
      },
      size: {
        kind: "size",
        label: "Size",
        section: "appearance",
        default: "M",
      },
      density: {
        kind: "enum",
        label: "Density",
        section: "appearance",
        default: "regular",
        options: [
          { value: "compact", label: "Compact" },
          { value: "regular", label: "Regular" },
          { value: "spacious", label: "Spacious" },
        ],
      },
    },
    toRacProps: "default",
  },
};
