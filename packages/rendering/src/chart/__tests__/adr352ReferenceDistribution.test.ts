// ADR-352 — 분포 · 칸 · 봉 차트를 참조 (shadcn.io) 와 같게: 정지 모양의 요점과 가리킨 대상마다 남는 표식 (사용자 결정 2026-12-28).
import { beforeAll, describe, expect, it } from "vitest";
import {
  completeChartCreationPropsSync,
  createChartInitialProps,
  getChartPresetId,
} from "../authoring";
import { computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { CHART_DEFAULT_METRICS } from "../metrics";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  ChartType,
  Mark,
  PathMark,
  TextMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("distribution");
  await loadChartFamily("matrix");
});

const SIZE = { width: 640, height: 360 };
const fresh = (type: ChartType) =>
  completeChartCreationPropsSync(
    createChartInitialProps(type, `chart-${type}`),
  ) as unknown as ChartProps & { data: ChartRow[] };
/** 팔레트에서 막 놓은 차트 + 바꾼 옵션. */
const draw = (type: ChartType, patch: Partial<ChartProps> = {}): ChartScene => {
  const { data, ...props } = fresh(type);
  return computeChartScene(
    { ...props, ...patch } as ChartProps,
    data,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
};
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const stayOf = (m: Mark) =>
  m.stay ?? (m.kind === "text" ? undefined : m.brighten);
/** 그 대상을 가리킬 때 흐려지는 표식. */
const dimmed = (s: ChartScene, id: string) =>
  s.marks.filter((m) => stayOf(m) && !stayOf(m)!.includes(id));
const kept = (s: ChartScene, id: string) =>
  s.marks.filter((m) => stayOf(m)?.includes(id));
const colors = (marks: readonly PathMark[]) => [
  ...new Set(
    marks.flatMap((m) =>
      [m.fillSeries, m.fillPaint, m.strokeSeries, m.strokePaint, m.role].filter(
        (v) => v !== undefined,
      ),
    ),
  ),
];
const TYPES = [
  "histogram",
  "box",
  "ridgeline",
  "beeswarm",
  "heatmap",
  "calendar",
  "candlestick",
] as const;

describe("새 차트", () => {
  it.each(TYPES)("%s — 가리킨 대상만 남고, 끄면 강조용 필드가 없다", (type) => {
    const s = draw(type);
    const ids = s.targets!.map((t) => t.id);
    for (const id of [ids[0]!, ids.at(-1)!]) {
      const own = s.marks.filter((m) => stayOf(m));
      expect(dimmed(s, id).length + kept(s, id).length).toBe(own.length);
      expect(dimmed(s, id).length).toBeGreaterThan(0);
    }
    for (const off of [{ hoverStyle: undefined }, { showTooltip: false }]) {
      const plain = draw(type, off);
      expect(plain.marks.some((m) => m.stay || m.rest || m.activeScale)).toBe(
        false,
      );
      expect(
        (plain.targets ?? []).some(
          (t) => t.pill || t.points || t.lift || t.guide,
        ),
      ).toBe(false);
    }
  });

  it.each(TYPES)("%s — 프리셋으로 읽힌다", (type) => {
    expect(getChartPresetId(type, fresh(type))).not.toBe("custom");
  });

  it.each([
    "box",
    "ridgeline",
    "beeswarm",
    "candlestick",
    "histogram",
  ] as const)("%s — 격자는 점선", (type) => {
    const grid = draw(type).axes.flatMap((a) => a.grid);
    expect(grid.length).toBeGreaterThan(1);
    for (const line of grid)
      expect(line.dash).toEqual(CHART_DEFAULT_METRICS.gridDash);
  });
});

describe("histogram", () => {
  it("한 색 · 명암 없음 · 기준선 없음", () => {
    const s = draw("histogram");
    expect(colors(paths(s))).toEqual([0]);
    expect(paths(s).some((m) => m.fillGradient)).toBe(false);
    expect(s.marks.some((m) => m.kind !== "path")).toBe(false);
  });
  it("저장된 차트의 분위선 · 기준선은 그대로, 넘은 쪽만 accent", () => {
    const s = draw("histogram", { percentiles: undefined, threshold: 400 });
    expect(s.marks.filter((m) => m.kind === "line")).toHaveLength(3);
    expect(colors(paths(s))).toEqual([0, "accent"]);
  });
  it("강조를 고르면 고른 구간만 색 · none 은 강조 없음", () => {
    expect(colors(paths(draw("histogram", { highlight: ["max"] })))).toEqual([
      "neutral",
      "accent",
    ]);
    expect(colors(paths(draw("histogram", { highlight: ["none"] })))).toEqual([
      0,
    ]);
  });
  it("dots — 다른 구간의 점이 흐려진다", () => {
    const s = draw("histogram", { shape: "dots" });
    expect(colors(paths(s))).toEqual([0]);
    expect(dimmed(s, "bin-1").length).toBeGreaterThan(5);
  });
  it("step — 윤곽 전체가 흐려지고 가리킨 구간의 토막을 다시 긋는다", () => {
    const s = draw("histogram", { shape: "step" });
    expect(colors(paths(s))).toEqual([0]);
    expect(kept(s, "bin-1")).toEqual([]);
    const target = s.targets!.find((t) => t.id === "bin-1")!;
    expect(target.lift).toHaveLength(1);
    const xs = [
      ...(target.lift![0] as PathMark).d.matchAll(/[MH](-?[\d.]+)/g),
    ].map((m) => Number(m[1]));
    expect(Math.min(...xs)).toBeCloseTo(target.rect!.x, 1);
    expect(Math.max(...xs)).toBeCloseTo(target.rect!.x + target.rect!.w, 1);
  });
  it("묶음 둘은 겹친 옅은 막대 — 범례 · 툴팁 견본도 계열 색", () => {
    const { data, ...props } = fresh("histogram");
    const rows = data.map((r, i) => ({ ...r, g: i % 2 ? "A" : "B" }));
    const at = (patch: Partial<ChartProps>) =>
      computeChartScene(
        { ...props, color: "g", showLegend: true, ...patch } as ChartProps,
        rows,
        SIZE,
        CHART_DEFAULT_METRICS,
      );
    const s = at({});
    expect(colors(paths(s))).toEqual([0, 1]);
    expect(paths(s).every((m) => m.fillOpacity === 0.55)).toBe(true);
    expect(s.targets![0]!.entries.flatMap((e) => e.series ?? [])).toEqual([
      0, 1,
    ]);
    expect(s.legend!.items.some((i) => i.swatch.fillPaint)).toBe(false);
    expect(colors(paths(at({ highlight: ["A"] })))).toEqual([
      "neutral",
      "accent",
    ]);
  });
});

describe("box", () => {
  it("상자 · 수염 · 끝 선 · 바깥 점이 계열 색, 중앙값은 바탕색 선", () => {
    const s = draw("box");
    expect(colors(paths(s))).toEqual([0]);
    const lines = s.marks.filter((m) => m.kind === "line");
    expect(lines).toHaveLength(5);
    expect(lines.every((m) => m.kind === "line" && m.paint === "surface")).toBe(
      true,
    );
    expect(
      new Set(
        paths(s).flatMap((m) => (m.fillSeries === 0 ? m.fillOpacity : [])),
      ),
    ).toEqual(new Set([1, 0.55]));
  });
  it.each(["box", "violin", "both"] as const)(
    "%s — 묶음마다 남는다",
    (shape) => {
      const s = draw("box", { shape });
      const own = kept(s, "group-2").length;
      expect(own).toBeGreaterThan(3);
      expect(dimmed(s, "group-2")).toHaveLength(s.marks.length - own);
    },
  );
});

it("ridgeline — 불투명 바탕 위의 옅은 면 · 윤곽 1.5, 가로 실선이 없다", () => {
  const s = draw("ridgeline");
  expect(s.marks.some((m) => m.kind === "line")).toBe(false);
  const [base, area, line] = paths(s);
  expect(base).toMatchObject({ fillPaint: "surface" });
  expect(area).toMatchObject({ fillSeries: 0, fillOpacity: 0.15 });
  expect(line).toMatchObject({ strokeSeries: 0, strokeWidth: 1.5 });
  // 밀도가 없는 꼬리는 그리지 않는다.
  const xs = [...line!.d.matchAll(/[ML](-?[\d.]+)/g)].map((m) => Number(m[1]));
  expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(line!.bbox.w * 0.8);
  expect(kept(s, "ridge-1")).toHaveLength(3);
});

describe("beeswarm", () => {
  it("한 색 · 중앙값 선 없음, 가리킨 점은 더 큰 활성점", () => {
    const s = draw("beeswarm");
    expect(colors(paths(s))).toEqual([0]);
    expect(s.marks.some((m) => m.kind === "line")).toBe(false);
    const target = s.targets![7]!;
    expect(target.points).toEqual([
      { x: target.x, y: target.y, series: 0, si: 0 },
    ]);
    expect(target.dotR).toBeLessThan(
      CHART_DEFAULT_METRICS.spotlight.pointRadius,
    );
    expect(kept(s, target.id)).toHaveLength(1);
  });
  it("중앙값을 켠 차트는 그대로 긋는다", () => {
    const s = draw("beeswarm", { showMedian: true });
    expect(s.marks.filter((m) => m.kind === "line")).toHaveLength(3);
  });
});

describe("heatmap · calendar", () => {
  it.each(["heatmap", "calendar"] as const)(
    "%s — 기본 테두리 없음 · 범례는 흐려지지 않는다",
    (type) => {
      const s = draw(type, { showLegend: true });
      expect(paths(s).some((m) => m.role)).toBe(false);
      const id = s.targets![3]!.id;
      expect(kept(s, id).length).toBeLessThanOrEqual(1);
      expect(s.marks.filter((m) => !stayOf(m)).length).toBeGreaterThan(2);
      expect(
        paths(draw(type, { highlight: ["max"] })).some((m) => m.role),
      ).toBe(true);
    },
  );
  it("값 글자 · 빈 칸 · 고른 칸의 테두리도 칸과 같이 흐려진다", () => {
    const { data, ...props } = fresh("heatmap");
    const s = computeChartScene(
      {
        ...props,
        showValueLabels: true,
        highlight: ["max"],
        showLegend: false,
      } as ChartProps,
      data.slice(1),
      SIZE,
      CHART_DEFAULT_METRICS,
    );
    const values = s.marks.filter(
      (m): m is TextMark => m.kind === "text" && m.role === "value",
    );
    expect(values.length).toBe(s.targets!.length);
    expect(values.every((m) => m.stay?.length === 1)).toBe(true);
    expect(paths(s).find((m) => m.fillPaint === "step-0")!.stay).toEqual([]);
    expect(paths(s).find((m) => m.role)!.stay).toHaveLength(1);
  });
  it.each(["heatmap", "calendar"] as const)(
    "%s — 커지는 방식도 나머지가 흐려진다",
    (type) => {
      const s = draw(type, { hoverStyle: "grow" });
      const id = s.targets!.at(-1)!.id;
      const cell = paths(s).find((m) => m.brighten?.includes(id))!;
      expect([cell.focus, cell.rest]).toEqual([[id], "restCell"]);
    },
  );
});

describe("candlestick", () => {
  it("오름 · 내림 색, 이동평균 · 거래량 없이 시작 · 가격 축은 왼쪽", () => {
    const s = draw("candlestick");
    expect(new Set(colors(paths(s)))).toEqual(
      new Set(["positive", "negative"]),
    );
    expect(s.marks.some((m) => m.kind === "rect" || m.kind === "text")).toBe(
      false,
    );
    const prices = s.axes.find((a) => a.axis === "y")!.ticks;
    expect(prices.every((t) => t.anchor === "end")).toBe(true);
    expect(fresh("candlestick").data[0]).toHaveProperty("volume");
  });
  it("저장된 차트의 거래량 · 이동평균은 그대로 — 거래량 · 심지도 봉과 같이 남는다", () => {
    const s = draw("candlestick", {
      volumeField: undefined,
      movingAverages: ["5", "20"] as never,
    });
    expect(s.marks.filter((m) => m.kind === "rect").length).toBe(
      s.targets!.length,
    );
    expect(
      s.marks.flatMap((m) => (m.kind === "text" ? [m.text.split(" ")[0]] : [])),
    ).toEqual(["MA5", "MA20"]);
    expect(kept(s, "candle-4").map((m) => m.kind)).toEqual([
      "rect",
      "line",
      "path",
    ]);
  });
  it("안내선 · 종가의 점 · 축 글자 줄의 배지", () => {
    const s = draw("candlestick");
    const target = s.targets![5]!;
    const dates = s.axes.find((a) => a.axis === "x")!.ticks;
    expect(target.pill).toBe(dates[0]!.y);
    expect(target.guide!.y1).toBeGreaterThan(target.guide!.y0);
    expect(target.guide!.paint).toBeUndefined();
    expect(target.points).toHaveLength(1);
    expect(target.points![0]!.y).toBeGreaterThanOrEqual(target.y);
    expect(draw("candlestick", { tickLabelAxis: "y" }).targets![0]!.pill).toBe(
      undefined,
    );
  });
});
