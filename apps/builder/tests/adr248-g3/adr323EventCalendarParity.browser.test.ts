import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import { eventCalendarShapes } from "@/builder/catalogRuntime/eventCalendarShapes";
import { EVENT_CALENDAR_VIEW_RULE } from "../../../../packages/shared/src/catalog/rule/eventCalendar";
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
});
afterAll(() => css.remove());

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
        const bands = shapes.filter(
          (s) => s.type === "rect" && s.fill === "{color.accent-subtle}",
        );
        const spans = [...host.querySelectorAll(".schedule-band")];
        expect(
          spans.map(
            (el) =>
              el.closest<HTMLElement>("[data-schedule-day]")?.dataset
                .scheduleDay,
          ),
        ).toEqual(["2026-11-21", "2026-11-22", "2026-11-23"]);
        expect(bands).toHaveLength(spans.length);
        for (const [i, el] of spans.entries()) {
          const r = el.getBoundingClientRect();
          const shape = bands[i]!;
          if (shape.type !== "rect") throw new Error("일정 띠 도형 누락");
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
        const more = shapes.find((s) => s.type === "text" && s.text === "+2");
        const labelNode = host.querySelector(".schedule-more");
        expect(labelNode?.textContent).toBe("+2");
        const label = labelNode!.getBoundingClientRect();
        expect(more?.type).toBe("text");
        if (more?.type === "text")
          expect(
            Math.abs(Number(more.y) - (label.y - origin.y + label.height / 2)),
          ).toBeLessThanOrEqual(1);
      } finally {
        react.unmount();
        container.remove();
      }
    },
  );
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
        expect(buttons.map((b) => b.textContent)).toEqual([
          "All day",
          "Earlier",
          "Later",
          "Other room",
        ]);
        for (const tick of grid.querySelectorAll<HTMLElement>(
          ".schedule-rail span",
        )) {
          expect(tick.getBoundingClientRect().height).toBeLessThanOrEqual(21);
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
          expect(label?.type).toBe("text");
          if (label?.type === "text")
            expect(Math.abs(Number(label.x) - bounds.width - 4)).toBeLessThan(
              1,
            );
        } else expect(agenda).toBeNull();
        for (const b of buttons) {
          const r = b.getBoundingClientRect();
          const shape = shapes.find(
            (s) => s.type === "rect" && s.fill === b.style.backgroundColor,
          );
          if (shape?.type !== "rect")
            throw Error("일정 도형 누락: " + b.textContent);
          const columnWidth = ((showAgenda ? (640 * 2) / 3 : 640) - 70) / count;
          if (b.textContent === "Earlier" || b.textContent === "Later")
            expect(r.width).toBeCloseTo(columnWidth / 2 - 2, 1);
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
            { input },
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
      expect(button.textContent).toBe("Other");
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
