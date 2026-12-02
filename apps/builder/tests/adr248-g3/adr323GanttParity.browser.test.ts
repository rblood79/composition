import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import styles from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import TableTimelineColumn from "../../../../packages/shared/src/catalog/runtime/tableTimelineColumn.components";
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
  it.each(["day", "week", "month", "quarter", "year"])(
    "%s 눈금과 오늘, 작업·요약·마일스톤의 Canvas 좌표가 Chrome과 일치한다",
    (scale) => {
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
            (s) => s.type === "rect" && s.fill === "{color.neutral-subtle}",
          );
          const weekends = Array.from(
            host.querySelectorAll("[data-gantt-weekend]"),
          );
          expect(weekends.length).toBe(weekendRects.length);
          if (scale === "day" || scale === "week")
            expect(weekends.length).toBeGreaterThan(0);
          weekends.forEach((el, i) => {
            const box = el.getBoundingClientRect(),
              rect = weekendRects[i]!;
            if (rect.type === "rect") {
              near(box.left - start.left, rect.x);
              near(box.width, Number(rect.width));
            }
          });
          if (header) {
            const elements = Array.from(
              host.querySelectorAll("[data-gantt-tick]"),
            );
            const labels = shapes.filter((s) => s.type === "text");
            expect(labels.map((s) => s.text)).toEqual(
              elements.map((el) => el.textContent),
            );
            elements.forEach((el, i) =>
              near(
                el.getBoundingClientRect().left - start.left + 3,
                Number(labels[i]!.x),
              ),
            );
            if (scale === "day") {
              expect(elements.length).toBe(25);
              near(today.left - start.left, (width * 17) / 24);
            }
          } else {
            const el =
              host.querySelector<HTMLButtonElement>("[data-gantt-bar]")!;
            const box = el.getBoundingClientRect();
            expect(el.tagName).toBe("BUTTON");
            expect(el.ariaLabel).toContain(
              key === "group" ? "Group" : key === "task" ? "Build" : "Ship",
            );
            const shape =
              key === "milestone"
                ? shapes.find(
                    (s) => s.type === "path" && s.fill === "{color.accent}",
                  )
                : accent[1];
            if (shape?.type !== "rect" && shape?.type !== "path")
              throw Error("missing bar " + key);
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
            if (key === "task") {
              const progress = host
                .querySelector("[data-gantt-progress]")!
                .getBoundingClientRect();
              const fill = shapes.find(
                (s) => s.type === "rect" && s.fill === "{color.accent-pressed}",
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
