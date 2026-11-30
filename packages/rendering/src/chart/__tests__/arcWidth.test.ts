/**
 * 호 두께 (`arcWidth` · `arcWidthValue`) — 호를 그리는 다섯 종류가 같은 선택을 읽는다 (사용자 결정 2026-11-30).
 *
 * 값 (손으로 푼 것): 원형 계열 프리셋 = 반지름의 % — thin 25 · medium 40 · thick 60 · full 100, 구멍 =
 * 100 − 두께 (상한 90). 종류 기본: gauge thin · pie full · radial medium · sunburst thick · chord medium.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_ARC_ROOM,
  CHART_ARC_WIDTH_CUSTOM_MAX,
  CHART_ARC_WIDTH_CUSTOM_MIN,
  CHART_ARC_WIDTH_DEFAULT,
  CHART_ARC_WIDTH_TYPES,
  chartArcHolePercent,
  resolveChartArcWidth,
  withChartArcHole,
} from "../arcWidth";
import {
  createChartInitialProps,
  getChartDescriptor,
  getChartPresetId,
} from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { gaugeGeometry, kpiFamily } from "../families/kpi";
import { networkFamily } from "../families/network";
import type { ChartProps, ChartRow, ChartScene } from "../types";

const SIZE = { width: 480, height: 320 };
const ROWS: ChartRow[] = [
  { category: "A", value: 30, series: "one" },
  { category: "B", value: 50, series: "one" },
  { category: "C", value: 20, series: "one" },
];
const props = (patch: Partial<ChartProps>): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  color: undefined,
  ...patch,
});

describe("해석 — 종류 기본 · 프리셋 · Full · Custom", () => {
  it("값이 없으면 종류 기본", () => {
    expect(CHART_ARC_WIDTH_DEFAULT).toEqual({
      gauge: "thin",
      pie: "full",
      radial: "medium",
      sunburst: "thick",
      chord: "medium",
    });
    for (const type of CHART_ARC_WIDTH_TYPES) {
      const resolved = resolveChartArcWidth(type, {});
      const expected = CHART_ARC_WIDTH_DEFAULT[type];
      if (expected === "full")
        expect(resolved).toEqual({ kind: "percent", percent: 100 });
      else expect(resolved).toEqual({ kind: "preset", preset: expected });
    }
    // 모르는 값도 종류 기본.
    expect(
      resolveChartArcWidth("radial", { arcWidth: "wide" as never }),
    ).toEqual({ kind: "preset", preset: "medium" });
  });

  it("Custom = 반지름의 % (10 ~ 100, 값이 없으면 40)", () => {
    const custom = (arcWidthValue?: number) =>
      resolveChartArcWidth("pie", { arcWidth: "custom", arcWidthValue });
    expect(custom(70)).toEqual({ kind: "percent", percent: 70 });
    expect(custom(0)).toEqual({ kind: "percent", percent: 10 });
    expect(custom(250)).toEqual({ kind: "percent", percent: 100 });
    expect(custom(undefined)).toEqual({ kind: "percent", percent: 40 });
    expect(custom(Number.NaN)).toEqual({ kind: "percent", percent: 40 });
  });

  it("원형 계열의 구멍 = 100 − 두께 (상한 90)", () => {
    const hole = (arcWidth: ChartProps["arcWidth"], arcWidthValue?: number) =>
      chartArcHolePercent("pie", { arcWidth, arcWidthValue });
    expect(hole("full")).toBe(0);
    expect(hole("thin")).toBe(75);
    expect(hole("medium")).toBe(60);
    expect(hole("thick")).toBe(40);
    expect(hole("custom", 70)).toBe(30);
    expect(hole("custom", 5)).toBe(90);
    expect(hole(undefined)).toBe(0);
    expect(chartArcHolePercent("radial", {})).toBe(60);
    expect(chartArcHolePercent("sunburst", {})).toBe(40);
  });
});

describe("pie · radial — 구멍은 arcWidth 에서만 (저장된 innerRadius 는 읽지 않는다)", () => {
  it("scene 진입이 innerRadius 를 호 두께의 구멍으로 바꾼다", () => {
    expect(
      withChartArcHole(props({ chartType: "pie", innerRadius: 60 }))
        .innerRadius,
    ).toBe(0);
    expect(
      withChartArcHole(props({ chartType: "radial", innerRadius: 0 }))
        .innerRadius,
    ).toBe(60);
    // radar 는 그대로 (격자 안쪽 경계).
    expect(
      withChartArcHole(props({ chartType: "radar", innerRadius: 30 }))
        .innerRadius,
    ).toBe(30);
  });

  const holeOf = (scene: ChartScene) => scene.tooltip?.center?.inner ?? null;
  const sceneOf = (patch: Partial<ChartProps>) =>
    computeChartScene(
      props({ showTooltip: true, ...patch }),
      ROWS,
      SIZE,
      CHART_DEFAULT_METRICS,
    );

  it("pie — 같은 arcWidth 면 innerRadius 가 달라도 같은 그림", () => {
    const a = sceneOf({ chartType: "pie", arcWidth: "medium" });
    const b = sceneOf({ chartType: "pie", arcWidth: "medium", innerRadius: 5 });
    expect(JSON.stringify(b.marks)).toBe(JSON.stringify(a.marks));
    const outer = a.tooltip!.center!.outer;
    expect(holeOf(a)).toBeCloseTo(outer * 0.6, 1);
    // Full (pie 기본) — 구멍 없음, 옛 도넛 값 (innerRadius 60) 이 있어도.
    expect(holeOf(sceneOf({ chartType: "pie", innerRadius: 60 }))).toBe(0);
  });

  it("radial — 링 띠 = 반지름의 두께 % (Thin < Medium < Thick)", () => {
    const band = (arcWidth: ChartProps["arcWidth"]) => {
      const center = sceneOf({ chartType: "radial", arcWidth }).tooltip!
        .center!;
      return (center.outer - center.inner) / center.outer;
    };
    expect(band("thin")).toBeCloseTo(0.25, 2);
    expect(band("medium")).toBeCloseTo(0.4, 2);
    expect(band("thick")).toBeCloseTo(0.6, 2);
    expect(band(undefined)).toBeCloseTo(0.4, 2);
  });
});

describe("family — sunburst 구멍 · chord 고리", () => {
  const familyScene = (
    type: "sunburst" | "chord",
    patch: Partial<ChartProps>,
  ) =>
    networkFamily.buildScene(
      props({
        ...getChartDescriptor(type).defaults,
        chartType: type,
        showTooltip: true,
        ...networkFamily.sampleProps(type),
        ...patch,
      }),
      networkFamily.sample(type) as ChartRow[],
      { width: 640, height: 360 },
      CHART_DEFAULT_METRICS,
    );
  const arcsOf = (scene: ChartScene) =>
    scene.targets.flatMap((t) => (t.arc ? [t.arc] : []));

  it("sunburst — 가장 안쪽 고리의 시작 = 구멍 (반지름 × (100 − 두께) %)", () => {
    const innerMost = (patch: Partial<ChartProps>) => {
      const arcs = arcsOf(familyScene("sunburst", patch));
      const outer = Math.max(...arcs.map((a) => a.r1));
      return Math.min(...arcs.map((a) => a.r0)) / outer;
    };
    expect(innerMost({ arcWidth: "full" })).toBe(0);
    expect(innerMost({})).toBeCloseTo(0.4, 2);
    expect(innerMost({ arcWidth: "thin" })).toBeCloseTo(0.75, 2);
    expect(innerMost({ arcWidth: "custom", arcWidthValue: 70 })).toBeCloseTo(
      0.3,
      2,
    );
    // 저장된 innerRadius 는 읽지 않는다.
    expect(innerMost({ innerRadius: 0 })).toBeCloseTo(0.4, 2);
  });

  it("chord — 고리 두께 Thin < Medium (기본) < Thick, Custom 은 바깥 절반의 %", () => {
    const thickness = (patch: Partial<ChartProps>) => {
      const [arc] = arcsOf(familyScene("chord", patch));
      return { t: Math.round((arc.r1 - arc.r0) * 100) / 100, r: arc.r1 };
    };
    const base = thickness({});
    expect(thickness({ arcWidth: "medium" })).toEqual(base);
    // 기본 = 반지름의 9 % (4 ~ 14).
    expect(base.t).toBeCloseTo(Math.max(4, Math.min(14, base.r * 0.09)), 1);
    expect(thickness({ arcWidth: "thin" }).t).toBeCloseTo(base.t / 2, 1);
    expect(thickness({ arcWidth: "thick" }).t).toBeCloseTo(base.t * 2, 1);
    // Custom · Full = 바깥 절반의 % — 안 절반은 연결 띠 자리라 Full 이어도 띠가 남는다.
    expect(thickness({ arcWidth: "custom", arcWidthValue: 20 }).t).toBeCloseTo(
      base.r * 0.1,
      1,
    );
    expect(thickness({ arcWidth: "custom", arcWidthValue: 100 }).t).toBeCloseTo(
      base.r * 0.5,
      1,
    );
    for (const patch of [
      { arcWidth: "full" as const },
      { arcWidth: "custom" as const, arcWidthValue: 100 },
    ]) {
      const scene = familyScene("chord", patch);
      const ribbons = scene.marks.filter(
        (m) => m.kind === "path" && m.fillOpacity !== undefined,
      );
      expect(ribbons.length, JSON.stringify(patch)).toBeGreaterThan(0);
      expect(
        scene.targets.filter((t) => t.id.startsWith("chord-")).length,
      ).toBeGreaterThan(0);
    }
  });
});

describe("패널 범위의 모든 값이 그대로 그려진다 (다섯 종류 · Custom 10 ~ 100 · Full — 호 자리의 %)", () => {
  const sizes = { width: 640, height: 360 };
  const ratioOf = (
    type: (typeof CHART_ARC_WIDTH_TYPES)[number],
    patch: Partial<ChartProps>,
  ): number => {
    if (type === "pie" || type === "radial") {
      const center = computeChartScene(
        props({ chartType: type, showTooltip: true, ...patch }),
        ROWS,
        sizes,
        CHART_DEFAULT_METRICS,
      ).tooltip!.center!;
      // 띠 두께 / 바깥 반지름 = 1 − 구멍 비율.
      return 1 - center.inner / center.outer;
    }
    if (type === "gauge") {
      const { props: p, rows } = {
        props: props({
          ...getChartDescriptor("gauge").defaults,
          chartType: "gauge",
          metric: "value",
          ...patch,
        }),
        rows: [{ value: 40 }] as ChartRow[],
      };
      const scene = kpiFamily.buildScene(p, rows, sizes, CHART_DEFAULT_METRICS);
      const g = gaugeGeometry(
        "arc",
        scene.plot,
        CHART_DEFAULT_METRICS.fontSize,
        p.arcWidth,
        p.arcWidthValue,
      );
      return g.thickness / g.radius;
    }
    const arcs = networkFamily
      .buildScene(
        props({
          ...getChartDescriptor(type).defaults,
          chartType: type,
          showTooltip: true,
          ...networkFamily.sampleProps(type),
          ...patch,
        }),
        networkFamily.sample(type) as ChartRow[],
        sizes,
        CHART_DEFAULT_METRICS,
      )
      .targets.flatMap((t) => (t.arc ? [t.arc] : []));
    const outer = Math.max(...arcs.map((a) => a.r1));
    if (type === "sunburst")
      return 1 - Math.min(...arcs.map((a) => a.r0)) / outer;
    return (arcs[0].r1 - arcs[0].r0) / arcs[0].r1;
  };

  for (const type of CHART_ARC_WIDTH_TYPES)
    it(`${type}`, () => {
      for (const value of [
        CHART_ARC_WIDTH_CUSTOM_MIN,
        25,
        50,
        75,
        CHART_ARC_WIDTH_CUSTOM_MAX,
      ])
        expect(
          ratioOf(type, { arcWidth: "custom", arcWidthValue: value }),
          `${type} custom ${value}`,
        ).toBeCloseTo((value / 100) * CHART_ARC_ROOM[type], 2);
      expect(ratioOf(type, { arcWidth: "full" }), `${type} full`).toBeCloseTo(
        CHART_ARC_ROOM[type],
        2,
      );
    });
});

describe("프리셋 · 새 차트", () => {
  it("값이 없는 차트는 그 종류의 기본 프리셋 (「Custom」 아님)", () => {
    // 저장된 차트 = descriptor 기본값 + (옛 문서는) arcWidth 없음 · innerRadius 남음.
    const stored = (type: "pie" | "sunburst", patch: Partial<ChartProps>) => {
      const { arcWidth: _drop, ...rest } = getChartDescriptor(type).defaults;
      return { ...rest, ...patch };
    };
    expect(getChartPresetId("pie", stored("pie", {}))).toBe("default");
    expect(getChartPresetId("pie", stored("pie", { innerRadius: 60 }))).toBe(
      "default",
    );
    expect(getChartPresetId("pie", stored("pie", { arcWidth: "medium" }))).toBe(
      "donut",
    );
    expect(
      getChartPresetId(
        "pie",
        stored("pie", { arcWidth: "medium", showTotal: true }),
      ),
    ).toBe("donut-total");
    expect(getChartPresetId("pie", stored("pie", { arcWidth: "thin" }))).toBe(
      "custom",
    );
    expect(getChartPresetId("sunburst", stored("sunburst", {}))).toBe(
      "default",
    );
    expect(
      getChartPresetId("sunburst", stored("sunburst", { arcWidth: "full" })),
    ).toBe("pie");
  });

  it("새 차트 — donut 은 Medium, radial 은 Medium, pie 는 Full", () => {
    expect(createChartInitialProps("pie").arcWidth).toBe("full");
    expect(createChartInitialProps("pie", "chart-donut").arcWidth).toBe(
      "medium",
    );
    expect(createChartInitialProps("radial").arcWidth).toBe("medium");
    // 어느 descriptor 도 innerRadius 를 pie · radial · sunburst 에 싣지 않는다.
    for (const type of ["pie", "radial", "sunburst"] as const)
      for (const preset of getChartDescriptor(type).presets)
        expect(Object.keys(preset.patch)).not.toContain("innerRadius");
  });
});
