// ADR-352 Phase 7-B — category family 의 새 모양 (funnel · waffle · bump · slope · sparkline · radial). 적지 않으면 지금 그림.
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  getChartDescriptor,
} from "..";
import { chartSignIdentity, seriesIdentity } from "../presentation";
import { getChartFamily, loadChartFamily } from "../families/registry";
import { layerItems } from "../families/category/layerItems";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  ChartType,
  LineMark,
  PathMark,
  RectMark,
  TextMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
  await loadChartFamily("look");
});

const SIZE = { width: 640, height: 320 };
const SMALL = { width: 320, height: 180 };
const scene = (
  chartType: ChartType,
  props: Partial<ChartProps>,
  rows: readonly ChartRow[],
  size = SIZE,
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(chartType).defaults,
      showTooltip: true,
      ...props,
      chartType,
    } as ChartProps,
    rows,
    size,
    CHART_DEFAULT_METRICS,
  );
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const token = (n: number) => `--chart-series-${n}`;
const group = (name: string) => seriesIdentity("group", name);
/** 표식이 차트 상자 안인가. */
const inside = (s: ChartScene, size: { width: number; height: number }) => {
  for (const m of s.marks) {
    if (m.kind !== "path" && m.kind !== "rect") continue;
    const b = m.kind === "path" ? m.bbox : m;
    expect(b.x).toBeGreaterThanOrEqual(-0.5);
    expect(b.y).toBeGreaterThanOrEqual(-0.5);
    expect(b.x + b.w).toBeLessThanOrEqual(size.width + 0.5);
    expect(b.y + b.h).toBeLessThanOrEqual(size.height + 0.5);
    expect(JSON.stringify(m)).not.toMatch(/NaN|Infinity|null/);
  }
};

describe("기본값을 적은 것은 적지 않은 것과 같다", () => {
  it.each([
    ["funnel", { gridStripes: false }],
    ["waffle", { cellShape: "square" }],
    ["bump", { rankOrder: "descending" }],
    ["slope", { betterWhen: "higher" }],
    ["sparkline", { betterWhen: "higher", trendColor: true }],
    ["radialColumn", { previousPattern: "solid" }],
    ["radialColumn", { previousPattern: "solid", shape: "dots" }],
  ] as [ChartType, Partial<ChartProps>][])("%s %o", (type, props) => {
    const family = getChartFamily("category")!;
    const base = {
      ...family.sampleProps(type as never),
      shape: props.shape,
      trendColor: props.trendColor,
    } as Partial<ChartProps>;
    const rows = family.sample(type as never);
    expect(scene(type, { ...base, ...props }, rows)).toEqual(
      scene(type, base, rows),
    );
  });
});

// ── funnel ─────────────────────────────────────────────────────────────────

const STAGES = [
  { stage: "Leads", n: 5000 },
  { stage: "Qualified", n: 3100 },
  { stage: "Proposal", n: 1900 },
  { stage: "Won", n: 1200 },
];
const funnel = (
  props: Partial<ChartProps>,
  rows: readonly ChartRow[] = STAGES,
  size = SIZE,
) =>
  scene(
    "funnel",
    {
      dimension: "stage",
      metric: "n",
      funnelOrientation: "horizontal",
      stageLabelPosition: "split",
      ...props,
    },
    rows,
    size,
  );
const flow = (s: ChartScene) =>
  paths(s).filter((m) => m.fillSeries !== undefined);

describe("funnel 단계의 모양", () => {
  const LOOKS = [
    { key: group("Leads"), colorToken: token(1), colorToken2: token(2) },
    { key: group("Qualified"), colorToken: token(3), pattern: "dots" },
  ] as ChartProps["seriesConfig"];

  it("단계의 색 · 이어지는 색 · 무늬 — 적지 않은 단계는 지금 칠", () => {
    const plain = flow(funnel({}));
    const drawn = flow(funnel({ seriesConfig: LOOKS }));
    expect(drawn.map((m) => m.fillSeries)).toEqual([0, 2, 0, 0]);
    expect(drawn.map((m) => m.fillPattern)).toEqual([
      undefined,
      "dots",
      undefined,
      undefined,
    ]);
    // 이어지는 색은 그 단계의 시작 쪽 → 끝 쪽.
    const ramp = drawn[0]!.fillGradient!;
    expect(ramp.stops.map((s) => s.series)).toEqual([0, 1]);
    expect(ramp.x1).toBeCloseTo(drawn[0]!.bbox.x, 1);
    // (조각 끝 = 단계 끝에서 틈의 반을 뺀 자리.)
    expect(ramp.x2).toBeCloseTo(drawn[0]!.bbox.x + drawn[0]!.bbox.w + 2, 1);
    expect(ramp.y1).toBe(ramp.y2);
    // 색을 정한 단계는 흐름을 따라 옅어지지 않는다.
    expect(drawn[1]).toMatchObject({ fillOpacity: 1 });
    expect(drawn[1]!.fillGradient).toBeUndefined();
    expect(drawn.slice(2)).toEqual(plain.slice(2));
    expect(drawn.map((m) => m.d)).toEqual(plain.map((m) => m.d));
  });

  it("세로 깔때기는 위에서 아래로 잇는다", () => {
    const m = flow(
      funnel({ seriesConfig: LOOKS, funnelOrientation: "vertical" }),
    )[0]!;
    expect(m.fillGradient!.x1).toBe(m.fillGradient!.x2);
    expect(m.fillGradient!.y1).toBeCloseTo(m.bbox.y, 1);
    expect(m.fillGradient!.y2).toBeCloseTo(m.bbox.y + m.bbox.h + 2, 1);
  });

  it("겹친 깔때기 — 후광은 그 단계의 단색, 무늬 · 이어지는 색은 가운데 몸통에만", () => {
    const drawn = flow(funnel({ seriesConfig: LOOKS, shape: "layered" }));
    const layers = [0, 1, 2].map((k) => drawn.slice(k * 4, k * 4 + 4));
    expect(layers.map((l) => l[1]!.fillSeries)).toEqual([2, 2, 2]);
    expect(layers.map((l) => l[1]!.fillPattern)).toEqual([
      undefined,
      undefined,
      "dots",
    ]);
    expect(layers.map((l) => l[0]!.fillGradient !== undefined)).toEqual([
      false,
      false,
      true,
    ]);
    const alpha = layers.map((l) => l[1]!.fillOpacity!);
    expect(alpha[0]).toBeLessThan(alpha[1]!);
    expect(alpha[1]).toBeLessThan(alpha[2]!);
    // 적지 않은 단계는 모든 층이 첫 계열 색.
    expect(layers.map((l) => l[2]!.fillSeries)).toEqual([0, 0, 0]);
  });

  it("강조 밖 단계는 옅고, 범례 · 툴팁 · 글자색은 그 단계의 색을 읽는다", () => {
    const s = funnel({
      seriesConfig: LOOKS,
      highlight: ["Leads"],
      showLegend: true,
      stageLabelPosition: "middle",
    });
    expect(flow(s)[1]!.fillOpacity).toBeCloseTo(0.35);
    expect(s.targets!.map((t) => t.entries[0]!.series)).toEqual([0, 2, 0, 0]);
    const plain = funnel({ stageLabelPosition: "middle" });
    const colored = funnel({
      stageLabelPosition: "middle",
      seriesConfig: STAGES.map((r) => ({
        key: group(r.stage),
        colorToken: token(4),
      })),
    });
    const ink = (x: ChartScene) =>
      x.marks.filter(
        (m): m is TextMark => m.kind === "text" && m.inkOn !== undefined,
      );
    expect(ink(colored)).toHaveLength(ink(plain).length);
    for (const t of ink(colored))
      expect(t).toMatchObject({ inkOn: 3, inkAlpha: 1 });
    // 무늬 사이는 바탕이 비친다 — 바탕 글자색.
    expect(
      ink(
        funnel({
          stageLabelPosition: "middle",
          seriesConfig: STAGES.map((r) => ({
            key: group(r.stage),
            pattern: "stripes",
          })),
        }),
      ),
    ).toHaveLength(0);
  });
});

describe("funnel gridStripes", () => {
  const stripes = (s: ChartScene) =>
    s.marks.filter((m): m is RectMark => m.kind === "rect");
  it("단계 칸 하나 걸러 — 그림 뒤, 가로는 열 · 세로는 줄", () => {
    const h = funnel({ gridStripes: true });
    const v = funnel({ gridStripes: true, funnelOrientation: "vertical" });
    for (const s of [h, v]) {
      expect(stripes(s)).toHaveLength(2);
      expect(s.marks.slice(0, 2)).toEqual(stripes(s));
      expect(stripes(s)[0]).toMatchObject({ fillPaint: "neutral" });
    }
    expect(stripes(h)[1]!.x).toBeCloseTo(flow(h)[2]!.bbox.x - 2, 1);
    expect(stripes(h)[0]!.h).toBe(stripes(h)[1]!.h);
    expect(stripes(v)[1]!.y).toBeCloseTo(flow(v)[2]!.bbox.y - 2, 1);
    expect(stripes(v)[0]!.h * 4).toBeCloseTo(stripes(h)[0]!.h, 0);
  });

  it("작은 상자 · 긴 이름 · 0 · 결측에서도 상자 안", () => {
    const rows = [
      { stage: "정비 요청을 접수한 전체 항공기", n: 40 },
      { stage: "부품 수급을 기다리는 항공기", n: 0 },
      { stage: "시험 비행을 마친 항공기", n: null },
      { stage: "복귀", n: -3 },
    ];
    const seriesConfig = rows.map((r) => ({
      key: group(r.stage),
      colorToken: token(2),
      colorToken2: token(4),
      pattern: "waves" as const,
    }));
    for (const shape of ["area", "layered"] as const)
      for (const funnelOrientation of ["horizontal", "vertical"] as const)
        inside(
          funnel(
            { shape, funnelOrientation, gridStripes: true, seriesConfig },
            rows,
            SMALL,
          ),
          SMALL,
        );
  });
});

// ── waffle ─────────────────────────────────────────────────────────────────

describe("waffle cellShape", () => {
  const rows = [
    { c: "A", v: 30 },
    { c: "B", v: 55 },
  ];
  it("둥근 칸 — 빈 칸도 둥글고 히트는 그린 칸 그대로", () => {
    const props = { dimension: "c", metric: "v", valueMax: 100 };
    const square = paths(scene("waffle", props, rows));
    const s = scene("waffle", { ...props, cellShape: "circle" }, rows);
    const cells = paths(s);
    expect(cells).toHaveLength(100);
    expect(cells.map((m) => m.bbox)).toEqual(square.map((m) => m.bbox));
    for (const m of cells) {
      expect(m.d.match(/A/g)).toHaveLength(2);
      expect(Number(m.d.split(" ")[4])).toBeCloseTo(m.bbox.w / 2, 1);
    }
    expect(cells.filter((m) => m.fillRole === "grid")).toHaveLength(15);
    expect(s.targets![0]!.path).toBe(
      cells
        .slice(0, 30)
        .map((m) => m.d)
        .join(""),
    );
  });
});

// ── bump ───────────────────────────────────────────────────────────────────

describe("bump rankOrder", () => {
  const rows = [
    { m: "Jan", n: "Fast", v: 2 },
    { m: "Jan", n: "Slow", v: 9 },
    { m: "Jan", n: "Mid", v: 5 },
    { m: "Feb", n: "Fast", v: 8 },
    { m: "Feb", n: "Slow", v: 3 },
  ];
  const props = {
    dataMode: "group",
    dimension: "m",
    metric: "v",
    color: "n",
  } as const;
  const list = (s: ChartScene, k: number) =>
    s.targets![k]!.entries.map((e) => `${e.text} ${e.label}`);
  it("작은 값이 1위 — 값이 없는 항목은 순위가 없다", () => {
    const s = scene("bump", { ...props, rankOrder: "ascending" }, rows);
    expect(list(s, 0)).toEqual(["#1 Fast", "#2 Mid", "#3 Slow"]);
    expect(list(s, 1)).toEqual(["#1 Slow", "#2 Fast"]);
    expect(list(scene("bump", props, rows), 0)[0]).toBe("#1 Slow");
  });
  it("순위 열을 적은 형태는 그대로", () => {
    const ranked = {
      dataMode: "ranked" as const,
      dimension: "m",
      rankField: "v",
      color: "n",
    };
    expect(scene("bump", { ...ranked, rankOrder: "ascending" }, rows)).toEqual(
      scene("bump", ranked, rows),
    );
  });
});

// ── slope ──────────────────────────────────────────────────────────────────

describe("slope 증감의 색", () => {
  const rows = [
    { plan: "Free", a: 26, b: 21 },
    { plan: "Starter", a: 13, b: 14 },
    { plan: "Team", a: 9, b: 8 },
    { plan: "Same", a: 4, b: 4 },
  ];
  const props = {
    dataMode: "pair",
    color: "plan",
    startField: "a",
    endField: "b",
  } as const;
  /** 항목 순서대로 끝 점의 칠 — 역할 이름 또는 팔레트 자리. */
  const paints = (s: ChartScene) =>
    s.targets!.map((t) => {
      const fills = paths(s)
        .filter((m) => m.brighten?.includes(t.id) && m.d.includes("A"))
        .map((m) => m.fillPaint ?? m.fillSeries);
      expect(fills[0]).toBe(fills[1]);
      expect(t.entries[1]!.paint ?? t.entries[1]!.series).toBe(fills[0]);
      return fills[0];
    });
  const lines = (s: ChartScene) =>
    s.marks.filter(
      (m): m is LineMark => m.kind === "line" && m.brighten !== undefined,
    );

  it("작은 값이 좋으면 내려간 항목이 accent, 나머지는 neutral — 저절로 강조하는 항목이 없다", () => {
    const s = scene("slope", { ...props, betterWhen: "lower" }, rows);
    expect(paints(s)).toEqual(["accent", "neutral", "accent", "neutral"]);
    expect(new Set(lines(s).map((m) => m.width)).size).toBe(1);
    // 정하지 않으면 오름 · 내림의 의미색 (저절로 강조하는 항목이 없다).
    expect(paints(scene("slope", props, rows))).toEqual([
      "negative",
      "positive",
      "negative",
      "neutral",
    ]);
  });

  it("부호의 색, 그 위에 항목의 색, 그 위에 강조", () => {
    const seriesConfig = [
      { key: chartSignIdentity("up"), colorToken: token(2) },
      { key: chartSignIdentity("down"), colorToken: token(5) },
    ];
    expect(paints(scene("slope", { ...props, seriesConfig }, rows))).toEqual([
      4,
      1,
      4,
      "neutral",
    ]);
    const item = [
      ...seriesConfig,
      { key: group("Team"), colorToken: token(3) },
      { key: group("Free"), colorToken: token(3) },
    ];
    // (표에 적은 항목이 앞 — Team · Free · Starter · Same.)
    const s = scene(
      "slope",
      { ...props, seriesConfig: item, highlight: ["Free"] },
      rows,
    );
    expect(s.targets!.map((t) => t.title)).toEqual([
      "Team",
      "Free",
      "Starter",
      "Same",
    ]);
    expect(paints(s)).toEqual([2, "accent", 1, "neutral"]);
  });
});

// ── sparkline ──────────────────────────────────────────────────────────────

describe("sparkline", () => {
  const rows = [4, 6, 3, 8].map((v, i) => ({ d: `d${i}`, v }));
  const props = { dimension: "d", metric: "v", trendColor: true } as const;
  const area = (s: ChartScene) =>
    paths(s).find((m) => m.fillGradient !== undefined)!;
  it("작은 값이 좋으면 오른 추세가 negative", () => {
    expect(area(scene("sparkline", props, rows)).fillPaint).toBe("positive");
    const s = scene("sparkline", { ...props, betterWhen: "lower" }, rows);
    expect(area(s).fillPaint).toBe("negative");
    expect(s.marks.find((m) => m.kind === "text")).toMatchObject({
      paint: "negative",
    });
  });
  it("추세 색이어도 가리킴 강조가 선을 찾는다", () => {
    const s = scene(
      "sparkline",
      { ...props, hoverStyle: "spotlight", betterWhen: "lower" },
      rows,
    );
    expect(s.hoverLines?.[0]!.mark).toMatchObject({ strokePaint: "negative" });
  });
  it("면을 고른 옅은 채움으로 — 막대는 한 색", () => {
    const stops = (shape: "area" | "bar") =>
      area(
        scene("sparkline", { ...props, shape, shapeGradient: false }, rows),
      ).fillGradient!.stops.map((s) => s.opacity);
    expect(stops("area")).toEqual([0.3, 0.3]);
    expect(stops("bar")).toEqual([1, 1]);
  });
});

// ── radial column ──────────────────────────────────────────────────────────

describe("radialColumn 의 무늬", () => {
  const HOURS = Array.from({ length: 24 }, (_, h) =>
    ["Solar", "Grid"].map((g) => ({
      h: `${h}`,
      g,
      kwh: h > 15 ? null : g === "Grid" ? 0.6 : h > 5 ? 1.5 : 0,
      last: h > 15 ? 1.2 : null,
    })),
  ).flat();
  const props = {
    dimension: "h",
    metric: "kwh",
    color: "g",
    previousField: "last",
    stackType: "stacked",
    seriesConfig: [
      { key: group("Solar"), colorToken: token(2) },
      { key: group("Grid"), colorToken: token(1), pattern: "stripes" },
    ],
    previousPattern: "stripes",
  } as Partial<ChartProps>;
  const bars = (s: ChartScene, series: number) =>
    paths(s).filter((m) => m.fillSeries === series);
  const ghosts = (s: ChartScene) =>
    paths(s).filter((m) => m.fillPaint === "neutral");

  it("막대 — 계열 무늬 · 비교 값 무늬 · 이어지는 색", () => {
    const s = scene("radialColumn", props, HOURS);
    expect(bars(s, 0).every((m) => m.fillPattern === "stripes")).toBe(true);
    expect(bars(s, 1).every((m) => m.fillPattern === undefined)).toBe(true);
    expect(ghosts(s)).toHaveLength(8);
    for (const m of ghosts(s))
      expect(m).toMatchObject({ fillPattern: "stripes", fillOpacity: 1 });
    // 이어지는 색은 막대의 안쪽 끝 → 바깥 끝.
    const ramp = bars(
      scene(
        "radialColumn",
        {
          dimension: "h",
          metric: "kwh",
          seriesConfig: [
            {
              key: seriesIdentity("group", ""),
              colorToken: token(1),
              colorToken2: token(4),
            },
          ],
        },
        [{ h: "a", kwh: 3 }],
      ),
      0,
    )[0]!;
    expect(ramp.fillGradient!.stops.map((x) => x.series)).toEqual([0, 3]);
    const { x1, x2, y1, y2 } = ramp.fillGradient!;
    expect(Math.hypot(x2 - x1, y2 - y1)).toBeGreaterThan(50);
  });

  it("점열 — 쌓인 점이 겹치지 않고, 무늬는 테를 두르고, 비교 값도 점이다", () => {
    const s = scene("radialColumn", { ...props, shape: "dots" }, HOURS);
    const grid = bars(s, 0);
    const solar = bars(s, 1);
    expect(grid).toHaveLength(16);
    expect(solar).toHaveLength(10);
    expect(grid[0]).toMatchObject({ fillPattern: "stripes", strokeSeries: 0 });
    expect(solar[0]!.strokeSeries).toBeUndefined();
    expect(ghosts(s)).toHaveLength(8);
    expect(ghosts(s)[0]!.d.match(/M /g)!.length).toBeGreaterThan(0);
    // 낮 칸 (6 시) — Solar 점들 다음 줄부터 Grid 점: 가운데 사이가 지름보다 멀다.
    const dots = [solar[0]!, grid[6]!].flatMap((m) =>
      m.d
        .split("M ")
        .slice(1)
        .map((d) => {
          const [left, y, , r] = d.split(" ").map(Number);
          return { x: left! + r!, y: y!, r: r! };
        }),
    );
    expect(dots.length).toBeGreaterThan(2);
    dots.forEach((a, i) =>
      dots
        .slice(i + 1)
        .forEach((b) =>
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r * 2),
        ),
    );
    inside(s, SIZE);
  });

  it("무늬를 적지 않은 점열은 지금 그림 — 쌓지 않고 작은 점", () => {
    const { seriesConfig: _looks, previousPattern: _ghost, ...bare } = props;
    const s = scene("radialColumn", { ...bare, shape: "dots" }, HOURS);
    const d = scene(
      "radialColumn",
      { ...bare, shape: "dots", stackType: "dodged" },
      HOURS,
    );
    expect(s).toEqual(d);
  });
});

// ── radial area 의 띠 ──────────────────────────────────────────────────────

describe("radialArea 레이어의 valueLow", () => {
  const rows = Array.from({ length: 12 }, (_, k) => ({
    m: `M${k + 1}`,
    v: 50 + k,
    lo: 40 + k,
    hi: 90 - k,
  }));
  const props = (patch: object = {}): Partial<ChartProps> => ({
    dimension: "m",
    metric: "v",
    layers: [
      {
        id: "band",
        type: "radialArea",
        value: "hi",
        valueLow: "lo",
        label: "Record",
        ...patch,
      },
    ] as never,
  });
  const band = (s: ChartScene) =>
    paths(s).filter((m) => m.fillRule === "evenodd");

  it("두 경계 사이만 — 바탕 선보다 먼저, 선은 없다", () => {
    const s = scene("radialArea", props(), rows);
    expect(band(s)).toHaveLength(1);
    const [mark] = band(s);
    expect(mark!.d.match(/Z/g)).toHaveLength(2);
    expect(mark!.strokeSeries).toBeUndefined();
    expect(mark!.fillOpacity).toBeLessThan(0.5);
    const base = s.marks.findIndex(
      (m) => m.kind === "path" && m.strokeSeries === 0,
    );
    expect(s.marks.indexOf(mark!)).toBeLessThan(base);
    expect(s.targets![0]!.entries[1]).toMatchObject({
      label: "Record",
      text: "40 – 90",
    });
  });

  it("한쪽이 빈 범주에서 끊는다 — 중심으로 모이지 않는다", () => {
    const gap = rows.map((r, k) => (k === 3 ? { ...r, lo: null } : r));
    const s = scene("radialArea", props(), gap);
    expect(band(s)[0]!.d.match(/Z/g)).toHaveLength(1);
    expect(s.targets![3]!.entries[1]!.text).toBe("–");
    inside(s, SIZE);
    // 끊긴 자리의 두 이웃을 잇지 않는다 — 시작은 끊긴 다음 범주.
    const whole = band(scene("radialArea", props(), rows))[0]!;
    expect(band(s)[0]!.d.length).toBeLessThan(whole.d.length * 1.1);
  });

  it("아래 값도 값 축 범위와 자기 띠의 범위에 든다", () => {
    const cold = rows.map((r) => ({ ...r, lo: -20 }));
    for (const radius of [undefined, [60, 100]]) {
      const s = scene("radialArea", props(radius ? { radius } : {}), cold);
      inside(s, SIZE);
      expect(band(s)[0]!.d).not.toMatch(/NaN/);
    }
    // 음수가 들면 범위가 [−m, m] — 바탕 선이 바깥으로 밀린다.
    const line = (r: ChartRow[]) =>
      paths(scene("radialArea", props(), r)).find((m) => m.strokeSeries === 0)!;
    expect(line(cold).bbox.w).toBeGreaterThan(line(rows).bbox.w);
  });

  it("모든 극좌표 바탕 · 선택 항목", () => {
    for (const type of ["radialColumn", "radialScatter"] as const) {
      const s = scene(type, props(), rows);
      expect(band(s)).toHaveLength(1);
      inside(scene(type, props(), rows, SMALL), SMALL);
    }
    const read = layerItems(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "radialArea",
        ...props(),
      } as ChartProps,
      rows,
      [JSON.stringify(["M1", ["layer", "band"]])],
      undefined,
    );
    expect(read.items).toEqual([{ m: "M1", hi: 90, lo: 40 }]);
  });
});

describe("bump · slope — 항목의 색과 두께", () => {
  const rows = ["A", "B"].flatMap((m, i) => [
    { m, n: "x", v: 1 + i * 2 },
    { m, n: "y", v: 2 },
  ]);
  const roles = { dimension: "m", metric: "v", color: "n", dataMode: "group" };
  const key = seriesIdentity("group", "y");
  it("bump — 항목마다 제 계열 색, 색을 정하면 그 색 (저절로 강조하지 않는다)", () => {
    const strokes = (props: Partial<ChartProps>) =>
      paths(scene("bump", { ...roles, ...props } as never, rows))
        .filter((m) => m.fillSeries === undefined)
        .map((m) => [m.strokePaint ?? m.strokeSeries, m.strokeWidth]);
    expect(strokes({})).toEqual([
      [0, 2],
      [1, 2],
    ]);
    expect(
      strokes({
        seriesConfig: [{ key, colorToken: "--chart-series-4", lineWidth: 5 }],
      }),
    ).toEqual([
      [3, 5],
      [0, 2],
    ]);
  });
  it("slope — 두께는 그 항목만, 가리킴의 굵기도 같다", () => {
    const s = scene(
      "slope",
      { ...roles, seriesConfig: [{ key, lineWidth: 6 }] } as never,
      rows,
    );
    expect(s.targets!.map((t) => t.strokeWidth)).toEqual([6, 2]);
  });
});
