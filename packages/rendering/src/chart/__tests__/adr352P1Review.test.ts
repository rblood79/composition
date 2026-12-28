// ADR-352 Phase 7-B 판독 — 새 모양 × 선택 · 손익 · 예측 · 나눈 차트 · 레이어의 조합.
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "..";
import { chartToneOfColor } from "../budget";
import { chartColorUsers, releaseChartColor } from "../colorSlots";
import { loadChartFamily } from "../families/registry";
import {
  chartCategoryIdentity,
  chartSignIdentity,
  seriesIdentity,
} from "../presentation";
import { approxTextWidth } from "../scales";
import { chartTable } from "../tableRows";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  PathMark,
  RectMark,
  TextMark,
} from "../types";

const SIZE = { width: 480, height: 300 };
const only = seriesIdentity("group", "");
const g = (key: string) => seriesIdentity("group", key);
const ROWS: ChartRow[] = [8, -3, 6, -5].map((v, i) => ({ c: "ABCD"[i]!, v }));
const TWO: ChartRow[] = ["A", "B", "C"].flatMap((c, i) => [
  { c, s: "x", v: 10 + i, k: i % 2 ? "P" : "Q" },
  { c, s: "y", v: 20 - i, k: i % 2 ? "P" : "Q" },
]);
const scene = (
  props: Partial<ChartProps>,
  rows: readonly ChartRow[] = ROWS,
  size = SIZE,
  metrics = CHART_DEFAULT_METRICS,
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      dimension: "c",
      metric: "v",
      ...props,
    } as ChartProps,
    rows,
    size,
    metrics,
  );
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const rects = (s: ChartScene) =>
  s.marks.filter((m): m is RectMark => m.kind === "rect");
const texts = (s: ChartScene) =>
  s.marks.filter((m): m is TextMark => m.kind === "text");
/** 표식의 색 — 뜻 있는 색은 이름으로. */
const tone = (n: number | undefined) =>
  n === undefined ? undefined : (chartToneOfColor(n) ?? n);
const strokes = (s: ChartScene) =>
  paths(s)
    .filter((m) => m.strokeSeries !== undefined || m.strokePaint)
    .map((m) => m.strokePaint ?? tone(m.strokeSeries));

beforeAll(async () => {
  for (const id of ["art", "layers", "facets", "look", "category"] as const)
    await loadChartFamily(id);
  await loadChartFamily("matrix");
  await loadChartFamily("kpi");
});

describe("뜻 있는 색과 나눠 칠하는 선", () => {
  it.each(["line", "area"] as const)(
    "%s — 예측 파선 · 손익 색을 켜도 선이 남는다",
    (chartType) => {
      const forecast = scene({
        chartType,
        annotations: [{ id: "f", type: "forecast", x: "C" }],
        seriesConfig: [
          { key: only, colorToken: "--chart-positive", lineWidth: 5 },
        ],
      } as Partial<ChartProps>);
      const own = paths(forecast).filter(
        (m) => tone(m.strokeSeries) === "positive",
      );
      expect(own).toHaveLength(2);
      expect(own.every((m) => m.strokeWidth === 5)).toBe(true);
      const signed = scene({
        chartType,
        signColors: true,
        seriesConfig: [
          { key: only, colorToken: "--chart-neutral" },
          { key: chartSignIdentity("up"), colorToken: "--chart-positive" },
          { key: chartSignIdentity("down"), colorToken: "--chart-negative" },
        ],
      });
      expect(strokes(signed)).toEqual(["positive", "negative"]);
    },
  );
  it("증감 색은 뜻 있는 색 위에 온다", () => {
    const s = scene({
      chartType: "line",
      trendColor: true,
      seriesConfig: [
        { key: only, colorToken: "--chart-neutral", lineWidth: 4 },
      ],
    });
    expect(strokes(s)).toEqual(["negative"]);
  });
  it("부호 색 — 범례 견본은 증가의 색이고, 범례에서 찾는 번호는 계열의 것이다", () => {
    for (const chartType of ["bar", "line"] as const) {
      const s = scene({
        chartType,
        signColors: true,
        showLegend: true,
        seriesConfig: [
          { key: chartSignIdentity("up"), colorToken: "--chart-series-5" },
          { key: chartSignIdentity("down"), colorToken: "--chart-series-6" },
        ],
      } as Partial<ChartProps>);
      const [item] = s.legend!.items;
      expect(item!.swatch.seriesIndex).toBe(4);
      expect(item!.seriesIndex).toBe(0);
      const own = s.marks.filter(
        (m) =>
          m.kind === "rect" ||
          (m.kind === "path" && m.strokeSeries !== undefined),
      );
      expect(own.length).toBeGreaterThan(1);
      expect(own.every((m) => m.colorKey === 0)).toBe(true);
    }
  });
  it("손익 색은 칠하는 계열에만 — 예측으로 자른 다른 계열은 제 색이다", () => {
    const s = scene(
      {
        chartType: "line",
        color: "s",
        signColors: true,
        annotations: [{ id: "f", type: "forecast", x: "B" }],
        seriesConfig: [
          { key: chartSignIdentity("up"), colorToken: "--chart-series-5" },
          { key: chartSignIdentity("down"), colorToken: "--chart-series-6" },
        ],
      } as Partial<ChartProps>,
      TWO,
    );
    expect(strokes(s)).toEqual([4, 5, 4, 5, 1, 1]);
  });
  it("손익 범례의 견본 · 가리킨 선도 부호 항목의 색이다", () => {
    const s = scene({
      chartType: "line",
      signColors: true,
      gainLabel: "Gain",
      lossLabel: "Loss",
      showLegend: true,
      hoverStyle: "spotlight",
      showTooltip: true,
      interactive: true,
      seriesConfig: [
        { key: chartSignIdentity("up"), colorToken: "--chart-series-5" },
        { key: chartSignIdentity("down"), colorToken: "--chart-series-6" },
      ],
    } as Partial<ChartProps>);
    expect(
      s.legend!.items.map((i) => i.swatch.fillPaint ?? i.swatch.seriesIndex),
    ).toEqual([4, 5]);
    expect(s.hoverLines.map((h) => (h.mark as PathMark).strokeSeries)).toEqual([
      4, 5,
    ]);
  });
});

describe("선택 밖은 새 모양에서도 neutral", () => {
  const pick = {
    chartType: "bar",
    selectionMode: "multiple",
    defaultSelectedKeys: ['["A"]'],
  } as Partial<ChartProps>;
  const colors = (s: ChartScene) =>
    rects(s).map((m) =>
      m.fillGradient?.stops.some((x) => x.series !== undefined)
        ? m.fillGradient.stops.map((x) => x.series).join()
        : (m.fillPaint ?? tone(m.seriesIndex)),
    );
  it.each<[string, Partial<ChartProps>, unknown]>([
    [
      "뜻 있는 색",
      { seriesConfig: [{ key: only, colorToken: "--chart-negative" }] },
      "negative",
    ],
    [
      "부호 색",
      {
        signColors: true,
        seriesConfig: [
          { key: chartSignIdentity("up"), colorToken: "--chart-series-5" },
        ],
      },
      4,
    ],
    ["이어지는 색 (팔레트)", { colorRamp: true }, "0,1,2"],
    [
      "이어지는 색 (항목)",
      { seriesConfig: [{ key: only, colorToken2: "--chart-series-3" }] },
      "0,2",
    ],
  ])("%s", (_name, props, first) => {
    expect(colors(scene({ ...pick, ...props }))).toEqual([first, -1, -1, -1]);
  });
  it("원형 — 고르지 않은 조각이 다른 계열의 무늬 · 색을 받지 않는다", () => {
    const s = scene(
      {
        chartType: "pie",
        color: "s",
        selectionMode: "multiple",
        defaultSelectedKeys: ['["A","x"]'],
        seriesConfig: [
          { key: g("y"), pattern: "dots", colorToken2: "--chart-series-4" },
        ],
      } as Partial<ChartProps>,
      TWO,
    );
    const off = paths(s).filter((m) => m.fillSeries === -1);
    expect(off.length).toBeGreaterThan(1);
    expect(off.some((m) => m.fillPattern || m.fillGradient)).toBe(false);
  });
});

describe("나눈 차트", () => {
  it("뜻 있는 색 · 부호 색이 패널에도 간다", () => {
    const s = scene(
      {
        chartType: "line",
        color: "s",
        facetField: "k",
        seriesConfig: [
          { key: g("x"), colorToken: "--chart-neutral" },
          { key: g("y"), colorToken: "--chart-positive" },
        ],
      } as Partial<ChartProps>,
      TWO,
      { width: 640, height: 320 },
    );
    expect(new Set(strokes(s))).toEqual(new Set(["neutral", "positive"]));
    expect(s.diagnostics ?? []).toEqual([]);
    const bars = scene(
      {
        chartType: "bar",
        signColors: true,
        facetField: "k",
        seriesConfig: [
          { key: chartSignIdentity("up"), colorToken: "--chart-series-5" },
          { key: chartSignIdentity("down"), colorToken: "--chart-series-6" },
        ],
      } as Partial<ChartProps>,
      ROWS.map((row, i) => ({ ...row, k: i < 2 ? "P" : "Q" })),
    );
    expect(rects(bars).map((m) => m.seriesIndex)).toEqual([4, 5, 4, 5]);
  });
  it("이어 그은 선이 그림 안에 든다", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      c: `2026-01-${String((i % 6) + 1).padStart(2, "0")}`,
      v: 5 + i,
      k: i < 6 ? "P" : "Q",
    }));
    const s = scene(
      {
        chartType: "line",
        facetField: "k",
        annotations: [{ id: "p", type: "projection", steps: 3, y: 100 }],
      } as Partial<ChartProps>,
      rows,
    );
    for (const m of paths(s)) expect(m.bbox.y).toBeGreaterThanOrEqual(0);
  });
});

describe("띠 · 이어 긋기의 경계", () => {
  const band = ROWS.flatMap((row, i) =>
    ["x", "y"].map((s) => ({ c: row.c, s, v: 5 + i, lo: 3 + i, hi: 7 + i })),
  );
  it("쌓은 면에는 범위 띠가 없다", () => {
    const props = {
      chartType: "area",
      color: "s",
      stackType: "stacked",
      lowerFields: ["lo"],
      upperFields: ["hi"],
    } as Partial<ChartProps>;
    expect(paths(scene({ ...props, areaFade: 30 }, band))).toHaveLength(
      paths(scene(props, band)).length,
    );
  });
  it("막대에 남은 띠 계산은 축을 늘리지 않는다", () => {
    // (축의 눈금은 `axes` 의 `ticks` 다.)
    const at = (props: Partial<ChartProps>) =>
      scene({ chartType: "bar", ...props }).axes.flatMap((axis) =>
        axis.ticks.map((tick) => tick.text),
      );
    const plain = at({});
    expect(plain.length).toBeGreaterThan(4);
    expect(
      at({ bandSource: "bollinger", bandPeriod: 2, bandWidth: 5 } as never),
    ).toEqual(plain);
  });
  const dated = (days: readonly string[]) =>
    days.map((c, i) => ({ c, v: 5 + i, w: 9 - i }));
  const ahead = {
    chartType: "line",
    annotations: [{ id: "p", type: "projection", steps: 3 }],
  } as Partial<ChartProps>;
  it("빈 행이 표 · 가리킬 대상에 새지 않는다", () => {
    const rows = dated([1, 2, 3, 4, 5, 6].map((d) => `2026-01-0${d}`));
    const props = {
      ...CHART_DEFAULT_PROPS,
      dimension: "c",
      metric: "v",
      ...ahead,
      interactive: true,
      layers: [
        { id: "L", type: "line", value: "w", derive: { kind: "trend" } },
      ],
    } as ChartProps;
    expect(chartTable(props, rows, CHART_DEFAULT_METRICS).count).toBe(6);
    const targets = computeChartScene(
      props,
      rows,
      SIZE,
      CHART_DEFAULT_METRICS,
    ).targets!;
    expect(targets.flatMap((t) => t.rows ?? []).every((i) => i < 6)).toBe(true);
    expect(targets).toHaveLength(6);
  });
  it.each(["x", "y"])("계열 %s 를 숨겨도 빈 행이 새지 않는다", (hidden) => {
    const rows = [1, 2, 3, 4, 5, 6].flatMap((d, i) =>
      ["x", "y"].map((s) => ({ c: `2026-01-0${d}`, s, v: 5 + i, w: 9 - i })),
    );
    const s = scene(
      {
        ...ahead,
        color: "s",
        interactive: true,
        defaultHiddenSeries: [g(hidden)],
        layers: [
          { id: "L", type: "line", value: "w", derive: { kind: "trend" } },
        ],
      } as Partial<ChartProps>,
      rows,
    );
    expect(s.targets).toHaveLength(6);
  });
  it("월말에서 이어도 달을 건너뛰지 않는다", async () => {
    const { artRows } = await import("../marks/art");
    const rows = dated(["2025-12-31", "2026-01-31"]);
    const out = artRows(
      {
        ...CHART_DEFAULT_PROPS,
        dimension: "c",
        metric: "v",
        ...ahead,
      } as ChartProps,
      rows,
    );
    expect(out.slice(2).map((row) => row.c)).toEqual([
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ]);
  });
});

it("레이더 툴팁의 견본은 그린 계열의 색이다", () => {
  const rows = ["A", "B", "C"].flatMap((c) =>
    ["x", "y", "z"].map((s, i) => ({ c, s, v: 5 + i })),
  );
  const s = scene(
    {
      chartType: "radar",
      color: "s",
      interactive: true,
      seriesConfig: [
        { key: g("x"), colorToken: "--chart-neutral" },
        { key: g("y"), colorToken: "--chart-positive" },
        { key: g("z"), colorToken: "--chart-negative" },
      ],
    } as Partial<ChartProps>,
    rows,
  );
  expect(s.targets![0]!.entries.map((e) => tone(e.series))).toEqual([
    "neutral",
    "positive",
    "negative",
  ]);
});

describe("색 배정", () => {
  const key = (c: string) => chartCategoryIdentity(c);
  it("뜻 있는 색은 여러 항목이 같이 쓴다", () => {
    expect(
      releaseChartColor(
        {
          chartType: "bar",
          seriesConfig: [{ key: key("A"), colorToken: "--chart-negative" }],
        },
        "--chart-negative",
        key("B"),
        new Set([key("A"), key("B")]),
        8,
      ),
    ).toEqual({});
  });
  it("뜻 있는 색의 레이어는 팔레트 칸을 막지 않는다", () => {
    const users = chartColorUsers(
      {
        chartType: "bar",
        layers: [{ id: "L", colorToken: "--chart-neutral" }],
      },
      [{ id: only, seriesIndex: 0 }],
      8,
    );
    expect(users.map((u) => tone(u.seriesIndex))).toEqual([0, "neutral"]);
  });
  it("단색 막대는 남은 범주 항목의 무늬를 읽지 않는다", () => {
    const at = (colorBy: string) =>
      rects(
        scene({
          chartType: "bar",
          colorBy,
          barTrack: true,
          seriesConfig: [{ key: key("A"), pattern: "dots" }],
        } as Partial<ChartProps>),
      ).map((m) => m.fillPattern);
    expect(at("category")[0]).toBe("dots");
    expect(at("series").every((p) => p === undefined)).toBe(true);
  });
});

it("색을 가르지 않는 쪽에 남은 항목은 원형에서도 읽지 않는다", () => {
  const at = (chartType: string, key: string, rows = TWO) =>
    paths(
      scene(
        {
          chartType,
          ...(rows === TWO ? { color: "s" } : {}),
          seriesConfig: [{ key, pattern: "dots" }],
        } as Partial<ChartProps>,
        rows,
      ),
    ).filter((m) => m.fillPattern).length;
  const left = chartCategoryIdentity("A");
  expect(at("radar", left)).toBe(0);
  expect(at("radial", left)).toBe(0);
  expect(at("pie", only, ROWS)).toBe(0);
  expect(at("radar", g("x"))).toBe(1);
  expect(at("radial", g("x"))).toBe(3);
  expect(at("pie", left, ROWS)).toBe(1);
});

it("선 바탕에 얹은 막대 · 면 레이어도 명암을 끌 수 있다", () => {
  const at = (type: string, shapeGradient?: boolean) => {
    const s = scene({
      chartType: "line",
      layers: [
        {
          id: "L",
          type,
          value: "v",
          ...(shapeGradient === undefined ? {} : { shapeGradient }),
        },
      ],
    } as Partial<ChartProps>);
    expect(s.diagnostics ?? []).toEqual([]);
    const own = s.marks.find(
      (m) => (m.kind === "rect" || m.kind === "path") && m.fillGradient,
    ) as RectMark | PathMark;
    return own.fillGradient!.stops.map((stop) => stop.opacity);
  };
  for (const type of ["bar", "area"]) {
    expect(new Set(at(type)).size).toBeGreaterThan(1);
    expect(new Set(at(type, false)).size).toBe(1);
  }
});

describe("종류별 그림", () => {
  it("bump — 숨긴 계열이 있어도 항목 색이 밀리지 않는다", () => {
    const rows = ["1", "2", "3"].flatMap((c) =>
      ["A", "B", "C"].map((s, i) => ({ c, s, v: i + 1 })),
    );
    const s = scene(
      {
        chartType: "bump",
        color: "s",
        dataMode: "group",
        interactive: true,
        defaultHiddenSeries: [g("A")],
        seriesConfig: [
          { key: g("A"), colorToken: "--chart-series-6" },
          { key: g("B"), colorToken: "--chart-series-4" },
        ],
      } as Partial<ChartProps>,
      rows,
    );
    const used = new Set(paths(s).flatMap((m) => m.strokeSeries ?? []));
    expect(used.has(3)).toBe(true);
    expect(used.has(5)).toBe(false);
  });
  it("candlestick — 왼쪽 축에서도 이동평균 이름이 상자 안에 든다", () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({
      c: new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
      open: 1000 + i,
      high: 1006 + i,
      low: 996 + i,
      close: 1003 + i,
    }));
    for (const width of [160, 200, 320]) {
      const s = scene(
        {
          chartType: "candlestick",
          yAxisPosition: "start",
          metric: "close",
          openField: "open",
          highField: "high",
          lowField: "low",
          movingAverages: ["3", "7", "25"],
        } as Partial<ChartProps>,
        rows,
        { width, height: 300 },
      );
      const names = texts(s).filter((x) => x.text.startsWith("MA"));
      if (width === 320) expect(names).toHaveLength(3);
      for (const t of names)
        expect(
          t.x +
            approxTextWidth(
              t.text,
              CHART_DEFAULT_METRICS.fontSize * (t.fontScale ?? 1),
            ),
        ).toBeLessThanOrEqual(width);
    }
  });
  it("dumbbell 열 — 「+N」 이 첫 이름과 겹치지 않는다", () => {
    const rows = Array.from({ length: 150 }, (_, i) => ({
      c: `정비고 ${i}`,
      a: 1 + (i % 4),
      b: 4 + (i % 4),
    }));
    const s = scene(
      {
        chartType: "dumbbell",
        itemLayout: "columns",
        startField: "a",
        endField: "b",
        showValueLabels: true,
      } as Partial<ChartProps>,
      rows,
      { width: 320, height: 240 },
    );
    const size = CHART_DEFAULT_METRICS.fontSize;
    const more = texts(s).find((t) => t.text.startsWith("+"))!;
    const first = texts(s).find((t) => t.text.startsWith("정비고"))!;
    expect(more).toBeDefined();
    expect(first.anchor).toBe("middle");
    expect(more.x + approxTextWidth(more.text, size)).toBeLessThanOrEqual(
      first.x - approxTextWidth(first.text, size) / 2,
    );
  });
});
