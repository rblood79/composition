/**
 * ADR-352 Phase 1-B — 균일 채움 (`shapeGradient: false`).
 *
 * 일반 막대 · 면의 세로 명암 (바닥선 쪽 0.3 → 80 % 지점 1) 을 끄는 경로다. 미지정 · `true` 는 지금 명암 그대로이고,
 * `false` 일 때만 막대는 한 색으로, 면은 바닥선 쪽 불투명도 하나로 채운다 (선이 값을 싣고 면은 겹친다). Canvas 와 DOM 이
 * 같은 `fillGradient` 를 읽으므로 scene 에서 고정한다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  PathFillGradient,
} from "../types";

// 레이어를 얹은 차트는 category family 모듈이 그린다 (code split — 먼저 불러 둔다).
beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
});

const SIZE = { width: 320, height: 200 };
const FILL = CHART_DEFAULT_METRICS.areaFill;
const ROWS: ChartRow[] = [
  { category: "A", value: 10, series: "u" },
  { category: "B", value: 30, series: "u" },
  { category: "C", value: 20, series: "u" },
  { category: "A", value: 5, series: "v" },
  { category: "B", value: 15, series: "v" },
  { category: "C", value: 25, series: "v" },
];

const scene = (props: Partial<ChartProps>): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, color: "series", ...props },
    ROWS,
    SIZE,
    CHART_DEFAULT_METRICS,
  );

/** 계열 표식의 채움 gradient (막대 = rect `seriesIndex`, 면 = path `fillSeries`). */
const fills = (drawn: ChartScene): PathFillGradient[] =>
  drawn.marks.flatMap((mark) => {
    const m = mark as {
      seriesIndex?: number;
      fillSeries?: number;
      fillGradient?: PathFillGradient;
    };
    return (m.seriesIndex ?? m.fillSeries) !== undefined && m.fillGradient
      ? [m.fillGradient]
      : [];
  });
const opacities = (drawn: ChartScene) =>
  fills(drawn).map((g) => g.stops.map((s) => s.opacity));

describe("ADR-352 균일 채움 — 막대", () => {
  it("미지정은 지금 명암이다 (바닥선 쪽이 옅다)", () => {
    const drawn = opacities(scene({ chartType: "bar" }));
    expect(drawn).toHaveLength(6);
    for (const stops of drawn) expect(new Set(stops).size).toBeGreaterThan(1);
  });

  it("false 면 모든 막대가 한 색이다 (stop 이 전부 1)", () => {
    const drawn = opacities(scene({ chartType: "bar", shapeGradient: false }));
    expect(drawn).toHaveLength(6);
    for (const stops of drawn) expect(stops.every((o) => o === 1)).toBe(true);
  });

  it("누적 막대도 false 면 한 색이다", () => {
    const drawn = opacities(
      scene({ chartType: "bar", stackType: "stacked", shapeGradient: false }),
    );
    expect(drawn.length).toBeGreaterThan(0);
    for (const stops of drawn) expect(stops.every((o) => o === 1)).toBe(true);
  });

  it("true 는 미지정과 같은 그림이다", () => {
    expect(scene({ chartType: "bar", shapeGradient: true }).marks).toEqual(
      scene({ chartType: "bar" }).marks,
    );
  });

  it("false 는 막대의 자리 · 크기를 바꾸지 않는다", () => {
    const geometry = (drawn: ChartScene) =>
      drawn.marks.map((m) => {
        const { fillGradient: _omit, ...rest } = m as {
          fillGradient?: unknown;
        };
        return rest;
      });
    expect(geometry(scene({ chartType: "bar", shapeGradient: false }))).toEqual(
      geometry(scene({ chartType: "bar" })),
    );
  });
});

describe("ADR-352 균일 채움 — 면", () => {
  // (면의 명암은 rule `chart.areaFill` — 값 쪽 끝 `peak` → 바닥선 `base`, 사용자 결정 2026-12-25.)
  it("미지정은 명암이다 — 값 쪽 끝이 차고 바닥선으로 흐려진다", () => {
    const drawn = opacities(scene({ chartType: "area" }));
    expect(drawn).toHaveLength(2);
    for (const stops of drawn)
      expect([Math.min(...stops), Math.max(...stops)]).toEqual([
        FILL.base,
        FILL.peak,
      ]);
  });

  it("false 면 면 전체가 값 쪽 끝의 불투명도 하나다 (아래로 흐려지지 않는다)", () => {
    const drawn = opacities(scene({ chartType: "area", shapeGradient: false }));
    expect(drawn).toHaveLength(2);
    for (const stops of drawn)
      expect(stops.every((o) => o === FILL.peak)).toBe(true);
  });

  // 판독 M2 (2026-12-25) — area 레이어가 `shapeGradient` 를 읽지 않아 base 는 균일, 레이어는 명암이었다.
  it("area 레이어도 false 면 균일 채움이다 (base 와 같은 읽기)", () => {
    const layers = [
      { id: "L1", type: "area", value: "value" },
    ] as ChartProps["layers"];
    // (레이어 host 는 범주당 한 행을 읽는다 — 한 계열의 세 행.)
    const layered = (props: Partial<ChartProps>) =>
      computeChartScene(
        { ...CHART_DEFAULT_PROPS, chartType: "area", layers, ...props },
        ROWS.slice(0, 3),
        SIZE,
        CHART_DEFAULT_METRICS,
      );
    const shaded = opacities(layered({}));
    expect(shaded.length).toBeGreaterThan(1);
    for (const stops of shaded) expect(new Set(stops).size).toBeGreaterThan(1);
    const flat = opacities(layered({ shapeGradient: false }));
    expect(flat).toHaveLength(shaded.length);
    for (const stops of flat)
      expect(stops.every((o) => o === FILL.peak)).toBe(true);
  });

  it("false 여도 위 경계선은 그대로 긋는다", () => {
    const strokes = (drawn: ChartScene) =>
      drawn.marks.flatMap((m) => {
        const p = m as { strokeSeries?: number; strokeD?: string };
        return p.strokeSeries !== undefined && p.strokeD ? [p.strokeD] : [];
      });
    expect(strokes(scene({ chartType: "area", shapeGradient: false }))).toEqual(
      strokes(scene({ chartType: "area" })),
    );
  });
});

describe("ADR-352 균일 채움 — radar", () => {
  it("미지정은 지금 명암이다 (중심이 옅다)", () => {
    const drawn = opacities(scene({ chartType: "radar" }));
    expect(drawn).toHaveLength(2);
    for (const stops of drawn) expect(new Set(stops).size).toBe(2);
  });

  it("false 면 면 전체가 중심 쪽 불투명도 하나다", () => {
    const base = opacities(scene({ chartType: "radar" }))[0]![0];
    const drawn = opacities(
      scene({ chartType: "radar", shapeGradient: false }),
    );
    expect(drawn).toHaveLength(2);
    for (const stops of drawn)
      expect(stops.every((o) => o === base)).toBe(true);
  });
});

describe("ADR-352 균일 채움 — 다른 종류는 그대로", () => {
  it("line 은 shapeGradient 를 읽지 않는다", () => {
    expect(scene({ chartType: "line", shapeGradient: false }).marks).toEqual(
      scene({ chartType: "line" }).marks,
    );
  });
});
