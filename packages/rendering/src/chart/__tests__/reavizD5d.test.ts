/**
 * reaviz 옵션 5단계 D5d (사용자 2026-12-01 「기본값과 옵션까지 둘다」) — sunburst · bubble 모양 gradient (reaviz
 * `SunburstArc` · `Bubble` `gradient`), sankey 노드 불투명도 (`SankeyNode` `opacity` — 쉬면 0.9 · 가리키면 1), word
 * cloud 낱말 여백 (`WordCloud` `padding`). 기대값은 리터럴로 둔다.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor } from "../authoring";
import { networkFamily } from "../families/network";
import { sectorBounds } from "../families/network/tree";
import { layoutWords } from "../families/network/wordCloud";
import { loadChartFamily } from "../families/registry";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import { gradientAlphaAt, shapeFillGradient } from "../marks/gradientStops";
import type {
  ChartProps,
  ChartScene,
  FamilyChartType,
  PathMark,
  RectMark,
  TextMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("network");
});

const SIZE = { width: 480, height: 360 };
const scene = (
  type: FamilyChartType,
  patch: Partial<ChartProps> = {},
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(type).defaults,
      chartType: type,
      ...networkFamily.sampleProps(type),
      ...patch,
    } as ChartProps,
    networkFamily.sample(type),
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const fills = (s: ChartScene) =>
  s.marks.filter(
    (m): m is PathMark => m.kind === "path" && m.fillSeries !== undefined,
  );
const inked = (s: ChartScene) =>
  s.marks.filter(
    (m): m is TextMark => m.kind === "text" && m.inkOn !== undefined,
  );

describe("D5d — 모양 gradient 의 기하", () => {
  it("shapeFillGradient — 상자 아래 → 위, 0.3 → 80 % 1 에 흐리기를 곱한다", () => {
    expect(shapeFillGradient({ x: 10, y: 20, w: 30, h: 40 }, 0.5)).toEqual({
      x1: 10,
      y1: 60,
      x2: 10,
      y2: 20,
      stops: [
        { offset: 0, opacity: 0.15 },
        { offset: 0.8, opacity: 0.5 },
      ],
    });
  });

  it("gradientAlphaAt — 아래 끝 0.3 · 80 % 지점 1 · 그 사이 직선", () => {
    const g = shapeFillGradient({ x: 0, y: 0, w: 10, h: 100 });
    expect(gradientAlphaAt(g, 5, 100)).toBeCloseTo(0.3, 6);
    expect(gradientAlphaAt(g, 5, 20)).toBeCloseTo(1, 6);
    expect(gradientAlphaAt(g, 5, 60)).toBeCloseTo(0.65, 6);
    expect(gradientAlphaAt(g, 5, 0)).toBeCloseTo(1, 6);
  });

  it("sectorBounds — 3 시까지의 4 분의 1 고리 (12 시 = 0 · 시계 방향)", () => {
    expect(sectorBounds(0, 0, 10, 20, 0, Math.PI / 2)).toEqual({
      x: 0,
      y: -20,
      w: 20,
      h: 20,
    });
    // 반 바퀴 (12 시 → 6 시) — 3 시 바깥 점까지.
    expect(sectorBounds(0, 0, 10, 20, 0, Math.PI)).toEqual({
      x: 0,
      y: -20,
      w: 20,
      h: 40,
    });
  });
});

describe("D5d — sunburst · bubble gradient (shapeGradient)", () => {
  it("sunburst — 조각마다 자기 상자의 gradient, 흐린 조각은 stop 이 흐리다, 끄면 없음", () => {
    // 강조를 고르면 (`highlight`) 강조 밖 조각이 흐리다 (`branchPaint` 0.35).
    const on = fills(
      scene("sunburst", { shapeGradient: true, highlight: ["max"] }),
    );
    expect(on.length).toBeGreaterThan(3);
    expect(on.every((m) => m.fillGradient && m.fillOpacity === undefined)).toBe(
      true,
    );
    const tops = new Set(on.map((m) => m.fillGradient!.stops[1].opacity));
    // 강조 (1) 와 흐린 조각 (< 1) 이 섞인다.
    expect(tops.has(1)).toBe(true);
    expect([...tops].some((o) => o === 0.35)).toBe(true);
    // 조각 상자는 고리 전체 원보다 작다 (reaviz `objectBoundingBox` — 조각 기준).
    expect(
      on.some((m) => m.fillGradient!.y1 - m.fillGradient!.y2 < m.bbox.h - 1),
    ).toBe(true);
    expect(fills(scene("sunburst")).some((m) => m.fillGradient)).toBe(false);
  });

  it("sunburst · bubble — 칠 위 글자는 그 자리 gradient 불투명도 (inkAlpha)", () => {
    for (const type of ["sunburst", "bubble"] as const) {
      const texts = inked(scene(type, { shapeGradient: true }));
      expect(texts.length, type).toBeGreaterThan(0);
      expect(
        texts.every(
          (t) =>
            t.inkAlpha !== undefined && t.inkAlpha > 0.3 && t.inkAlpha <= 1,
        ),
        type,
      ).toBe(true);
      expect(inked(scene(type)).every((t) => t.inkAlpha === undefined)).toBe(
        true,
      );
    }
  });

  it("bubble — 원마다 원 상자의 gradient", () => {
    const on = fills(scene("bubble", { shapeGradient: true }));
    expect(on.length).toBeGreaterThan(2);
    for (const m of on)
      expect(m.fillGradient).toEqual(
        shapeFillGradient(m.bbox, m.fillGradient!.stops[1].opacity),
      );
  });
});

describe("D5d — Skia shape (family 길)", () => {
  it("bubble gradient — 원 shape 에 fillGradient (칠 alpha 1), sankey 노드 rect 는 fillAlpha 0.9", () => {
    const draw = (type: FamilyChartType, patch: Partial<ChartProps>) =>
      SKIA_PRIMITIVES.chart_scene!({
        props: {
          ...CHART_DEFAULT_PROPS,
          ...getChartDescriptor(type).defaults,
          chartType: type,
          ...networkFamily.sampleProps(type),
          ...patch,
          data: networkFamily.sample(type),
          _containerWidth: SIZE.width,
          _containerHeight: SIZE.height,
          _chartRule: {
            series: ["{color.a}", "{color.b}"],
            axis: "{color.axis}",
            grid: "{color.grid}",
            metrics: { padding: 12, fontSize: 11 },
          },
        },
        size: { height: SIZE.height } as never,
        visual: undefined,
        paint: {
          backgroundColor: "{color.layer-1}",
          color: "{color.neutral}",
        } as never,
        style: undefined,
      }) as Array<Record<string, unknown>>;
    const circles = draw("bubble", { shapeGradient: true }).filter(
      (s) => s.type === "path" && s.fillGradient,
    );
    expect(circles.length).toBeGreaterThan(2);
    expect(circles.every((s) => s.fillAlpha === 1)).toBe(true);
    const rects = draw("sankey", {}).filter(
      (s) => s.type === "rect" && s.fillAlpha === 0.9,
    );
    expect(rects.length).toBeGreaterThan(3);
  });
});

describe("D5d — sankey 노드 0.9 · 가리키면 1", () => {
  it("노드 rect — fillOpacity 0.9 · activeFillOpacity 1", () => {
    const nodes = scene("sankey").marks.filter(
      (m): m is RectMark => m.kind === "rect",
    );
    expect(nodes.length).toBeGreaterThan(3);
    expect(
      nodes.every((n) => n.fillOpacity === 0.9 && n.activeFillOpacity === 1),
    ).toBe(true);
  });
});

describe("D5d — word cloud 낱말 여백 (wordPadding)", () => {
  const items = [
    { row: 0, text: "Alpha", value: 10 },
    { row: 1, text: "Beta", value: 5 },
  ];
  it("상자 = 글자 + 여백 × 2 (기본 3)", () => {
    const at = (padding?: number) =>
      layoutWords(items, 400, 300, () => 20, padding)[0];
    expect(at(10).w - at(0).w).toBeCloseTo(20, 6);
    expect(at().w - at(0).w).toBeCloseTo(6, 6);
  });

  it("scene — wordPadding 이 낱말 자리를 바꾸고, 범위 밖은 0 ~ 20 으로 자른다", () => {
    const pos = (patch: Partial<ChartProps>) =>
      JSON.stringify(
        scene("wordCloud", patch)
          .marks.filter((m) => m.kind === "text")
          .map((m) => [(m as TextMark).x, (m as TextMark).y]),
      );
    expect(pos({ wordPadding: 12 })).not.toBe(pos({}));
    expect(pos({ wordPadding: 3 })).toBe(pos({}));
    expect(pos({ wordPadding: 99 })).toBe(pos({ wordPadding: 20 }));
  });
});
