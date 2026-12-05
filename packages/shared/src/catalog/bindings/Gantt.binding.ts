import type { PrimitiveBinding } from "../types";
import {
  GANTT_BAR_LABELS,
  GANTT_FEATURES,
  GANTT_TIMELINE_LINES,
  TABLE_TIMELINE_SCALES,
} from "../runtime/tableState";

const options = (values: readonly string[]) =>
  values.map((value) => ({ value, label: value }));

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
        section: "appearance",
        default: "week",
        options: options(TABLE_TIMELINE_SCALES),
      },
      defaultDate: { kind: "date", label: "Start date", section: "value" },
      defaultZoom: {
        kind: "number",
        label: "Initial zoom",
        section: "appearance",
        default: 1,
        min: 0.5,
        max: 3,
        step: 0.25,
      },
      timeZone: { kind: "string", label: "Time zone", section: "locale" },
      showWeekends: {
        kind: "boolean",
        label: "Shade weekends",
        section: "appearance",
        default: true,
      },
      showToday: {
        kind: "boolean",
        label: "Show today",
        section: "appearance",
        default: true,
      },
      isReadOnly: {
        kind: "boolean",
        label: "Read only",
        section: "state",
        default: false,
      },
      scheduleMode: {
        kind: "enum",
        label: "Schedules per resource",
        section: "behavior",
        default: "multiple",
        options: [
          { value: "single", label: "Single" },
          { value: "multiple", label: "Multiple" },
        ],
      },
      overlapPolicy: {
        kind: "enum",
        label: "Overlapping schedules",
        section: "behavior",
        default: "allow",
        options: options(["allow", "clamp", "reject"]),
      },
      workingDayMoves: {
        kind: "boolean",
        label: "Keep working-day duration when moving",
        section: "behavior",
      },
      nonWorkingDays: {
        kind: "string",
        label: "Non-working weekdays (0=Sun, 6=Sat)",
        section: "value",
      },
      holidays: {
        kind: "string",
        label: "Holidays (YYYY-MM-DD, comma separated)",
        section: "value",
      },
      snapUnits: {
        kind: "number",
        label: "Drag increment (15 min in Day, days otherwise)",
        section: "value",
        default: 1,
        min: 1,
      },
      barLabel: {
        kind: "enum",
        label: "Bar label",
        section: "appearance",
        default: "auto",
        options: options(GANTT_BAR_LABELS),
      },
      timelineLines: {
        kind: "enum",
        label: "Grid lines",
        section: "appearance",
        default: "vertical",
        options: options(GANTT_TIMELINE_LINES),
      },
      // (One field for the 16 feature switches — 사용자 결정 4 「묶음 칸 하나」.)
      hiddenFeatures: {
        kind: "string-array",
        label: "Hidden features",
        section: "behavior",
        options: options(GANTT_FEATURES),
      },
      defaultTreeWidth: {
        kind: "number",
        label: "List width",
        section: "appearance",
        min: 120,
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
