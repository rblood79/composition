import type { ComponentRule } from "../../types/catalog-style.types";

const container = { archetype: "container", element: "div" } as const;
const calendarBox = { display: "flex", flexDirection: "column", gap: "8px" };

export const EVENT_CALENDAR_RULE: ComponentRule = {
  defaultVariant: "default",
  defaultSize: "M",
  variants: { default: { paint: {} } },
  sizes: Object.fromEntries(
    Object.entries({ S: "xs", M: "sm", L: "base" }).map(([key, size]) => [
      key,
      {
        height: 0,
        fontSize: `{typography.text-${size}}`,
        borderRadius: "{radius.none}",
      },
    ]),
  ),
  containerStyles: calendarBox,
  structure: { ...container, containerStyles: calendarBox },
};

export const EVENT_CALENDAR_VIEW_RULE: ComponentRule = {
  ...EVENT_CALENDAR_RULE,
  containerStyles: { display: "block", width: "100%" },
  structure: {
    archetype: "container",
    element: "div",
    composition: {
      delegation: [],
      rootSelectors: {
        "&": { styles: { "container-type": "size" } },
        "& .schedule-rail span": {
          styles: { overflow: "hidden", "white-space": "nowrap" },
        },
        "& .schedule-time-column": {
          styles: { "box-shadow": "inset 1px 0 var(--border)" },
        },
        "& .schedule-column-title": {
          styles: {
            "font-weight": "700",
            overflow: "hidden",
            "white-space": "nowrap",
          },
        },
        "& .schedule-time-rules": {
          styles: {
            position: "absolute",
            inset: "0",
            "pointer-events": "none",
            "background-image":
              "linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
          },
        },
        "& .schedule-time-rules i": {
          styles: {
            position: "absolute",
            left: "0",
            right: "0",
            height: "1px",
            background: "var(--border)",
            "pointer-events": "none",
          },
        },
        "& .schedule-time-rules .schedule-now": {
          styles: { background: "var(--accent)" },
        },
        "& .schedule-time-event": {
          styles: {
            position: "absolute",
            margin: "0",
            padding: "0 3px",
            border: "0",
            overflow: "hidden",
            "text-align": "start",
            "white-space": "nowrap",
            color: "inherit",
            font: "inherit",
            background: "var(--accent-subtle)",
          },
        },
        "& .schedule-grid": {
          styles: {
            width: "100%",
            "table-layout": "fixed",
            "border-spacing": "0",
            margin: "0",
          },
        },
        "& .schedule-grid th": {
          styles: {
            padding: "0 4px",
            "text-align": "start",
            color: "var(--fg-muted)",
            "font-weight": "700",
          },
        },
        "& .schedule-grid td": {
          styles: { padding: "0", "vertical-align": "top" },
        },
        "& .schedule-cell": {
          styles: {
            position: "relative",
            overflow: "hidden",
            height:
              "max(var(--schedule-cell-min, 84px), calc((100cqh - var(--schedule-line, 21px)) / var(--schedule-weeks, 6)))",
            "box-shadow": "inset 1px 1px var(--border)",
          },
        },
        "& :is(.schedule-day, .schedule-agenda)": {
          styles: { padding: "0 4px" },
        },
        "& .schedule-cell[data-outside-month] .schedule-day": {
          styles: { color: "var(--fg-muted)" },
        },
        "& .schedule-cell[data-schedule-today] .schedule-day": {
          styles: { "font-weight": "700" },
        },
        "& :is(.schedule-cell, .schedule-time-event)[data-focus-visible]": {
          styles: {
            outline: "var(--focus-ring-width) solid var(--focus-ring)",
            "outline-offset": "-2px",
          },
        },
        "& :is(.schedule-band, .schedule-more)": {
          styles: {
            position: "absolute",
            left: "1px",
            right: "1px",
            padding: "0 3px",
            overflow: "hidden",
            "white-space": "nowrap",
          },
        },
        "& .schedule-band": {
          styles: { "background-color": "var(--accent-subtle)" },
        },
        "& .schedule-agenda .react-aria-GridListHeader": {
          styles: { "font-weight": "700" },
        },
      },
    },
  },
};

export const EVENT_CALENDAR_EVENT_RULE: ComponentRule = {
  ...EVENT_CALENDAR_RULE,
  containerStyles: { display: "none" },
  structure: container,
};
