/**
 * reaviz 막대 옵션 3단계 D3a (사용자 2026-12-01 「기본값과 옵션까지 둘다」) — 값 축 범위 (`LinearAxis` `domain` →
 * `valueMin` · `valueMax`), 묶음 사이 px (`BarSeries` `groupPadding`), 값 끝 선 두께 · 자리 (`RangeLines`
 * `strokeWidth` · `position`). 기대값은 리터럴로 둔다 (구현 상수를 읽으면 원복해도 통과한다).
 */
import { describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { barRangeLine, chartBarBase, chartBarPadding } from "../marks/bar";
import { linearScale } from "../scales";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../types";

const ROWS: ChartRow[] = [
  { category: "Mon", value: 60, series: "A" },
  { category: "Tue", value: 90, series: "A" },
  { category: "Wed", value: 75, series: "A" },
  { category: "Mon", value: 70, series: "B" },
  { category: "Tue", value: 65, series: "B" },
  { category: "Wed", value: 80, series: "B" },
];
const SIZE = { width: 480, height: 300 };
const scene = (patch: Partial<ChartProps>, rows = ROWS): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      chartType: "bar",
      isAnimationActive: false,
      ...patch,
    } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
type RectMark = Extract<Mark, { kind: "rect" }>;
type PathMark = Extract<Mark, { kind: "path" }>;
const bars = (s: ChartScene) =>
  s.marks.filter((m) => m.kind === "rect" && m.fillGradient) as RectMark[];
const ranges = (s: ChartScene) =>
  s.marks.filter(
    (m) => m.kind === "path" && m.strokeSeries !== undefined,
  ) as PathMark[];
const valueTicks = (s: ChartScene): string[] =>
  s.axes
    .filter((a) => !a.secondary)
    .flatMap((a) => a.ticks)
    .filter((t) => t.kind === "text" && t.role === "tick")
    .map((t) => (t as Extract<Mark, { kind: "text" }>).text);

describe("D3a — 막대 값 축 범위 (valueMin · valueMax)", () => {
  it("valueMin 50 — 축이 50 에서 시작하고 막대는 그 끝 (그림 바닥) 에서 선다", () => {
    const s = scene({ valueMin: 50 });
    const bottom = s.plot.y + s.plot.h;
    for (const b of bars(s)) expect(b.y + b.h).toBeCloseTo(bottom, 1);
    expect(valueTicks(s)).toContain("50");
    expect(valueTicks(s)).not.toContain("0");
    // 값이 없으면 0 부터 (그전 그대로).
    expect(valueTicks(scene({}))).toContain("0");
  });

  it("valueMax 200 — 축 끝이 200", () => {
    expect(valueTicks(scene({ valueMax: 200 }))).toContain("200");
    expect(valueTicks(scene({}))).not.toContain("200");
  });

  it("데이터를 자르는 값은 무시 (valueMin 70 > 최소 60)", () => {
    expect(JSON.stringify(scene({ valueMin: 70 }))).toBe(
      JSON.stringify(scene({})),
    );
  });

  it("누적은 하한을 읽지 않고, 100 % 누적은 상한도 읽지 않는다", () => {
    expect(JSON.stringify(scene({ stackType: "stacked", valueMin: 50 }))).toBe(
      JSON.stringify(scene({ stackType: "stacked" })),
    );
    expect(JSON.stringify(scene({ stackType: "expand", valueMax: 300 }))).toBe(
      JSON.stringify(scene({ stackType: "expand" })),
    );
    expect(
      valueTicks(scene({ stackType: "stacked", valueMax: 300 })),
    ).toContain("300");
  });

  it("가로 막대 — valueMin 50 이면 막대가 그림 왼쪽 끝에서", () => {
    const s = scene({ orientation: "horizontal", valueMin: 50 });
    for (const b of bars(s)) expect(b.x).toBeCloseTo(s.plot.x, 1);
  });

  it("chartBarBase — 0 이 범위 안이면 0, 밖이면 가까운 끝 (Recharts getBaseValueOfBar)", () => {
    const at = (d0: number, d1: number) =>
      chartBarBase(linearScale([d0, d1], [100, 0]));
    expect(at(-10, 10)).toBe(50);
    expect(at(50, 150)).toBe(100);
    expect(at(-150, -50)).toBe(0);
  });
});

describe("D3a — 묶음 사이 px (groupPadding)", () => {
  /** 범주 하나의 막대들이 덮는 [시작, 끝]. */
  const groups = (s: ChartScene) => {
    const b = bars(s).sort((p, q) => p.x - q.x);
    const out: [number, number][] = [];
    for (let i = 0; i < b.length; i += 2)
      out.push([b[i].x, b[i + 1].x + b[i + 1].w]);
    return out;
  };

  it("시리즈 둘 · 나란히 — 묶음 사이가 정확히 24px · 첫 묶음 앞은 12px", () => {
    const s = scene({ groupPadding: 24 });
    const g = groups(s);
    expect(g[1][0] - g[0][1]).toBeCloseTo(24, 1);
    expect(g[2][0] - g[1][1]).toBeCloseTo(24, 1);
    expect(g[0][0] - s.plot.x).toBeCloseTo(12, 1);
  });

  it("값이 없으면 barPadding % 그대로 · 0 이면 틈 없음", () => {
    expect(JSON.stringify(scene({ groupPadding: undefined }))).toBe(
      JSON.stringify(scene({})),
    );
    const g = groups(scene({ groupPadding: 0 }));
    expect(g[1][0] - g[0][1]).toBeCloseTo(0, 1);
  });

  it("시리즈 하나 · 누적이면 읽지 않는다", () => {
    const one = ROWS.filter((r) => r.series === "A");
    expect(JSON.stringify(scene({ groupPadding: 24 }, one))).toBe(
      JSON.stringify(scene({}, one)),
    );
    expect(
      JSON.stringify(scene({ stackType: "stacked", groupPadding: 24 })),
    ).toBe(JSON.stringify(scene({ stackType: "stacked" })));
  });

  it("chartBarPadding — px 는 상한 100 · 막대가 아니면 늘 0.1", () => {
    expect(chartBarPadding({ chartType: "bar", groupPadding: 500 }, 2)).toEqual(
      { px: 100 },
    );
    expect(chartBarPadding({ chartType: "line", groupPadding: 20 }, 2)).toBe(
      0.1,
    );
  });
});

describe("D3a — 값 끝 선 두께 · 자리 (rangeLineWidth · rangeLinePosition)", () => {
  it("두께 4 — 막대 위 변 안쪽 띠 (가운데 = 위 변 + 2)", () => {
    const s = scene({ rangeLines: true, rangeLineWidth: 4 });
    const b = bars(s)[0];
    const line = ranges(s)[0];
    expect(line.strokeWidth).toBe(4);
    expect(line.d).toBe(`M ${b.x} ${b.y + 2} L ${b.x + b.w} ${b.y + 2}`);
  });

  it("자리 bottom — 바닥선 쪽 변 안쪽", () => {
    const s = scene({ rangeLines: true, rangeLinePosition: "bottom" });
    const b = bars(s)[0];
    const y = b.y + b.h - 0.5;
    expect(ranges(s)[0].d).toBe(`M ${b.x} ${y} L ${b.x + b.w} ${y}`);
  });

  it("누적은 값이 없어도 3px · 두께 값이 이긴다", () => {
    const st = ranges(scene({ stackType: "stacked" }));
    expect(st.length).toBe(6);
    expect(st.every((m) => m.strokeWidth === 3)).toBe(true);
    const thin = ranges(scene({ stackType: "stacked", rangeLineWidth: 1 }));
    expect(thin.every((m) => m.strokeWidth === 1)).toBe(true);
  });

  it("barRangeLine — 막대보다 두껍지 않다 · 음수 막대 top 은 아래 끝 · 가로 bottom 은 바닥선 쪽", () => {
    // 길이 2 인 막대에 두께 5 → 2.
    expect(
      barRangeLine({ x: 0, y: 48, w: 10, h: 2 }, "vertical", 50, 5),
    ).toEqual({ d: "M 0 49 L 10 49", width: 2 });
    // 음수 막대 (바닥선 50 아래로 50 → 80) — 값 끝 = 아래 변.
    expect(
      barRangeLine({ x: 0, y: 50, w: 10, h: 30 }, "vertical", 50, 2).d,
    ).toBe("M 0 79 L 10 79");
    expect(
      barRangeLine({ x: 0, y: 50, w: 10, h: 30 }, "vertical", 50, 2, "bottom")
        .d,
    ).toBe("M 0 51 L 10 51");
    // 가로 양수 막대 (바닥선 x 20) — bottom = 왼쪽 변.
    expect(
      barRangeLine({ x: 20, y: 0, w: 60, h: 10 }, "horizontal", 20, 3, "bottom")
        .d,
    ).toBe("M 21.5 0 L 21.5 10");
  });
});
