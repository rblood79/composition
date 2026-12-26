/**
 * ADR-328 Phase 2 (G2) — 직교 묶음의 레이어 조립. 기대값은 식으로 직접 계산한다 (조립 코드의 helper 를 쓰지 않는다):
 * - 등간격 칸 (틈 비율 p 0.1, 범주 n, 축 길이 W): step = W / n, 칸 폭 = step × (1 − p), 칸 k 의 시작 = (k + p / 2) × step.
 * - 끝에서 끝 (선 · 면, 범주 n): k 번째 = W × k / (n − 1).
 * - 값 축 (domain [d0, d1], 세로): y = plot.y + plot.h × (1 − (v − d0) / (d1 − d0)).
 * - 연속 축 위 막대 (breakdown §5.2): k = (1 − 0.1) × g / D, w = W × k / (1 + k), 중심 = w / 2 + (W − w) × (t − t0) / D.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getChartDescriptor } from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import {
  __setChartFamilyLoaderForTest,
  loadChartFamily,
} from "../families/registry";
import type { ChartLayer } from "../layers";
import { chartItemsOf } from "../selection";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  ChartTarget,
  Mark,
  PathMark,
  RectMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
});

const SIZE = { width: 400, height: 300 };
type Base = "bar" | "line" | "area" | "scatter";
const ROWS: ChartRow[] = [
  { id: "r0", month: "A", sales: 10, plan: 40, rate: 0.2 },
  { id: "r1", month: "B", sales: 20, plan: 30, rate: 0.5 },
  { id: "r2", month: "C", sales: 30, plan: 20, rate: 0.9 },
  { id: "r3", month: "D", sales: 40, plan: 10, rate: 0.4 },
];

const scene = (
  chartType: Base,
  layers: readonly ChartLayer[] | undefined,
  patch: Partial<ChartProps> = {},
  rows: readonly ChartRow[] = ROWS,
  view?: Parameters<typeof computeChartScene>[4],
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(chartType).defaults,
      chartType,
      dimension: "month",
      metric: "sales",
      showLegend: false,
      showTooltip: true,
      ...(layers !== undefined ? { layers } : {}),
      ...patch,
    } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
    view,
  );

const L = (patch: Partial<ChartLayer> & Pick<ChartLayer, "type">): ChartLayer =>
  ({ id: "L1", value: "plan", ...patch }) as ChartLayer;
const near = (actual: number, expected: number, tolerance = 0.03) =>
  expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
const target = (s: ChartScene, id: string): ChartTarget => {
  const found = s.targets!.find((t) => t.id === id);
  if (!found)
    throw new Error(`no target ${id} in ${s.targets!.map((t) => t.id)}`);
  return found;
};
const rects = (s: ChartScene) =>
  s.marks.filter((m): m is RectMark => m.kind === "rect");
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
/** 값 축 (세로) 의 자리 — 축 눈금 글자 (값 0 과 최대) 에서 읽지 않고 plot 과 domain 으로 직접. */
const yOf = (s: ChartScene, v: number, domain: readonly [number, number]) =>
  s.plot.y + s.plot.h * (1 - (v - domain[0]) / (domain[1] - domain[0]));
/** 값 축 눈금의 글자 (그린 순서). */
const valueTicks = (s: ChartScene, which = 0) =>
  s.axes.filter((a) => a.axis === "y")[which]!.ticks.map((t) => t.text);
/** path 의 꼭짓점 (M · L 만 — 직선 선). */
const vertices = (d: string) =>
  [...d.matchAll(/[ML] ?(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => ({
    x: Number(m[1]),
    y: Number(m[2]),
  }));
const fillOf = (m: Mark) =>
  m as { seriesIndex?: number; strokeSeries?: number; fillSeries?: number };

describe("ADR-328 G2 — 범주 배치 (등간격)", () => {
  it("bar base + line 레이어 — 선의 꼭짓점은 칸 가운데, 값 축은 base 와 레이어의 합집합 [0, 40]", () => {
    const base = scene("bar", undefined);
    const s = scene("bar", [L({ type: "line", curve: "linear" })]);
    expect(s.plot).toEqual(base.plot);
    expect(valueTicks(s)).toEqual(valueTicks(base));
    const step = s.plot.w / 4;
    const line = paths(s).find(
      (m) => m.stroke !== undefined || m.strokeSeries !== undefined,
    )!;
    const points = vertices(line.d);
    expect(points).toHaveLength(4);
    [40, 30, 20, 10].forEach((v, k) => {
      near(points[k]!.x, s.plot.x + (k + 0.5) * step);
      near(points[k]!.y, yOf(s, v, [0, 40]));
    });
    // base 막대는 그대로다 (같은 칸 · 같은 값 자리).
    expect(rects(s).slice(0, 4)).toEqual(rects(base).slice(0, 4));
  });

  it("line base + bar 레이어 — base 선도 칸 가운데로 (끝에서 끝이 아니다), 막대는 칸 폭", () => {
    const alone = scene("line", undefined, { curve: "linear" });
    const s = scene("line", [L({ type: "bar" })], { curve: "linear" });
    const step = s.plot.w / 4;
    // 레이어 없는 선: 끝에서 끝.
    const edge = vertices(paths(alone)[0]!.d);
    near(edge[0]!.x, alone.plot.x);
    near(edge[3]!.x, alone.plot.x + alone.plot.w);
    // 막대 레이어가 있으면 칸 가운데.
    const centered = vertices(paths(s)[0]!.d);
    [0, 1, 2, 3].forEach((k) =>
      near(centered[k]!.x, s.plot.x + (k + 0.5) * step),
    );
    const bars = rects(s);
    expect(bars).toHaveLength(4);
    [40, 30, 20, 10].forEach((v, k) => {
      near(bars[k]!.x, s.plot.x + (k + 0.05) * step);
      near(bars[k]!.w, step * 0.9);
      near(bars[k]!.y, yOf(s, v, [0, 40]));
      near(bars[k]!.y + bars[k]!.h, s.plot.y + s.plot.h);
    });
    // 그리기 순서 — base 선 → 레이어 막대 (breakdown §5.6).
    expect(s.marks.indexOf(paths(s)[0]!)).toBeLessThan(
      s.marks.indexOf(bars[0]!),
    );
  });

  it("line base + line · scatter 레이어 (막대 없음) — base 의 배치 그대로 (끝에서 끝)", () => {
    const s = scene(
      "line",
      [L({ type: "line", curve: "linear" }), L({ id: "L2", type: "scatter" })],
      { curve: "linear" },
    );
    const lines = paths(s).filter((m) => vertices(m.d).length === 4);
    for (const line of lines.slice(0, 2)) {
      near(vertices(line.d)[0]!.x, s.plot.x);
      near(vertices(line.d)[3]!.x, s.plot.x + s.plot.w);
    }
    near(target(s, "L2:pt-0").x, s.plot.x);
    near(target(s, "L2:pt-3").x, s.plot.x + s.plot.w);
    near(target(s, "L2:pt-0").y, yOf(s, 40, [0, 40]));
  });

  it("가로 방향 — 범주는 세로 축, 값은 가로 축 (막대 레이어는 왼쪽에서 자란다)", () => {
    const s = scene("line", [L({ type: "bar" })], {
      orientation: "horizontal",
      curve: "linear",
    });
    const step = s.plot.h / 4;
    const bars = rects(s);
    [40, 30, 20, 10].forEach((v, k) => {
      near(bars[k]!.y, s.plot.y + (k + 0.05) * step);
      near(bars[k]!.h, step * 0.9);
      near(bars[k]!.x, s.plot.x);
      near(bars[k]!.w, (s.plot.w * v) / 40);
    });
  });
});

describe("ADR-328 G2 — 값 축", () => {
  it("첫째 축 — 레이어 값이 더 크면 눈금이 그 값까지 (합집합)", () => {
    const rows = ROWS.map((row) => ({ ...row, plan: Number(row.plan) * 10 }));
    const s = scene("bar", [L({ type: "line" })], {}, rows);
    expect(valueTicks(s).at(-1)).toBe("400");
    // base 막대 A (10) 는 0 ~ 400 눈금 위.
    near(rects(s)[0]!.y, yOf(s, 10, [0, 400]));
  });

  it("음수 레이어 값 — 축이 그 값까지 내려가고 base 막대의 바닥선 (0) 이 같이 옮긴다", () => {
    const rows = ROWS.map((row, k) => ({ ...row, plan: k === 0 ? -40 : 20 }));
    const s = scene("bar", [L({ type: "line", curve: "linear" })], {}, rows);
    expect(valueTicks(s)[0]).toBe("-40");
    const zero = yOf(s, 0, [-40, 40]);
    near(rects(s)[0]!.y + rects(s)[0]!.h, zero);
    const line = paths(s).find((m) => vertices(m.d).length === 4)!;
    near(vertices(line.d)[0]!.y, yOf(s, -40, [-40, 40]));
  });

  it("둘째 축 — 자기 눈금 [0, 0.9] 로 그리고 반대 변에 축 하나 (격자선 없음), 첫째 눈금은 base 그대로", () => {
    const base = scene("bar", undefined);
    const s = scene("bar", [
      L({ type: "line", value: "rate", axis: "secondary", curve: "linear" }),
    ]);
    expect(valueTicks(s)).toEqual(valueTicks(base));
    const second = s.axes.filter((a) => a.axis === "y")[1]!;
    expect(second.secondary).toBe(true);
    expect(second.grid).toEqual([]);
    expect(second.ticks[0]!.text).toBe("0");
    expect(second.ticks.at(-1)!.text).toBe("0.9");
    // 둘째 축 글자는 그림 오른쪽 밖, 그림 영역은 그만큼 좁다.
    for (const tick of second.ticks)
      expect(tick.x).toBeGreaterThan(s.plot.x + s.plot.w);
    expect(s.plot.w).toBeLessThan(base.plot.w);
    expect(s.plot.x).toBe(base.plot.x);
    const line = paths(s).find((m) => vertices(m.d).length === 4)!;
    [0.2, 0.5, 0.9, 0.4].forEach((v, k) =>
      near(vertices(line.d)[k]!.y, yOf(s, v, [0, 0.9])),
    );
  });

  it("둘째 축의 자리 — 값 축이 오른쪽 (`yAxisPosition: end`) 이면 왼쪽, 값 축 복제는 그리지 않는다", () => {
    const layers = [L({ type: "line", value: "rate", axis: "secondary" })];
    const s = scene("bar", layers, {
      yAxisPosition: "end",
      secondaryAxis: "both",
    });
    const ys = s.axes.filter((a) => a.axis === "y");
    expect(ys).toHaveLength(2);
    for (const tick of ys[1]!.ticks) expect(tick.x).toBeLessThan(s.plot.x);
    for (const tick of ys[0]!.ticks)
      expect(tick.x).toBeGreaterThan(s.plot.x + s.plot.w);
    // 범주 축 복제는 그대로 (x 축 둘).
    expect(s.axes.filter((a) => a.axis === "x")).toHaveLength(2);
  });

  it("둘째 축 — 가로 방향은 값 축 (아래) 의 반대 변 (위)", () => {
    const s = scene(
      "bar",
      [L({ type: "line", value: "rate", axis: "secondary" })],
      { orientation: "horizontal" },
    );
    const xs = s.axes.filter((a) => a.axis === "x");
    expect(xs).toHaveLength(2);
    for (const tick of xs[1]!.ticks) expect(tick.y).toBeLessThan(s.plot.y);
  });

  it("좁은 차트 — 둘째 축의 눈금 · 여백만 생략하고 표식은 자기 눈금 그대로", () => {
    const narrow = { width: 70, height: 200 };
    const props = {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("bar").defaults,
      chartType: "bar",
      dimension: "month",
      metric: "sales",
      showLegend: false,
      showTooltip: true,
    } as ChartProps;
    const rows = ROWS.map((row) => ({
      ...row,
      month: `Category ${row.month}`,
    }));
    const s = computeChartScene(
      {
        ...props,
        orientation: "horizontal",
        layers: [L({ type: "scatter", value: "rate", axis: "secondary" })],
      },
      rows,
      narrow,
      CHART_DEFAULT_METRICS,
    );
    expect(s.axes.filter((a) => a.secondary)).toEqual([]);
    expect(s.targets!.filter((t) => t.layer === "L1")).toHaveLength(4);
  });
});

describe("ADR-328 G2 — 연속 축 (시간) 위의 막대 레이어", () => {
  const day = (d: number) => `2026-01-${String(d).padStart(2, "0")}`;
  const timeRows: ChartRow[] = [1, 2, 10].map((d, k) => ({
    id: `t${k}`,
    month: day(d),
    sales: 10 + k,
    plan: 5 + k,
  }));
  const time = {
    dimensionScale: "time",
    curve: "linear",
  } as Partial<ChartProps>;

  it("폭 w = W·k / (1 + k), 중심은 시각의 위치 (간격 비 1 : 8) — domain 은 눈금 경계까지", () => {
    const alone = scene("line", undefined, time, timeRows);
    const s = scene("line", [L({ type: "bar" })], time, timeRows);
    expect(s.plot).toEqual(alone.plot);
    const W = s.plot.w;
    // 레이어 없는 선의 세 점 자리에서 domain 을 되읽는다: x = W × (t − t0) / D.
    const xs = vertices(paths(alone)[0]!.d).map((p) => p.x - alone.plot.x);
    const dayPx = xs[1]! - xs[0]!;
    const D = W / dayPx;
    const lead = xs[0]! / dayPx;
    const k = (0.9 * 1) / D;
    const w = (W * k) / (1 + k);
    const bars = rects(s);
    expect(bars).toHaveLength(3);
    [1, 2, 10].forEach((d, i) => {
      const center = w / 2 + ((W - w) * (lead + d - 1)) / D;
      near(bars[i]!.w, w, 0.05);
      near(bars[i]!.x + bars[i]!.w / 2 - s.plot.x, center, 0.05);
    });
    // base 선도 같은 축을 쓴다.
    const line = vertices(paths(s)[0]!.d);
    [0, 1, 2].forEach((i) =>
      near(line[i]!.x, bars[i]!.x + bars[i]!.w / 2, 0.05),
    );
    const gap = (i: number) =>
      bars[i + 1]!.x + bars[i + 1]!.w / 2 - (bars[i]!.x + bars[i]!.w / 2);
    near(gap(1) / gap(0), 8, 0.01);
  });

  it("breakdown §5.2 의 수 — 폭 300 · domain 10 일 · 최소 간격 1 일 → 중심 12.39 · 39.91 · 260.09, 폭 24.77", () => {
    const k = (0.9 * 1) / 10;
    const w = (300 * k) / (1 + k);
    near(w, 24.77, 0.005);
    [0, 1, 9].forEach((d, i) =>
      near(w / 2 + ((300 - w) * d) / 10, [12.39, 39.91, 260.09][i]!, 0.005),
    );
    // 00:55 · 05:05, domain 00:30 ~ 05:30 → 중심 간격 142.86 중 폭 128.57 · 틈 14.29.
    const g = 250 / 300;
    const k2 = 0.9 * g;
    const w2 = (300 * k2) / (1 + k2);
    near(w2, 128.57, 0.005);
    near((300 - w2) * g, 142.86, 0.005);
    near((300 - w2) * g - w2, 14.29, 0.005);
  });
});

describe("ADR-328 G2 — 범주 · 빈 값 · 창 · 집계", () => {
  it("레이어에만 값이 있는 범주도 남는다 · base 가 비어도 그린다", () => {
    const rows: ChartRow[] = [
      { id: "a", month: "A", plan: 5 },
      { id: "b", month: "B", sales: 10, plan: 7 },
    ];
    const s = scene("bar", [L({ type: "scatter" })], {}, rows);
    expect(target(s, "L1:pt-0").title).toBe("A");
    expect(target(s, "L1:pt-1").title).toBe("B");
    const empty = scene("bar", [L({ type: "scatter" })], {}, [
      { id: "a", month: "A", sales: null, plan: 5 },
    ]);
    expect(empty.empty).toBe(false);
    expect(empty.targets!.filter((t) => t.layer === "L1")).toHaveLength(1);
  });

  it("모든 값이 빈 중간 범주 — 자리는 남고 선은 끊긴다 (`connectNulls` 면 잇는다)", () => {
    const rows: ChartRow[] = ["A", "B", "C", "D", "E"].map((month, k) => ({
      id: `r${k}`,
      month,
      ...(k === 2 ? {} : { sales: 10, plan: 20 }),
    }));
    const subpaths = (connectNulls: boolean) => {
      const s = scene(
        "line",
        [L({ type: "line", curve: "linear", connectNulls })],
        { curve: "linear" },
        rows,
      );
      expect(s.axes.find((a) => a.axis === "x")!.ticks).toHaveLength(5);
      const line = paths(s).filter((m) => vertices(m.d).length === 4)[1]!;
      return (line.d.match(/M/g) ?? []).length;
    };
    expect(subpaths(false)).toBe(2);
    expect(subpaths(true)).toBe(1);
  });

  it("창 — 레이어도 보이는 범주만 그린다 (창 시작 40 → 첫 점이 c40)", () => {
    const rows: ChartRow[] = Array.from({ length: 200 }, (_, k) => ({
      id: `r${k}`,
      month: `c${k}`,
      sales: 10,
      plan: k,
    }));
    const patch = { budgetOverflow: "window" } as Partial<ChartProps>;
    const layers = [L({ type: "scatter" })];
    const first = scene("bar", layers, patch, rows);
    expect(first.windowTrack).toBeDefined();
    expect(target(first, "L1:pt-0").title).toBe("c0");
    const moved = scene("bar", layers, patch, rows, { windowStart: 40 });
    expect(target(moved, "L1:pt-0").title).toBe("c40");
    expect(target(moved, "L1:pt-0").rows).toEqual([40]);
    // 값 축은 창을 옮겨도 전체 범위 (레이어 값 199 까지).
    expect(valueTicks(moved)).toEqual(valueTicks(first));
    expect(Number(valueTicks(moved).at(-1))).toBeGreaterThanOrEqual(199);
  });

  // 판독 M2 (2026-12-03) — 눈금은 전체 격자의 추세, 표식은 창 격자의 추세를 읽어 선이 그림 영역 밖으로 나갔다.
  it("창 + 계산 선 — 전체 범주에서 계산하고 창은 그 구간을 보인다 (값을 그대로 준 선과 같은 자리)", () => {
    const goal = (k: number) => (k < 28 ? 0 : k <= 32 ? 100 : 50);
    const n = 120;
    const mx = (n - 1) / 2;
    const my =
      Array.from({ length: n }, (_, k) => goal(k)).reduce((a, b) => a + b, 0) /
      n;
    let sxx = 0;
    let sxy = 0;
    for (let k = 0; k < n; k++) {
      sxx += (k - mx) ** 2;
      sxy += (k - mx) * (goal(k) - my);
    }
    const rows: ChartRow[] = Array.from({ length: n }, (_, k) => ({
      id: `r${k}`,
      month: `c${k}`,
      sales: 10,
      plan: goal(k),
      t: my + (sxy / sxx) * (k - mx),
    }));
    const patch = { budgetOverflow: "window" } as Partial<ChartProps>;
    const lineD = (layer: ChartLayer, windowStart: number) => {
      const s = scene("bar", [layer], patch, rows, { windowStart });
      expect(s.windowTrack).toBeDefined();
      return (
        s.marks.filter(
          (m): m is PathMark => m.kind === "path" && m.strokeSeries === 1,
        )[0]?.d ?? ""
      );
    };
    const trend = L({ type: "line", derive: { kind: "trend" } });
    const direct = L({ type: "line", value: "t", curve: "linear" });
    for (const start of [0, 40]) {
      const a = lineD(trend, start);
      expect(a).not.toBe("");
      expect(a).toBe(lineD(direct, start));
    }
  });

  // 수리 검증 N1 (2026-12-03) — 창이 들어가는 수보다 넓으면 그 구간을 다시 줄인다 (극값 · 집계): 칸이 범주 하나가
  //   아니므로 전체 격자의 값을 자를 수 없다 — 보이는 격자에서 계산한다.
  it.each([
    ["line", {}],
    ["bar", { budgetOverflow: "window" }],
  ] as const)(
    "%s — 줄인 창의 계산 선은 보이는 칸에서 계산한다 (직선 값의 추세 = 그 값의 선)",
    (type, patch) => {
      const rows: ChartRow[] = Array.from({ length: 120 }, (_, k) => ({
        id: `r${k}`,
        month: `c${String(k).padStart(3, "0")}`,
        sales: 10,
        plan: k,
      }));
      const lineD = (layer: ChartLayer) => {
        const s = scene(type, [layer], patch as Partial<ChartProps>, rows, {
          windowStart: 0,
          windowEnd: 120,
        });
        expect(s.windowTrack).toBeDefined();
        return (
          s.marks.filter(
            (m): m is PathMark => m.kind === "path" && m.strokeSeries === 1,
          )[0]?.d ?? ""
        );
      };
      const trend = lineD(L({ type: "line", derive: { kind: "trend" } }));
      expect(trend).not.toBe("");
      const direct = vertices(lineD(L({ type: "line", curve: "linear" })));
      const got = vertices(trend);
      expect(got).toHaveLength(direct.length);
      got.forEach((p, k) => {
        expect(Math.abs(p.x - direct[k]!.x)).toBeLessThan(0.02);
        expect(Math.abs(p.y - direct[k]!.y)).toBeLessThan(0.02);
      });
    },
  );

  // 판독 L1 (2026-12-03) — 추세가 「기타」 묶음에도 값을 냈다 (범주가 아니다).
  it("기타 묶음 — 계산 선은 그 칸에 값이 없다", () => {
    const rows: ChartRow[] = Array.from({ length: 300 }, (_, k) => ({
      id: `r${k}`,
      month: `c${k}`,
      sales: 300 - k,
      plan: k,
    }));
    const patch = { budgetOverflow: "others" } as Partial<ChartProps>;
    const others = (layer: ChartLayer) =>
      scene("bar", [layer], patch, rows).targets!.find((t) =>
        /^Other/i.test(t.title ?? ""),
      )!;
    expect(
      others(L({ type: "line" })).entries!.some((e) => e.label === "plan"),
    ).toBe(true);
    expect(
      others(L({ type: "line", derive: { kind: "trend" } })).entries!.some(
        (e) => e.label === "plan",
      ),
    ).toBe(false);
  });

  it("집계 — 묶은 칸의 레이어 값은 base 의 집계 방식 (합 · 평균), 축은 그 값까지", () => {
    const rows: ChartRow[] = Array.from({ length: 2000 }, (_, k) => ({
      id: `r${k}`,
      month: `2026-${String(k).padStart(5, "0")}`,
      sales: 1,
      plan: 3,
    }));
    const tip = (aggregate: "sum" | "mean") => {
      const s = scene(
        "line",
        [L({ type: "line" })],
        {
          budgetOverflow: "aggregate",
          budgetAggregate: aggregate,
        } as Partial<ChartProps>,
        rows,
      );
      const t = s.targets![0]!;
      const size = t.rows!.length;
      expect(size).toBeGreaterThan(1);
      return {
        entries: t.entries!.map((e) => e.text),
        size,
        ticks: valueTicks(s),
      };
    };
    const sum = tip("sum");
    expect(sum.entries).toEqual([`${sum.size} sum`, `${sum.size * 3} sum`]);
    expect(Number(sum.ticks.at(-1))).toBeGreaterThanOrEqual(sum.size * 3);
    const mean = tip("mean");
    expect(mean.entries).toEqual(["1 mean", "3 mean"]);
  });

  it("같은 범주의 여러 행은 합 (base 격자와 같다)", () => {
    const rows: ChartRow[] = [
      { id: "a", month: "A", sales: 1, plan: 5 },
      { id: "b", month: "A", sales: 2, plan: 7 },
    ];
    const s = scene("bar", [L({ type: "line" })], {}, rows);
    expect(s.targets![0]!.entries!.map((e) => e.text)).toEqual(["3", "12"]);
  });
});

describe("ADR-328 G2 — 범례 · 툴팁 · 대상 · 숨김", () => {
  it("범례 — base 항목 → 레이어 항목, 색은 base 시리즈 뒤의 다음 자리 (`colorToken` 이 앞선다)", () => {
    const s = scene(
      "bar",
      [
        L({ type: "line", label: "Plan" }),
        L({
          id: "L2",
          type: "scatter",
          value: "rate",
          colorToken: "--chart-series-5",
        }),
      ],
      { showLegend: true },
    );
    const base = scene("bar", undefined, { showLegend: true });
    expect(s.legend!.items.map((i) => [i.label, i.seriesIndex])).toEqual([
      [base.legend!.items[0]!.label, 0],
      ["Plan", 1],
      ["rate", 4],
    ]);
    // 레이어 없는 차트보다 범례 항목이 많아 그림 영역이 같거나 작다.
    expect(s.plot.h).toBeLessThanOrEqual(base.plot.h);
    const line = paths(s).find((m) => vertices(m.d).length === 4)!;
    expect(fillOf(line).strokeSeries ?? fillOf(line).seriesIndex).toBe(1);
  });

  it("툴팁 — 범주 대상의 줄 = base 시리즈 → 범주 레이어 (범례 순서)", () => {
    const s = scene("bar", [
      L({ type: "line", label: "Plan" }),
      L({ id: "L2", type: "area", value: "rate" }),
    ]);
    const own = target(scene("bar", undefined), "band-1").entries![0]!;
    expect(
      target(s, "band-1").entries!.map((e) => [e.label, e.text, e.series]),
    ).toEqual([
      [own.label, "20", 0],
      ["Plan", "30", 1],
      ["rate", "0.5", 2],
    ]);
    expect(s.tooltip!.bands[1]!.entries.map((e) => e.label)).toEqual([
      own.label,
      "Plan",
      "rate",
    ]);
  });

  it("점 레이어 — 점마다 자기 대상 (범주 대상 뒤), 반지름은 레이어의 `dotRadius`", () => {
    const s = scene("bar", [
      L({ type: "scatter", dotRadius: 6, label: "Plan" }),
    ]);
    expect(s.targets!.map((t) => t.id)).toEqual([
      "band-0",
      "L1:pt-0",
      "band-1",
      "L1:pt-1",
      "band-2",
      "L1:pt-2",
      "band-3",
      "L1:pt-3",
    ]);
    const t = target(s, "L1:pt-2");
    expect(t.dotR).toBe(6);
    expect(t.rows).toEqual([2]);
    expect(t.entries).toEqual([{ label: "Plan", text: "20", series: 1 }]);
    const step = s.plot.w / 4;
    near(t.x, s.plot.x + 2.5 * step);
    near(t.y, yOf(s, 20, [0, 40]));
    expect(t.z).toBeGreaterThan(target(s, "L1:pt-1").z!);
  });

  it("산점도 base — 범주 레이어가 자기 띠 대상을 낸다 (`<레이어 id>:band-<ci>`)", () => {
    const rows = ROWS.map((row, k) => ({ ...row, month: k + 1 }));
    const s = scene("scatter", [L({ type: "line", label: "Plan" })], {}, rows);
    const t = target(s, "L1:band-0");
    expect(t.layer).toBe("L1");
    expect(t.entries!.map((e) => [e.label, e.text])).toEqual([["Plan", "40"]]);
  });

  it("숨긴 레이어 — 표식 · 대상이 없고 범례에 흐리게 남는다 · 값 축에서 빠진다", () => {
    const rows = ROWS.map((row) => ({ ...row, plan: Number(row.plan) * 10 }));
    const layers = [L({ type: "scatter", label: "Plan" })];
    const shown = scene("bar", layers, { showLegend: true }, rows);
    const id = shown.legend!.items[1]!.id!;
    const hidden = scene("bar", layers, { showLegend: true }, rows, {
      hiddenSeries: [id],
    });
    expect(hidden.legend!.items.map((i) => i.hidden ?? false)).toEqual([
      false,
      true,
    ]);
    expect(hidden.legend!.items[1]!.label).toBe("Plan");
    expect(hidden.targets!.filter((t) => t.layer === "L1")).toEqual([]);
    expect(valueTicks(shown).at(-1)).toBe("400");
    expect(valueTicks(hidden).at(-1)).toBe("40");
    // 범례 상자는 그대로 — 숨겨도 그림 영역의 세로 자리가 움직이지 않는다 (가로는 값 눈금 글자 폭만큼 다르다).
    expect([hidden.plot.y, hidden.plot.h]).toEqual([
      shown.plot.y,
      shown.plot.h,
    ]);
  });

  it("점 예산 — 점 레이어가 몫을 넘으면 행 순서에서 고르게 솎고 `budget.pointsThinned`", () => {
    const rows: ChartRow[] = Array.from({ length: 9000 }, (_, k) => ({
      id: `r${k}`,
      month: "A",
      sales: 1,
      plan: k,
    }));
    const s = scene("bar", [L({ type: "scatter" })], {}, rows);
    const share = CHART_DEFAULT_METRICS.pointBudget - 1;
    expect(s.targets!.filter((t) => t.layer === "L1")).toHaveLength(share);
    expect(s.diagnostics!.map((d) => [d.code, d.value])).toContainEqual([
      "budget.pointsThinned",
      `${share}/9000`,
    ]);
  });
});

describe("ADR-328 G2 — 연결점", () => {
  it("family chunk 가 아직 없으면 상자만 (pending) — 레이어 없는 차트는 그대로 그린다", () => {
    const restore = __setChartFamilyLoaderForTest(
      "layers",
      () => new Promise(() => {}),
    );
    try {
      const pending = scene("bar", [L({ type: "line" })]);
      expect(
        pending.marks.filter((m) => m.kind === "rect").length,
      ).toBeLessThan(4);
      expect(pending.axes).toEqual([]);
      expect(rects(scene("bar", undefined))).toHaveLength(4);
      expect(rects(scene("bar", []))).toHaveLength(4);
    } finally {
      restore();
    }
  });

  it("레이어를 받지 않는 종류 — 그림은 그대로, `layers.unsupportedBase` 를 낸다", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    const props = {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("pie").defaults,
      chartType: "pie",
      dimension: "month",
      metric: "sales",
    } as ChartProps;
    const base = computeChartScene(props, ROWS, SIZE, CHART_DEFAULT_METRICS);
    const s = computeChartScene(
      { ...props, layers: [L({ type: "line" })] },
      ROWS,
      SIZE,
      CHART_DEFAULT_METRICS,
    );
    expect(s.marks).toEqual(base.marks);
    expect(s.diagnostics!.map((d) => [d.code, d.value])).toEqual([
      ["layers.unsupportedBase", "pie"],
    ]);
    expect(base.diagnostics).toBeUndefined();
  });

  it("직교 base 가 받지 않는 종류 (산점도 + 막대 · 극좌표 레이어) 는 `layers.typeMismatch`", () => {
    const s = scene(
      "scatter",
      [L({ type: "bar" })],
      {},
      ROWS.map((r, k) => ({ ...r, month: k })),
    );
    expect(s.diagnostics!.map((d) => d.code)).toEqual(["layers.typeMismatch"]);
    expect(rects(s)).toEqual([]);
    const polar = scene("bar", [L({ type: "radialScatter" })]);
    expect(polar.diagnostics!.map((d) => d.code)).toEqual([
      "layers.typeMismatch",
    ]);
  });
});

describe("ADR-328 G2 판독 수리 (2026-12-03)", () => {
  const regional: ChartRow[] = [
    { id: "a", month: "A", region: "E", sales: 10, plan: 5 },
    { id: "b", month: "A", region: "W", sales: 30, plan: 7 },
    { id: "c", month: "B", region: "E", sales: 20, plan: 5 },
    { id: "d", month: "B", region: "W", sales: 40, plan: 7 },
  ];

  // 종료 리뷰 (Codex 2026-12-03) — 숨김 때 범주의 행을 원천 전체에서 다시 모아, 행 상한 (`rowCap`) 밖의 행까지
  //   레이어 값에 더했다 (숨기기 전 5 → 숨긴 뒤 995). 모델이 읽는 행과 같은 범위에서 모은다.
  it("base 시리즈를 숨겨도 레이어는 행 상한 밖의 행을 읽지 않는다", () => {
    const cap = CHART_DEFAULT_METRICS.rowCap;
    const many: ChartRow[] = [
      { id: "a", month: "A", region: "E", sales: 10, plan: 5 },
      ...Array.from({ length: cap - 1 }, (_, i) => ({
        id: `f${i}`,
        month: "B",
        region: i % 2 ? "E" : "W",
        sales: 1,
        plan: 0,
      })),
      { id: "z", month: "A", region: "W", sales: 30, plan: 990 },
    ];
    const patch = { color: "region", stackType: "dodged", showLegend: true };
    const layers = [L({ type: "line", curve: "linear" })];
    const shown = scene("bar", layers, patch, many);
    const west = shown.legend!.items.find((i) => i.label === "W")!.id!;
    const hidden = scene("bar", layers, patch, many, { hiddenSeries: [west] });
    const plan = (s: ChartScene) =>
      target(s, "band-0").entries!.find((e) => e.label === "plan")!.text;
    expect(plan(shown)).toBe("5");
    expect(plan(hidden)).toBe("5");
  });

  it("M1 — base 시리즈를 숨겨도 레이어 값은 그대로다 (레이어는 색 필드로 나누지 않는다)", () => {
    const patch = { color: "region", stackType: "dodged", showLegend: true };
    const layers = [L({ type: "line", curve: "linear" })];
    const shown = scene("bar", layers, patch, regional);
    const east = shown.legend!.items.find((i) => i.label === "E")!.id!;
    const hidden = scene("bar", layers, patch, regional, {
      hiddenSeries: [east],
    });
    const plan = (s: ChartScene) =>
      target(s, "band-0").entries!.find((e) => e.label === "plan")!.text;
    expect(plan(shown)).toBe("12");
    expect(plan(hidden)).toBe("12");
    // base 대상의 행 · `!item` 은 숨긴 시리즈를 싣지 않는다 (수리 검증 판독 — 숨긴 표식이 항목으로 돌아왔다).
    const plain = scene("bar", undefined, patch, regional, {
      hiddenSeries: [east],
    });
    expect(target(hidden, "band-0").rows).toEqual(target(plain, "band-0").rows);
    expect(target(hidden, "band-0").rows).toEqual([1]);
    const selecting = { ...patch, selectionMode: "multiple" };
    const items = (withLayers: boolean) => {
      const s = scene(
        "bar",
        withLayers ? layers : undefined,
        selecting,
        regional,
        { hiddenSeries: [east] },
      );
      return chartItemsOf(
        {
          ...CHART_DEFAULT_PROPS,
          ...getChartDescriptor("bar").defaults,
          chartType: "bar",
          dimension: "month",
          metric: "sales",
          ...(withLayers ? { layers } : {}),
          ...selecting,
        } as ChartProps,
        regional,
        [JSON.stringify(["A", "E"]), JSON.stringify(["A", "W"])],
        s.targets,
      );
    };
    expect(items(true)).toEqual(items(false));
    expect(items(true)).toHaveLength(1);
    // 점 레이어도 숨긴 시리즈의 행을 그린다.
    const points = scene("bar", [L({ type: "scatter" })], patch, regional, {
      hiddenSeries: [east],
    });
    expect(points.targets!.filter((t) => t.layer === "L1")).toHaveLength(4);
  });

  it("M2 — 100 % 누적 base: 첫째 축은 0 ~ 100 그대로, 레이어는 둘째 값 축 (자기 눈금) 에 그린다", () => {
    const patch = { color: "region", stackType: "expand" };
    const base = scene("bar", undefined, patch, regional);
    const s = scene(
      "bar",
      [L({ type: "line", curve: "linear" })],
      patch,
      regional,
    );
    expect(valueTicks(s)).toEqual(valueTicks(base));
    const second = s.axes.filter((a) => a.axis === "y")[1]!;
    expect(second.secondary).toBe(true);
    expect(Number(second.ticks.at(-1)!.text)).toBe(12);
    // (레이어 색 = base 시리즈 둘 뒤의 자리 2 — 막대 윗변 선 (자리 0 · 1) 과 구분.)
    const line = paths(s).find((m) => m.strokeSeries === 2)!;
    expect(vertices(line.d)).toHaveLength(2);
    near(vertices(line.d)[0]!.y, yOf(s, 12, [0, 12]));
    // 시리즈가 하나면 누적이 아니다 — 레이어는 첫째 축 그대로.
    const single = scene("bar", [L({ type: "line" })], { stackType: "expand" });
    expect(single.axes.filter((a) => a.secondary)).toEqual([]);
  });

  it("M4 — 산점도 base 의 범주 레이어 띠: 이웃 점과의 가운데까지 · 그림 영역 안 · 서로 덮지 않는다", () => {
    const rows: ChartRow[] = [1, 2, 100].map((x, k) => ({
      id: `r${k}`,
      month: x,
      sales: 10 + k,
      plan: 5 + k,
    }));
    const s = scene("scatter", [L({ type: "line" })], {}, rows);
    const bands = [0, 1, 2].map((k) => target(s, `L1:band-${k}`));
    const end = s.plot.x + s.plot.w;
    near(bands[0]!.rect!.x, s.plot.x);
    near(bands[2]!.rect!.x + bands[2]!.rect!.w, end);
    [0, 1].forEach((k) => {
      const edge = bands[k]!.rect!.x + bands[k]!.rect!.w;
      near(edge, bands[k + 1]!.rect!.x);
      near(edge, (bands[k]!.x + bands[k + 1]!.x) / 2);
    });
    // base 점은 덮은 표식으로 먼저 맞는다 (그린 반지름 · 순서).
    const base = s.targets!.filter((t) => t.layer === "");
    expect(base).toHaveLength(3);
    for (const t of base) expect(t.dotR).toBeGreaterThan(0);
  });

  it("L1 · L3 · L4 — `layers: null` · 숨긴 둘째 축 레이어의 자리 · 좁은 차트의 범주 축 복제", () => {
    expect(rects(scene("bar", null as never))).toHaveLength(4);
    const layers = [L({ type: "line", value: "rate", axis: "secondary" })];
    const shown = scene("bar", layers, { showLegend: true });
    const hidden = scene("bar", layers, { showLegend: true }, ROWS, {
      hiddenSeries: [shown.legend!.items[1]!.id!],
    });
    expect(hidden.plot).toEqual(shown.plot);
    expect(hidden.axes.filter((a) => a.secondary)).toHaveLength(1);
    // 둘째 값 축이 안 들어가는 폭 — 그 축만 빠지고 범주 축 복제는 base 와 같다.
    const narrow = (withLayers: boolean) =>
      computeChartScene(
        {
          ...CHART_DEFAULT_PROPS,
          ...getChartDescriptor("bar").defaults,
          chartType: "bar",
          dimension: "month",
          metric: "sales",
          showLegend: false,
          secondaryAxis: "x",
          ...(withLayers ? { layers } : {}),
        } as ChartProps,
        ROWS,
        { width: 80, height: 200 },
        CHART_DEFAULT_METRICS,
      );
    // (복제 축도 `secondary` 다 — 둘째 값 축은 세로 축 쪽.)
    expect(
      narrow(true).axes.filter((a) => a.secondary && a.axis === "y"),
    ).toEqual([]);
    expect(narrow(true).axes.filter((a) => a.axis === "x")).toHaveLength(
      narrow(false).axes.filter((a) => a.axis === "x").length,
    );
  });
});
