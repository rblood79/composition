import type { ComponentRule } from "../../types/catalog-style.types";
import {
  EVENT_CALENDAR_CHIP,
  EVENT_CALENDAR_HEAD_PAD,
  EVENT_CALENDAR_HEAD_WEIGHT,
  EVENT_CALENDAR_METRICS,
  EVENT_CALENDAR_OFF_DAY_OPACITY,
  eventCalendarLayout,
} from "./eventCalendarMetrics";
import { catalogRadiusVar } from "./themeRadius";

const container = { archetype: "container", element: "div" } as const;
const calendarBox = {
  display: "flex",
  flexDirection: "column",
  gap: "var(--spacing-sm)",
};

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

const chip = EVENT_CALENDAR_CHIP;
/** 눈금 글자 · 오늘 점은 크기 단계와 무관하다. */
const tick = eventCalendarLayout(EVENT_CALENDAR_METRICS.M);
const mix = (color: string, opacity: number) =>
  `color-mix(in srgb, ${color} ${opacity * 100}%, transparent)`;
const clipped = { overflow: "hidden", "white-space": "nowrap" };
/** 일정 chip 의 칠 — 일정 색 (`--schedule-color`, 없으면 accent) 의 옅은 칠 (Gantt 작업 막대와 같다). */
const headText = {
  "text-align": "center",
  "word-break": "normal",
  color: "var(--fg-muted)",
  "font-weight": String(EVENT_CALENDAR_HEAD_WEIGHT),
};
const chipPaint = {
  "box-sizing": "border-box",
  padding: `0 ${chip.pad}px`,
  "border-radius": catalogRadiusVar(chip.radius),
  background: mix("var(--schedule-color, var(--accent))", chip.tint),
  ...clipped,
};

export const EVENT_CALENDAR_VIEW_RULE: ComponentRule = {
  ...EVENT_CALENDAR_RULE,
  // (a day's number · a time · a list row state no weight below: the words take the page's)
  inheritsFont: "weight",
  containerStyles: { display: "block", width: "100%" },
  structure: {
    archetype: "container",
    element: "div",
    composition: {
      delegation: [],
      rootSelectors: {
        // (Size containment leaves it no content width: the whole row, however the calendar aligns it.)
        "&": { styles: { "container-type": "size", width: "100%" } },
        "& .schedule-title": {
          styles: { "font-weight": String(chip.titleWeight), ...clipped },
        },
        "& .schedule-time": {
          styles: { color: "var(--fg-muted)", ...clipped },
        },
        // 시간 격자 — 눈금 글자는 Gantt 눈금과 같은 크기 · 굵기.
        "& .schedule-rail span": {
          styles: {
            position: "absolute",
            "text-align": "end",
            color: "var(--fg-muted)",
            "font-size": `${tick.tick}px`,
            "font-weight": String(tick.tickWeight),
            ...clipped,
          },
        },
        "& .schedule-rail .schedule-tick": {
          styles: { transform: "translateY(-50%)" },
        },
        "& .schedule-time-column": {
          styles: { "box-shadow": "inset 1px 0 var(--border)" },
        },
        "& .schedule-time-column[data-schedule-weekend]": {
          styles: {
            background: mix("var(--bg-muted)", EVENT_CALENDAR_OFF_DAY_OPACITY),
          },
        },
        "& .schedule-column-title": {
          styles: {
            padding: `0 ${EVENT_CALENDAR_HEAD_PAD}px`,
            ...headText,
            "box-shadow": "inset 0 -1px var(--border)",
            ...clipped,
          },
        },
        // 오늘 제목은 글자라 accent 의 글자 역할 (ADR-290 — `accent-content`).
        "& .schedule-time-column[data-schedule-today] .schedule-column-title": {
          styles: { color: "var(--accent-content)" },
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
        "& .schedule-now": {
          styles: {
            position: "absolute",
            left: "0",
            right: "0",
            height: "1px",
            // Gantt 의 오늘 선과 같은 색.
            background: "var(--accent)",
            "pointer-events": "none",
          },
        },
        "& .schedule-time-event": {
          styles: {
            position: "absolute",
            margin: "0",
            border: "0",
            display: "flex",
            "flex-direction": "column",
            "align-items": "stretch",
            "text-align": "start",
            color: "inherit",
            font: "inherit",
            cursor: "pointer",
            ...chipPaint,
          },
        },
        // 종일 chip — 열을 가로지르는 한 줄 (뒤 열의 바탕 위에 선다).
        "& .schedule-time-event[data-schedule-band]": {
          styles: {
            "z-index": "1",
            "flex-direction": "row",
            "align-items": "center",
          },
        },
        // 월 격자
        "& .schedule-grid": {
          styles: {
            width: "100%",
            "table-layout": "fixed",
            "border-spacing": "0",
            margin: "0",
          },
        },
        "& .schedule-grid th": {
          styles: { padding: `0 ${EVENT_CALENDAR_HEAD_PAD}px`, ...headText },
        },
        "& .schedule-grid td": {
          styles: { padding: "0", "vertical-align": "top" },
        },
        "& .schedule-cell": {
          styles: {
            position: "relative",
            height:
              "max(var(--schedule-cell-min, 120px), calc((100cqh - var(--schedule-head, 33px)) / var(--schedule-weeks, 6)))",
            "box-shadow": "inset 1px 1px var(--border)",
            cursor: "pointer",
          },
        },
        "& .schedule-grid td:first-child .schedule-cell": {
          styles: { "box-shadow": "inset 0 1px var(--border)" },
        },
        "& .schedule-cell[data-schedule-weekend]": {
          styles: {
            background: mix("var(--bg-muted)", EVENT_CALENDAR_OFF_DAY_OPACITY),
          },
        },
        // 날짜 숫자 = Calendar 의 날짜 칸 (`CalendarCommon.css` · Calendar rule): 원 · hover 옅은
        // 바탕 · 선택 accent · 오늘은 숫자 아래 점.
        "& .schedule-day": {
          styles: {
            position: "absolute",
            display: "flex",
            "align-items": "center",
            "justify-content": "center",
            "border-radius": "var(--radius-full)",
            // (the calendar's `word-break` is not for a number)
            "word-break": "normal",
          },
        },
        "& .schedule-cell[data-outside-month] .schedule-day": {
          styles: { color: "var(--fg-muted)" },
        },
        "& .schedule-cell[data-hovered] .schedule-day": {
          styles: { background: "var(--bg-muted)" },
        },
        "& .schedule-cell[data-selected] .schedule-day": {
          styles: {
            background: "var(--accent)",
            color: "var(--fg-on-accent)",
          },
        },
        "& .schedule-cell[data-schedule-today] .schedule-day::after": {
          styles: {
            content: '""',
            position: "absolute",
            bottom: `${tick.todayDotInset}px`,
            left: "50%",
            transform: "translateX(-50%)",
            width: `${tick.todayDot}px`,
            height: `${tick.todayDot}px`,
            "border-radius": "var(--radius-full)",
            background: "var(--accent)",
          },
        },
        "& .schedule-cell[data-schedule-today][data-selected] .schedule-day::after":
          { styles: { background: "var(--fg-on-accent)" } },
        "& :is(.schedule-cell, .schedule-time-event)[data-focus-visible]": {
          styles: {
            outline: "var(--focus-ring-width) solid var(--focus-ring)",
            "outline-offset": "var(--focus-ring-inset-offset)",
          },
        },
        // 월 chip — 시작 칸에서 이어진 칸을 덮는다 (조작은 칸이 받는다). 시각 자리는 chip 이
        // 좁으면 폭 0 이다 (inline `clamp` — Canvas 와 같은 문턱).
        "& .schedule-band": {
          styles: {
            position: "absolute",
            "z-index": "1",
            "pointer-events": "none",
            display: "flex",
            "align-items": "center",
            ...chipPaint,
          },
        },
        "& .schedule-band .schedule-title": {
          styles: { flex: "1 1 0", "min-width": "0" },
        },
        "& .schedule-band .schedule-time": {
          styles: { flex: "none", "text-align": "end" },
        },
        "& :is(.schedule-band, .schedule-time-event)[data-continues-before]": {
          styles: {
            "border-start-start-radius": "0",
            "border-end-start-radius": "0",
          },
        },
        "& :is(.schedule-band, .schedule-time-event)[data-continues-after]": {
          styles: {
            "border-start-end-radius": "0",
            "border-end-end-radius": "0",
          },
        },
        "& .schedule-more": {
          styles: {
            position: "absolute",
            "pointer-events": "none",
            color: "var(--fg-muted)",
            ...clipped,
          },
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
