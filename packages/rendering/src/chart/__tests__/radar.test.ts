import { describe, expect, it } from "vitest";
import { buildRadarMarks, radarCurve } from "../marks/radar";
import { angleScale, radiusScale } from "../polar";
import { buildSeriesGrid } from "../series";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { resolveChartModel } from "../model";
import type { ChartRow } from "../types";

const CENTER = { x: 100, y: 100, outer: 80, inner: 0 };

function gridOf(rows: ChartRow[], color?: string) {
  return buildSeriesGrid(
    rows,
    { dimension: "category", metric: "value", ...(color ? { color } : {}) },
    8,
  );
}

const ROWS: ChartRow[] = [
  { category: "A", value: 10, series: "s1" },
  { category: "B", value: 20, series: "s1" },
  { category: "C", value: 30, series: "s1" },
  { category: "A", value: 30, series: "s2" },
  { category: "B", value: 10, series: "s2" },
  { category: "C", value: 20, series: "s2" },
];

function build(
  rows = ROWS,
  opts: Partial<Parameters<typeof buildRadarMarks>[0]> = {},
) {
  const grid = gridOf(rows, "series");
  return buildRadarMarks({
    grid,
    angle: angleScale(grid.categories.length),
    value: radiusScale([0, 30], [CENTER.inner, CENTER.outer]),
    center: CENTER,
    strokeWidth: 2,
    fillArea: true,
    labelText: (_ci: number, raw: number) => String(raw),
    showValueLabels: false,
    fontSize: 11,
    ...opts,
  });
}

describe("buildRadarMarks", () => {
  it("시리즈당 닫힌 다각형 1개를 낸다", () => {
    const { marks } = build();
    expect(marks).toHaveLength(2);
    for (const mark of marks) {
      expect(mark.kind).toBe("path");
      expect(mark.d.endsWith("Z")).toBe(true);
      expect(mark.fillSeries).toBeDefined();
      expect(mark.strokeSeries).toBeDefined();
    }
  });

  it("꼭짓점이 각도 축과 같은 방향에 온다 (12시=0, 시계)", () => {
    // 값 30 = 바깥 반지름 80 → 12시 방향 첫 꼭짓점은 (100, 20)
    const { marks } = build([
      { category: "A", value: 30, series: "s1" },
      { category: "B", value: 0, series: "s1" },
      { category: "C", value: 0, series: "s1" },
    ]);
    expect(marks[0].d.startsWith("M 100 20")).toBe(true);
  });

  it("값 없는 범주는 subpath 를 나누지 않고 중심으로 접는다 (R3)", () => {
    const rows: ChartRow[] = [
      { category: "A", value: 30, series: "s1" },
      { category: "B", value: "n/a", series: "s1" },
      { category: "C", value: 30, series: "s1" },
    ];
    const { marks } = build(rows);
    // subpath 가 하나 (M 이 1번) 이고 꼭짓점 3개
    expect(marks[0].d.match(/M /g)).toHaveLength(1);
    expect(marks[0].d).toContain("L 100 100");
  });

  it("bbox 가 다각형을 덮는다 (컬링 상위집합)", () => {
    const { marks } = build();
    const box = marks[0].bbox;
    expect(box.x).toBeLessThanOrEqual(CENTER.x);
    expect(box.w).toBeGreaterThan(0);
    expect(box.h).toBeGreaterThan(0);
  });

  it("범주 3 미만이면 다각형이 없다 (선 하나는 도형이 아니다)", () => {
    const { marks } = build([
      { category: "A", value: 10, series: "s1" },
      { category: "B", value: 20, series: "s1" },
    ]);
    expect(marks).toHaveLength(0);
  });

  it("d 에 NaN/Infinity 가 없다 (G2)", () => {
    const rows: ChartRow[] = [
      { category: "A", value: Number.NaN, series: "s1" },
      { category: "B", value: -50, series: "s1" },
      { category: "C", value: 30, series: "s1" },
    ];
    const { marks } = build(rows);
    for (const mark of marks) {
      expect(mark.d).not.toMatch(/NaN|Infinity/);
    }
  });

  it("showValueLabels 면 꼭짓점마다 값 레이블", () => {
    const { labels } = build(ROWS, { showValueLabels: true });
    expect(labels.length).toBe(6);
    expect(labels[0].role).toBe("value");
  });

  it("결정성 — 같은 입력이면 같은 d", () => {
    expect(build().marks.map((m) => m.d)).toEqual(
      build().marks.map((m) => m.d),
    );
  });
});

describe("radar scene — R8 무시 계약 · G2 경계", () => {
  // 시리즈 2개 — `stackType` 무시 계약은 단일 시리즈에서 vacuous 하다
  //   (`grid.series.length > 1` 조건에 걸려 어차피 "none" 이 된다).
  const base = {
    ...CHART_DEFAULT_PROPS,
    chartType: "radar" as const,
    color: "series",
  };
  const size = { width: 300, height: 240 };
  const rows: ChartRow[] = ROWS;

  function scene(patch: Partial<typeof base> = {}) {
    return computeChartScene({ ...base, ...patch }, rows, size);
  }

  it.each([
    ["orientation", { orientation: "horizontal" as const }],
    ["colorBy", { colorBy: "category" as const }],
    ["stackType", { stackType: "stacked" as const }],
  ])("%s 는 radar 좌표를 바꾸지 않는다", (_name, patch) => {
    expect(scene(patch).marks).toEqual(scene().marks);
  });

  // 2026-11-30 사용자 결정 — radar 도 Curve 를 읽는다 (R8 의 「curve 무시」 를 바꿈): Monotone = 닫힌 곡선
  //   (reaviz `RadialLine` smooth — d3 `curveCardinalClosed`), 그 밖은 다각형. 꼭짓점 (점 · 값 라벨) 은 그대로.
  it("curve — Monotone 은 닫힌 곡선, Linear 는 다각형 (꼭짓점은 같다)", () => {
    const series = (m: ReturnType<typeof scene>) =>
      m.marks.filter(
        (x): x is Extract<(typeof m.marks)[number], { kind: "path" }> =>
          x.kind === "path" && x.strokeSeries !== undefined,
      );
    const poly = series(scene({ curve: "linear" }));
    const smooth = series(scene({ curve: "monotone" }));
    expect(poly).toHaveLength(2);
    expect(smooth).toHaveLength(2);
    for (const m of poly) expect(m.d).not.toContain("C");
    for (const m of smooth) expect(m.d).toMatch(/ C /);
    // 곡선이 꼭짓점을 지난다 — 첫 점이 같다.
    poly.forEach((m, i) =>
      expect(smooth[i].d.split(" C")[0]).toBe(m.d.split(" L")[0]),
    );
    const dots = (m: ReturnType<typeof scene>) =>
      m.marks.filter((x) => x.kind === "path" && x.strokeSeries === undefined);
    expect(dots(scene({ curve: "monotone", showDots: true }))).toEqual(
      dots(scene({ curve: "linear", showDots: true })),
    );
  });

  it("곡선 — 연속된 0 값 (둘 다 중심) 사이는 부풀지 않는다 · 상자는 곡선 전체를 덮는다", () => {
    const c = { x: 100, y: 100 };
    const pts = [
      { x: 100, y: 20 },
      c,
      { x: 100, y: 100 },
      { x: 30, y: 100 },
      { x: 60, y: 60 },
    ];
    const { d, bbox } = radarCurve(pts, true);
    // 중심 → 중심 구간: 제어점이 모두 중심 (면적 0).
    expect(d).toContain(" C 100 100 100 100 100 100");
    // 곡선 위의 점 (구간마다 t 표본) 이 모두 상자 안.
    const segs = [...d.matchAll(/C ([-\d. ]+)/g)].map((m) =>
      m[1].trim().split(" ").map(Number),
    );
    let prev = pts[0];
    for (const [x1, y1, x2, y2, x3, y3] of segs) {
      for (let k = 0; k <= 20; k++) {
        const t = k / 20;
        const u = 1 - t;
        const x =
          u * u * u * prev.x +
          3 * u * u * t * x1 +
          3 * u * t * t * x2 +
          t * t * t * x3;
        const y =
          u * u * u * prev.y +
          3 * u * u * t * y1 +
          3 * u * t * t * y2 +
          t * t * t * y3;
        expect(x).toBeGreaterThanOrEqual(bbox.x - 0.01);
        expect(x).toBeLessThanOrEqual(bbox.x + bbox.w + 0.01);
        expect(y).toBeGreaterThanOrEqual(bbox.y - 0.01);
        expect(y).toBeLessThanOrEqual(bbox.y + bbox.h + 0.01);
      }
      prev = { x: x3, y: y3 };
    }
    // 상자는 제어점까지 — 꼭짓점 범위보다 넓다 (곡선이 꼭짓점 밖으로 나가는 자리를 놓치지 않는다).
    expect(bbox.y).toBeLessThan(20);
  });

  it("곡선 — 차트 폭이 1px 늘어도 (같은 반지름) 모양이 같다 (위치만 0.5px 옮겨짐)", () => {
    const rows0: ChartRow[] = [
      { category: "A", value: 8, series: "s" },
      { category: "B", value: 0, series: "s" },
      { category: "C", value: 0.02, series: "s" },
      { category: "D", value: 6, series: "s" },
      { category: "E", value: 3, series: "s" },
    ];
    const curveOf = (width: number) => {
      const out = computeChartScene(
        { ...base, curve: "monotone", fillArea: false },
        rows0,
        { width, height: 240 },
      );
      const m = out.marks.find(
        (x): x is Extract<(typeof out.marks)[number], { kind: "path" }> =>
          x.kind === "path" && x.strokeSeries !== undefined,
      )!;
      return m.d.match(/-?[\d.]+/g)!.map(Number);
    };
    const a = curveOf(400);
    const b = curveOf(401);
    expect(b).toHaveLength(a.length);
    // 좌표는 x, y 가 번갈아 — x 는 0.5 옮겨지고 y 는 같다 (반올림 0.01 · 제한 길이의 반올림 흔들림 ≤ 0.03).
    a.forEach((v, i) =>
      expect(Math.abs(b[i] - v - (i % 2 === 0 ? 0.5 : 0))).toBeLessThanOrEqual(
        0.03,
      ),
    );
  });

  it("곡선 — 0 과 아주 작은 값 (0.001) 의 모양이 이어진다 (문턱에서 뛰지 않는다)", () => {
    const curveOf = (tiny: number) => {
      const out = computeChartScene(
        { ...base, curve: "monotone", fillArea: false },
        [
          { category: "A", value: 8, series: "s" },
          { category: "B", value: 0, series: "s" },
          { category: "C", value: tiny, series: "s" },
          { category: "D", value: 6, series: "s" },
          { category: "E", value: 3, series: "s" },
        ],
        { width: 400, height: 240 },
      );
      const m = out.marks.find(
        (x): x is Extract<(typeof out.marks)[number], { kind: "path" }> =>
          x.kind === "path" && x.strokeSeries !== undefined,
      )!;
      return m.d.match(/-?[\d.]+/g)!.map(Number);
    };
    // 반지름은 넓이 비례 (√ — reaviz `getRadialYScale`, 2026-12-01) 라 0 가까이에서 가파르다 — 1e-9 는 0.001px 안.
    const zero = curveOf(0);
    const tiny = curveOf(1e-9);
    expect(tiny).toHaveLength(zero.length);
    zero.forEach((v, i) =>
      expect(Math.abs(tiny[i] - v)).toBeLessThanOrEqual(0.05),
    );
  });

  it("채우기는 중심에서 바깥으로 옅게 → 진하게 (둥근 gradient 0 · 0.2 → 0.8 · 0.7)", () => {
    const fills = scene({ fillArea: true }).marks.filter(
      (x): x is Extract<typeof x, { kind: "path" }> =>
        x.kind === "path" && x.fillSeries !== undefined,
    );
    expect(fills).toHaveLength(2);
    for (const f of fills) {
      expect(f.fillGradient?.shape).toBe("radial");
      expect(f.fillGradient?.stops).toEqual([
        { offset: 0, opacity: 0.2 },
        { offset: 0.8, opacity: 0.7 },
      ]);
    }
    for (const x of scene({ fillArea: false }).marks)
      if (x.kind === "path") expect(x.fillGradient).toBeUndefined();
  });

  it("showDots 는 좌표를 바꾸지 않고 마크를 더한다", () => {
    // 시리즈 수만큼 점 마크가 붙는다 (시리즈당 1개 — dots.ts 의 subpath 규약).
    expect(scene({ showDots: true }).marks.length).toBe(
      scene().marks.length + 2,
    );
  });

  it.each([
    ["행 0", [] as ChartRow[], size],
    ["값 전부 비수치", [{ category: "A", value: "x" }], size],
    ["크기 0", rows, { width: 0, height: 0 }],
    ["단일 범주", [{ category: "A", value: 5 }], size],
  ])("경계 — %s 에서 유한한 좌표만 낸다", (_name, r, s) => {
    const out = computeChartScene(base, r as ChartRow[], s);
    const json = JSON.stringify(out);
    expect(json).not.toMatch(/NaN|Infinity|null,"y"/);
    for (const mark of out.marks) {
      if (mark.kind === "path") expect(mark.d).not.toMatch(/NaN|Infinity/);
    }
  });

  it("반지름 음수 0건 — 음수 값이 섞여도 bbox 가 중심 밖으로 안 뒤집힌다", () => {
    const out = computeChartScene(
      base,
      [
        { category: "A", value: -100 },
        { category: "B", value: 50 },
        { category: "C", value: 100 },
      ],
      size,
    );
    for (const mark of out.marks) {
      if (mark.kind === "path") {
        expect(mark.bbox.w).toBeGreaterThanOrEqual(0);
        expect(mark.bbox.h).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("결정성 — 같은 입력이면 같은 scene", () => {
    expect(JSON.stringify(scene())).toBe(JSON.stringify(scene()));
  });

  it("gridType 이 격자 모양을 가른다 (원 격자는 A 명령)", () => {
    const polygon = scene({ gridLine: "dashed", gridType: "polygon" });
    const circle = scene({ gridLine: "dashed", gridType: "circle" });
    const radialAxis = (s: typeof polygon) =>
      s.axes.find((a) => a.axis === "radial");
    const pGrid = radialAxis(polygon)?.grid ?? [];
    const cGrid = radialAxis(circle)?.grid ?? [];
    expect(pGrid.length).toBeGreaterThan(0);
    expect(pGrid.length).toBe(cGrid.length);
    for (const g of pGrid)
      if (g.kind === "path") expect(g.d).not.toContain("A ");
    for (const g of cGrid) if (g.kind === "path") expect(g.d).toContain("A ");
  });

  it("범주 50 이면 각도 레이블을 솎아낸다 (R9)", () => {
    const many: ChartRow[] = Array.from({ length: 50 }, (_, i) => ({
      category: `category-${i}`,
      value: i + 1,
    }));
    const out = computeChartScene(base, many, size);
    const angular = out.axes.find((a) => a.axis === "angular");
    // ADR-211: 축 (스포크) 은 둘레 / minAxisGap 의 예산 안에서만 — 넘치는 범주는 others 로
    //   묶인다 (50 → fitEff − 1 + "Other"). 레이블 솎아내기 (R9) 는 그 위에서 그대로 동작한다.
    const model = resolveChartModel(many, base, {
      size,
      metrics: CHART_DEFAULT_METRICS,
    });
    expect(model.budget.fitEff).toBeLessThan(50);
    expect(angular?.grid.length).toBe(model.budget.fitEff);
    expect(out.axes.length).toBeGreaterThan(0);
    expect(angular!.ticks.length).toBeLessThan(angular!.grid.length);
  });
});
