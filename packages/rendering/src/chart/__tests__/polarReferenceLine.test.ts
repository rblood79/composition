/**
 * radar · radial 기준선 (사용자 결정 2026-11-30 — reaviz 대조 7차 2번, reaviz `RadialValueMarker`).
 *
 * 같은 `referenceLines` 를 원형 좌표에 그린다:
 * - radar (값 = 반지름) → 그 반지름의 원 (path, 역할 `reference`)
 * - radial (값 = 각도) → 그 각도의 방사선 (안쪽 → 바깥 반지름, 역할 `reference`)
 * 값이 데이터 밖이면 값 범위가 넓어진다 (직교 차트와 같다). pie 는 여전히 받지 않는다.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { resolveChartModel } from "../model";
import { buildPolarReferenceLineMarks } from "../marks/referenceLine";
import { radiusScale } from "../polar";
import { niceTicks } from "../scales";
import { resolveChartPresentation } from "../presentation";
import type { ChartProps, LineMark, PathMark, TextMark } from "../types";

const size = { width: 400, height: 320 };
const rows = [
  { category: "A", value: 40 },
  { category: "B", value: 100 },
  { category: "C", value: 70 },
  { category: "D", value: 55 },
];
const P = (extra: Partial<ChartProps> = {}): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  dimension: "category",
  metric: "value",
  ...extra,
});
const refs = (scene: ReturnType<typeof computeChartScene>) =>
  scene.marks.filter(
    (m): m is LineMark | PathMark =>
      (m.kind === "line" || m.kind === "path") && m.role === "reference",
  );
const refLabels = (scene: ReturnType<typeof computeChartScene>) =>
  scene.marks.filter(
    (m): m is TextMark => m.kind === "text" && m.role === "reference",
  );

describe("radar · radial 기준선 (7차 2번)", () => {
  it("radar · radial 은 기준선을 받는다 — pie 는 그대로 거부", () => {
    const codes = (props: Partial<ChartProps>) =>
      resolveChartPresentation(P(props), 8).diagnostics.map((d) => d.code);
    for (const chartType of ["radar", "radial"] as const)
      expect(
        codes({ chartType, referenceLines: [{ value: 50 }] }),
      ).not.toContain("referenceLines.unsupportedChartType");
    expect(
      codes({ chartType: "pie", referenceLines: [{ value: 50 }] }),
    ).toContain("referenceLines.unsupportedChartType");
  });

  it("radar — 값 자리의 원 · 파선 · 이름표, 미설정이면 scene 그대로", () => {
    const base = computeChartScene(P({ chartType: "radar" }), rows, size);
    expect(refs(base)).toHaveLength(0);
    const scene = computeChartScene(
      P({
        chartType: "radar",
        referenceLines: [{ value: 50, label: "Goal", lineType: "dashed" }],
      }),
      rows,
      size,
    );
    const [circle] = refs(scene);
    expect(circle?.kind).toBe("path");
    const path = circle as PathMark;
    expect(path.dash).toEqual([6, 4]);
    // 원 = bbox 가 정사각형 · 중심은 원형 격자 중심.
    expect(path.bbox.w).toBeCloseTo(path.bbox.h, 1);
    expect(path.d).toMatch(/A/);
    expect(refLabels(scene).map((t) => t.text)).toEqual(["Goal"]);
    // 이름표는 원 안쪽 위 — 원 밖 12 시의 첫 범주 이름과 겹치지 않는다.
    const [goal] = refLabels(scene);
    expect(goal.baseline).toBe("top");
    expect(goal.y).toBeGreaterThan(path.bbox.y);
    const categoryTop = Math.min(
      ...scene.axes.flatMap((a) => a.ticks.map((t) => t.y)),
    );
    expect(goal.y).toBeGreaterThan(categoryTop);
    // 반지름 = 같은 값 축 (격자 원과 같은 scale) — 값 100 의 원보다 작다.
    const full = computeChartScene(
      P({ chartType: "radar", referenceLines: [{ value: 100 }] }),
      rows,
      size,
    );
    expect((refs(full)[0] as PathMark).bbox.w).toBeGreaterThan(path.bbox.w);
  });

  it("radar — 데이터 밖 값 (150) 은 값 범위를 넓혀 원이 바깥 격자 안에 남는다", () => {
    const scene = computeChartScene(
      P({ chartType: "radar", referenceLines: [{ value: 150 }] }),
      rows,
      size,
    );
    const ring = refs(scene)[0] as PathMark;
    const grid = scene.axes.flatMap((axis) => axis.grid);
    // 바깥 반지름 = 방사선 (중심 → 바깥) 길이.
    const outer = Math.max(
      ...grid.flatMap((m) =>
        m.kind === "line" ? [Math.hypot(m.x2 - m.x1, m.y2 - m.y1)] : [],
      ),
    );
    expect(outer).toBeGreaterThan(0);
    expect(ring.bbox.w / 2).toBeLessThanOrEqual(outer + 0.01);
    expect(ring.bbox.w / 2).toBeGreaterThan(outer * 0.8);
  });

  it("radial — 값 자리의 방사선 (안쪽 → 바깥), 각도 = 호와 같은 식", () => {
    const scene = computeChartScene(
      P({
        chartType: "radial",
        referenceLines: [{ value: 50, label: "Half" }],
      }),
      rows,
      size,
    );
    const [line] = refs(scene);
    expect(line?.kind).toBe("line");
    const l = line as LineMark;
    // 값 50 / 범위 0~100 (한 바퀴) = 180° — 12 시에서 시계 방향 반 바퀴 = 6 시 방향 (중심 아래).
    expect(l.x1).toBeCloseTo(l.x2, 1);
    expect(l.y2).toBeGreaterThan(l.y1);
    expect(refLabels(scene).map((t) => t.text)).toEqual(["Half"]);
  });

  it("값 범위 밖 (0 아래) 기준선은 그리지 않는다 — 구멍 · 시작 각도에 붙여 0 처럼 보이지 않게 (Codex 판독)", () => {
    const cases: Partial<ChartProps>[] = [
      // 극좌표에 0 아래가 없다 — 구멍 (= 0) 에 붙으면 안 된다.
      { chartType: "radar", innerRadius: 30, referenceLines: [{ value: -10 }] },
      // radial 의 음수 — 시작 각도 (= 0) 에 붙으면 안 된다.
      { chartType: "radial", referenceLines: [{ value: -5, label: "Neg" }] },
    ];
    for (const extra of cases) {
      const scene = computeChartScene(P(extra), rows, size);
      expect(scene.empty).toBeFalsy();
      expect(refs(scene)).toHaveLength(0);
      expect(refLabels(scene)).toHaveLength(0);
    }
    // 범위 안 값 (0) 은 그대로 그린다 — radial 시작 각도의 0 은 진짜 0 이다.
    expect(
      refs(
        computeChartScene(
          P({ chartType: "radial", referenceLines: [{ value: 0 }] }),
          rows,
          size,
        ),
      ),
    ).toHaveLength(1);
    // 고정 끝 (valueMax) 보다 큰 기준선은 값 범위를 넓혀 제 자리에 그린다 (끝에 붙지 않는다).
    const wide = computeChartScene(
      P({
        chartType: "radar",
        valueMax: 110,
        referenceLines: [{ value: 150 }],
      }),
      rows,
      size,
    );
    const ring = refs(wide)[0] as PathMark;
    const spoke = wide.axes
      .flatMap((a) => a.grid)
      .find((m): m is LineMark => m.kind === "line")!;
    // 값 범위 = nice [0, 150 포함] — 원 = 바깥 반지름 × √(150 / 범위 끝) (넓이 비례 — 데이터와 같은 scale,
    //   2026-12-01).
    const outer = Math.hypot(spoke.x2 - spoke.x1, spoke.y2 - spoke.y1);
    const end = niceTicks(0, 150).domain[1];
    expect(ring.bbox.w / 2).toBeCloseTo(outer * Math.sqrt(150 / end), 0);
    expect(ring.bbox.w / 2).toBeLessThan(outer);
  });

  it("0 아래 기준선은 값 범위도 넓히지 않는다 — 데이터 축 · 눈금이 기준선 없을 때와 같다 (Codex 판독)", () => {
    // 데이터 최대 37 — 음수 -100 이 범위에 들어가면 nice 끝이 40 → 50 으로 바뀌어 데이터가 줄어든다.
    const small = rows.map((r) => ({
      ...r,
      value: Math.round(r.value * 0.37),
    }));
    for (const chartType of ["radar", "radial"] as const) {
      const base = P({ chartType, showAxis: true, gridLine: "dashed" });
      const withNeg = P({
        chartType,
        showAxis: true,
        gridLine: "dashed",
        referenceLines: [{ value: -100 }],
      });
      const a = computeChartScene(base, small, size);
      const b = computeChartScene(withNeg, small, size);
      expect(JSON.stringify(b.marks)).toBe(JSON.stringify(a.marks));
      expect(JSON.stringify(b.axes)).toBe(JSON.stringify(a.axes));
      const view = { size, metrics: CHART_DEFAULT_METRICS };
      expect(resolveChartModel(small, withNeg, view).ticks).toEqual(
        resolveChartModel(small, base, view).ticks,
      );
    }
  });

  it("누적 설정이 남은 radar — DOM 값 범위 = Canvas (radar 는 stackType 을 읽지 않는다, R8 · Codex 판독)", () => {
    // 누적 막대에서 radar 로 바꾸면 stackType 이 남는다 (`chartTypeChangePatch` 는 값을 보존).
    const wide = [
      { category: "A", a: 40, b: 50 },
      { category: "B", a: 100, b: 90 },
      { category: "C", a: 70, b: 20 },
    ];
    const props = P({
      chartType: "radar",
      dataMode: "columns",
      valueFields: ["a", "b"],
      stackType: "stacked",
      referenceLines: [{ value: 80 }],
    });
    const model = resolveChartModel(wide, props, {
      size,
      metrics: CHART_DEFAULT_METRICS,
    });
    // 누적 (190 → 200) 이 아니라 한 시리즈의 최대 (100) 가 범위 끝 — scene 과 같다.
    expect(model.ticks.domain[1]).toBe(niceTicks(0, 100).domain[1]);
  });

  it("builder — radar 반지름은 넓이 비례 radiusScale (데이터와 같은 scale), layer 는 back · front 로 나뉜다", () => {
    const center = { x: 100, y: 100, outer: 80, inner: 0 };
    const out = buildPolarReferenceLineMarks({
      chartType: "radar",
      lines: [
        { value: 25, lineType: "solid", layer: "back" },
        { value: 50, lineType: "dotted", layer: "front" },
      ],
      center,
      domain: [0, 100],
      startAngle: 0,
      endAngle: 360,
      fontSize: 12,
    });
    expect(out.back).toHaveLength(1);
    expect(out.front).toHaveLength(1);
    const r = radiusScale([0, 100], [0, 80], "area")(25);
    expect(r).toBe(40);
    expect((out.back[0] as PathMark).bbox).toEqual({
      x: 100 - r,
      y: 100 - r,
      w: r * 2,
      h: r * 2,
    });
    expect((out.front[0] as PathMark).dash).toEqual([2, 3]);
  });
});
