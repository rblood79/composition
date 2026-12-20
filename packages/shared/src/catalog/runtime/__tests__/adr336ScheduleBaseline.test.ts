/**
 * ADR-336 G0 — the baseline the shared schedule layer is judged against (breakdown §6). Fixed at
 * HEAD `faae2077c` before any shared module existed:
 *
 * - the template nodes of the two headers and the two editors (4 id prefixes — R2 · G1): a shared
 *   builder must give the same ids, definitions, props and children (only the order 사용자 결정 3
 *   changes);
 * - the period table (G2): the old period functions' results for the units × week starts × dates
 *   the breakdown names — a shared period module must give the same values (사용자 결정 1 · 2 aside).
 *
 * `ADR336_WRITE_BASELINE=1` rewrites the fixture — only at the baseline commit.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { REUSABLE_ORIGIN_TEMPLATES } from "../../document/generated/reusableOriginLibrary";
import {
  catalogEventCalendarInput,
  catalogEventCalendarStep,
  catalogEventCalendarWindow,
  eventCalendarTitle,
  type CatalogEventCalendarViewKind,
} from "../eventCalendar";
import {
  ganttAxisWindow,
  ganttPeriod,
  ganttPeriodTitle,
  shiftTimelineWall,
  timelineDayText,
} from "../tableTimelineDates";
import { TABLE_TIMELINE_SCALES } from "../tableState";

const fixture = join(
  dirname(fileURLToPath(import.meta.url)),
  "__fixtures__",
  "adr336-schedule-baseline.json",
);

/** The four template families (breakdown §6 — 「두 접두어 4 종」). */
export const ADR336_TEMPLATE_PREFIXES = [
  "lib:template:gantt-nav",
  "lib:template:component-eventcalendar",
  "lib:template:gantt-task-editor",
  "lib:template:component-event-editor",
] as const;

function templates() {
  const out: Record<string, unknown> = {};
  for (const node of REUSABLE_ORIGIN_TEMPLATES) {
    if (!ADR336_TEMPLATE_PREFIXES.some((prefix) => node.id.startsWith(prefix)))
      continue;
    out[node.id] = node;
  }
  return Object.fromEntries(
    Object.entries(out).sort(([a], [b]) => a.localeCompare(b)),
  );
}

/** Month start · month end · year end · leap day · a week across months · a quarter's end. */
const DATES = [
  "2026-01-01",
  "2026-01-31",
  "2026-12-31",
  "2024-02-29",
  "2026-04-30",
  "2026-03-31",
] as const;
const wall = (day: string) => Date.parse(day + "T00:00:00Z");

function ganttPeriods() {
  const out: Record<string, unknown> = {};
  for (const scale of TABLE_TIMELINE_SCALES)
    for (const firstDay of [0, 1])
      for (const day of DATES) {
        const { start, end } = ganttPeriod(scale, wall(day), firstDay);
        out[`${scale}|${firstDay}|${day}`] = {
          start: timelineDayText(start),
          end: timelineDayText(end),
          previous: timelineDayText(shiftTimelineWall(wall(day), scale, -1)),
          next: timelineDayText(shiftTimelineWall(wall(day), scale, 1)),
        };
      }
  return out;
}

/** The Gantt's toolbar title today (`ganttGroup.ts` `ganttAxisText`) — the axis middle's month. */
function ganttTitles() {
  const out: Record<string, string> = {};
  for (const scale of TABLE_TIMELINE_SCALES)
    for (const locale of ["en-US", "ko-KR"])
      for (const day of DATES) {
        const { axis } = ganttAxisWindow(
          scale,
          wall(day),
          1,
          undefined,
          "UTC",
          locale,
        );
        out[`${scale}|${locale}|${day}`] = new Intl.DateTimeFormat(locale, {
          timeZone: "UTC",
          month: "long",
          year: "numeric",
        }).format((axis.start + axis.end) / 2);
      }
  return out;
}

const VIEWS: readonly CatalogEventCalendarViewKind[] = [
  "month",
  "week",
  "day",
  "days",
];

function eventCalendarPeriods() {
  const now = new Date("2026-06-15T12:00:00Z");
  const out: Record<string, unknown> = {};
  for (const view of VIEWS)
    for (const firstDayOfWeek of ["sun", "mon"])
      for (const day of DATES) {
        const props = {
          defaultDate: day,
          firstDayOfWeek,
          locale: "en-US",
          timeZone: "UTC",
        };
        const input = catalogEventCalendarInput(props);
        out[`${view}|${firstDayOfWeek}|${day}`] = {
          window: catalogEventCalendarWindow(input, view, now),
          previous: catalogEventCalendarStep(input, -1, now, view),
          next: catalogEventCalendarStep(input, 1, now, view),
          title: eventCalendarTitle(props, view, "en-US"),
          titleKo: eventCalendarTitle(
            { ...props, locale: undefined },
            view,
            "ko-KR",
          ),
        };
      }
  return out;
}

function baseline() {
  return {
    templates: templates(),
    ganttPeriods: ganttPeriods(),
    ganttTitles: ganttTitles(),
    eventCalendarPeriods: eventCalendarPeriods(),
  };
}

describe("ADR-336 G0 baseline", () => {
  const current = JSON.parse(JSON.stringify(baseline()));
  if (process.env.ADR336_WRITE_BASELINE === "1")
    writeFileSync(fixture, JSON.stringify(current, null, 2) + "\n");
  const fixed = JSON.parse(readFileSync(fixture, "utf8"));

  it("keeps the old period functions' results (G2)", () => {
    expect(current.ganttPeriods).toEqual(fixed.ganttPeriods);
    expect(current.eventCalendarPeriods).toEqual(fixed.eventCalendarPeriods);
  });

  it("titles a Gantt period by its scale (사용자 결정 1 — the fixture's `ganttTitles` were the old month · year)", () => {
    const at = Date.parse("2026-11-25T00:00:00Z");
    const title = (
      scale: (typeof TABLE_TIMELINE_SCALES)[number],
      firstDay: number,
      locale: string,
    ) => {
      const { start, end } = ganttPeriod(scale, at, firstDay);
      return ganttPeriodTitle(scale, start, end, locale);
    };
    const thin = "\u2009";
    expect(title("day", 0, "en-US")).toBe("Nov 25, 2026");
    expect(title("week", 0, "en-US")).toBe(`Nov 22${thin}–${thin}28, 2026`);
    expect(title("week", 1, "en-US")).toBe(`Nov 23${thin}–${thin}29, 2026`);
    expect(title("month", 0, "en-US")).toBe("November 2026");
    expect(title("quarter", 0, "en-US")).toBe(`Oct${thin}–${thin}Dec 2026`);
    expect(title("year", 0, "en-US")).toBe("2026");
    expect(title("day", 0, "ko-KR")).toBe("2026. 11. 25.");
    expect(title("week", 1, "ko-KR")).toBe("2026. 11. 23. ~ 2026. 11. 29.");
    expect(title("month", 0, "ko-KR")).toBe("2026년 11월");
    expect(title("quarter", 0, "ko-KR")).toBe("2026년 10월~12월");
    expect(title("year", 0, "ko-KR")).toBe("2026년");
  });

  // 사용자 결정 5 (Phase 4) — the two editors' date input: the calendar's start · end DateFields
  // become one date (no end role) and the period picker, its all-day Checkbox a Switch; the Gantt's
  // editor gains the same Switch. Every other template id and node stays.
  // 사용자 결정 2026-12-10 — the period picker overflowed with times: start and end DatePickers
  // (hour · minute) in both editors; one `date` when there is no end.
  const event = "lib:template:component-event-editor";
  const task = "lib:template:gantt-task-editor";
  const DECIDED_ADDED = [
    `${event}__date`,
    `${task}__allDay`,
    `${task}__start`,
    `${task}__end`,
  ];
  const DECIDED_REMOVED = [`${task}__period`];

  it("keeps the template ids (R2 · G1) but 사용자 결정 5's", () => {
    expect(Object.keys(current.templates).sort()).toEqual(
      [
        ...Object.keys(fixed.templates).filter(
          (id) => !DECIDED_REMOVED.includes(id),
        ),
        ...DECIDED_ADDED,
      ].sort(),
    );
    const definition = (id: string) =>
      (current.templates[id] as { definitionId: string }).definitionId;
    expect(definition(`${event}__allDay`)).toBe(
      "lib:definition:origin-component-switch",
    );
    expect(definition(`${task}__allDay`)).toBe(
      "lib:definition:origin-component-switch",
    );
    for (const editor of [event, task])
      for (const part of ["date", "start", "end"])
        expect(definition(`${editor}__${part}`)).toBe(
          "lib:definition:origin-component-datepicker",
        );
  });

  it("keeps the template nodes but the header order 사용자 결정 3 sets (G1)", () => {
    // (The one order — today · period · unit · own controls · create: the Gantt's scale moves after
    //  its period; the calendar's header already stood so.)
    const nav = "lib:template:gantt-nav";
    const expected = structuredClone(fixed.templates);
    expected[nav].children = [
      "today",
      "period-header",
      "scale",
      "minus",
      "plus",
      "create",
    ].map((key) => `${nav}__${key}`);
    // (사용자 결정 1 — the period's title grows to its range: at least 128, no longer fixed at it.)
    expected[`${nav}__period`].visual = { minWidth: 128 };
    // (사용자 결정 5 · 2026-12-10 — the date inputs above; the forms' fields in their order.)
    for (const id of DECIDED_REMOVED) delete expected[id];
    for (const id of DECIDED_ADDED) expected[id] = current.templates[id];
    // (The ids kept, now DatePickers — 사용자 결정 2026-12-10.)
    for (const id of [`${event}__start`, `${event}__end`, `${task}__date`])
      expected[id] = current.templates[id];
    expected[`${event}__allDay`] = {
      ...expected[`${event}__allDay`],
      definitionId: "lib:definition:origin-component-switch",
    };
    // (Off as authored — the Switch origin's 「selected」 display state drew it on, 2026-12-10.)
    expected[`${event}__allDay`].props = {
      ...expected[`${event}__allDay`].props,
      isSelected: false,
    };
    expected[`${event}__form`].children = [
      "title",
      "resource",
      "allDay",
      "date",
      "start",
      "end",
      "error",
      "actions",
    ].map((key) => `${event}__${key}`);
    expected[`${task}__form`].children = [
      `${task}__title`,
      `${task}__allDay`,
      ...expected[`${task}__form`].children
        .slice(1)
        .flatMap((id: string) =>
          id === `${task}__period` ? [`${task}__start`, `${task}__end`] : [id],
        ),
    ];
    // (ADR-345 — a dialog row's padding is its owner rule's `originSpacing`, not the template's.)
    for (const id of [`${task}__choice`, `${nav}__create__modal__choice`])
      if (expected[id]) expected[id].visual = {};
    // (`e0254b4ad8`: the Gantt header is one row — its toolbar authors `nowrap`.)
    expected["lib:template:gantt-nav"].layout = {
      ...expected["lib:template:gantt-nav"].layout,
      flexWrap: "nowrap",
    };
    expect(current.templates).toEqual(expected);
  });
});
