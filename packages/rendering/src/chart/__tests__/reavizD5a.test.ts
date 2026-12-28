/**
 * reaviz 옵션 5단계 D5a (사용자 2026-12-01 「기본값과 옵션까지 둘다」) — 기준선 두께 (reaviz `LinearValueMarker` ·
 * `RadialValueMarker` `thickness`, 기본 1) 와 scatter 의 x 세로선 (`LinearValueMarker` `direction: "vertical"`).
 * 기대값은 리터럴로 둔다.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor } from "../authoring";
import { categoryFamily } from "../families/category";
import { loadChartFamily } from "../families/registry";
import { resolveReferenceLineItem } from "../presentation";
import type {
  ChartProps,
  ChartReferenceLine,
  ChartRow,
  ChartScene,
  LineMark,
  Mark,
  PathMark,
  TextMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("look");
});

const SIZE = { width: 400, height: 300 };
const scene = (props: Partial<ChartProps>, rows: ChartRow[]): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, showLegend: false, ...props } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const refLines = (marks: readonly Mark[]) =>
  marks.filter(
    (m): m is LineMark => m.kind === "line" && m.role === "reference",
  );
const refPaths = (marks: readonly Mark[]) =>
  marks.filter(
    (m): m is PathMark => m.kind === "path" && m.role === "reference",
  );

const BAR_ROWS: ChartRow[] = [
  { category: "A", value: 10 },
  { category: "B", value: 30 },
];
const bar = (lines: ChartReferenceLine[]) =>
  scene(
    {
      chartType: "bar",
      dimension: "category",
      metric: "value",
      referenceLines: lines,
    },
    BAR_ROWS,
  );

const PTS: ChartRow[] = [
  { x: 1, y: 10 },
  { x: 2, y: 20 },
  { x: 4, y: 40 },
];
const scatter = (extra: Partial<ChartProps>, rows: ChartRow[] = PTS) =>
  scene({ chartType: "scatter", dimension: "x", metric: "y", ...extra }, rows);

describe("D5a — 기준선 항목 풀기 (두 경로 공용)", () => {
  it("두께는 1 ~ 10 으로 자르고, 숫자가 아니면 진단 · 없으면 키 없음", () => {
    const ok = (raw: unknown) => {
      const r = resolveReferenceLineItem(raw, 0);
      if (!("line" in r)) throw new Error(r.message);
      return r.line;
    };
    expect(ok({ value: 5 })).toEqual({
      value: 5,
      lineType: "solid",
      layer: "front",
    });
    expect(ok({ value: 5, thickness: 3 }).thickness).toBe(3);
    expect(ok({ value: 5, thickness: 0.2 }).thickness).toBe(1);
    expect(ok({ value: 5, thickness: 40 }).thickness).toBe(10);
    expect(ok({ value: 5, axis: "x" }).axis).toBe("x");
    expect(ok({ value: 5, axis: "y" })).not.toHaveProperty("axis");
    expect(resolveReferenceLineItem({ value: 5, thickness: "3" }, 1)).toEqual({
      message: "referenceLines[1].thickness must be a finite number",
      value: "3",
    });
    expect(resolveReferenceLineItem({ value: 5, axis: "z" }, 0)).toEqual({
      message: "referenceLines[0].axis must be y or x",
      value: "z",
    });
  });
});

describe("D5a — 두께 (thickness)", () => {
  it("직교 — 선 폭 = 두께, 없으면 폭 없음 (두 renderer 가 1 로 긋는다)", () => {
    const [thick] = refLines(bar([{ value: 20, thickness: 3 }]).marks);
    expect(thick.width).toBe(3);
    const [plain] = refLines(bar([{ value: 20 }]).marks);
    expect(plain.width).toBeUndefined();
  });

  it("radar 원 · radial 방사선 — 같은 두께", () => {
    const rows: ChartRow[] = [
      { category: "A", value: 10 },
      { category: "B", value: 30 },
      { category: "C", value: 20 },
    ];
    const common = {
      dimension: "category",
      metric: "value",
      referenceLines: [{ value: 15, thickness: 4 }],
    };
    const [circle] = refPaths(
      scene({ chartType: "radar", ...common }, rows).marks,
    );
    expect(circle.strokeWidth).toBe(4);
    const [ray] = refLines(
      scene({ chartType: "radial", ...common }, rows).marks,
    );
    expect(ray.width).toBe(4);
  });

  it("Radial Area 원 (family) — 같은 두께", () => {
    const s = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        ...getChartDescriptor("radialArea").defaults,
        chartType: "radialArea",
        ...categoryFamily.sampleProps("radialArea"),
        referenceLines: [{ value: 100, thickness: 5 }],
      } as ChartProps,
      categoryFamily.sample("radialArea"),
      { width: 480, height: 360 },
      CHART_DEFAULT_METRICS,
    );
    const refs = refPaths(s.marks);
    expect(refs).toHaveLength(1);
    expect(refs[0].strokeWidth).toBe(5);
  });
});

describe("D5a — scatter x 세로선 (axis x)", () => {
  it("세로선 — 위에서 아래까지, x 값 2 의 자리 = 점 x 2 의 자리", () => {
    const s = scatter({ referenceLines: [{ value: 2, axis: "x" }] });
    const [line] = refLines(s.marks);
    expect(line.x1).toBe(line.x2);
    expect(line.y1).toBe(s.plot.y);
    expect(line.y2).toBeCloseTo(s.plot.y + s.plot.h, 1);
    // x 값 2 의 자리 = x 축 눈금 「2」 의 자리 (같은 숫자 x 축 스케일).
    const tick = s.axes
      .filter((ax) => ax.axis === "x")
      .flatMap((ax) => ax.ticks)
      .find((t) => t.text === "2")!;
    expect(line.x1).toBeCloseTo(tick.x, 1);
  });

  it("범위 밖 x 값은 x 범위를 넓히고 (선이 plot 안), 값 축 범위는 그대로", () => {
    const base = scatter({});
    const far = scatter({ referenceLines: [{ value: 50, axis: "x" }] });
    const [line] = refLines(far.marks);
    expect(line.x1).toBeGreaterThanOrEqual(far.plot.x);
    expect(line.x1).toBeLessThanOrEqual(far.plot.x + far.plot.w + 0.01);
    const yTicks = (s: ChartScene) =>
      s.axes
        .filter((a) => a.axis === "y")
        .flatMap((a) => a.ticks.map((t) => t.text));
    expect(yTicks(far)).toEqual(yTicks(base));
    const xTicks = (s: ChartScene) =>
      s.axes
        .filter((a) => a.axis === "x")
        .flatMap((a) => a.ticks.map((t) => t.text));
    expect(xTicks(far)).toContain("50");
    expect(xTicks(base)).not.toContain("50");
  });

  it("x 선의 이름표는 세로선 위쪽 오른쪽 (수평 차트의 값 축 선과 같은 자리)", () => {
    const s = scatter({
      referenceLines: [{ value: 2, axis: "x", label: "Mid" }],
    });
    const label = s.marks.find(
      (m): m is TextMark => m.kind === "text" && m.text === "Mid",
    )!;
    const [line] = refLines(s.marks);
    expect(label.anchor).toBe("start");
    expect(label.baseline).toBe("top");
    expect(label.x).toBeGreaterThan(line.x1);
  });

  it("scatter 가 아니면 x 선은 쉰다 — 경고 · 선 없음, 차트는 그대로 그린다 (종류 변경 왕복)", () => {
    const s = bar([{ value: 20, axis: "x" }, { value: 15 }]);
    expect(s.empty).toBe(false);
    expect(
      s.diagnostics?.some(
        (d) =>
          d.code === "referenceLines.invalid" &&
          d.severity === "warning" &&
          d.message.includes("only drawn on scatter"),
      ),
    ).toBe(true);
    expect(s.diagnostics?.some((d) => d.severity === "error") ?? false).toBe(
      false,
    );
    // 값 축 선은 그대로 그린다.
    expect(refLines(s.marks)).toHaveLength(1);
    // scatter 에서 x 선을 둔 차트를 line 으로 — 막대 · 선이 그려진다.
    const line = scene(
      {
        chartType: "line",
        dimension: "category",
        metric: "value",
        referenceLines: [{ value: 2, axis: "x" }],
      },
      BAR_ROWS,
    );
    expect(
      line.marks.some((m) => m.kind === "path" && m.strokeSeries !== undefined),
    ).toBe(true);
  });

  it("x 선만 둔 scatter 를 pie 로 — 설정 오류가 아니다 (값 축 선은 그전처럼 pie 에서 오류)", () => {
    const pie = (lines: ChartReferenceLine[]) =>
      scene(
        {
          chartType: "pie",
          dimension: "category",
          metric: "value",
          referenceLines: lines,
        },
        BAR_ROWS,
      );
    const xOnly = pie([{ value: 2, axis: "x" }]);
    expect(
      xOnly.diagnostics?.some((d) => d.severity === "error") ?? false,
    ).toBe(false);
    expect(xOnly.marks.some((m) => m.kind === "path")).toBe(true);
    expect(
      pie([{ value: 2 }]).diagnostics?.some(
        (d) => d.code === "referenceLines.unsupportedChartType",
      ),
    ).toBe(true);
  });

  it("시간 x 축이면 경고 · 선 없음", () => {
    const s = scatter(
      {
        dimensionScale: "time",
        referenceLines: [{ value: 2, axis: "x" }],
      },
      [
        { x: "2026-01-01", y: 10 },
        { x: "2026-02-01", y: 20 },
      ],
    );
    expect(refLines(s.marks)).toEqual([]);
    expect(
      s.diagnostics?.some(
        (d) => d.code === "referenceLines.invalid" && d.severity === "warning",
      ),
    ).toBe(true);
  });

  it("사분면 — 세로 기준은 첫 x 선, 가로 기준은 첫 값 축 선 (x 선이 앞이어도)", () => {
    const quadrants = ["a", "b", "c", "d"];
    const s = scatter({
      quadrants,
      referenceLines: [{ value: 3, axis: "x" }, { value: 15 }],
    });
    const dashed = refLines(s.marks).filter((m) => m.dash?.join() === "4,4");
    expect(dashed).toHaveLength(2);
    const [xRef, yRef] = refLines(s.marks).filter((m) => !m.dash);
    const vertical = dashed.find((m) => m.x1 === m.x2)!;
    const horizontal = dashed.find((m) => m.y1 === m.y2)!;
    expect(vertical.x1).toBeCloseTo(xRef.x1, 1);
    expect(horizontal.y1).toBeCloseTo(yRef.y1, 1);
    // x 선이 없으면 x 평균 (1 · 2 · 4 → 7/3) 자리 — 첫 x 선 자리와 다르다.
    const mean = refLines(scatter({ quadrants }).marks).find(
      (m) => m.dash?.join() === "4,4" && m.x1 === m.x2,
    )!;
    expect(Math.abs(mean.x1 - vertical.x1)).toBeGreaterThan(5);
  });
});
