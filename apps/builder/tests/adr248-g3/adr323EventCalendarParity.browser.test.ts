import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import { setBorderSnapRatio } from "@composition/rendering";
import { eventCalendarShapes } from "@/builder/catalogRuntime/eventCalendarShapes";
import { EVENT_CALENDAR_VIEW_RULE } from "../../../../packages/shared/src/catalog/rule/eventCalendar";
import { scheduleEventColor } from "../../../../packages/shared/src/catalog/rule/eventCalendarColors";
import { GANTT_BAR_OPACITY } from "../../../../packages/shared/src/catalog/rule/ganttBarColors";
import {
  EventCalendarRoot,
  EventCalendarView,
} from "../../../../packages/shared/src/catalog/runtime/eventCalendar.components";
import type { DelegatedDomInput } from "../../../../packages/shared/src/catalog/runtime/delegatedDom.runtime";
import type { CatalogConsumerNode } from "../../../../packages/shared/src/catalog/runtime/compositionRoot";
const css = document.createElement("style");
beforeAll(() => {
  css.textContent = bundleCss;
  document.head.append(css);
  injectPreviewBaseStyles(document);
  // Canvas 가 hairline 을 이 화면의 기기 픽셀에 맞춘다 (composition root 가 하는 일).
  setBorderSnapRatio(window.devicePixelRatio);
});
afterAll(() => {
  css.remove();
  setBorderSnapRatio(undefined);
});

// The editor is a Library template part of the placed calendar (ADR-332) — this file draws the calendar
// from a bare record, so a stand-in shows which event a press opened.
vi.mock(
  "../../../../packages/shared/src/catalog/runtime/eventEditorOrigin.components",
  () => ({
    EventEditorOrigin: ({
      target,
      close,
    }: {
      target: { row?: { label?: string } };
      close: () => void;
    }) =>
      createElement(
        "div",
        {
          role: "dialog",
          onKeyDown: (event: { key: string }) => {
            if (event.key === "Escape") close();
          },
        },
        createElement("input", {
          autoFocus: true,
          readOnly: true,
          value: target.row?.label ?? "",
        }),
      ),
  }),
);

describe("ADR-323 G3 월 격자의 일정과 넘침 표시", () => {
  it.each(["S", "M", "L"] as const)(
    "%s에서 주 경계를 넘는 띠와 +N의 위치가 Chrome과 일치한다",
    async (size) => {
      const source = {
        props: {
          defaultDate: "2026-11-23",
          size,
          maxEventLines: 2,
          timeZone: "UTC",
          locale: "en-US",
        },
        rows: [
          {
            key: "a",
            label: "Across the week",
            start: "2026-11-21",
            end: "2026-11-24",
          },
          { key: "b", label: "Second", start: "2026-11-23" },
          { key: "c", label: "Third", start: "2026-11-23" },
        ],
        view: "month",
      };
      const view = {
        id: "view",
        ruleId: "EventCalendarView",
        derivedProps: { _eventCalendarView: JSON.stringify(source) },
      } as unknown as CatalogConsumerNode;
      const input = {
        node: { id: "root", props: source.props, children: [view.id] },
        root: {
          environmentLocale: "en-US",
          domInputs: new Map([[view.id, view]]),
          runtime: { graph: { getEntry: () => undefined } },
        },
      } as unknown as DelegatedDomInput;
      const container = document.createElement("div");
      document.body.append(container);
      const react = createRoot(container);
      try {
        flushSync(() =>
          react.render(
            createElement(
              EventCalendarRoot,
              { input },
              createElement(EventCalendarView, {
                style: { height: 480, width: 640 },
                ...{ className: "react-aria-EventCalendarView" },
              }),
            ),
          ),
        );
        const host = container.querySelector<HTMLElement>(
          ".react-aria-EventCalendarView",
        )!;
        const origin = host.getBoundingClientRect();
        const shapes = eventCalendarShapes(
          {
            node: view,
            type: view.ruleId!,
            rule: EVENT_CALENDAR_VIEW_RULE,
            authoredVisual: {},
            rect: { width: origin.width, height: origin.height },
          },
          "sans-serif",
          String,
        );
        // 일정 chip = 일정 색의 옅은 둥근 상자 (Gantt 작업 막대와 같은 칠). 한 주 안에서 이어진 날은 chip 하나가 덮는다 —
        // 21 (토) 한 칸 + 다음 주 22 ~ 23 두 칸.
        const bands = shapes.filter((s) => s.type === "roundRect");
        const spans = [...host.querySelectorAll<HTMLElement>(".schedule-band")];
        expect(
          spans.map(
            (el) =>
              el.closest<HTMLElement>("[data-schedule-day]")?.dataset
                .scheduleDay,
          ),
        ).toEqual(["2026-11-21", "2026-11-22"]);
        expect(
          spans.map((el) => [
            el.querySelector(".schedule-title")?.textContent,
            el.dataset.continuesBefore !== undefined,
            el.dataset.continuesAfter !== undefined,
          ]),
        ).toEqual([
          ["Across the week", false, true],
          ["Across the week", true, false],
        ]);
        expect(bands).toHaveLength(spans.length);
        const cell = host
          .querySelector('[data-schedule-day="2026-11-22"]')!
          .getBoundingClientRect();
        expect(
          Math.abs(
            spans[1]!.getBoundingClientRect().width - (2 * cell.width - 2),
          ),
        ).toBeLessThanOrEqual(1);
        for (const [i, el] of spans.entries()) {
          const r = el.getBoundingClientRect();
          const shape = bands[i]!;
          if (shape.type !== "roundRect") throw new Error("일정 띠 도형 누락");
          expect(shape.fillAlpha).toBe(GANTT_BAR_OPACITY.base);
          expect(shape.radius).toEqual(i ? [0, 4, 4, 0] : [4, 0, 0, 4]);
          // 제목 글자의 자리.
          const title = el
            .querySelector(".schedule-title")!
            .getBoundingClientRect();
          const text = shapes.filter(
            (s) => s.type === "text" && s.text === "Across the week",
          )[i]!;
          if (text.type !== "text") throw new Error("제목 글자 누락");
          expect(Math.abs(text.x - (title.x - origin.x))).toBeLessThanOrEqual(
            1,
          );
          expect(
            Math.abs(text.y - (title.y + title.height / 2 - origin.y)),
          ).toBeLessThanOrEqual(1);
          for (const [actual, expected] of [
            [r.x - origin.x, shape.x],
            [r.y - origin.y, shape.y],
            [r.width, shape.width],
            [r.height, shape.height],
          ])
            expect(
              Math.abs(Number(actual) - Number(expected)),
            ).toBeLessThanOrEqual(1);
        }
        const more = shapes.find(
          (s) => s.type === "text" && s.text === "+2 more",
        );
        const labelNode = host.querySelector(".schedule-more");
        expect(labelNode?.textContent).toBe("+2 more");
        const label = labelNode!.getBoundingClientRect();
        expect(more?.type).toBe("text");
        if (more?.type === "text")
          expect(
            Math.abs(Number(more.y) - (label.y - origin.y + label.height / 2)),
          ).toBeLessThanOrEqual(1);
        // 요일 머리 · 날짜 숫자 = Calendar 의 모양: 머리는 가운데 · bold, 숫자는 칸 위 가운데의 원 자리.
        const weekday = host.querySelector("th")!;
        expect(getComputedStyle(weekday).textAlign).toBe("center");
        expect(getComputedStyle(weekday).fontWeight).toBe("700");
        const weekdayText = shapes.find(
          (s) => s.type === "text" && s.text === weekday.textContent,
        );
        expect(weekdayText).toMatchObject({ align: "center", fontWeight: 700 });
        const day = host
          .querySelector('[data-schedule-day="2026-11-23"] .schedule-day')!
          .getBoundingClientRect();
        const number = shapes.find((s) => s.type === "text" && s.text === "23");
        expect(number?.type).toBe("text");
        if (number?.type === "text") {
          expect(number.align).toBe("center");
          expect(Math.abs(number.x - (day.x - origin.x))).toBeLessThanOrEqual(
            1,
          );
          expect(
            Math.abs(number.y - (day.y + day.height / 2 - origin.y)),
          ).toBeLessThanOrEqual(1);
          expect(Math.abs(Number(number.maxWidth) - day.width)).toBeLessThan(1);
        }
        const dayCell = host
          .querySelector('[data-schedule-day="2026-11-23"]')!
          .getBoundingClientRect();
        expect(
          Math.abs(day.x + day.width / 2 - (dayCell.x + dayCell.width / 2)),
        ).toBeLessThan(1);
        expect(day.y - dayCell.y).toBeLessThan(8);
        // 오늘 = 숫자 아래 점 (Calendar `[data-today]::after`) — 채운 원 · 칸 바탕이 아니다.
        // (Canvas 는 상자 아래로 넘친 칸을 그리지 않는다.)
        const todayNode = host.querySelector<HTMLElement>(
          "[data-schedule-today] .schedule-day",
        );
        const today =
          todayNode &&
          todayNode.getBoundingClientRect().bottom - 5 - origin.y <
            origin.height
            ? todayNode
            : null;
        const todayDots = shapes.filter(
          (s) => s.type === "circle" && s.radius === 3,
        );
        expect(todayDots).toHaveLength(today ? 1 : 0);
        if (today) {
          const mark = getComputedStyle(today, "::after");
          const box = today.getBoundingClientRect();
          const circle = todayDots[0]!;
          if (circle.type !== "circle") throw new Error("오늘 점 누락");
          expect(mark.width).toBe("6px");
          expect(getComputedStyle(today).backgroundColor).toBe(
            "rgba(0, 0, 0, 0)",
          );
          expect(
            Math.abs(circle.x - (box.x + box.width / 2 - origin.x)),
          ).toBeLessThan(1);
          expect(
            Math.abs(circle.y - (box.bottom - 2 - 3 - origin.y)),
          ).toBeLessThan(1);
        }
        // 주말 칸의 바탕.
        expect(
          getComputedStyle(
            host.querySelector('[data-schedule-day="2026-11-22"]')!,
          ).backgroundColor,
        ).not.toBe("rgba(0, 0, 0, 0)");
        expect(
          shapes.some(
            (s) =>
              s.type === "rect" &&
              s.fill === "{color.neutral-subtle}" &&
              s.fillAlpha === 0.25,
          ),
        ).toBe(true);
      } finally {
        react.unmount();
        container.remove();
      }
    },
  );
});

describe("ReUI 대조 — 월 chip 의 시작 시각", () => {
  // 하루 안의 시간 일정은 chip 끝에 시작 시각을 둔다. chip 이 좁으면 (`timeFrom` 미만) 두 consumer
  // 모두 시각을 내지 않고 제목이 그 자리를 쓴다.
  it.each([
    [1260, true],
    [640, false],
  ] as const)("폭 %i 에서 시각 자리가 Chrome 과 일치한다", (width, shown) => {
    const source = {
      props: {
        defaultDate: "2026-11-23",
        timeZone: "UTC",
        locale: "en-US",
      },
      rows: [
        {
          key: "a",
          label: "Standup",
          start: "2026-11-23T09:30:00Z",
          end: "2026-11-23T10:00:00Z",
          color: "green",
        },
      ],
      view: "month",
    };
    const view = {
      id: "view",
      ruleId: "EventCalendarView",
      derivedProps: { _eventCalendarView: JSON.stringify(source) },
    } as unknown as CatalogConsumerNode;
    const input = {
      node: { id: "root", props: source.props, children: [view.id] },
      root: {
        environmentLocale: "en-US",
        domInputs: new Map([[view.id, view]]),
        runtime: { graph: { getEntry: () => undefined } },
      },
    } as unknown as DelegatedDomInput;
    const container = document.createElement("div");
    document.body.append(container);
    const react = createRoot(container);
    try {
      flushSync(() =>
        react.render(
          createElement(
            EventCalendarRoot,
            { input },
            createElement(EventCalendarView, {
              style: { height: 640, width },
              ...{ className: "react-aria-EventCalendarView" },
            }),
          ),
        ),
      );
      const host = container.querySelector<HTMLElement>(
        ".react-aria-EventCalendarView",
      )!;
      const origin = host.getBoundingClientRect();
      const shapes = eventCalendarShapes(
        {
          node: view,
          type: view.ruleId!,
          rule: EVENT_CALENDAR_VIEW_RULE,
          authoredVisual: {},
          rect: { width: origin.width, height: origin.height },
        },
        "sans-serif",
        String,
      );
      const band = host.querySelector<HTMLElement>(".schedule-band")!;
      const title = band
        .querySelector(".schedule-title")!
        .getBoundingClientRect();
      const time = band.querySelector(".schedule-time")!;
      expect(time.textContent).toBe("9:30 AM");
      const timeRect = time.getBoundingClientRect();
      const label = shapes.find(
        (s) => s.type === "text" && s.text === "Standup",
      );
      const clock = shapes.find(
        (s) => s.type === "text" && s.text === "9:30 AM",
      );
      if (label?.type !== "text") throw new Error("제목 글자 누락");
      expect(Math.abs(label.x - (title.x - origin.x))).toBeLessThanOrEqual(1);
      expect(
        Math.abs(Number(label.maxWidth) - title.width),
      ).toBeLessThanOrEqual(1);
      expect(!!clock).toBe(shown);
      expect(timeRect.width > 0).toBe(shown);
      if (clock?.type === "text") {
        expect(clock.align).toBe("right");
        expect(Math.abs(clock.x - (timeRect.x - origin.x))).toBeLessThanOrEqual(
          1,
        );
        expect(
          Math.abs(Number(clock.maxWidth) - timeRect.width),
        ).toBeLessThanOrEqual(1);
      }
    } finally {
      react.unmount();
      container.remove();
    }
  });
});

describe("ADR-323 G4 시간 격자", () => {
  it.each([
    ["week", 5, false],
    ["week", 5, true],
    ["day", 1, false],
    ["days", 3, false],
    ["resource", 2, false],
  ] as const)(
    "%s에서 시간순 RAC 버튼과 Canvas의 겹침을 대조한다",
    async (kind, count, showAgenda) => {
      const source = {
        props: {
          defaultDate: "2026-11-23",
          locale: "en-US",
          timeZone: "America/New_York",
          dayStartHour: 8,
          dayEndHour: 17,
          showWeekends: false,
          showAgenda,
          daysInView: 3,
        },
        view: kind,
        rows: [
          {
            key: "b",
            label: "Later",
            start: "2026-11-23T09:30:00-05:00",
            end: "2026-11-23T10:30:00-05:00",
            resource: "A",
            color: "orange",
          },
          {
            key: "c",
            label: "Other room",
            start: "2026-11-23T11:00:00-05:00",
            end: "2026-11-23T12:00:00-05:00",
            resource: "B",
            color: "green",
          },
          {
            key: "a",
            label: "Earlier",
            start: "2026-11-23T09:00:00-05:00",
            end: "2026-11-23T10:00:00-05:00",
            resource: "A",
            color: "blue",
          },
          {
            key: "all",
            label: "All day",
            start: "2026-11-23",
            end: "2026-11-24",
            resource: "A",
            color: "purple",
          },
        ],
      };
      const view = {
        id: "view",
        ruleId: "EventCalendarView",
        derivedProps: { _eventCalendarView: JSON.stringify(source) },
      } as unknown as CatalogConsumerNode;
      const input = {
        node: { id: "root", props: source.props, children: [view.id] },
        root: {
          environmentLocale: "en-US",
          domInputs: new Map([[view.id, view]]),
          runtime: { graph: { getEntry: () => undefined } },
        },
      } as unknown as DelegatedDomInput;
      const parent = document.createElement("div");
      document.body.append(parent);
      const react = createRoot(parent);
      try {
        flushSync(() =>
          react.render(
            createElement(
              EventCalendarRoot,
              { input },
              createElement(EventCalendarView, {
                ...{ className: "react-aria-EventCalendarView" },
                style: { width: 640, height: 480 },
              }),
            ),
          ),
        );
        const grid = parent.querySelector<HTMLElement>(".schedule-time-grid")!;
        expect(grid.querySelectorAll('[role="group"]')).toHaveLength(count);
        const buttons = [...grid.querySelectorAll<HTMLButtonElement>("button")];
        expect(
          buttons.map((b) => b.querySelector(".schedule-title")?.textContent),
        ).toEqual(["All day", "Earlier", "Later", "Other room"]);
        for (const tick of grid.querySelectorAll<HTMLElement>(
          ".schedule-rail span",
        )) {
          expect(tick.getBoundingClientRect().height).toBeLessThanOrEqual(25);
          expect(tick.scrollWidth).toBeLessThanOrEqual(tick.clientWidth);
        }
        const bounds = grid.getBoundingClientRect();
        const shapes = eventCalendarShapes(
          {
            node: view,
            type: "EventCalendarView",
            rule: EVENT_CALENDAR_VIEW_RULE,
            authoredVisual: {},
            rect: { width: 640, height: 480 },
          },
          "sans-serif",
          String,
        );
        const agenda = parent.querySelector(".schedule-agenda");
        if (showAgenda) {
          expect(agenda).toBeTruthy();
          const rect = agenda!.getBoundingClientRect();
          expect(Math.abs(rect.left - bounds.right)).toBeLessThan(1);
          expect(Math.abs(rect.top - bounds.top)).toBeLessThan(1);
          const label = shapes.find(
            (s) =>
              s.type === "text" &&
              s.text === "Earlier" &&
              Number(s.x) > bounds.width,
          );
          // 목록 = GridList 의 행: 이름 위 · 시각 (설명 줄) 아래, 구역 머리는 GridListHeader.
          const item = [
            ...agenda!.querySelectorAll(".react-aria-GridListItem"),
          ].find((el) => el.textContent?.includes("Earlier"))!;
          const [title, time] = [
            ...item.querySelectorAll<HTMLElement>(".react-aria-Text"),
          ];
          expect(time!.getAttribute("slot")).toBe("description");
          const timeText = shapes.find(
            (s) =>
              s.type === "text" &&
              s.text === time!.textContent &&
              Number(s.x) > bounds.width,
          );
          const header = agenda!.querySelector<HTMLElement>(
            ".react-aria-GridListHeader",
          )!;
          const headerText = shapes.find(
            (s) => s.type === "text" && s.text === header.textContent,
          );
          const headerBox = shapes.find(
            (s) => s.type === "roundRect" && s.fill === "{color.border}",
          );
          const headerRect = header.getBoundingClientRect();
          expect(headerBox).toMatchObject({ type: "roundRect" });
          if (headerBox?.type === "roundRect") {
            expect(
              Math.abs(Number(headerBox.height) - headerRect.height),
              `머리 높이 ${headerRect.height} · ${getComputedStyle(header).lineHeight} · ${getComputedStyle(header).borderTopWidth}`,
            ).toBeLessThan(1);
            expect(
              Math.abs(Number(headerBox.width) - headerRect.width),
            ).toBeLessThan(1);
          }
          const itemRect = item.getBoundingClientRect();
          const rule = shapes.find(
            (s) =>
              s.type === "rect" &&
              s.height === 1 &&
              Math.abs(Number(s.y) + 1 - (itemRect.bottom - bounds.y)) < 1 &&
              Number(s.x) >= bounds.width - 1,
          );
          expect(rule, "행 아래 선").toBeTruthy();
          for (const [shape, el, font] of [
            [label, title!, 14],
            [timeText, time!, 12],
            [headerText, header, 16],
          ] as const) {
            expect(shape?.type).toBe("text");
            if (shape?.type !== "text") continue;
            const box = el.getBoundingClientRect();
            const pad = parseFloat(getComputedStyle(el).paddingLeft);
            const edge = parseFloat(getComputedStyle(el).borderLeftWidth);
            expect(shape.fontSize).toBe(font);
            expect(parseFloat(getComputedStyle(el).fontSize)).toBe(font);
            expect(
              Math.abs(Number(shape.x) - (box.x + pad + edge - bounds.x)),
            ).toBeLessThan(1);
            expect(
              Math.abs(Number(shape.y) - (box.y + box.height / 2 - bounds.y)),
            ).toBeLessThan(1);
          }
        } else expect(agenda).toBeNull();
        // chip 은 열마다 종일 → 시간 순으로 두 consumer 가 같은 차례다. 색은 Badge 색 이름의 토큰.
        const chips = shapes.filter(
          (s) => s.type === "roundRect" && s.fillAlpha !== undefined,
        );
        expect(chips).toHaveLength(buttons.length);
        for (const [i, b] of buttons.entries()) {
          const r = b.getBoundingClientRect();
          const shape = chips[i]!;
          const name = b.querySelector(".schedule-title")?.textContent;
          if (shape.type !== "roundRect")
            throw Error("일정 도형 누락: " + name);
          expect(shape.fill).toBe(
            scheduleEventColor(
              source.rows.find((row) => row.label === name)!.color,
              String,
            ),
          );
          expect(b.style.getPropertyValue("--schedule-color")).toMatch(
            /^var\(/,
          );
          const columnWidth = ((showAgenda ? (640 * 2) / 3 : 640) - 70) / count;
          if (name === "Earlier" || name === "Later") {
            expect(r.width).toBeCloseTo(columnWidth / 2 - 4, 1);
            // 한 시간 = 두 줄 (제목 · 시각).
            expect(b.querySelector(".schedule-time")?.textContent).toBe(
              name === "Earlier" ? "9:00 – 10:00 AM" : "9:30 – 10:30 AM",
            );
          }
          for (const [actual, expected] of [
            [r.x - bounds.x, shape.x],
            [r.y - bounds.y, shape.y],
            [r.width, shape.width],
            [r.height, shape.height],
          ])
            expect(Math.abs(Number(actual) - Number(expected))).toBeLessThan(1);
        }
      } finally {
        react.unmount();
        parent.remove();
      }
    },
  );
});

describe("ADR-323 일정 Button 다시 쓰기 — 실제 입력", () => {
  // jsdom 은 capture 와 bubble 사이에 microtask 를 돌리지 않는다. 브라우저의 실제 입력으로 확인한다.
  it("실제 클릭은 Button 이 그리는 일정을 열고, 누른 채 다른 일정으로 바뀐 Enter 는 열지 않는다", async () => {
    const parent = document.createElement("div");
    document.body.append(parent);
    const react = createRoot(parent);
    const draw = (key: string, label: string) => {
      const source = {
        props: {
          defaultDate: "2026-11-23",
          locale: "en-US",
          timeZone: "UTC",
          dayStartHour: 8,
          dayEndHour: 17,
          showWeekends: false,
        },
        view: "week",
        rows: [
          {
            key,
            label,
            start: "2026-11-23T09:00:00Z",
            end: "2026-11-23T10:00:00Z",
          },
        ],
      };
      const view = {
        id: "view",
        ruleId: "EventCalendarView",
        derivedProps: { _eventCalendarView: JSON.stringify(source) },
      } as unknown as CatalogConsumerNode;
      const input = {
        node: { id: "root", props: source.props, children: [view.id] },
        root: {
          environmentLocale: "en-US",
          domInputs: new Map([[view.id, view]]),
          runtime: { graph: { getEntry: () => undefined } },
        },
      } as unknown as DelegatedDomInput;
      flushSync(() =>
        react.render(
          createElement(
            EventCalendarRoot,
            {
              input,
              editorSurface: {
                id: "editor",
                props: {},
              } as unknown as CatalogConsumerNode,
            },
            createElement(EventCalendarView, {
              ...{ className: "react-aria-EventCalendarView" },
              style: { width: 640, height: 480 },
            }),
          ),
        ),
      );
    };
    const opened = () =>
      document.querySelector<HTMLInputElement>('[role="dialog"] input')?.value;
    const close = async () => {
      await userEvent.keyboard("{Escape}");
      await expect.poll(opened).toBeUndefined();
    };
    try {
      draw("a", "Earlier");
      const button = parent.querySelector<HTMLButtonElement>(
        ".schedule-time-event",
      )!;
      await userEvent.click(button);
      await expect.poll(opened).toBe("Earlier");
      await close();

      button.focus();
      await userEvent.keyboard("{Enter>}");
      draw("z", "Other");
      expect(parent.querySelector(".schedule-time-event")).toBe(button);
      expect(button.querySelector(".schedule-title")?.textContent).toBe(
        "Other",
      );
      await userEvent.keyboard("{/Enter}");
      await new Promise((done) => setTimeout(done, 200));
      expect(opened()).toBeUndefined();

      await userEvent.click(button);
      await expect.poll(opened).toBe("Other");
      await close();
    } finally {
      react.unmount();
      parent.remove();
    }
  });
});
