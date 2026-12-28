// ADR-352 Phase 7-B — 기본 종류 (bar · line · area · scatter · pie · radar · radial) 의 새 모양과 받는 묶음, 뜻 있는 색. 적지 않으면 지금 그림.
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  chartPartsNeeded,
  computeChartScene,
} from "..";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import { chartToneColor, chartToneOfColor } from "../budget";
import { chartSeriesItems } from "../seriesItems";
import { chartCategoryIdentity, seriesIdentity } from "../presentation";
import { getChartFamily, loadChartFamily } from "../families/registry";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  PathMark,
  RectMark,
  TextMark,
} from "../types";

const SIZE = { width: 640, height: 320 };
const day = (i: number) =>
  new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10);
const ROWS: ChartRow[] = Array.from({ length: 12 }, (_, i) => ({
  d: day(i),
  v: 50 + 20 * Math.sin(i / 2),
  lo: 40 + 20 * Math.sin(i / 2),
  hi: 60 + 20 * Math.sin(i / 2),
  e: i,
}));
const TWO: ChartRow[] = ["A", "B", "C"].flatMap((c, i) => [
  { c, s: "x", v: 10 + i },
  { c, s: "y", v: 20 - i },
]);
const g = (key: string) => seriesIdentity("group", key);
const base: Partial<ChartProps> = { dimension: "d", metric: "v" };
const scene = (
  props: Partial<ChartProps>,
  rows: readonly ChartRow[] = ROWS,
  metrics = CHART_DEFAULT_METRICS,
): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, ...base, ...props } as ChartProps,
    rows,
    SIZE,
    metrics,
  );
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const rects = (s: ChartScene) =>
  s.marks.filter((m): m is RectMark => m.kind === "rect");
const texts = (s: ChartScene) =>
  s.marks.filter((m): m is TextMark => m.kind === "text");

describe("받는 묶음 — 켠 차트만", () => {
  it("모양을 켜기 전에는 필요 없고, 켜면 받을 때까지 상자만 그린다", async () => {
    const plain = { ...CHART_DEFAULT_PROPS, ...base, chartType: "area" };
    expect(chartPartsNeeded(plain)).toEqual([]);
    expect(chartPartsNeeded({ ...plain, areaFade: 40 } as never)).toEqual([
      "art",
    ]);
    expect(getChartFamily("art")).toBeUndefined();
    expect(scene({ chartType: "area", areaFade: 40 }).pending).toBe(true);
    await loadChartFamily("art");
    expect(scene({ chartType: "area", areaFade: 40 }).pending).toBeUndefined();
  });
  it("레이어의 조립은 family base 도 layers 를 받은 뒤에 그린다", async () => {
    await loadChartFamily("category");
    const props = {
      chartType: "lollipop",
      layers: [{ id: "L", type: "line", value: "hi" }],
    } as Partial<ChartProps>;
    expect(
      chartPartsNeeded({ ...CHART_DEFAULT_PROPS, ...props } as never),
    ).toEqual(["category", "layers"]);
    expect(
      chartPartsNeeded({ ...CHART_DEFAULT_PROPS, chartType: "lollipop" }),
    ).toEqual(["category"]);
    expect(scene(props).pending).toBe(true);
    await loadChartFamily("layers");
    expect(scene(props).pending).toBeUndefined();
  });
  it("gauge 의 부품은 켠 차트만 받는다", () => {
    const gauge = { ...CHART_DEFAULT_PROPS, chartType: "gauge" };
    expect(chartPartsNeeded(gauge)).toEqual(["kpi"]);
    expect(
      chartPartsNeeded({ ...gauge, needle: "none", dotRings: 0 } as never),
    ).toEqual(["kpi"]);
    for (const on of [
      { needle: "line" },
      { gaugeScale: "inside" },
      { scaleLabels: "none" },
      { shape: "none" },
      { dotRings: 3 },
      { glow: true },
    ])
      expect(chartPartsNeeded({ ...gauge, ...on } as never)).toContain("dial");
  });
});

describe("모양", () => {
  beforeAll(async () => {
    for (const id of ["art", "look", "layers"] as const)
      await loadChartFamily(id);
  });

  it("끈 값은 적지 않은 것과 같다", () => {
    for (const [chartType, off] of [
      ["area", { fillAbove: false, showLine: true, bandSource: "fields" }],
      ["bar", { barTrack: false, colorRamp: false, barShape: "solid" }],
      ["line", { bandShape: "area", bandFill: "solid", bandUpperLine: "none" }],
    ] as const)
      expect(scene({ chartType, ...off } as never)).toEqual(
        scene({ chartType }),
      );
  });

  it("area — 옅어지는 자리 · 진하기 · 바닥, 외곽선 끄기", () => {
    const [area] = paths(
      scene({
        chartType: "area",
        areaFade: 40,
        areaPeak: 80,
        areaBase: 10,
        showLine: false,
      }),
    );
    expect(area!.fillGradient!.stops).toEqual([
      { offset: 0, opacity: 0.1 },
      { offset: 0.6, opacity: 0.8 },
      { offset: 1, opacity: 0.8 },
    ]);
    expect(area!.strokeSeries).toBeUndefined();
  });

  it("계열마다 무늬 · 두께 · 이어지는 색", () => {
    const s = scene(
      {
        chartType: "line",
        dimension: "c",
        color: "s",
        seriesConfig: [
          { key: g("x"), lineWidth: 5 },
          { key: g("y"), colorToken2: "--chart-series-4" },
        ],
      },
      TWO,
    );
    const lines = paths(s).filter((m) => m.strokeWidth !== undefined);
    expect(lines[0]!.strokeWidth).toBe(5);
    expect(lines[1]!.strokeWidth).toBe(CHART_DEFAULT_METRICS.lineWidth);
    expect(lines[1]!.strokeGradient!.stops.map((x) => x.series)).toEqual([
      1, 3,
    ]);
    const bars = rects(
      scene(
        {
          chartType: "bar",
          dimension: "c",
          color: "s",
          stackType: "stacked",
          seriesConfig: [{ key: g("y"), pattern: "dots" }],
        },
        TWO,
      ),
    );
    expect(
      new Set(bars.map((b) => `${b.seriesIndex}:${b.fillPattern}`)),
    ).toEqual(new Set(["0:undefined", "1:dots"]));
  });

  it("막대 — 사각 단위는 값의 길이를 채우고, 바탕 막대는 그림 영역 끝까지", () => {
    const one = { dimension: "c", metric: "v" };
    const rows = Array.from({ length: 10 }, (_, i) => ({
      c: `c${i}`,
      v: 10 + i * 10,
    }));
    const plain = rects(scene({ chartType: "bar", ...one }, rows));
    const blocks = scene(
      { chartType: "bar", ...one, barShape: "blocks", barTrack: true },
      rows,
    );
    const drawn = paths(blocks).filter((m) => m.fillSeries !== undefined);
    expect(drawn.map((m) => m.bbox)).toEqual(
      plain.map(({ x, y, w, h }) => ({ x, y, w, h })),
    );
    expect(drawn[9]!.d.match(/M/g)!.length).toBeGreaterThan(
      drawn[0]!.d.match(/M/g)!.length,
    );
    const tracks = paths(blocks).filter((m) => m.fillRole === "grid");
    expect(tracks).toHaveLength(10);
    expect(tracks.every((m) => m.bbox.h === blocks.plot.h)).toBe(true);
  });

  it("막대의 부호 색 — 음수만 갈리고, 적은 색이 이긴다", () => {
    const rows = [
      { c: "A", v: 10 },
      { c: "B", v: -5 },
    ];
    const props = {
      chartType: "bar",
      dimension: "c",
      signColors: true,
    } as const;
    expect(rects(scene(props, rows)).map((r) => r.fillPaint)).toEqual([
      undefined,
      "neutral",
    ]);
    expect(
      rects(
        scene(
          {
            ...props,
            seriesConfig: [
              { key: '["sign","up"]', colorToken: "--chart-positive" },
              { key: '["sign","down"]', colorToken: "--chart-negative" },
            ],
          },
          rows,
        ),
      ).map((r) => chartToneOfColor(r.seriesIndex)),
    ).toEqual(["positive", "negative"]);
  });

  it("가운데 맞춤 100% — 범주마다 합이 100 이고 가운데 계열의 중심이 0 에 온다", () => {
    const rows = ["A", "B"].flatMap((c, i) => [
      { c, s: "bad", v: 10 + i * 5 },
      { c, s: "mid", v: 20 },
      { c, s: "good", v: 70 - i * 5 },
    ]);
    const s = scene(
      { chartType: "bar", dimension: "c", color: "s", stackType: "centered" },
      rows,
    );
    const bars = rects(s);
    const mids = bars.filter((b) => b.seriesIndex === 1);
    expect(mids).toHaveLength(2);
    expect(mids[0]!.y + mids[0]!.h / 2).toBeCloseTo(
      mids[1]!.y + mids[1]!.h / 2,
      0,
    );
    const total = (x: number) =>
      bars.filter((b) => b.x === x).reduce((sum, b) => sum + b.h, 0);
    expect(total(mids[0]!.x)).toBeCloseTo(total(mids[1]!.x), 0);
  });

  it("값 글자 겹침 피하기 — 남은 글자끼리 겹치지 않는다", () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({
      d: day(i),
      v: 1000 + ((i * 37) % 90),
    }));
    const props = { chartType: "line", showValueLabels: true } as const;
    const all = texts(scene(props, rows));
    const kept = texts(scene({ ...props, valueLabelFit: "auto" }, rows));
    expect(all).toHaveLength(40);
    expect(kept.length).toBeGreaterThan(2);
    expect(kept.length).toBeLessThan(40);
    // 처음과 마지막 값은 남는다.
    expect(kept[0]!.text).toBe(all[0]!.text);
    expect(kept.at(-1)!.text).toBe(all.at(-1)!.text);
  });

  it("범위 띠 — 볼린저는 앞 구간이 비고 가운데 선을, 신뢰구간은 수준마다 한 겹을 그린다", () => {
    const boll = paths(
      scene({ chartType: "line", bandSource: "bollinger", bandPeriod: 4 }),
    );
    expect(boll.filter((m) => m.dash).length).toBe(1);
    const fill = boll.find((m) => m.fillSeries !== undefined)!;
    const line = boll.find(
      (m) => m.strokeWidth === CHART_DEFAULT_METRICS.lineWidth,
    )!;
    const x0 = (m: PathMark) => Number(/^M\s*([\d.]+)/.exec(m.d)![1]);
    expect(x0(fill)).toBeGreaterThan(x0(line));
    const bands = (levels?: string[]) =>
      paths(
        scene({
          chartType: "line",
          bandSource: "confidence",
          errorField: "e",
          ...(levels ? { confidenceLevels: levels } : {}),
        } as never),
      ).filter((m) => m.fillSeries !== undefined);
    expect(bands()).toHaveLength(1);
    expect(bands(["80", "95"])).toHaveLength(2);
  });

  it("범위 모양 — 오차 막대, 채움과 두 경계선", () => {
    const band = {
      chartType: "line",
      lowerFields: ["lo"],
      upperFields: ["hi"],
    } as const;
    const whiskers = paths(scene({ ...band, bandShape: "whiskers" }));
    expect(whiskers.some((m) => m.fillSeries !== undefined)).toBe(false);
    expect(
      whiskers.some((m) => m.d.match(/M/g)!.length === ROWS.length * 3),
    ).toBe(true);
    const lined = paths(
      scene({
        ...band,
        bandFill: "stripes",
        bandUpperLine: "solid",
        bandLowerLine: "dotted",
      }),
    );
    expect(lined.find((m) => m.fillSeries !== undefined)!.fillPattern).toBe(
      "stripes",
    );
    expect(
      lined.filter((m) => m.strokeWidth === 1).map((m) => !!m.dash),
    ).toEqual([false, true]);
  });

  it("둘째 축의 끝 — 데이터를 자르는 값은 읽지 않는다", () => {
    const second = (secondaryMax: number) =>
      scene({
        chartType: "bar",
        layers: [{ id: "L", type: "line", value: "hi", axis: "secondary" }],
        secondaryMin: 0,
        secondaryMax,
      } as never)
        .axes.find((a) => a.secondary)!
        .ticks.map((t) => t.text);
    expect(second(200).at(-1)).toBe("200");
    expect(second(10).at(-1)).not.toBe("10");
  });

  it("주석 — 기한 뒤의 띠, 목표로 이어 긋기, 추세선의 색과 흐림", () => {
    const noted = (annotation: Record<string, unknown>) =>
      scene({ chartType: "line", annotations: [annotation] } as never);
    const due = noted({ type: "deadline", x: day(6), label: "Due" });
    expect(
      paths(due).find((m) => m.fillPaint === "negative")!.fade,
    ).toBeDefined();
    expect(texts(due).map((t) => t.text)).toContain("Due");
    const plain = scene({ chartType: "line" });
    const goal = noted({ type: "projection", y: 500, steps: 4 });
    // 축이 네 칸 길어져 선이 앞에서 끝나고, 목표 값이 값 축에 든다.
    const right = (s: ChartScene) =>
      Math.max(
        ...paths(s)
          .filter((m) => m.strokeWidth === CHART_DEFAULT_METRICS.lineWidth)
          .map((m) => m.bbox.x + m.bbox.w),
      );
    expect(right(goal)).toBeLessThan(right(plain) - 100);
    expect(
      goal.axes
        .find((a) => a.axis === "y")!
        .ticks.some((t) => Number(t.text) >= 500),
    ).toBe(true);
    const trend = paths(
      noted({
        type: "trend",
        lineType: "solid",
        colorToken: "--chart-series-3",
        fade: "both",
      }),
    ).find((m) => m.strokeSeries === 2)!;
    expect(trend.dash).toBeUndefined();
    expect(trend.fade).toBeDefined();
  });

  it("증감 색 — 작은 값이 좋으면 뜻이 뒤집힌다", () => {
    const up = [1, 2, 3].map((v, i) => ({ d: day(i), v }));
    const paint = (betterWhen?: "lower") =>
      paths(
        scene({ chartType: "line", trendColor: true, betterWhen }, up),
      ).find((m) => m.strokePaint)!.strokePaint;
    expect(paint()).toBe("positive");
    expect(paint("lower")).toBe("negative");
  });

  it("산점도 — 바탕색 테두리와 px 고리", () => {
    const metrics = { ...CHART_DEFAULT_METRICS, pointRing: 1.9 };
    const s = scene(
      { chartType: "scatter", dimensionScale: "time", dotBorder: 3 },
      ROWS,
      metrics,
    );
    expect(paths(s).some((m) => m.fillPaint === "halo")).toBe(true);
    expect(
      scene(
        { chartType: "scatter", dimensionScale: "time", ringWidth: 4 },
        ROWS,
        metrics,
      ),
    ).not.toEqual(
      scene({ chartType: "scatter", dimensionScale: "time" }, ROWS, metrics),
    );
  });

  it("원형 — 조각마다 무늬 · 색, radar 의 동심선 값, radial 의 비율 눈금", () => {
    const pie = paths(
      scene(
        {
          chartType: "pie",
          dimension: "c",
          seriesConfig: [
            { key: chartCategoryIdentity("B"), pattern: "waves" },
            {
              key: chartCategoryIdentity("A"),
              colorToken2: "--chart-series-5",
            },
          ],
        },
        [
          { c: "A", v: 1 },
          { c: "B", v: 2 },
        ],
      ),
    ).filter((m) => m.fillSeries !== undefined);
    expect(pie.map((m) => m.fillPattern)).toEqual([undefined, "waves"]);
    expect(pie[0]!.fillGradient!.shape).toBe("radial");
    const radar = (ringLabels: boolean) =>
      texts(
        scene(
          { chartType: "radar", dimension: "c", color: "s", ringLabels },
          TWO,
        ),
      ).length;
    expect(radar(true)).toBeGreaterThan(radar(false));
    const radial = scene(
      { chartType: "radial", dimension: "c", valueMax: 100, angleTicks: true },
      [{ c: "A", v: 40 }],
    );
    expect(texts(radial).map((t) => t.text)).toEqual(
      expect.arrayContaining(["0%", "25%", "50%", "75%"]),
    );
  });
});

describe("뜻 있는 색", () => {
  it("항목마다 번호가 다르고 어느 번호든 역할로 풀린다", () => {
    for (const role of ["neutral", "positive", "negative"] as const)
      for (const nth of [0, 1, 7, 100])
        expect(chartToneOfColor(chartToneColor(role, nth))).toBe(role);
    expect(chartToneOfColor(-1)).toBeUndefined();
    expect(chartToneOfColor(0)).toBeUndefined();
  });

  it("같은 뜻의 두 조각도 제 무늬만 갖는다 · Canvas 는 역할 토큰으로 칠한다", async () => {
    await loadChartFamily("art");
    const props = {
      ...CHART_DEFAULT_PROPS,
      chartType: "pie",
      dimension: "c",
      metric: "v",
      seriesConfig: [
        {
          key: chartCategoryIdentity("A"),
          colorToken: "--chart-neutral",
          pattern: "dots",
        },
        { key: chartCategoryIdentity("B"), colorToken: "--chart-neutral" },
      ],
      data: [
        { c: "A", v: 1 },
        { c: "B", v: 2 },
      ],
    };
    const shapes = SKIA_PRIMITIVES.chart_scene!({
      props: {
        ...props,
        _containerWidth: 300,
        _containerHeight: 200,
        _chartRule: {
          series: ["{color.a}"],
          metrics: { padding: 12, fontSize: 11 },
          paint: { neutral: "{color.tone-test}" },
        },
      },
      size: { height: 200 } as never,
      visual: undefined,
      paint: {
        backgroundColor: "{color.layer-1}",
        color: "{color.neutral}",
      } as never,
      style: undefined,
    }) as Array<Record<string, unknown>>;
    const slices = shapes.filter(
      (s) => s.type === "path" && s.fill === "{color.tone-test}",
    );
    expect(slices.map((s) => s.fillPattern)).toEqual(["dots", undefined]);
  });
});

describe("계층 항목 — 빈 단계", () => {
  it("빈 중간 단계는 트리처럼 빼고, 하위가 있는 가지에서 끝난 행만 제 항목을 갖는다", () => {
    const items = chartSeriesItems(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "sunburst",
        pathFields: ["a", "b", "c"],
        metric: "v",
      } as ChartProps,
      [
        { a: "A", b: "", c: "C", v: 1 },
        { a: "A", b: "", c: "", v: 1 },
        { a: "D", b: "", c: "", v: 1 },
      ],
      6,
    ).map((item) => JSON.parse(item.id));
    expect(items).toEqual([
      ["path", "A"],
      ["path", "A", ""],
      ["path", "A", "C"],
      ["path", "D"],
    ]);
  });
});
