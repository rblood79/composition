/**
 * reaviz 옵션 4단계 D4a (사용자 2026-12-01 「기본값과 옵션까지 둘다」 · 「커밋후 다음 단계 시작해」) — Bar List 이름 · 값
 * 자리 · 길이 기준 (reaviz `BarListSeries` `labelPosition` · `valuePosition`, `BarList` `type`) 과 pie 틈 반지름 (reaviz
 * `PieArcSeries` `padRadius`). 기대값은 리터럴로 둔다.
 */
import { arc } from "d3-shape";
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor } from "../authoring";
import { categoryFamily } from "../families/category";
import { barListItemLayout, barListLength } from "../families/category/barList";
import { loadChartFamily } from "../families/registry";
import { d3ArcPath } from "../marks/d3Arc";
import { buildPieMarks, chartPieShape, paddedSlicePath } from "../marks/pie";
import type { SeriesGrid } from "../series";
import type { ChartProps, ChartScene, Mark } from "../types";

type RectMark = Extract<Mark, { kind: "rect" }>;
type TextMark = Extract<Mark, { kind: "text" }>;
type PathMark = Extract<Mark, { kind: "path" }>;

beforeAll(async () => {
  await loadChartFamily("category");
});

const SIZE = { width: 480, height: 300 };
const barList = (patch: Partial<ChartProps> = {}): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("barList").defaults,
      chartType: "barList",
      ...categoryFamily.sampleProps("barList"),
      ...patch,
    } as ChartProps,
    categoryFamily.sample("barList"),
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const rects = (s: ChartScene) =>
  s.marks.filter((m) => m.kind === "rect") as RectMark[];
const texts = (s: ChartScene, role: string) =>
  s.marks.filter(
    (m) => m.kind === "text" && (m as TextMark).role === role,
  ) as TextMark[];

describe("D4a — Bar List 항목 칸 (reaviz BarListSeries.module.css)", () => {
  it("이름 start + 값 end = 2fr 2fr 1fr · 한 줄", () => {
    // 폭 205 − 칸 사이 5 × 2 = 195 → 78 · 78 · 39.
    const l = barListItemLayout("start", "end", 205, 12);
    expect(l.label).toEqual({ x: 0, y: 7.5, w: 78 });
    expect(l.bar).toEqual({ x: 83, y: 2.5, w: 78 });
    expect(l.value).toEqual({ x: 166, y: 7.5, w: 39 });
    expect(l.height).toBe(15);
  });

  it("이름 end + 값 start = 50px 1fr 1fr", () => {
    const l = barListItemLayout("end", "start", 210, 12);
    expect(l.value).toEqual({ x: 0, y: 7.5, w: 50 });
    expect(l.bar).toEqual({ x: 55, y: 2.5, w: 75 });
    expect(l.label).toEqual({ x: 135, y: 7.5, w: 75 });
  });

  it("이름 top + 값 bottom = 세 줄 (이름 · 막대 · 값)", () => {
    const l = barListItemLayout("top", "bottom", 200, 12);
    expect(l.bar).toEqual({ x: 0, y: 18, w: 200 });
    expect(l.value).toEqual({ x: 0, y: 36, w: 200 });
    expect(l.height).toBe(41);
  });

  it("이름 bottom · none", () => {
    const bottom = barListItemLayout("bottom", "none", 200, 12);
    expect(bottom.bar.y).toBe(0);
    expect(bottom.label).toEqual({ x: 0, y: 20.5, w: 200 });
    expect(bottom.height).toBe(28);
    const none = barListItemLayout("none", "none", 200, 12);
    expect(none.label).toBeNull();
    expect(none.height).toBe(10);
  });

  it("기본 (이름 top · 값 end) = 그전 자리 — 막대 칸 폭 − 55 · 값 글자는 막대 뒤 5", () => {
    const l = barListItemLayout("top", "end", 300, 12);
    expect(l.bar).toEqual({ x: 0, y: 18, w: 245 });
    expect(l.value).toEqual({ x: 250, y: 23, w: 50 });
  });
});

describe("D4a — Bar List scene", () => {
  it("이름 start — 이름이 막대 왼쪽 칸, 막대는 그 뒤에서", () => {
    const s = barList({
      itemLabelPosition: "start",
      showValueLabels: false,
    });
    const names = texts(s, "tick");
    const bars = rects(s);
    expect(names).toHaveLength(bars.length);
    // 이름 칸 = 가장 긴 이름만큼, 막대 쪽에 붙고 막대는 그 뒤 5.
    expect(names.every((t) => t.anchor === "end")).toBe(true);
    expect(names[0].x).toBeLessThan(s.plot.x + s.plot.w / 4);
    expect(bars[0].x).toBeCloseTo(names[0].x + 5, 1);
    expect(bars[0].x + bars[0].w).toBeCloseTo(s.plot.x + s.plot.w, 1);
    // 이름과 막대가 한 줄 (이름 가운데 = 막대 가운데), 줄이 상자를 채운다.
    for (const [k, t] of names.entries())
      expect(t.y).toBeCloseTo(bars[k].y + bars[k].h / 2, 1);
    expect(bars.at(-1)!.y + bars.at(-1)!.h).toBeLessThanOrEqual(
      s.plot.y + s.plot.h,
    );
    expect(bars[0].h).toBeGreaterThan(20);
  });

  it("이름 none — 이름 글자 없음", () => {
    expect(texts(barList({ itemLabelPosition: "none" }), "legend")).toEqual([]);
  });

  it("값 자리 bottom — 값 글자가 막대 아래 줄 (값 글자를 켰을 때만)", () => {
    const s = barList({ showValueLabels: true, itemValuePosition: "bottom" });
    const values = texts(s, "value");
    const bars = rects(s);
    expect(values.length).toBe(bars.length);
    expect(values[0].x).toBeCloseTo(s.plot.x, 1);
    // 막대 칸 아래 끝 (막대 위 − 2.5 + 10) + 3 + 5.
    expect(values[0].y).toBeCloseTo(bars[0].y - 2.5 + 10 + 3 + 5, 1);
    expect(
      texts(
        barList({ itemValuePosition: "bottom", showValueLabels: false }),
        "value",
      ),
    ).toHaveLength(0);
  });

  it("길이 기준 percent — 값이 곧 % (100 에서 멈춤)", () => {
    expect(barListLength(42.4, 1000, "percent")).toBe(42);
    expect(barListLength(150, 1000, "percent")).toBe(100);
    expect(barListLength(-3, 1000, "percent")).toBe(0);
    expect(barListLength(50, 200, "count")).toBe(25);
    const s = barList({ barListType: "percent", showValueLabels: false });
    const rows = categoryFamily
      .sample("barList")
      .map((r) => r.visits as number)
      .sort((a, b) => b - a);
    const bars = rects(s);
    bars.forEach((b, i) =>
      expect(b.w).toBeCloseTo(
        (Math.min(100, Math.round(rows[i])) / 100) * s.plot.w,
        1,
      ),
    );
  });

  it("히트 = 항목 전체 (값이 아래 줄이면 그 줄까지)", () => {
    const s = barList({
      showValueLabels: true,
      itemValuePosition: "bottom",
      showTooltip: true,
    });
    const t = s.targets![0];
    expect(t.rect!.h).toBeCloseTo(
      CHART_DEFAULT_METRICS.fontSize * 1.25 + 3 + 10 + 3 + 10,
      1,
    );
  });
});

describe("D4a — pie 틈 반지름 (padRadius)", () => {
  it("변이 나란한 틈 — 바깥 · 안쪽 끝점이 모두 반지름 선에서 padRadius × sin(각/2) 만큼", () => {
    // 틈 각도 2 × 0.573° (= 0.02 rad) · 반지름 200 → 거리 200 × sin(0.01) ≈ 2.
    const pad = (0.02 * 180) / Math.PI;
    const d = paddedSlicePath(100, 100, 100, 50, 0, 90, pad, 200, 0);
    const nums = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    // 첫 M = 바깥 시작 (x = 중심 + 2).
    expect(nums[0]).toBeCloseTo(102, 1);
    // 마지막 A 의 끝 = 안쪽 시작 쪽 끝 — 같은 x.
    expect(nums[nums.length - 2]).toBeCloseTo(102, 1);
    // 반지름 0 이면 각도 틈이 없다 (d3 — reaviz 기본 `padRadius: 0`).
    const none = paddedSlicePath(100, 100, 100, 50, 0, 90, pad, 0, 0);
    expect(none.match(/-?\d+(?:\.\d+)?/g)!.map(Number)[0]).toBeCloseTo(100, 1);
  });

  it("조각 각도는 틈 없이 나눈다 — 틈 반지름이 있으면 합 360", () => {
    const grid: SeriesGrid = {
      categories: ["a", "b", "c"],
      hasValues: true,
      series: [
        {
          key: "v",
          id: "v",
          seriesIndex: 0,
          values: new Map([
            [0, 1],
            [1, 1],
            [2, 2],
          ]),
        },
      ],
    };
    const build = (padRadius: number) =>
      buildPieMarks({
        grid,
        plot: { x: 0, y: 0, w: 300, h: 300 },
        seriesCount: 3,
        showValueLabels: false,
        labelText: () => "",
        innerRadius: 0,
        showTotal: false,
        totalCaption: "",
        stackMode: "none",
        fontSize: 12,
        shape: chartPieShape({ padAngle: 4, padRadius }),
      });
    const sum = (r: ReturnType<typeof build>) =>
      r.hit!.slices.reduce((s, x) => s + x.sweep, 0);
    expect(sum(build(100))).toBeCloseTo(360, 5);
    expect(sum(build(0))).toBeCloseTo(348, 5);
    expect(build(100).hit!.slices.map((x) => x.start)).toEqual([0, 90, 180]);
    // 조각 path 가 각도 틈 path 와 다르다.
    const paths = (r: ReturnType<typeof build>) =>
      (r.marks as PathMark[]).filter((m) => m.kind === "path").map((m) => m.d);
    expect(paths(build(100))).not.toEqual(paths(build(0)));
  });

  it("chartPieShape — 0 ~ 1000", () => {
    expect(chartPieShape({ padRadius: 5000 }).padRadius).toBe(1000);
    expect(chartPieShape({ padRadius: -1 }).padRadius).toBe(0);
    expect(chartPieShape({}).padRadius).toBe(0);
  });
});

describe("D4a — d3ArcPath = d3-shape arc (ADR-216 HC3 — 런타임은 옮긴 코드, d3 는 테스트 오라클)", () => {
  const nums = (d: string) =>
    (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? []).map(Number);
  const cmds = (d: string) => (d.match(/[MLAZ]/g) ?? []).join("");
  it("반지름 · 각도 · 틈 · 틈 반지름 · 모서리 조합 1,080 개 — 명령 같고 좌표 ±0.01", () => {
    let n = 0;
    for (const inner of [0, 30, 80])
      for (const corner of [0, 4, 30])
        for (const pad of [0, 0.02, 0.2])
          for (const padRadius of [undefined, 0, 60, 400])
            for (const [start, sweep] of [
              [0, 0.05],
              [0.3, 1.2],
              [1, 3.3],
              [2, 6.2],
              [0, Math.PI * 2],
              [5, 0.5],
              [-0.4, 0.9],
              [3.1, 0.01],
              [0.2, 2.9],
              [4, 1.6],
            ]) {
              const input = {
                innerRadius: inner,
                outerRadius: 100,
                startAngle: start,
                endAngle: start + sweep,
                padAngle: pad,
                cornerRadius: corner,
              };
              let a = arc<unknown, typeof input>()
                .padAngle(pad)
                .cornerRadius(corner)
                .digits(8);
              if (padRadius !== undefined) a = a.padRadius(padRadius);
              const want = a(input) ?? "";
              const got = d3ArcPath({ cx: 0, cy: 0, ...input, padRadius });
              expect(cmds(got), `${JSON.stringify(input)} ${padRadius}`).toBe(
                cmds(want),
              );
              const w = nums(want);
              const g = nums(got);
              expect(g.length).toBe(w.length);
              g.forEach((v, i) =>
                expect(Math.abs(v - w[i])).toBeLessThan(0.01),
              );
              n++;
            }
    expect(n).toBe(1080);
  });

  it("중심만큼 옮긴다", () => {
    const at0 = nums(
      d3ArcPath({
        cx: 0,
        cy: 0,
        innerRadius: 0,
        outerRadius: 50,
        startAngle: 0,
        endAngle: 1,
      }),
    );
    const moved = nums(
      d3ArcPath({
        cx: 10,
        cy: 20,
        innerRadius: 0,
        outerRadius: 50,
        startAngle: 0,
        endAngle: 1,
      }),
    );
    // M x y — 옮긴 만큼.
    expect(moved[0] - at0[0]).toBeCloseTo(10, 2);
    expect(moved[1] - at0[1]).toBeCloseTo(20, 2);
  });
});
