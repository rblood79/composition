import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { userEvent } from "vitest/browser";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import styles from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import TableTimelineColumn from "../../../../packages/shared/src/catalog/runtime/tableTimelineColumn.components";
import { GANTT_HOUR_TICK_WIDTH } from "../../../../packages/shared/src/catalog/rule/tableTimeline";
import { ganttDayTrackWidth } from "../../../../packages/shared/src/catalog/runtime/tableTimelineDates";
import { tableTimelineShapes } from "@/builder/catalogRuntime/tableTimelineShapes";
import type { CatalogCompositionRoot } from "../../../../packages/shared/src/catalog/runtime/compositionRoot";
import type { CatalogRuleShapeInput } from "@/builder/catalogRuntime/rulePaint";

const css = document.createElement("style");
beforeAll(() => {
  css.textContent = styles;
  document.head.append(css);
  injectPreviewBaseStyles(document);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-22T17:00:00Z"));
});
afterAll(() => {
  css.remove();
  vi.useRealTimers();
});

describe("ADR-323 G6 Gantt 시간축", () => {
  it("0.5배의 11:30 전체 문자열이 DOM과 Canvas의 같은 눈금 안에 들어간다", async () => {
    const zone = "Australia/Lord_Howe",
      start = "2026-10-04";
    const props = {
      catalogTimelineZone: zone,
      catalogTimelineSource: JSON.stringify({
        scale: "day",
        start,
        zoom: 0.5,
        rows: [],
      }),
    };
    const width = ganttDayTrackWidth(
      Date.parse(start),
      0,
      zone,
      GANTT_HOUR_TICK_WIDTH,
    );
    const height = 40;
    const host = document.createElement("div");
    host.style.cssText = `position:relative;width:${width}px;height:${height}px`;
    document.body.append(host);
    const react = createRoot(host);
    try {
      const root = {
        domInputs: new Map([["table", { props }]]),
        subscribeDom: () => () => {},
        environmentLocale: "ko-KR",
      } as unknown as CatalogCompositionRoot;
      flushSync(() =>
        react.render(
          createElement(TableTimelineColumn, {
            root,
            owner: "table",
            part: "header",
            header: true,
          }),
        ),
      );
      const shapes = tableTimelineShapes(
        {
          node: { props: { catalogTimelinePart: "header" } },
          paintProps: { table: props, locale: "ko-KR" },
          type: "Column",
          rect: { width, height },
        } as unknown as CatalogRuleShapeInput,
        "sans-serif",
        (s) => s,
      );
      const ticks = Array.from(
        host.querySelectorAll<HTMLElement>('[data-gantt-tick="1"]'),
      );
      const labels = shapes
        .filter((s) => s.type === "text")
        .filter((s) => /^\d{2}:\d{2}$/.test(s.text));
      expect(ticks.map((t) => t.textContent)).toContain("11:30");
      // The production header reads its laid-out width from ResizeObserver.
      await vi.waitFor(() =>
        expect(labels.map((s) => s.text)).toEqual(
          ticks.map((t) => t.textContent),
        ),
      );
      await document.fonts.ready;
      for (const [i, tick] of ticks.entries()) {
        const range = document.createRange();
        range.selectNodeContents(tick);
        const text = range.getBoundingClientRect();
        expect(text.right).toBeLessThanOrEqual(
          tick.getBoundingClientRect().right,
        );
        expect(text.width).toBeLessThanOrEqual(Number(labels[i]!.maxWidth));
      }
    } finally {
      flushSync(() => react.unmount());
      host.remove();
    }
  });
  it.each(["day", "week", "month", "quarter", "year"])(
    "%s 눈금과 오늘, 작업·요약·마일스톤의 Canvas 좌표가 Chrome과 일치한다",
    async (scale) => {
      const props = {
        catalogTimelineZone: "UTC",
        catalogTimelineSource: JSON.stringify({
          scale,
          start: "2026-11-22",
          end: "2026-11-29",
          weekends: true,
          today: true,
          rows: [
            { key: "group", title: "Group" },
            {
              key: "task",
              parentKey: "group",
              title: "Build",
              start: scale === "day" ? "2026-11-22T06:00Z" : "2026-11-23",
              end: scale === "day" ? "2026-11-22T18:00Z" : "2026-11-26",
              progress: 40,
              predecessors: ["milestone"],
            },
            {
              key: "milestone",
              parentKey: "group",
              title: "Ship",
              start: scale === "day" ? "2026-11-22T20:00Z" : "2026-11-27",
            },
          ],
        }),
      };
      const root = {
        runtime: { graph: { getEntry: () => undefined } },
        domInputs: new Map([["table", { props }]]),
        subscribeDom: () => () => {},
        environmentLocale: "en-US",
      } as unknown as CatalogCompositionRoot;
      const host = document.createElement("div");
      const width = 560,
        height = 36;
      host.style.cssText = "width:560px;height:36px;position:relative";
      document.body.append(host);
      const react = createRoot(host);
      const near = (a: number, b: number) =>
        expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
      try {
        for (const key of ["header", "task", "group", "milestone"]) {
          const header = key === "header";
          flushSync(() =>
            react.render(
              createElement(TableTimelineColumn, {
                root,
                owner: "table",
                runtime: {
                  revisionOf: () => 0,
                  handlersOf: () => ({}),
                  overrideOf: () => undefined,
                  subscribe: () => () => {},
                },
                part: key,
                header,
              }),
            ),
          );
          const shapes = tableTimelineShapes(
            {
              node: { props: { catalogTimelinePart: key } },
              paintProps: { table: props, locale: "en-US" },
              type: header ? "Column" : "Cell",
              rect: { width, height },
            } as unknown as CatalogRuleShapeInput,
            "sans-serif",
            (s) => s,
          );
          const start = host.getBoundingClientRect();
          const today = host
            .querySelector("[data-gantt-today]")!
            .getBoundingClientRect();
          const accent = shapes.filter(
            (s) => s.type === "rect" && s.fill === "{color.accent}",
          );
          const line = accent[0]!;
          if (line.type !== "rect") throw Error("missing today");
          near(today.left - start.left, line.x);
          near(today.width, Number(line.width));
          const weekendRects = shapes.filter(
            (s): s is Extract<typeof s, { type: "rect" }> =>
              s.type === "rect" && s.fill === "{color.neutral-subtle}",
          );
          const weekends = Array.from(
            host.querySelectorAll("[data-gantt-weekend]"),
          );
          const hatches = shapes.filter((shape) => shape.type === "gradient");
          expect(hatches).toHaveLength(header ? 0 : weekends.length);
          expect(weekends.length).toBe(weekendRects.length);
          if (scale === "day" || scale === "week")
            expect(weekends.length).toBeGreaterThan(0);
          weekends.forEach((el, i) => {
            const box = el.getBoundingClientRect(),
              rect = weekendRects[i]!;
            const image = getComputedStyle(el).backgroundImage;
            if (header) expect(image).toBe("none");
            else {
              expect(image).toContain("repeating-linear-gradient(135deg");
              expect(image).toMatch(/5px.*6px/);
              const hatch = hatches[i]!;
              expect(hatch).toMatchObject({
                x: rect.x,
                y: rect.y,
                width: rect.width,
                height: rect.height,
              });
              expect(hatch.gradient.repeatVector![0]).toBeCloseTo(
                6 / Math.SQRT2,
              );
              expect(hatch.gradient.repeatVector![1]).toBeCloseTo(
                6 / Math.SQRT2,
              );
              expect(
                hatch.gradient.stops.map((stop) => [stop.offset, stop.alpha]),
              ).toEqual([
                [0, 0],
                [5 / 6, 0],
                [5 / 6, 0.35],
                [1, 0.35],
              ]);
            }
            if (rect.type === "rect") {
              expect(rect.fillAlpha).toBe(header ? 0.4 : 0.25);
              near(box.left - start.left, rect.x);
              near(box.width, Number(rect.width));
              near(box.top - start.top, rect.y);
              near(box.height, Number(rect.height));
            }
          });
          if (header) {
            const rows = Array.from(
              host.querySelectorAll("[data-gantt-header-row]"),
            );
            expect(
              rows.map((row) => row.getAttribute("data-gantt-header-row")),
            ).toEqual(["periods", "units"]);
            const dividers = shapes.filter(
              (s) =>
                s.type === "rect" &&
                s.width === width &&
                s.height === 1 &&
                s.fill === "{color.border}",
            );
            expect(dividers).toHaveLength(2);
            rows.forEach((row, i) => {
              const box = row.getBoundingClientRect();
              const divider = dividers[i]!;
              if (divider.type !== "rect")
                throw Error("missing header divider");
              near(box.top - start.top, (i * height) / 2);
              near(box.bottom - start.top - 1, divider.y);
              expect(getComputedStyle(row).borderBottomWidth).toBe(
                i === 0 ? "1px" : "0px",
              );
              expect(
                row.querySelectorAll(`[data-gantt-tick="${i}"]`).length,
              ).toBe(row.childElementCount);
            });
            const elements = Array.from(
              host.querySelectorAll("[data-gantt-tick]"),
            );
            const labels = shapes.filter((s) => s.type === "text");
            expect(labels.map((s) => s.text)).toEqual(
              elements.map((el) => el.textContent),
            );
            elements.forEach((el, i) => {
              const box = el.getBoundingClientRect();
              const label = labels[i]!;
              near(box.left - start.left + 3, Number(label.x));
              near(box.top - start.top + box.height / 2, Number(label.y));
              const unit = el.parentElement === rows[1];
              expect(label.align).toBe(unit ? "center" : "left");
              expect(getComputedStyle(el).textAlign).toBe(
                unit ? "center" : "start",
              );
            });
            if (scale === "day") {
              expect(elements.length).toBe(25);
              near(today.left - start.left, (width * 17) / 24);
            }
          } else {
            const el = host.querySelector<HTMLElement>("[data-gantt-bar]")!;
            const box = el.getBoundingClientRect();
            if (key === "group") {
              expect(el.getAttribute("role")).toBe("img");
              expect(el.tabIndex).toBe(-1);
            } else expect(el.tagName).toBe("BUTTON");
            expect(el.ariaLabel).toContain(
              key === "group" ? "Group" : key === "task" ? "Build" : "Ship",
            );
            const shape =
              key === "milestone"
                ? shapes.find(
                    (s) =>
                      s.type === "path" &&
                      s.fill === "{color.gray}" &&
                      s.fillAlpha === 0.8,
                  )
                : shapes.find(
                    (s) =>
                      s.type === "rect" &&
                      s.fill === "{color.gray}" &&
                      s.fillAlpha === 0.2,
                  );
            if (shape?.type !== "rect" && shape?.type !== "path")
              throw Error("missing bar " + key);
            const painted = key === "milestone" ? el.firstElementChild : el;
            expect(painted?.getAttribute("style")).toContain(
              key === "milestone" ? "80%" : "20%",
            );
            near(box.left - start.left, Number(shape.x));
            near(box.top - start.top, Number(shape.y));
            near(box.width, Number(shape.width));
            near(box.height, Number(shape.height));
            const links = Array.from(
              host.querySelectorAll("[data-gantt-link=violated]"),
            );
            const paths = shapes.filter(
              (s) => s.type === "line" && s.stroke === "{color.negative}",
            );
            expect(links.length).toBe(paths.length);
            if (key === "task" || key === "milestone")
              expect(links.length).toBeGreaterThan(0);
            links.forEach((element, i) => {
              const link = element.getBoundingClientRect();
              const path = paths[i]!;
              if (path.type === "line") {
                expect(path.strokeDasharray).toEqual([3, 3]);
                near(link.left - start.left, Number(path.x1));
                near(link.top - start.top, Number(path.y1));
                near(link.width, Number(path.x2) - Number(path.x1) || 1);
                near(link.height, Number(path.y2) - Number(path.y1) || 1);
              }
              expect(element.getAttribute("aria-hidden")).toBe("true");
            });
            if (key === "task" && scale === "week") {
              const title = document
                .createTreeWalker(el, NodeFilter.SHOW_TEXT)
                .nextNode();
              expect(title?.textContent).toBe("Build");
              const range = document.createRange();
              range.selectNodeContents(title!);
              const canvasTitle = shapes.find(
                (s) => s.type === "text" && s.text === "Build",
              );
              if (canvasTitle?.type !== "text")
                throw Error("missing task title");
              const textLeft = range.getBoundingClientRect().left;
              near(textLeft - start.left, Number(canvasTitle.x));
              near(textLeft - box.left, 5);
              const handles = Array.from(
                el.querySelectorAll<HTMLElement>("[data-gantt-handle]"),
              );
              expect(handles.map((h) => h.dataset.ganttHandle)).toEqual([
                "start",
                "end",
                "progress",
              ]);
              const visibleHandles = () =>
                handles.filter(
                  (h) => getComputedStyle(h).visibility === "visible",
                );
              const barBody = { position: { x: 12, y: 4 } };
              await userEvent.hover(el, barBody);
              expect(visibleHandles()).toHaveLength(0);
              for (const handle of handles) {
                await userEvent.hover(handle.parentElement!);
                expect(visibleHandles()).toEqual([handle]);
                expect(handle.getBoundingClientRect().width).toBe(2);
                expect(handle.getBoundingClientRect().height).toBe(box.height);
              }
              await userEvent.hover(el, barBody);
              expect(visibleHandles()).toHaveLength(0);
              await userEvent.hover(host, { position: { x: 1, y: 1 } });
              expect(visibleHandles()).toHaveLength(0);
            }
            if (key === "task") {
              const progress = host
                .querySelector("[data-gantt-progress]")!
                .getBoundingClientRect();
              const fill = shapes.find(
                (s) =>
                  s.type === "rect" &&
                  s.fill === "{color.gray}" &&
                  s.fillAlpha === 0.4,
              );
              if (fill?.type !== "rect") throw Error("progress fill");
              near(progress.width, Number(fill.width));
              if (scale === "day") near(progress.width, 112);
            }
            if (scale === "day" && key === "task") {
              near(box.left - start.left, 140);
              near(box.width, 280);
              near(box.height, 18);
            }
          }
        }
      } finally {
        flushSync(() => react.unmount());
        host.remove();
      }
    },
  );
});
