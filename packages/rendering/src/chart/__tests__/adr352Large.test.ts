/**
 * ADR-352 G4c — 대량 파일의 축약과 조회. 기대값은 원행을 처음부터 끝까지 도는 독립 순회와, 일반 경로로 그린 scene 이다.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import {
  buildChartLargeIndex,
  chartLargeAxis,
  chartLargeField,
  computeLargeChartScene,
  type ChartLargeIndex,
} from "../largeRows";
import { chartLastRange } from "../rangeMoves";
import { chartItemsOf } from "../selection";
import type { ChartProps, ChartRow, PathMark } from "../types";

const T = Date.UTC(2026, 0, 1);
const SIZE = { width: 640, height: 360 };
const RADIUS = CHART_DEFAULT_METRICS.pointRadius;
/** 고정 난수 (mulberry32). */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const props = (own: Partial<ChartProps>): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    chartType: "line",
    dimension: "at",
    dimensionScale: "time",
    dataMode: "columns",
    valueFields: ["egt", "n1"],
    color: "",
    showLegend: false,
    showTooltip: true,
    ...own,
  }) as ChartProps;
const line = (n: number, spike = false): ChartRow[] => {
  const next = random(7);
  return Array.from({ length: n }, (_, i) => ({
    id: `s${i}`,
    at: new Date(T + i * 1000).toISOString(),
    egt: spike && i === n - 1 ? 5000 : 600 + next() * 90,
    n1: 90 + next() * 5,
  }));
};
const scatterProps = (own: Partial<ChartProps> = {}) =>
  props({
    chartType: "scatter",
    dimension: "x",
    dimensionScale: undefined,
    dataMode: "group",
    valueFields: undefined,
    metric: "y",
    ...own,
  });
const scatter = (n: number, spike = false): ChartRow[] => {
  const next = random(11);
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    x: next() * 1000,
    y: spike && i === n - 1 ? 9000 : next() * 500,
  }));
};
const build = (own: ChartProps, rows: ChartRow[]): ChartLargeIndex => {
  const index = buildChartLargeIndex(own, rows);
  if (typeof index === "string") throw new Error(index);
  return index;
};
const draw = (own: ChartProps, index: ChartLargeIndex, view = {}) =>
  computeLargeChartScene(own, index, SIZE, CHART_DEFAULT_METRICS, {
    place: true,
    ...view,
  });
const paths = (scene: { marks: readonly unknown[] }) =>
  (scene.marks as PathMark[]).filter((m) => m.kind === "path").map((m) => m.d);

describe("선 10만 행 × 2계열", () => {
  const rows = line(100_000, true);
  const own = props({});
  const index = build(own, rows);
  const scene = draw(own, index);
  const field = chartLargeField(own, index, scene, null, RADIUS, true)!;

  it("그리는 칸은 화면 폭에 비례하고, 마지막 행 하나뿐인 극값이 축과 선에 남는다", () => {
    expect(scene.drawn).toBeLessThan(SIZE.width * 3);
    expect(scene.place!.across(5000)).toBeGreaterThanOrEqual(scene.plot.y);
    expect(scene.place!.across(5000)).toBeLessThan(scene.plot.y + 60);
    const last = field.target(field.count - 1);
    expect(last.rows).toEqual([99_999]);
    expect(last.entries[0]!.raw).toBe(5000);
    const end = `${last.points![0]!.x} ${last.points![0]!.y}`;
    expect(paths(scene)[0]!.endsWith(end)).toBe(true);
  });

  it("그린 선의 위 · 아래 끝은 원행 전체의 최대 · 최소다", () => {
    [0, 1].forEach((si) => {
      let lo = Infinity;
      let hi = -Infinity;
      for (const row of rows) {
        const v = row[["egt", "n1"][si]!] as number;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      const ys = [...paths(scene)[si]!.matchAll(/[\d.]+ ([\d.]+)/g)].map((m) =>
        Number(m[1]),
      );
      expect(Math.min(...ys)).toBeCloseTo(scene.place!.across(hi), 1);
      expect(Math.max(...ys)).toBeCloseTo(scene.place!.across(lo), 1);
    });
  });

  it("난수 좌표 1,000곳의 최근접 = 전수 순회 (같은 거리는 이른 시각)", () => {
    const next = random(3);
    const xs = rows.map((_, i) => scene.place!.along(T + i * 1000));
    for (let k = 0; k < 1000; k++) {
      const x = scene.plot.x + next() * scene.plot.w;
      let best = 0;
      for (let i = 1; i < xs.length; i++)
        if (Math.abs(xs[i]! - x) < Math.abs(xs[best]! - x)) best = i;
      expect(field.near(x, scene.plot.y + 5)).toBe(best);
    }
  });

  it("축약에서 빠진 행도 가리키고 고른다 — key 가 그 원행 하나를 부른다", () => {
    const drawn = new Set(
      [...paths(scene)[0]!.matchAll(/([\d.]+) [\d.]+/g)].map((m) => m[1]),
    );
    let missing = -1;
    for (let i = 0; missing < 0; i++)
      if (!drawn.has(String(field.target(i).points![0]!.x))) missing = i;
    const target = field.target(missing);
    expect(target.rows).toEqual([missing]);
    const key = target.parts![0]!.selectKey;
    expect(
      chartItemsOf({ ...own, selectionMode: "single" }, rows, [key]),
    ).toEqual([
      expect.objectContaining({
        at: rows[missing]!.at,
        egt: rows[missing]!.egt,
      }),
    ]);
    expect(field.pointsOf(new Set([key]))).toEqual([target.points![0]]);
  });

  it("구간을 좁히면 그 안만 다시 줄이고, 가리킴도 그 안이다", () => {
    const range = {
      scale: "time" as const,
      from: T + 50_000_000,
      to: T + 50_099_000,
    };
    const near = draw(own, index, { range });
    expect(near.drawn).toBe(100);
    const inside = chartLargeField(own, index, near, range, RADIUS, false)!;
    expect(inside.count).toBe(100);
    expect(inside.target(0).rows).toEqual([50_000]);
    expect(inside.target(99).rows).toEqual([50_099]);
  });

  it("구간 도구의 축을 인덱스에서 낸다 — 최근 1일", () => {
    const axis = chartLargeAxis(index);
    expect(axis.slots).toHaveLength(100_000);
    expect(chartLastRange(axis, 1)).toMatchObject({
      scale: "time",
      to: T + 99_999_000,
    });
  });
});

describe("선의 결측 · 순서 · 중복", () => {
  it("줄일 것이 없으면 일반 경로와 같은 선이다", () => {
    const rows = line(200);
    const own = props({});
    expect(paths(draw(own, build(own, rows)))).toEqual(
      paths(
        computeChartScene(
          { ...own, showTooltip: false },
          rows,
          SIZE,
          CHART_DEFAULT_METRICS,
        ),
      ),
    );
  });

  it("큰 자료의 결측 구간을 잇지 않는다", () => {
    const rows = line(50_000).map((row, i) =>
      i >= 20_000 && i < 21_000 ? { ...row, egt: null } : row,
    );
    const own = props({ valueFields: ["egt"] });
    const scene = draw(own, build(own, rows));
    expect(paths(scene)[0]!.match(/M/g)).toHaveLength(2);
  });

  it("뒤섞인 행은 시각순으로, 묶음 형태도 값 열 형태와 같은 선이다", () => {
    const wide = line(3000);
    const long = wide
      .flatMap((row) =>
        (["egt", "n1"] as const).map((name) => ({
          id: `${row.id}-${name}`,
          at: row.at,
          name,
          v: row[name],
        })),
      )
      .sort((a, b) => (a.id < b.id ? 1 : -1))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    const group = props({
      dataMode: "group",
      valueFields: undefined,
      metric: "v",
      color: "name",
    });
    const own = props({});
    expect(paths(draw(group, build(group, long)))).toEqual(
      paths(draw(own, build(own, wide))),
    );
  });

  it("읽을 수 없는 시각의 행은 빼고 센다, 시간 축이 아니면 거절한다", () => {
    const rows = [...line(10), { id: "x", at: "never", egt: 1, n1: 1 }];
    expect(build(props({}), rows).skipped).toBe(1);
    expect(
      buildChartLargeIndex(props({ dimensionScale: "category" }), rows),
    ).toBe("axis");
    expect(buildChartLargeIndex(props({ chartType: "bar" }), rows)).toBe(
      "type",
    );
    expect(buildChartLargeIndex(props({}), [])).toBe("empty");
    expect(buildChartLargeIndex(props({ valueFields: ["no"] }), rows)).toBe(
      "value",
    );
  });

  it("줄인 행으로 틀리는 통계는 그리지 않는다", () => {
    const rows = line(5000);
    const own = props({ showLegend: true, legendValues: "value" });
    const legend = draw(own, build(own, rows)).legend!;
    expect(legend.items.every((item) => item.value === undefined)).toBe(true);
  });
});

describe("산점도 5만 점", () => {
  const rows = scatter(50_000, true);
  const own = scatterProps();
  const index = build(own, rows);
  const scene = draw(own, index);
  const field = chartLargeField(own, index, scene, null, RADIUS, true)!;

  it("그리는 점은 예산 안이고 마지막 행의 극값이 남는다", () => {
    expect(scene.drawn).toBeLessThanOrEqual(5004);
    const at = {
      x: scene.place!.along(rows[49_999]!.x as number),
      y: scene.place!.across(9000),
    };
    const item = field.near(at.x, at.y);
    expect(field.target(item)).toMatchObject({ rows: [49_999] });
    expect(field.target(item).entries[0]!.raw).toBe(9000);
  });

  it("난수 좌표 1,000곳의 최근접 = 전수 순회 (같은 거리는 먼저 나온 행)", () => {
    const next = random(5);
    const at = rows.map((row) => [
      scene.place!.along(row.x as number),
      scene.place!.across(row.y as number),
    ]);
    let hits = 0;
    for (let k = 0; k < 1000; k++) {
      const x = scene.plot.x + next() * scene.plot.w;
      const y = scene.plot.y + next() * scene.plot.h;
      let best = -1;
      let distance = Infinity;
      at.forEach(([px, py], i) => {
        const d = Math.hypot(px! - x, py! - y);
        if (d <= RADIUS + 4 && d < distance) {
          best = i;
          distance = d;
        }
      });
      const item = field.near(x, y);
      expect(item < 0 ? -1 : field.target(item).rows[0]).toBe(best);
      if (best >= 0) hits += 1;
    }
    expect(hits).toBeGreaterThan(20);
  });

  it("그리지 않은 점도 key 로 그 행 하나를 부른다", () => {
    const target = field.target(field.count >> 1);
    expect(
      chartItemsOf({ ...own, selectionMode: "single" }, rows, [
        target.selectKey!,
      ]),
    ).toEqual([rows[target.rows[0]!]]);
  });
});

describe("계열마다 표본 시각이 다른 묶음 파일", () => {
  const rows = (n: number, blank = -1): ChartRow[] =>
    Array.from({ length: n }, (_, i) => [
      {
        id: `a${i}`,
        at: new Date(T + i * 2000).toISOString(),
        s: "A",
        v: i % 50,
      },
      {
        id: `b${i}`,
        at: new Date(T + i * 2000 + 1000).toISOString(),
        s: "B",
        v: i === blank ? null : 80 + (i % 9),
      },
    ]).flat() as ChartRow[];
  const own = props({
    dataMode: "group",
    valueFields: undefined,
    metric: "v",
    color: "s",
  });
  it("행이 없는 칸은 결측이 아니다 — 화면 폭만큼만 그린다", () => {
    // Why (2026-12-27 판독): 두 계열이 1초 어긋나자 20만 칸을 모두 그렸다 (scene 1초).
    const index = build(own, rows(50_000));
    expect(index.at.length).toBe(100_000);
    expect(draw(own, index).drawn).toBeLessThan(SIZE.width * 3);
  });
  it("행은 있는데 값이 빈 칸은 결측으로 남긴다", () => {
    const index = build(own, rows(5000, 2500));
    const at = index.at.indexOf(T + 2500 * 2000 + 1000);
    expect(index.blank![1]![at]).toBe(1);
    expect(index.blank![0]![at]).toBe(0);
    expect(draw(own, index).drawn).toBeLessThan(SIZE.width * 3);
  });
  it("시각으로 찾는 대상은 그린 구간 밖이면 없다", () => {
    const index = build(own, rows(5000));
    const range = {
      scale: "time" as const,
      from: index.at[9000]!,
      to: index.at[9999]!,
    };
    const scene = draw(own, index, { range });
    const field = chartLargeField(own, index, scene, range, RADIUS, false)!;
    expect(field.at(T)).toBeNull();
    expect(field.at(index.at[index.at.length - 1]!)!.time).toBe(
      index.at[index.at.length - 1],
    );
  });
});
