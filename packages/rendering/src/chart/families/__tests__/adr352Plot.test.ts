/**
 * ADR-352 Phase 6 — plot family (ECDF · Hexbin · 2D Density · Vector Field). 기대값은 손으로 푼 수다 — 그리는 쪽의 통계 ·
 * 투영 함수로 만들지 않는다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createChartInitialProps } from "../../authoring";
import { computeChartScene } from "../../computeChartScene";
import { CHART_DEFAULT_METRICS } from "../../metrics";
import type { ChartProps, ChartRow, PathMark } from "../../types";
import { contourRings, densityAt, densityGrid } from "../plot/contour";
import { nearestHex } from "../plot/hexbin";
import { loadChartFamily } from "../registry";

beforeAll(async () => {
  await loadChartFamily("plot");
});

const draw = (
  chartType: ChartProps["chartType"],
  rows: readonly ChartRow[],
  props: Partial<ChartProps> = {},
  size = { width: 640, height: 360 },
) => {
  const { data: _data, ...initial } = createChartInitialProps(chartType);
  return computeChartScene(
    { ...initial, ...props } as ChartProps,
    rows,
    size,
    CHART_DEFAULT_METRICS,
  );
};
const paths = (scene: ReturnType<typeof draw>) =>
  scene.marks.filter((mark): mark is PathMark => mark.kind === "path");
const codes = (scene: ReturnType<typeof draw>) =>
  (scene.diagnostics ?? []).map((d) => [d.code, d.value]);
const texts = (scene: ReturnType<typeof draw>, at = 0) =>
  Object.fromEntries(
    scene.targets![at]!.entries.map((entry) => [entry.label, entry.text]),
  );
const values = (...list: unknown[]) => list.map((value) => ({ value }));
/** 순서를 뒤섞은 행 (고정된 섞기). */
const shuffled = <T>(rows: readonly T[]) =>
  rows
    .map((row, i) => [(i * 7919) % rows.length, i, row] as const)
    .sort((a, b) => a[0] - b[0] || b[1] - a[1])
    .map(([, , row]) => row);

describe("ECDF", () => {
  it("1·1·3·결측 — 유효 3, x=1 에서 2/3, x=3 에서 1, 중앙값 1", () => {
    const scene = draw("ecdf", values(1, 1, 3, null), {
      percentiles: ["50", "90"],
    });
    expect(scene.targets!.map((target) => target.item)).toEqual([
      { value: 1, share: 2 / 3, count: 2, total: 3 },
      { value: 3, share: 1, count: 3, total: 3 },
    ]);
    expect(scene.targets!.map((target) => target.rows)).toEqual([[0, 1], [2]]);
    expect(texts(scene, 0)).toEqual({
      Share: "66.7%",
      "At or below": "2 / 3",
      Percentile: "p50",
    });
    expect(texts(scene, 1).Percentile).toBe("p90");
    expect(codes(scene)).toEqual([["values.excluded", "1"]]);
  });

  it("오른쪽 연속 계단 — 값의 자리에서 곧게 오르고 다음 값까지 평평하다", () => {
    const scene = draw("ecdf", values(0, 10), { fillArea: false });
    const d = paths(scene).at(-1)!.d;
    // 0 % 에서 시작 → 첫 값에서 50 % → 끝 값에서 100 %.
    expect(d.match(/V/g)).toHaveLength(2);
    const [first, second] = scene.targets!;
    expect(d).toContain(`H${first!.x}V${first!.y}`);
    expect(d).toContain(`H${second!.x}V${second!.y}`);
    expect(first!.y).toBeGreaterThan(second!.y);
  });

  it("묶음마다 자기 표본 수가 분모이고, 표본이 없는 묶음은 선이 없다", () => {
    const rows = [
      { value: 1, series: "A" },
      { value: 2, series: "A" },
      { value: 2, series: "B" },
      { value: null, series: "C" },
    ];
    const scene = draw("ecdf", rows, { showLegend: true, percentiles: [] });
    expect(paths(scene)).toHaveLength(2);
    expect(
      scene.targets!.map(({ item }) => [item!.group, item!.value, item!.share]),
    ).toEqual([
      ["A", 1, 0.5],
      ["A", 2, 1],
      ["B", 2, 1],
    ]);
    // 계열이 여럿이면 면을 칠하지 않는다.
    expect(paths(scene).every((mark) => mark.fillSeries === undefined)).toBe(
      true,
    );
    expect(scene.legend!.items.map((item) => item.label)).toEqual([
      "A",
      "B",
      "C",
    ]);
  });

  it("행을 섞어도 그림이 같고, 값이 없으면 빈 상태다", () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({
      value: (i * 37) % 23,
    }));
    expect(paths(draw("ecdf", shuffled(rows))).map((mark) => mark.d)).toEqual(
      paths(draw("ecdf", rows)).map((mark) => mark.d),
    );
    expect(draw("ecdf", values(null, "x")).empty).toBe(true);
    expect(draw("ecdf", []).empty).toBe(true);
  });

  it("화면보다 많은 계단은 대상만 줄이고 `everyTarget` 은 전부 낸다", () => {
    const rows = Array.from({ length: 3000 }, (_, i) => ({ value: i }));
    expect(draw("ecdf", rows).targets!.length).toBeLessThan(400);
    // 고른 표본의 누적 분포는 대각선이다 — 촘촘해도 계단이 뭉개지지 않는다.
    const { plot, marks } = draw("ecdf", rows, { fillArea: false });
    const line = marks.findLast((mark) => mark.kind === "path") as PathMark;
    const levels = [...line.d.matchAll(/H([\d.]+)V([\d.]+)/g)];
    expect(levels.length).toBeGreaterThan(300);
    for (const [, x, y] of levels)
      expect(
        (Number(x) - plot.x) / plot.w - (plot.y + plot.h - Number(y)) / plot.h,
      ).toBeCloseTo(0, 1);
    expect(draw("ecdf", rows, { everyTarget: true }).targets).toHaveLength(
      3000,
    );
  });
});

describe("Hexbin", () => {
  it("경계점은 한 칸에만 — 같은 거리면 격자 좌표의 사전순", () => {
    const half = Math.sqrt(3) / 2;
    // 두 중심 (0,0) · (√3,0) 의 가운데, 세 중심이 만나는 꼭짓점.
    expect(nearestHex(half, 0, 1)).toEqual([0, 0]);
    expect(nearestHex(half, 0.5, 1)).toEqual([0, 0]);
    expect(nearestHex(half + 0.01, 0, 1)).toEqual([1, 0]);
    expect(nearestHex(half, 1.5, 1)).toEqual([0, 1]);
    // (0,0) 과 왼쪽 위 (−1,1) 사이의 변 — 열이 작은 쪽.
    expect(nearestHex(-half / 2, 0.75, 1)).toEqual([-1, 1]);
  });

  const cell = [
    { category: 0, value: 0, size: 2 },
    { category: 0, value: 0, size: 4 },
    { category: 0, value: 0, size: null },
  ];
  const far = { category: 10, value: 10, size: 9 };

  it("같은 칸의 2·4·결측 — 위치 3건, 측정값 2건, 합 6, 평균 3", () => {
    const scene = draw("hexbin", [...cell, far], { cellStat: "mean" });
    const target = scene.targets!.find((own) => own.rows.length === 3)!;
    expect(target.item).toMatchObject({
      count: 3,
      share: 0.75,
      measured: 2,
      sum: 6,
      mean: 3,
    });
    expect(
      Object.fromEntries(target.entries.map((e) => [e.label, e.text])),
    ).toEqual({ Count: "3", Share: "75%", Sum: "6", Mean: "3", Measured: "2" });
  });

  it("색은 고른 통계를 따른다 — 건수 3 대 1, 합 6 대 9", () => {
    const deepest = (cellStat: ChartProps["cellStat"]) => {
      const scene = draw("hexbin", [...cell, far], { cellStat, colorSteps: 2 });
      const at = paths(scene).findIndex((mark) => mark.fillPaint === "step-4");
      return scene.targets![at]!.rows.length;
    };
    expect(deepest("count")).toBe(3);
    expect(deepest("sum")).toBe(1);
  });

  it("모든 점이 정확히 한 칸에 들고 행을 섞어도 같다", () => {
    const rows = Array.from({ length: 300 }, (_, i) => ({
      category: (i * 13) % 17,
      value: (i * 29) % 11,
    }));
    const scene = draw("hexbin", rows);
    const seen = scene.targets!.flatMap((target) => target.rows);
    expect(seen).toHaveLength(300);
    expect(new Set(seen).size).toBe(300);
    expect(paths(draw("hexbin", shuffled(rows))).map((m) => m.d)).toEqual(
      paths(scene).map((m) => m.d),
    );
  });

  it("측정값이 없는 칸은 빈 칸 색, 측정값 열이 없으면 설정 오류", () => {
    const scene = draw("hexbin", [{ category: 0, value: 0, size: null }, far], {
      cellStat: "sum",
    });
    expect(
      paths(scene)
        .map((mark) => mark.fillPaint)
        .sort(),
    ).toEqual(["step-0", "step-4"]);
    const missing = draw("hexbin", [{ category: 1, value: 1 }], {
      cellStat: "sum",
    });
    expect(missing.empty).toBe(true);
    expect(codes(missing)).toContainEqual(["role.missing", "Measure"]);
  });
});

describe("2D Density", () => {
  const pair = [
    [-1, 0],
    [1, 0],
  ] as const;
  // exp(−1/2) / 2π
  const middle = 0.09653235263005391;

  it("(−1,0) · (1,0), 대역폭 1 — 원점의 밀도는 exp(−1/2)/2π, 좌우 대칭", () => {
    expect(densityAt(pair, [1, 1], [0, 0])).toBeCloseTo(middle, 14);
    expect(densityAt(pair, [1, 1], [0.7, 0.3])).toBeCloseTo(
      densityAt(pair, [1, 1], [-0.7, 0.3]),
      14,
    );
    // 축마다 다른 대역폭: exp(−1/8) / (2π · 2 · 3).
    expect(densityAt(pair, [2, 3], [0, 0])).toBeCloseTo(
      Math.exp(-1 / 8) / (12 * Math.PI),
      14,
    );
  });

  it("격자의 값이 격자점에서 직접 푼 값과 같다", () => {
    const grid = densityGrid(pair, [1, 1], {
      x0: -5,
      y0: -4,
      dx: 0.5,
      dy: 0.5,
      nx: 21,
      ny: 17,
    });
    const at = (i: number, j: number) => grid.values[j * 21 + i]!;
    expect(at(10, 8)).toBeCloseTo(middle, 12);
    // (1, 0) — (1 + exp(−2)) / 4π.
    expect(at(12, 8)).toBeCloseTo((1 + Math.exp(-2)) / (4 * Math.PI), 12);
    expect(at(7, 9)).toBeCloseTo(at(13, 9), 14);
    // 테두리는 0 — 등고선이 닫힌다.
    expect(at(0, 8)).toBe(0);
  });

  it("등고선 — 봉우리 하나는 마름모 하나, 가운데가 빈 고리는 고리 둘", () => {
    const frame = { x0: 0, y0: 0, dx: 1, dy: 1 };
    const peak = contourRings(
      {
        ...frame,
        nx: 3,
        ny: 3,
        values: Float64Array.from([0, 0, 0, 0, 1, 0, 0, 0, 0]),
      },
      0.5,
    );
    expect(peak).toHaveLength(1);
    expect(peak[0]!.map(String).sort()).toEqual([
      "0.5,1",
      "1,0.5",
      "1,1.5",
      "1.5,1",
    ]);
    const hollow = Float64Array.from(
      Array.from({ length: 25 }, (_, k) => {
        const far = Math.max(
          Math.abs((k % 5) - 2),
          Math.abs(((k / 5) | 0) - 2),
        );
        return far === 1 ? 1 : 0;
      }),
    );
    expect(
      contourRings({ ...frame, nx: 5, ny: 5, values: hollow }, 0.5),
    ).toHaveLength(2);
  });

  const spread = Array.from({ length: 60 }, (_, i) => ({
    category: Math.cos(i) * (i % 7),
    value: Math.sin(i * 1.7) * (i % 5),
  }));

  it("단계는 밖에서 안으로 좁아지고 단계 수만큼 있다", () => {
    const scene = draw("density2d", spread, {
      colorSteps: 5,
      showDots: false,
      bandwidth: 2,
      bandwidthY: 2,
    });
    const widths = paths(scene).map((mark) => mark.bbox.w);
    expect(widths).toHaveLength(5);
    expect([...widths].sort((a, b) => b - a)).toEqual(widths);
    // 점을 끄면 대상은 묶음 하나 — 행 전부.
    expect(scene.targets!.map((target) => target.rows.length)).toEqual([60]);
  });

  it("점의 대상은 원래 행이고, 대역폭을 바꿔도 점은 그대로다", () => {
    const dots = (bandwidth: number) =>
      draw("density2d", spread, { bandwidth }).targets!.map(
        ({ rows, entries }) => [rows, entries.map((e) => e.text)],
      );
    expect(dots(1)).toHaveLength(60);
    expect(dots(1)).toEqual(dots(3));
  });

  it("행을 섞어도 등고선이 같다", () => {
    const rings = (rows: readonly ChartRow[]) =>
      paths(draw("density2d", rows, { showDots: false })).map((m) => m.d);
    expect(rings(shuffled(spread))).toEqual(rings(spread));
  });

  it("대역폭 0 · 음수는 거절, 격자보다 좁으면 거칠다고 알린다", () => {
    for (const patch of [{ bandwidth: 0 }, { bandwidthY: -1 }]) {
      const scene = draw("density2d", spread, patch);
      expect(scene.empty).toBe(true);
      expect(codes(scene)[0]![0]).toBe("bandwidth.invalid");
    }
    expect(
      codes(draw("density2d", spread, { bandwidth: 0.001 })).map(([c]) => c),
    ).toContain("budget.gridCoarse");
  });

  it("위치가 없는 묶음은 그리지 않고, 표본이 없으면 빈 상태다", () => {
    const rows = [
      ...spread.map((row) => ({ ...row, series: "A" })),
      { category: null, value: 1, series: "B" },
    ];
    const scene = draw("density2d", rows, { showDots: false });
    expect(scene.targets!.map((target) => target.title)).toEqual(["A"]);
    expect(codes(scene)).toContainEqual(["values.excluded", "1"]);
    expect(draw("density2d", [{ category: null, value: null }]).empty).toBe(
      true,
    );
  });
});

describe("Vector Field", () => {
  /** 화살표의 꼬리 → 촉. */
  const arrow = (d: string) => {
    const [x0, y0, x1, y1] = d
      .match(/-?[\d.]+/g)!
      .slice(0, 4)
      .map(Number);
    return [x1! - x0!, y1! - y0!] as const;
  };
  const at = { category: 0, value: 0 };

  it("(3,4) 의 크기는 5, 방위는 36.9°", () => {
    const scene = draw("vectorField", [{ ...at, u: 3, v: 4 }]);
    expect(texts(scene)).toMatchObject({
      Magnitude: "5",
      Direction: "NE 36.9°",
    });
    // 화면은 아래가 + — 북동쪽은 오른쪽 위.
    const [dx, dy] = arrow(paths(scene)[0]!.d);
    expect(dx / -dy).toBeCloseTo(3 / 4, 1);
  });

  it("방위 90° 는 동쪽, 0° 는 북쪽, 180° 는 남쪽", () => {
    const rows = [90, 0, 180].map((direction, i) => ({
      category: i,
      value: 0,
      direction,
      size: 10,
    }));
    const scene = draw("vectorField", rows, { dataMode: "bearing" });
    const [east, north, south] = paths(scene).map((mark) => arrow(mark.d));
    expect(east![0]).toBeGreaterThan(5);
    expect(east![1]).toBeCloseTo(0, 5);
    expect(north![0]).toBeCloseTo(0, 5);
    expect(north![1]).toBeLessThan(-5);
    expect(south![1]).toBeGreaterThan(5);
    expect(texts(scene)).toMatchObject({ Speed: "10", Direction: "E 90°" });
  });

  it("영벡터는 방향이 없고 점으로 남는다", () => {
    const scene = draw("vectorField", [
      { ...at, u: 0, v: 0 },
      { category: 1, value: 1, u: 1, v: 0 },
    ]);
    expect(texts(scene).Direction).toBe("–");
    expect(paths(scene)[0]!.fillPaint).toBeDefined();
    expect(paths(scene)[0]!.strokePaint).toBeUndefined();
  });

  it("길이는 크기에 비례하고 가운데가 그 자리다", () => {
    const scene = draw(
      "vectorField",
      [
        { ...at, u: 10, v: 0 },
        { category: 5, value: 5, u: 5, v: 0 },
      ],
      { arrowLength: 40 },
    );
    const lengths = paths(scene).map((mark) => arrow(mark.d)[0]);
    expect(lengths[0]).toBeCloseTo(40, 1);
    expect(lengths[1]).toBeCloseTo(20, 1);
    const [x0, , x1] = paths(scene)[0]!
      .d.match(/-?[\d.]+/g)!
      .map(Number);
    expect((x0! + x1!) / 2).toBeCloseTo(scene.targets![0]!.x, 1);
  });

  it("경위도 — 범위 밖은 빼고 눈금에 방위를 붙인다", () => {
    const rows = [
      { category: -10, value: 40, u: 1, v: 1 },
      { category: 10, value: -20, u: 1, v: 1 },
      { category: 181, value: 0, u: 1, v: 1 },
      { category: 0, value: 91, u: 1, v: 1 },
    ];
    const scene = draw("vectorField", rows, { coordinates: "geographic" });
    expect(scene.targets).toHaveLength(2);
    expect(codes(scene)).toEqual([["values.excluded", "2"]]);
    const ticks = scene.axes.flatMap((axis) => axis.ticks.map((t) => t.text));
    expect(ticks).toEqual(
      expect.arrayContaining(["10°W", "0°", "10°E", "40°N", "20°S"]),
    );
    // 평면 좌표면 넷 다 그린다.
    expect(draw("vectorField", rows).targets).toHaveLength(4);
  });

  it("음수 속력 · 결측은 빼고, 모두 빠지면 빈 상태다", () => {
    const scene = draw(
      "vectorField",
      [
        { ...at, direction: 10, size: -1 },
        { ...at, direction: null, size: 3 },
      ],
      { dataMode: "bearing" },
    );
    expect(scene.empty).toBe(true);
    expect(codes(scene).filter(([c]) => c === "values.excluded")).toHaveLength(
      2,
    );
  });
});

describe("공통", () => {
  const TYPES = ["ecdf", "hexbin", "density2d", "vectorField"] as const;
  const rows = Array.from({ length: 30 }, (_, i) => ({
    category: i,
    value: (i * 7) % 13,
    size: i,
    u: 1,
    v: i - 10,
  }));

  it.each(TYPES)("%s — 표식 · 축 글자가 차트 상자 안에 있다", (type) => {
    for (const size of [
      { width: 640, height: 360 },
      { width: 320, height: 180 },
      { width: 60, height: 40 },
    ]) {
      const scene = draw(type, rows, {}, size);
      for (const mark of paths(scene)) {
        const box = mark.clip ?? mark.bbox;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w).toBeLessThanOrEqual(size.width + 0.01);
        expect(box.y + box.h).toBeLessThanOrEqual(size.height + 0.01);
      }
      for (const tick of scene.axes.flatMap((axis) => axis.ticks))
        expect(tick.x).toBeLessThanOrEqual(size.width);
      expect(JSON.stringify(scene)).not.toMatch(/NaN|Infinity|null,null/);
    }
  });

  it.each(TYPES)("%s — 축을 끄면 여백이 없다", (type) => {
    const scene = draw(type, rows, { showAxis: false, showLegend: false });
    expect(scene.axes.flatMap((axis) => axis.ticks)).toEqual([]);
  });
});

describe("가리킴 — 가리킨 표식만 남는다", () => {
  it.each(["hexbin", "vectorField", "density2d"] as const)("%s", (type) => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      category: i * 7,
      value: (i * 5) % 11,
      u: 1 + i,
      v: 2,
    }));
    const own = draw(type, rows, { showDots: true });
    const target = own.targets![3]!;
    const data = own.marks.filter((m) => m.kind === "path" && m.focus);
    expect(
      data.filter((m) => m.kind === "path" && m.focus!.includes(target.id)),
    ).toHaveLength(1);
    // (축 · 격자가 아닌 표식은 모두 물러날 수 있다.)
    expect(data).toHaveLength(
      own.marks.filter((m) => m.kind === "path").length,
    );
  });
});

describe("값 · 자리를 자르지 않는다", () => {
  it("hexbin 의 합과 속력은 형식 설정대로", () => {
    const own = draw(
      "hexbin",
      [
        { x: 1, y: 1, m: 7654321 },
        { x: 9, y: 9, m: 2 },
      ],
      { dimension: "x", metric: "y", sizeField: "m", cellStat: "sum" },
    );
    const sums = own.targets!.map(
      (t) => t.entries.find((e) => e.label === "Sum")!.text,
    );
    expect(sums).toContain("7,654,321");
    const wind = draw(
      "vectorField",
      [
        { x: 1, y: 1, d: 90, s: 1234.56 },
        { x: 2, y: 2, d: 90, s: 1 },
      ],
      {
        dataMode: "bearing",
        dimension: "x",
        metric: "y",
        directionField: "d",
        sizeField: "s",
        coordinates: "plain",
        valueFormat: "decimal",
        valueFractionDigits: 2,
      },
    );
    expect(texts(wind).Speed).toBe("1,234.56");
  });

  it("연도 축의 칸도 서로 갈리고 데이터 범위 안이다", () => {
    const rows = Array.from({ length: 300 }, (_, i) => ({
      x: 2000 + (i % 25),
      y: (i * 7) % 90,
    }));
    const own = draw("hexbin", rows, { dimension: "x", metric: "y" });
    const xs = own.targets!.map((t) => Number(t.item!.x));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(2000);
    expect(Math.max(...xs)).toBeLessThanOrEqual(2024);
    expect(new Set(own.targets!.map((t) => t.title)).size).toBe(
      own.targets!.length,
    );
  });

  it("고른 칸은 크기가 바뀌어도 그 표본이 든 칸이다", () => {
    const rows = Array.from({ length: 200 }, (_, i) => ({
      x: (i * 37) % 101,
      y: (i * 53) % 97,
    }));
    const props = {
      dimension: "x",
      metric: "y",
      selectionMode: "single" as const,
    };
    const wide = draw("hexbin", rows, props);
    const picked = wide.targets!.find((t) => t.rows.length > 1)!;
    const row = Number(picked.selectKey!.slice("hex-".length));
    expect(picked.rows).toContain(row);
    const narrow = draw(
      "hexbin",
      rows,
      { ...props, defaultSelectedKeys: [picked.selectKey!] },
      { width: 500, height: 360 },
    );
    const lit = paths(narrow).filter(
      (m) => m.brighten && m.fillSeries === undefined,
    );
    expect(lit).toHaveLength(1);
    const cell = narrow.targets!.find((t) => t.id === lit[0]!.brighten![0])!;
    expect(cell.rows).toContain(row);
  });
});
