import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type { Shape } from "@composition/rendering";
import { userEvent } from "vitest/browser";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import styles from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import TableTimelineColumn from "../../../../packages/shared/src/catalog/runtime/tableTimelineColumn.components";
import {
  GANTT_HOUR_TICK_WIDTH,
  GANTT_LINK,
  GANTT_METRICS,
} from "../../../../packages/shared/src/catalog/rule/tableTimeline";
import { GANTT_BAR_OPACITY } from "../../../../packages/shared/src/catalog/rule/ganttBarColors";
import { catalogRadiusPx } from "../../../../packages/shared/src/catalog/rule/themeRadius";
import { ganttDayTrackWidth } from "../../../../packages/shared/src/catalog/runtime/tableTimelineDates";
import { tableTimelineScene } from "../../../../packages/shared/src/catalog/runtime/tableTimelineScene";
import {
  ganttLineAt,
  ganttTodayFade,
  ganttTrackBackground,
} from "../../../../packages/shared/src/catalog/runtime/ganttTrackBackground";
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

/** Splits a computed background list at its top-level commas. */
const topLevel = (list: string) => {
  const parts: string[] = [];
  let depth = 0,
    from = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === "(") depth++;
    else if (list[i] === ")") depth--;
    else if (list[i] === "," && depth === 0) {
      parts.push(list.slice(from, i).trim());
      from = i + 1;
    }
  }
  parts.push(list.slice(from).trim());
  return parts;
};
/** Two values of a background size · position, each kept whole (a `calc()` has spaces). */
const pair = (value: string) => {
  const [a, b] = topLevel(value.replace(/\s+(?![^(]*\))/g, ","));
  return [a!, b ?? a!] as const;
};
/** The shapes with a clipping container's children in its place (the header's unit labels). */
const flatShapes = (shapes: Shape[]): Shape[] =>
  shapes.flatMap((shape) =>
    shape.type === "container" ? shape.children : [shape],
  );
const backgroundLayers = (el: HTMLElement) => {
  const style = getComputedStyle(el);
  const images = topLevel(style.backgroundImage),
    sizes = topLevel(style.backgroundSize),
    positions = topLevel(style.backgroundPosition);
  return images.map((image, i) => ({
    image,
    size: pair(sizes[i]!),
    position: pair(positions[i]!),
  }));
};
const length = (value: string, total: number) =>
  value.endsWith("%") ? (parseFloat(value) / 100) * total : parseFloat(value);
/** A background position: `p%` places p % of the layer at p % of the box (+ any px). */
const offset = (value: string, total: number, size: number) => {
  const percent = /(-?[\d.e+-]+)%/.exec(value),
    px = /(-?[\d.e+-]+)px/.exec(value);
  return (
    (percent ? (parseFloat(percent[1]!) / 100) * (total - size) : 0) +
    (px ? parseFloat(px[1]!) : 0)
  );
};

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
      const shapes = flatShapes(
        tableTimelineShapes(
          {
            node: { props: { catalogTimelinePart: "header" } },
            paintProps: { table: props, locale: "ko-KR" },
            type: "Column",
            rect: { width, height },
          } as unknown as CatalogRuleShapeInput,
          "sans-serif",
          (s) => s,
        ),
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
          const raw = tableTimelineShapes(
            {
              node: { props: { catalogTimelinePart: key } },
              paintProps: {
                table: props,
                locale: "en-US",
                ...(header ? {} : { bodyY: 0, bodyHeight: 4 * height }),
              },
              type: header ? "Column" : "Cell",
              rect: { width, height },
            } as unknown as CatalogRuleShapeInput,
            "sans-serif",
            (s) => s,
          );
          const shapes = flatShapes(raw);
          const start = host.getBoundingClientRect();
          const scene = tableTimelineScene(props, "en-US")!;
          // (The header's today line is an element, with a dot at its foot; the body's is one line
          //  down the Table's body — `Table.css` — at the same x: the Canvas cell draws its slice.)
          const today = host.querySelector("[data-gantt-today]");
          const line = shapes.find((s) =>
            header
              ? s.type === "rect" && s.fill === "{color.accent}"
              : s.type === "gradient" &&
                s.gradient.stops[0]?.color === "{color.accent}",
          )!;
          if (!line || (line.type !== "rect" && line.type !== "gradient"))
            throw Error("missing today");
          if (header) {
            const box = today!.getBoundingClientRect();
            near(box.left - start.left, line.x);
            near(box.width, Number(line.width));
            const dot = host
              .querySelector("[data-gantt-today-dot]")!
              .getBoundingClientRect();
            const dotShape = shapes.find(
              (s) => s.type === "roundRect" && s.fill === "{color.accent}",
            )!;
            if (dotShape.type !== "roundRect") throw Error("missing dot");
            near(dot.left - start.left, dotShape.x);
            near(dot.width, Number(dotShape.width));
            near(dot.bottom - start.top, dotShape.y + Number(dotShape.height));
          } else {
            // (2026-12-05 user 「day line 이 셀마다 생성하는것은 비효율」 → the Table's body draws it once:
            //  no element and no background in the row; the Canvas slice runs 1px into the row line.)
            expect(today).toBeNull();
            const track = host.querySelector<HTMLElement>(
              "[data-gantt-part=cell]",
            )!;
            expect(getComputedStyle(track).backgroundImage).toBe("none");
            near(scene.today! * width, line.x);
            expect(Number(line.width)).toBe(1);
            expect(Number(line.height)).toBe(height + 1);
            // (Under the dependency lines, as the DOM's background layer is under the track's link
            //  elements — Codex 종료 리뷰: the Canvas had drawn it over them.)
            const linkAt = shapes.findIndex(
              (s) => s.type === "line" && s.strokeAlpha === undefined,
            );
            if (key === "task") expect(linkAt).toBeGreaterThanOrEqual(0);
            if (linkAt >= 0) expect(shapes.indexOf(line)).toBeLessThan(linkAt);
          }
          const weekendRects = shapes.filter(
            (s): s is Extract<typeof s, { type: "rect" }> =>
              s.type === "rect" && s.fill === "{color.neutral-subtle}",
          );
          const hatches = shapes.filter(
            (shape): shape is Extract<Shape, { type: "gradient" }> =>
              shape.type === "gradient" && !!shape.gradient.repeatVector,
          );
          // (A hatch stands in a box clipped to the off day, its tile from the body's top.)
          const hatchBoxes = raw.filter(
            (shape): shape is Extract<Shape, { type: "container" }> =>
              shape.type === "container" &&
              shape.children[0]?.type === "gradient" &&
              !!shape.children[0].gradient.repeatVector,
          );
          if (header) {
            const weekends = Array.from(
              host.querySelectorAll("[data-gantt-weekend]"),
            );
            expect(hatches).toHaveLength(0);
            expect(weekends.length).toBe(weekendRects.length);
            if (scale === "day" || scale === "week")
              expect(weekends.length).toBeGreaterThan(0);
            weekends.forEach((el, i) => {
              const box = el.getBoundingClientRect(),
                rect = weekendRects[i]!;
              expect(getComputedStyle(el).backgroundImage).toBe("none");
              if (rect.type === "rect") {
                expect(rect.fillAlpha).toBe(0.4);
                near(box.left - start.left, rect.x);
                near(box.width, Number(rect.width));
                near(box.top - start.top, rect.y);
                near(box.height, Number(rect.height));
              }
            });
          } else {
            // The body's off days and minor ticks are the Table body's background layers
            // (`ganttTrackBackground` — `Table.css` `[data-gantt-body]::after`, from the axis' left
            // edge): drawn on a box the cell's size, each layer's box is read from the computed style.
            const track = host.querySelector<HTMLElement>(
              "[data-gantt-part=cell]",
            )!;
            expect(track.querySelector("[data-gantt-weekend]")).toBeNull();
            const probe = document.createElement("div");
            Object.assign(probe.style, ganttTrackBackground(scene), {
              position: "absolute",
              inset: "0",
            });
            host.append(probe);
            const layers = backgroundLayers(probe);
            probe.remove();
            const boxOf = (layer: (typeof layers)[number]) => {
              const w = length(layer.size[0], width),
                h = length(layer.size[1], height);
              return {
                x: offset(layer.position[0], width, w),
                y: offset(layer.position[1], height, h),
                width: w,
                height: h,
              };
            };
            const hatchLayers = layers.filter((l) =>
              l.image.startsWith("repeating-linear-gradient(135deg"),
            );
            const tintLayers = layers.filter(
              (l, i) => i > 0 && layers[i - 1]!.image.startsWith("repeating"),
            );
            expect(hatches).toHaveLength(weekendRects.length);
            expect(hatchLayers.length).toBe(weekendRects.length);
            if (scale === "day" || scale === "week")
              expect(hatchLayers.length).toBeGreaterThan(0);
            hatchLayers.forEach((layer, i) => {
              const rect = weekendRects[i]!,
                hatch = hatches[i]!;
              expect(layer.image).toMatch(/5px.*6px/);
              expect(tintLayers[i]!.image).toMatch(/\/ 0\.25\)/);
              const box = boxOf(layer);
              expect(boxOf(tintLayers[i]!)).toEqual(box);
              expect(hatchBoxes[i]).toMatchObject({
                x: rect.x,
                y: rect.y,
                width: rect.width,
                height: rect.height,
                clip: true,
              });
              // (At the body's top: the tile starts at the box's.)
              expect(hatch).toMatchObject({ x: 0, y: -0, width: rect.width });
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
              if (rect.type === "rect") {
                expect(rect.fillAlpha).toBe(0.25);
                near(box.x, rect.x);
                near(box.width, Number(rect.width));
                near(box.y, rect.y);
                near(box.height, Number(rect.height));
              }
            });
            // Minor ticks: 1px lines from the Canvas box's x (a box from the tick — not a stroke
            // around it, 2026-12-24); the divider: the bottom 1px row.
            const tickLines = shapes.filter(
              (s): s is Extract<typeof s, { type: "rect" }> =>
                s.type === "rect" &&
                s.width === 1 &&
                s.fill === "{color.border}" &&
                s.fillAlpha === 0.4,
            );
            const tickLayers = layers.filter((l) => l.size[0] === "1px");
            expect(tickLayers.length).toBe(tickLines.length);
            expect(tickLines.length).toBeGreaterThan(0);
            tickLayers.forEach((layer, i) => {
              const box = boxOf(layer);
              // (Exact: a percentage alone would put the line at x·(W − 1) — off by up to 1px.)
              expect(Math.abs(box.x - Number(tickLines[i]!.x))).toBeLessThan(
                0.5,
              );
              expect(box.height).toBe(height);
            });
            const divider = layers.filter((l) => l.size[1] === "1px");
            const dividerShapes = shapes.filter(
              (s) =>
                s.type === "rect" &&
                s.height === 1 &&
                s.width === width &&
                s.fill === "{color.border}",
            );
            expect(divider.length).toBe(dividerShapes.length);
            divider.forEach((layer) => {
              const box = boxOf(layer);
              expect(box).toEqual({ x: 0, y: height - 1, width, height: 1 });
            });
          }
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
            // (The periods' line alone: the units' is the surrounding Column's bottom line — a
            //  second one here covered it in the border color, 2026-12-24.)
            expect(dividers).toHaveLength(1);
            rows.forEach((row, i) => {
              const box = row.getBoundingClientRect();
              near(box.top - start.top, (i * height) / 2);
              if (i === 0) {
                const divider = dividers[0]!;
                if (divider.type !== "rect")
                  throw Error("missing header divider");
                near(box.bottom - start.top - 1, divider.y);
              }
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
              expect(label.fontSize).toBe(GANTT_METRICS.tickFont);
              expect(label.fontWeight).toBe(GANTT_METRICS.tickWeight);
              expect(label.fill).toBe("{color.neutral-subdued}");
              const tickStyle = getComputedStyle(el);
              expect(tickStyle.fontSize).toBe(GANTT_METRICS.tickFont + "px");
              expect(tickStyle.fontWeight).toBe(
                String(GANTT_METRICS.tickWeight),
              );
              expect(getComputedStyle(el).textAlign).toBe(
                unit ? "center" : "start",
              );
            });
            if (scale === "day") {
              expect(elements.length).toBe(25);
              near(
                today!.getBoundingClientRect().left - start.left,
                (width * 17) / 24,
              );
            }
          } else {
            const el = host.querySelector<HTMLElement>("[data-gantt-bar]")!;
            const box = el.getBoundingClientRect();
            if (key === "group") {
              expect(el.getAttribute("role")).toBe("img");
              expect(el.tabIndex).toBe(-1);
              // The summary line's end marks and its percent text stand at the same places.
              const caps = Array.from(
                el.querySelectorAll("[data-gantt-summary-cap]"),
              );
              const capShapes = shapes.filter(
                (s): s is Extract<typeof s, { type: "roundRect" }> =>
                  s.type === "roundRect" &&
                  s.width === GANTT_METRICS.summaryCapWidth &&
                  s.height === GANTT_METRICS.summaryCapHeight,
              );
              expect(caps.length).toBe(capShapes.length);
              expect(caps.length).toBeGreaterThan(0);
              caps.forEach((cap, i) => {
                const capBox = cap.getBoundingClientRect();
                near(capBox.left - start.left, capShapes[i]!.x);
                near(capBox.top - start.top, capShapes[i]!.y);
                near(capBox.width, GANTT_METRICS.summaryCapWidth);
                near(capBox.height, GANTT_METRICS.summaryCapHeight);
              });
              const percentEl = el.querySelector("[data-gantt-summary-label]");
              const percentShape = shapes.find(
                (s) => s.type === "text" && s.text === "40%",
              );
              expect(Boolean(percentEl)).toBe(Boolean(percentShape));
              if (percentEl && percentShape?.type === "text") {
                expect(percentEl.textContent).toBe("40%");
                near(
                  percentEl.getBoundingClientRect().left - start.left,
                  Number(percentShape.x),
                );
              }
            } else expect(el.tagName).toBe("BUTTON");
            expect(el.ariaLabel).toContain(
              key === "group" ? "Group" : key === "task" ? "Build" : "Ship",
            );
            const shape =
              key === "milestone"
                ? shapes.find(
                    (s) =>
                      s.type === "path" &&
                      s.fill === "{color.accent}" &&
                      s.fillAlpha === GANTT_BAR_OPACITY.milestone,
                  )
                : shapes.find(
                    (s) =>
                      s.type === "roundRect" &&
                      // (색을 정하지 않은 작업은 accent, 묶음은 회색 — shadcn.io)
                      s.fill ===
                        (key === "group" ? "{color.gray}" : "{color.accent}") &&
                      s.fillAlpha === GANTT_BAR_OPACITY.base,
                  );
            if (shape?.type !== "roundRect" && shape?.type !== "path")
              throw Error("missing bar " + key);
            // The corners are one value on both sides (ReUI block shape, 2026-12-03).
            if (shape.type === "roundRect") {
              const corner =
                key === "group"
                  ? GANTT_METRICS.summaryHeight / 2
                  : catalogRadiusPx(GANTT_METRICS.taskRadius);
              expect(shape.radius).toBe(corner);
              expect(getComputedStyle(el).borderRadius).toBe(corner + "px");
            }
            const painted = key === "milestone" ? el.firstElementChild : el;
            expect(painted?.getAttribute("style")).toContain(
              key === "milestone" ? "52%" : "20%",
            );
            near(box.left - start.left, Number(shape.x));
            near(box.top - start.top, Number(shape.y));
            near(box.width, Number(shape.width));
            near(box.height, Number(shape.height));
            const links = Array.from(
              host.querySelectorAll("[data-gantt-link=violated] > line"),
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
                near(link.width, Number(path.x2) - Number(path.x1));
                near(link.height, Number(path.y2) - Number(path.y1));
                near(
                  parseFloat(getComputedStyle(element).strokeWidth),
                  Number(path.strokeWidth),
                );
              }
              expect(element.closest("[aria-hidden=true]")).not.toBeNull();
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
              near(textLeft - box.left, GANTT_METRICS.labelInset);
              expect(canvasTitle.fontSize).toBe(GANTT_METRICS.labelFont);
              expect(canvasTitle.fontWeight).toBe(GANTT_METRICS.labelWeight);
              const titleStyle = getComputedStyle(title!.parentElement!);
              expect(titleStyle.fontSize).toBe(GANTT_METRICS.labelFont + "px");
              expect(titleStyle.fontWeight).toBe(
                String(GANTT_METRICS.labelWeight),
              );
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
                  s.type === "roundRect" &&
                  s.fill === "{color.accent}" &&
                  s.fillAlpha === GANTT_BAR_OPACITY.progress,
              );
              if (fill?.type !== "roundRect") throw Error("progress fill");
              near(progress.width, Number(fill.width));
              // The fill is a bar of its own: the bar's corners at both ends, no line at its end
              // (2026-12-28 — shadcn.io `gantt-default`; ReUI's 65% line before).
              const fillStyle = getComputedStyle(
                host.querySelector("[data-gantt-progress]")!,
              );
              expect(fillStyle.borderRadius).toBe(fill.radius + "px");
              expect(fillStyle.borderInlineEndWidth).toBe("0px");
              if (scale === "day") near(progress.width, 112);
            }
            if (scale === "day" && key === "task") {
              near(box.left - start.left, 140);
              near(box.width, 280);
              near(box.height, GANTT_METRICS.taskHeight);
            }
          }
        }
      } finally {
        flushSync(() => react.unmount());
        host.remove();
      }
    },
  );
  it("좁은 막대의 이름은 고르기 전에도 막대 뒤에 선다 (DOM · Canvas 같은 자리)", async () => {
    const props = {
      catalogTimelineZone: "UTC",
      catalogTimelineSource: JSON.stringify({
        scale: "week",
        start: "2026-11-22",
        end: "2026-11-29",
        rows: [
          {
            key: "short",
            title: "Scope review",
            start: "2026-11-25",
            end: "2026-11-26",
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
      height = 40;
    host.style.cssText = `width:${width}px;height:${height}px;position:relative`;
    document.body.append(host);
    const react = createRoot(host);
    try {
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
            part: "short",
            header: false,
          }),
        ),
      );
      const shapes = tableTimelineShapes(
        {
          node: { props: { catalogTimelinePart: "short" } },
          paintProps: { table: props, locale: "en-US" },
          type: "Cell",
          rect: { width, height },
        } as unknown as CatalogRuleShapeInput,
        "sans-serif",
        (s) => s,
      );
      const bar = host
        .querySelector("[data-gantt-bar=task]")!
        .getBoundingClientRect();
      expect(bar.width).toBeLessThan(GANTT_METRICS.autoLabelWidth);
      const start = host.getBoundingClientRect();
      const title = shapes.find(
        (s) => s.type === "text" && s.text === "Scope review",
      );
      if (title?.type !== "text") throw Error("missing title");
      await vi.waitFor(() =>
        expect(host.querySelector("[data-gantt-outside-label]")).toBeTruthy(),
      );
      const label = host
        .querySelector("[data-gantt-outside-label]")!
        .getBoundingClientRect();
      const gap = GANTT_METRICS.outsideLabelGap;
      expect(Math.abs(label.left - bar.right - gap)).toBeLessThanOrEqual(1);
      expect(
        Math.abs(label.left - start.left - Number(title.x)),
      ).toBeLessThanOrEqual(1);
    } finally {
      flushSync(() => react.unmount());
      host.remove();
    }
  });
  it("시간축 끝에 붙은 좁은 막대의 이름은 막대 안에 남는다 (뒤에 자리가 없다)", async () => {
    const props = {
      catalogTimelineZone: "UTC",
      catalogTimelineSource: JSON.stringify({
        scale: "week",
        start: "2026-11-22",
        end: "2026-11-29",
        rows: [
          {
            key: "short",
            title: "Scope review",
            start: "2026-11-28",
            end: "2026-11-29",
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
      height = 40;
    host.style.cssText = `width:${width}px;height:${height}px;position:relative`;
    document.body.append(host);
    const react = createRoot(host);
    try {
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
            part: "short",
            header: false,
          }),
        ),
      );
      const shapes = tableTimelineShapes(
        {
          node: { props: { catalogTimelinePart: "short" } },
          paintProps: { table: props, locale: "en-US" },
          type: "Cell",
          rect: { width, height },
        } as unknown as CatalogRuleShapeInput,
        "sans-serif",
        (s) => s,
      );
      const bar = host
        .querySelector("[data-gantt-bar=task]")!
        .getBoundingClientRect();
      expect(bar.width).toBeLessThan(GANTT_METRICS.autoLabelWidth);
      const start = host.getBoundingClientRect();
      const title = shapes.find(
        (s) => s.type === "text" && s.text === "Scope review",
      );
      if (title?.type !== "text") throw Error("missing title");
      // (The header width the DOM reads arrives a frame later — the name must not flip then.)
      await new Promise((done) => requestAnimationFrame(() => done(null)));
      expect(host.querySelector("[data-gantt-outside-label]")).toBeNull();
      expect(
        host.querySelector("[data-gantt-bar=task]")!.textContent,
      ).toContain("Scope review");
      expect(
        Math.abs(
          bar.left - start.left + GANTT_METRICS.labelInset - Number(title.x),
        ),
      ).toBeLessThanOrEqual(1);
      expect(Number(title.maxWidth)).toBeGreaterThan(0);
    } finally {
      flushSync(() => react.unmount());
      host.remove();
    }
  });
  it("화면 밖 일정 표시는 양쪽 다 가장자리의 20px 원이다", () => {
    const props = {
      catalogTimelineZone: "UTC",
      catalogTimelineSource: JSON.stringify({
        scale: "week",
        start: "2026-11-22",
        end: "2026-11-29",
        rows: [
          {
            key: "later",
            title: "Later",
            start: "2026-12-10",
            end: "2026-12-11",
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
      height = 40;
    host.style.cssText = `width:${width}px;height:${height}px;position:relative`;
    document.body.append(host);
    const react = createRoot(host);
    try {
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
              schedule: {
                tables: {
                  setTableState: () => {},
                  tableState: () => ({}),
                  subscribeTimelineView: () => () => {},
                },
              },
            } as never,
            part: "later",
            header: false,
          }),
        ),
      );
      const shapes = tableTimelineShapes(
        {
          node: { props: { catalogTimelinePart: "later" } },
          paintProps: { table: props, locale: "en-US" },
          type: "Cell",
          rect: { width, height },
        } as unknown as CatalogRuleShapeInput,
        "sans-serif",
        (s) => s,
      );
      const chip = host.querySelector<HTMLElement>(
        "[data-gantt-offscreen=right]",
      )!;
      expect(chip.tagName).toBe("BUTTON");
      const box = chip.getBoundingClientRect(),
        start = host.getBoundingClientRect();
      const circle = shapes.find((s) => s.type === "circle");
      if (circle?.type !== "circle") throw Error("missing chip");
      const size = GANTT_METRICS.offscreenChip;
      expect(box.width).toBe(size);
      expect(box.height).toBe(size);
      expect(getComputedStyle(chip).borderRadius).toBe("50%");
      expect(
        Math.abs(box.left + size / 2 - start.left - circle.x),
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(box.top + size / 2 - start.top - circle.y),
      ).toBeLessThanOrEqual(1);
      expect(start.right - box.right).toBe(GANTT_METRICS.offscreenChipInset);
      const arrow = shapes.find((s) => s.type === "text" && s.text === "›");
      expect(arrow && "align" in arrow && arrow.align).toBe("center");
      expect(chip.textContent).toBe("›");
    } finally {
      flushSync(() => react.unmount());
      host.remove();
    }
  });

  it("표 본문 상자가 오늘 선 · 격자를 행 아래 한 층으로 한 번 그린다 (Table.css)", () => {
    // (2026-12-05 — the RAC Table's body box: the virtualizer content, `Table.css`
    //  `[data-gantt-body]`. The structure RAC draws: Table > content > body box > TableBody.)
    const table = document.createElement("div");
    table.className = "react-aria-Table";
    table.setAttribute("role", "treegrid");
    table.setAttribute("data-gantt-body", "");
    // (It has a pinned row — the Table says so, `domBinding` `data-pinned-rows`: the pinned feature's
    //  `:has` rules read only a pinned Table since ADR-315 Phase 7, `d80f15016`.)
    table.setAttribute("data-pinned-rows", "");
    table.style.cssText = "position:relative;width:800px;height:300px";
    table.style.setProperty("--gantt-axis-left", "200px");
    // (Start · End shown after the axis: the axis is 500 of the 600 after the list.)
    table.style.setProperty("--gantt-axis-width", "500px");
    table.style.setProperty(
      "--gantt-grid-image",
      `${ganttTodayFade}, linear-gradient(red, red)`,
    );
    table.style.setProperty("--gantt-grid-size", "1px 100%, 1px 100%");
    table.style.setProperty(
      "--gantt-grid-position",
      `${ganttLineAt(0.25)}, 0 0`,
    );
    const content = document.createElement("div");
    content.setAttribute("role", "presentation");
    content.style.cssText = "position:relative;width:800px;height:300px";
    const body = document.createElement("div");
    body.setAttribute("role", "presentation");
    body.style.cssText =
      "position:absolute;top:40px;left:0;width:800px;height:240px";
    const rows = document.createElement("div");
    rows.className = "react-aria-TableBody";
    rows.setAttribute("role", "rowgroup");
    // (RAC's virtual row box: `z-index: 0` · layout containment inline — a stacking context.)
    const rowBox = document.createElement("div");
    rowBox.setAttribute("role", "presentation");
    rowBox.style.cssText =
      "position:absolute;top:0;left:0;width:800px;height:40px;z-index:0;contain:size layout style";
    const row = document.createElement("div");
    row.className = "react-aria-Row";
    row.setAttribute("role", "row");
    row.setAttribute("data-hovered", "true");
    // (The time axis' cell box — with pinned columns every box takes its row's paint.)
    const cellBox = document.createElement("div");
    cellBox.setAttribute("role", "presentation");
    cellBox.style.cssText = "position:absolute;z-index:1";
    const cell = document.createElement("div");
    cell.className = "react-aria-Cell";
    cell.setAttribute("role", "gridcell");
    const track = document.createElement("span");
    track.setAttribute("data-gantt-part", "cell");
    cell.append(track);
    cellBox.append(cell);
    row.append(cellBox);
    rowBox.append(row);
    // (A pinned row's box keeps its stacking — it stays over the rows scrolling under it.)
    const pinnedBox = document.createElement("div");
    pinnedBox.setAttribute("role", "presentation");
    pinnedBox.style.cssText =
      "position:absolute;top:40px;left:0;width:800px;height:40px;z-index:1;contain:size layout style";
    const pinned = document.createElement("div");
    pinned.className = "react-aria-Row";
    pinned.setAttribute("role", "row");
    pinned.setAttribute("data-pinned-row", "top");
    pinnedBox.append(pinned);
    rows.append(rowBox, pinnedBox);
    body.append(rows);
    content.append(body);
    table.append(content);
    document.body.append(table);
    try {
      const layer = getComputedStyle(body, "::after");
      expect(layer.content).not.toBe("none");
      // (The axis' box — its left edge and width, as tall as the body — under the rows.)
      expect(layer.left).toBe("200px");
      expect(layer.width).toBe("500px");
      expect(layer.height).toBe("240px");
      // (Over the rows' paint, under the cells: the rows are no stacking contexts here.)
      expect(layer.zIndex).toBe("0");
      expect(getComputedStyle(rowBox).zIndex).toBe("auto");
      expect(getComputedStyle(rowBox).contain).not.toMatch(/layout/);
      expect(getComputedStyle(row).transform).toBe("none");
      // (Over the other rows' pinned cells — RAC's `z-index: 1000` — now loose in the body box.)
      expect(Number(getComputedStyle(pinnedBox).zIndex)).toBeGreaterThan(1000);
      expect(getComputedStyle(pinnedBox).contain).toMatch(/layout/);
      // (A striped row under pinned columns — the Table's rule hands every box its row's paint: the
      //  time axis' cell box and cell stay see-through.)
      table.setAttribute("data-node-table", "");
      table.setAttribute("data-pinned-columns", "start");
      row.style.backgroundColor = "rgb(248, 248, 248)";
      expect(getComputedStyle(pinnedBox).backgroundColor).not.toBe(
        "rgba(0, 0, 0, 0)",
      );
      expect(getComputedStyle(cellBox).backgroundColor).toBe(
        "rgba(0, 0, 0, 0)",
      );
      expect(getComputedStyle(cell).backgroundColor).toBe("rgba(0, 0, 0, 0)");
      row.style.backgroundColor = "";
      table.removeAttribute("data-pinned-columns");
      expect(getComputedStyle(body).isolation).toBe("isolate");
      const images = topLevel(layer.backgroundImage);
      expect(images).toHaveLength(2);
      expect(images[0]).toMatch(/^linear-gradient\(/);
      // (The today line at 0.25 of the axis: 0.25 × 500 = 125.)
      const position = topLevel(layer.backgroundPosition)[0]!;
      expect(offset(pair(position)[0], 500, 1)).toBeCloseTo(125, 1);
      // (A hovered · pressed row lets the layer show through — 2026-12-06 사용자 「Gantt 행 배경 반투명」,
      //  S2's 7 · 10 % overlay.)
      const alpha = (color: string) =>
        /\/\s*([\d.]+)\)$/.exec(color)?.[1] ??
        /rgba\([^)]*,\s*([\d.]+)\)$/.exec(color)?.[1] ??
        "1";
      expect(Number(alpha(getComputedStyle(row).backgroundColor))).toBeCloseTo(
        0.07,
        2,
      );
      row.setAttribute("data-pressed", "true");
      expect(Number(alpha(getComputedStyle(row).backgroundColor))).toBeCloseTo(
        0.1,
        2,
      );
      // (A selected row keeps the Table's accent — the Canvas's Row rule paints the same.)
      row.removeAttribute("data-hovered");
      row.removeAttribute("data-pressed");
      row.setAttribute("data-selected", "true");
      expect(Number(alpha(getComputedStyle(row).backgroundColor))).toBe(1);
      // (No Gantt marker: nothing.)
      table.removeAttribute("data-gantt-body");
      expect(getComputedStyle(body, "::after").content).toBe("none");
    } finally {
      table.remove();
    }
  });
  it("「더 보기」 · 「페이지」 의 표 (tbody) 도 본문 층을 같은 자리에 그린다 (Table.css)", () => {
    // (RAC's non-virtual Table is a `table`: `thead` + `tbody` — the `tbody` is the body box.)
    const table = document.createElement("table");
    table.className = "react-aria-Table";
    table.setAttribute("role", "treegrid");
    table.setAttribute("data-gantt-body", "");
    table.style.cssText = "width:800px;border-spacing:0";
    table.style.setProperty("--gantt-axis-left", "200px");
    table.style.setProperty("--gantt-axis-width", "600px");
    table.style.setProperty("--gantt-grid-image", "linear-gradient(red, red)");
    table.style.setProperty("--gantt-grid-size", "1px 100%");
    table.style.setProperty("--gantt-grid-position", "0 0");
    const body = document.createElement("tbody");
    body.className = "react-aria-TableBody";
    for (let i = 0; i < 3; i++) {
      const tr = document.createElement("tr");
      tr.innerHTML = '<td style="height:40px;padding:0"></td>';
      body.append(tr);
    }
    table.append(body);
    document.body.append(table);
    try {
      const layer = getComputedStyle(body, "::after");
      expect(layer.content).not.toBe("none");
      expect(layer.left).toBe("200px");
      expect(parseFloat(layer.height)).toBe(
        body.getBoundingClientRect().height,
      );
      expect(getComputedStyle(body).position).toBe("relative");
      // (A pinned row over the other rows' pinned cells — `[data-pinned]` cells are z 1.)
      body.firstElementChild!.setAttribute("data-pinned-row", "top");
      (body.firstElementChild as HTMLElement).className = "react-aria-Row";
      expect(
        Number(getComputedStyle(body.firstElementChild!).zIndex),
      ).toBeGreaterThan(1);
    } finally {
      table.remove();
    }
  });

  // 2026-12-28 — shadcn.io `gantt-default`: a light line 1.25 wide, elbows of 4px, an open arrow.
  it("의존선의 곧은 조각 · 모서리 · 화살촉이 DOM과 Canvas의 같은 자리에 있다", async () => {
    const props = {
      catalogTimelineZone: "UTC",
      catalogTimelineSource: JSON.stringify({
        scale: "week",
        start: "2026-11-22",
        end: "2026-11-29",
        rows: [
          { key: "a", title: "A", start: "2026-11-23", end: "2026-11-24" },
          { key: "pass", title: "", start: "2026-11-22", end: "2026-11-23" },
          {
            key: "b",
            title: "B",
            start: "2026-11-26",
            end: "2026-11-27",
            predecessors: ["a"],
          },
          // (바로 이어진 작업 — 행 경계로 되돌아가는 선)
          {
            key: "c",
            title: "C",
            start: "2026-11-27",
            end: "2026-11-28",
            predecessors: ["b"],
          },
          {
            key: "m",
            title: "M",
            start: "2026-11-28T12:00:00Z",
            end: "2026-11-28T12:00:00Z",
            predecessors: ["c"],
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
    const width = 700,
      height = 40;
    let bends = 0,
      arrows = 0;
    for (const part of ["a", "pass", "b", "c", "m"]) {
      const host = document.createElement("div");
      host.style.cssText = `width:${width}px;height:${height}px;position:relative`;
      document.body.append(host);
      const react = createRoot(host);
      try {
        flushSync(() =>
          react.render(
            createElement(TableTimelineColumn, {
              root,
              owner: "table",
              part,
              header: false,
            }),
          ),
        );
        const raw = tableTimelineShapes(
          {
            node: { props: { catalogTimelinePart: part } },
            paintProps: { table: props, locale: "en-US" },
            type: "Cell",
            rect: { width, height },
          } as unknown as CatalogRuleShapeInput,
          "sans-serif",
          (s) => s,
        );
        const shapes = flatShapes(raw).filter(
          (s): s is Extract<Shape, { type: "line" | "path" }> =>
            (s.type === "line" || s.type === "path") &&
            s.stroke === GANTT_LINK.color,
        );
        const start = host.getBoundingClientRect();
        const near = (a: number, b: number) =>
          expect(Math.abs(a - b)).toBeLessThan(0.1);
        const lines = shapes.filter((s) => s.type === "line");
        const rects = [
          ...host.querySelectorAll("[data-gantt-link=normal] > rect"),
        ].map((el) => el.getBoundingClientRect());
        expect(rects.length).toBe(lines.length);
        expect(rects.length).toBeGreaterThan(0);
        rects.forEach((box, i) => {
          const line = lines[i]!;
          expect(line.strokeWidth).toBe(1.25);
          const flat = line.y1 === line.y2;
          const half = 1.25 / 2;
          near(box.left - start.left, Number(line.x1) - (flat ? 0 : half));
          near(box.top - start.top, Number(line.y1) - (flat ? half : 0));
          near(
            flat ? box.width : box.height,
            flat
              ? Number(line.x2) - Number(line.x1)
              : Number(line.y2) - Number(line.y1),
          );
          near(flat ? box.height : box.width, 1.25);
        });
        const paths = shapes.filter((s) => s.type === "path");
        const drawn = [
          ...host.querySelectorAll<SVGPathElement>("[data-gantt-link] path"),
        ];
        expect(drawn.length).toBe(paths.length);
        drawn.forEach((el, i) => {
          const probe = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "path",
          );
          probe.setAttribute("d", paths[i]!.d);
          el.ownerSVGElement!.closest("[data-gantt-links]")!.append(probe);
          const want = probe.getBBox(),
            box = el.getBoundingClientRect();
          near(box.left - start.left, want.x);
          near(box.top - start.top, want.y);
          near(box.width, want.width);
          near(box.height, want.height);
          probe.remove();
          if (want.width > 4.2 || want.height > 4.2) arrows++;
          else bends++;
        });
        expect(
          getComputedStyle(host.querySelector("[data-gantt-links]")!).color,
        ).toBe("rgb(198, 198, 198)");
        // (이정표로 가는 화살촉은 마름모의 왼쪽 끝에서 멈춘다)
        if (part === "m")
          near(
            drawn.at(-1)!.getBoundingClientRect().right,
            host
              .querySelector("[data-gantt-bar=milestone]")!
              .getBoundingClientRect().left,
          );
        // (행 줄의 1px 을 건너 다음 행의 조각까지 이어진다)
        if (part === "pass") {
          near(rects[0]!.top - start.top, -0.5);
          near(rects[0]!.bottom - start.top, height + 1);
        }
      } finally {
        flushSync(() => react.unmount());
        host.remove();
      }
    }
    // (a → b · c → m: 모서리 2 · b → c: 4 — 행 경계의 둘은 두 행이 나눠 그린다)
    expect([bends, arrows]).toEqual([10, 3]);
  });
});
