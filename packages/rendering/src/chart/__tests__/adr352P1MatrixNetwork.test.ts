/** ADR-352 Phase 7-B — calendar · candlestick · sunburst · treemap · sankey 의 새 모양. */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  loadChartFamily,
  type ChartProps,
  type ChartRow,
  type ChartScene,
} from "../index";
import { binaryTiles, sliceTiles } from "../families/network/hierarchy";
import {
  chartLevelIdentity,
  chartPathIdentity,
  chartSignIdentity,
  seriesIdentity,
} from "../presentation";
import type { LineMark, PathMark, RectMark, TextMark } from "../types";

beforeAll(async () => {
  await loadChartFamily("matrix");
  await loadChartFamily("network");
});

const sceneOf = (
  props: Partial<ChartProps>,
  rows: ChartRow[],
  [width, height] = [640, 340],
) =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      showTooltip: true,
      showValueLabels: true,
      ...props,
    } as ChartProps,
    rows,
    { width, height },
    { ...CHART_DEFAULT_METRICS, seriesCount: 6 },
  );
const token = (n: number) => `--chart-series-${n + 1}`;
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const rects = (s: ChartScene) =>
  s.marks.filter((m): m is RectMark => m.kind === "rect");
const lines = (s: ChartScene) =>
  s.marks.filter((m): m is LineMark => m.kind === "line");
const texts = (s: ChartScene) =>
  s.marks.filter((m): m is TextMark => m.kind === "text");
/** 표식 · 글자가 상자 안에 든다 (글자는 자리만). */
const inside = (s: ChartScene, w: number, h: number) => {
  for (const m of s.marks) {
    const b =
      m.kind === "path"
        ? m.bbox
        : m.kind === "rect"
          ? m
          : m.kind === "text"
            ? { x: m.x, y: m.y, w: 0, h: 0 }
            : { x: m.x1, y: m.y1, w: m.x2 - m.x1, h: m.y2 - m.y1 };
    expect(b.x).toBeGreaterThanOrEqual(-0.5);
    expect(b.y).toBeGreaterThanOrEqual(-0.5);
    expect(b.x + b.w).toBeLessThanOrEqual(w + 0.5);
    expect(b.y + b.h).toBeLessThanOrEqual(h + 0.5);
  }
};

const days = (from: string, count: number, step = 1): ChartRow[] =>
  Array.from({ length: count }, (_, i) => ({
    d: new Date(Date.parse(`${from}T00:00:00Z`) + i * step * 86_400_000)
      .toISOString()
      .slice(0, 10),
    v: (i * 37) % 11,
  }));

describe("calendar", () => {
  const base: Partial<ChartProps> = {
    chartType: "calendar",
    dimension: "d",
    metric: "v",
  };
  const ends = { showLegend: true, legendLabels: ["Less", "More"] as const };
  const rows = days("2025-05-01", 180);
  const titles = (s: ChartScene) =>
    texts(s).filter((t) => /^Q[1-4]$/.test(t.text));
  /** 칸의 왼쪽 끝 (열) 목록. */
  const columns = (s: ChartScene) => [
    ...new Set((s.targets ?? []).map((t) => t.rect!.x)),
  ];

  it("기본값을 적어도 적지 않은 것과 같다", () => {
    for (const more of [{}, ends])
      expect(
        sceneOf(
          {
            ...base,
            ...more,
            quarterSplit: "none",
            weekdayLabels: "short",
            legendStyle: "steps",
          } as Partial<ChartProps>,
          rows,
        ),
      ).toEqual(sceneOf({ ...base, ...more } as Partial<ChartProps>, rows));
  });

  it("단계의 무늬 · 색을 칸과 범례가 같이 읽는다", () => {
    const s = sceneOf(
      {
        ...base,
        ...ends,
        seriesConfig: [
          { key: chartLevelIdentity(2), pattern: "stripes" },
          { key: chartLevelIdentity(4), colorToken: token(5) },
        ],
      } as Partial<ChartProps>,
      rows,
    );
    const striped = paths(s).filter((m) => m.fillPattern);
    const level = (k: number) =>
      (s.targets ?? []).filter((t) => t.entries[0].paint === `step-${k}`);
    expect(striped).toHaveLength(level(2).length);
    expect(striped.every((m) => m.fillPattern === "stripes")).toBe(true);
    const colored = paths(s).filter((m) => m.fillSeries === 5);
    expect(colored.length).toBeGreaterThan(0);
    expect(colored.every((m) => m.fillOpacity === 1 && !m.fillPaint)).toBe(
      true,
    );
    expect(level(4)).toHaveLength(0);
    expect(
      (s.targets ?? []).filter((t) => t.entries[0].series === 5),
    ).toHaveLength(colored.length);
    // 범례 다섯 칸 (무늬 칸은 바탕 하나 더).
    expect(rects(s)).toHaveLength(6);
    expect(rects(s).filter((m) => m.fillPattern)).toHaveLength(1);
    expect(rects(s).at(-1)).toMatchObject({ seriesIndex: 5 });
    expect(rects(s).at(-1)!.fillPaint).toBeUndefined();
  });

  it("항목 범례의 견본도 같은 무늬 · 색이다", () => {
    const s = sceneOf(
      {
        ...base,
        showLegend: true,
        seriesConfig: [
          {
            key: chartLevelIdentity(3),
            colorToken: token(1),
            pattern: "dots",
          },
        ],
      } as Partial<ChartProps>,
      rows,
    );
    const item = s.legend!.items.find((i) => i.focusKey === 3)!;
    expect(item.swatch).toMatchObject({ seriesIndex: 1, fillPattern: "dots" });
    expect(item.swatch.fillPaint).toBeUndefined();
  });

  it("빈 날에 모양을 적으면 범례가 없어도 그 칸을 그린다 (key 만이면 그대로)", () => {
    const zero = (more: object) =>
      sceneOf(
        {
          ...base,
          seriesConfig: [{ key: chartLevelIdentity(0), ...more }],
        } as Partial<ChartProps>,
        rows,
      );
    expect(zero({})).toEqual(sceneOf(base, rows));
    expect(paths(zero({ pattern: "dots" })).length).toBeGreaterThan(
      paths(sceneOf(base, rows)).length,
    );
  });

  it("분기 — 첫날이 든 주부터 새 분기이고 주를 쪼개지 않는다", () => {
    const plain = sceneOf(base, rows);
    const s = sceneOf({ ...base, quarterSplit: "gap" }, rows);
    expect(columns(s)).toHaveLength(columns(plain).length);
    expect(titles(s).map((t) => t.text)).toEqual(["Q2", "Q3", "Q4"]);
    // 2025-07-01 (화) 이 든 주 — 6 월 29 일 (일) 과 같은 열.
    const x = (id: string) =>
      s.targets!.find((t) => t.id === `day-${id}`)!.rect!.x;
    expect(x("2025-06-29")).toBe(x("2025-07-01"));
    expect(titles(s)[1].x).toBeCloseTo(x("2025-07-01"), 1);
    const cols = columns(s);
    const steps = cols.slice(1).map((c, i) => c - cols[i]);
    const wide = steps.filter((d) => d > Math.min(...steps) * 1.2);
    expect(wide).toHaveLength(2);
    expect(lines(s)).toHaveLength(0);
    inside(s, 640, 340);
  });

  it("분기 선 — 사이마다 하나, 점선은 끝이 옅다", () => {
    const solid = lines(sceneOf({ ...base, quarterSplit: "solid" }, rows));
    expect(solid).toHaveLength(2);
    expect(solid.every((l) => !l.dash && l.x1 === l.x2)).toBe(true);
    const dashed = lines(sceneOf({ ...base, quarterSplit: "dashed" }, rows));
    expect(dashed).toHaveLength(2);
    expect(dashed.every((l) => l.dash && l.fade)).toBe(true);
  });

  it("분기 하나면 제목만, 월 보기는 읽지 않는다", () => {
    const one = sceneOf(
      { ...base, quarterSplit: "solid" },
      days("2025-02-03", 40),
    );
    expect(titles(one).map((t) => t.text)).toEqual(["Q1"]);
    expect(lines(one)).toHaveLength(0);
    const month = { ...base, calendarView: "month" as const };
    expect(sceneOf({ ...month, quarterSplit: "solid" }, rows)).toEqual(
      sceneOf(month, rows),
    );
  });

  it("분기 제목이 겹치면 자료 첫머리의 짧은 조각 쪽을 뺀다", () =>
    expect(
      titles(
        sceneOf(
          { ...base, quarterSplit: "gap" },
          days("2024-06-20", 360),
          [320, 180],
        ),
      ).map((t) => t.text),
    ).toEqual(["Q3", "Q4", "Q1", "Q2"]));

  it("해를 넘기는 자료 — 한 줄이면 이어서, 여러 해면 해마다", () => {
    const rolling = sceneOf(
      { ...base, quarterSplit: "solid" },
      days("2024-11-10", 200),
    );
    expect(titles(rolling).map((t) => t.text)).toEqual(["Q4", "Q1", "Q2"]);
    const years = sceneOf(
      { ...base, quarterSplit: "solid" },
      days("2024-02-10", 60, 9),
    );
    expect(titles(years).map((t) => t.text)).toEqual([
      "Q1",
      "Q2",
      "Q3",
      "Q4",
      "Q1",
      "Q2",
      "Q3",
      "Q4",
    ]);
    expect(lines(years)).toHaveLength(6);
    for (const size of [
      [640, 340],
      [320, 180],
    ])
      inside(
        sceneOf(
          { ...base, ...ends, quarterSplit: "solid" } as Partial<ChartProps>,
          days("2025-01-01", 365),
          size,
        ),
        size[0],
        size[1],
      );
  });

  it("요일 글자 — 한 글자 · 없음, 빈 자리도 없앤다", () => {
    const left = (s: ChartScene) => Math.min(...columns(s));
    const plain = sceneOf(base, rows);
    const narrow = sceneOf({ ...base, weekdayLabels: "narrow" }, rows);
    const none = sceneOf({ ...base, weekdayLabels: "none" }, rows);
    const names = (s: ChartScene) =>
      texts(s)
        .filter((t) => t.anchor === "end")
        .map((t) => t.text);
    expect(names(plain)).toEqual(["Mon", "Wed", "Fri"]);
    expect(names(narrow)).toEqual(["M", "W", "F"]);
    expect(names(none)).toEqual([]);
    expect(left(narrow)).toBeLessThan(left(plain));
    expect(left(none)).toBeLessThan(left(narrow));
  });

  it("이어진 범례 — 단계 다섯을 잇는 띠 하나, 이름이 없으면 양 끝 값", () => {
    const s = sceneOf(
      {
        ...base,
        ...ends,
        legendStyle: "gradient",
        seriesConfig: [{ key: chartLevelIdentity(4), colorToken: token(5) }],
      } as Partial<ChartProps>,
      rows,
    );
    expect(rects(s)).toHaveLength(1);
    const stops = rects(s)[0].fillGradient!.stops;
    expect(stops.map((p) => p.paint ?? p.series)).toEqual([
      "step-0",
      "step-1",
      "step-2",
      "step-3",
      5,
    ]);
    const auto = sceneOf(
      { ...base, showLegend: true, legendStyle: "gradient" },
      rows,
    );
    expect(rects(auto)).toHaveLength(1);
    expect(auto.legend).toBeNull();
    expect(texts(auto).filter((t) => t.role === "legend")).toHaveLength(2);
  });
});

describe("candlestick", () => {
  const rows: ChartRow[] = [
    [10, 14, 8, 13],
    [13, 15, 9, 10],
    [10, 12, 7, 11],
    [11, 13, 6, 8],
    [8, 16, 7, 15],
  ].map(([o, h, l, c], i) => ({
    d: `2025-09-0${i + 1}`,
    o,
    h,
    l,
    c,
    v: 5 + i,
  }));
  const base: Partial<ChartProps> = {
    chartType: "candlestick",
    dimension: "d",
    metric: "c",
    openField: "o",
    highField: "h",
    lowField: "l",
    volumeField: "v",
  };
  const bodies = (s: ChartScene) =>
    paths(s).filter((m) => m.brighten && /Z/i.test(m.d));

  it("기본값을 적어도 적지 않은 것과 같다", () =>
    expect(sceneOf({ ...base, tickLabelAxis: "both" }, rows)).toEqual(
      sceneOf(base, rows),
    ));

  it("key 만 있는 항목은 적지 않은 것과 같다", () =>
    expect(
      sceneOf(
        { ...base, seriesConfig: [{ key: chartSignIdentity("up") }] },
        rows,
      ),
    ).toEqual(sceneOf(base, rows)));

  it("상승 · 하락의 색 — 몸통 · 심지 · 거래량 · 툴팁이 같은 색", () => {
    const s = sceneOf(
      {
        ...base,
        seriesConfig: [
          { key: chartSignIdentity("up"), colorToken: token(1) },
          { key: chartSignIdentity("down"), colorToken: token(4) },
        ],
      } as Partial<ChartProps>,
      rows,
    );
    const want = [1, 4, 1, 4, 1];
    expect(bodies(s).map((m) => m.fillSeries)).toEqual(want);
    expect(
      paths(s)
        .filter((m) => m.brighten && m.strokeSeries !== undefined)
        .map((m) => m.strokeSeries),
    ).toEqual(want);
    expect(rects(s).map((m) => m.seriesIndex)).toEqual(want);
    expect(rects(s).every((m) => m.fillPaint === undefined)).toBe(true);
    expect(
      s.targets!.map((t) => t.entries.find((e) => e.label === "Close")!.series),
    ).toEqual(want);
  });

  it("무늬 — 몸통에 같은 색 외곽선, 심지는 몸통을 지나지 않는다", () => {
    const s = sceneOf(
      {
        ...base,
        seriesConfig: [{ key: chartSignIdentity("up"), pattern: "stripes" }],
      } as Partial<ChartProps>,
      rows,
    );
    const up = bodies(s).filter((m) => m.fillPattern);
    expect(up).toHaveLength(3);
    expect(up[0]).toMatchObject({
      fillPattern: "stripes",
      fillPaint: "positive",
      strokePaint: "positive",
    });
    const wick = paths(s).find(
      (m) => m.brighten?.[0] === "candle-0" && !m.fillPaint,
    )!;
    expect(wick.d.match(/M/g)).toHaveLength(2);
    expect(rects(s).every((m) => !m.fillPattern)).toBe(true);
  });

  it("눈금 글자 — 숨긴 쪽은 여백도 없다", () => {
    const plain = sceneOf(base, rows);
    const x = sceneOf({ ...base, tickLabelAxis: "x" }, rows);
    const y = sceneOf({ ...base, tickLabelAxis: "y" }, rows);
    const ticks = (s: ChartScene, axis: string) =>
      s.axes.filter((a) => a.axis === axis).flatMap((a) => a.ticks);
    expect(ticks(x, "y")).toEqual([]);
    expect(ticks(x, "x").length).toBeGreaterThan(0);
    expect(ticks(y, "x")).toEqual([]);
    expect(ticks(y, "y").length).toBeGreaterThan(0);
    const last = (s: ChartScene) => s.targets!.at(-1)!.rect!;
    expect(last(x).x + last(x).w).toBeGreaterThan(
      last(plain).x + last(plain).w + 20,
    );
    expect(last(y).h).toBeGreaterThan(last(plain).h + 8);
  });

  it("봉 틈 — 칸의 % 이고 굵기 상한이 없다", () => {
    const s = sceneOf({ ...base, barPadding: 20 }, rows);
    const step = s.targets![0].rect!.w;
    expect(bodies(s)[0].bbox.w).toBeCloseTo(step * 0.8, 1);
    expect(bodies(sceneOf(base, rows))[0].bbox.w).toBeLessThanOrEqual(18);
  });
});

describe("sunburst · treemap", () => {
  const rows: ChartRow[] = [
    { a: "A", b: "x", v: 40 },
    { a: "A", b: "y", v: 20 },
    { a: "B", b: "x", v: 30 },
    { a: "B", b: "z", v: 10 },
  ];
  const base = (chartType: "sunburst" | "treemap"): Partial<ChartProps> => ({
    chartType,
    pathFields: ["a", "b"],
    metric: "v",
  });
  const config = [
    { key: chartPathIdentity(["A"]), colorToken: token(4), pattern: "dots" },
    { key: chartPathIdentity(["A", "y"]), colorToken: token(2) },
    { key: chartPathIdentity(["B", "x"]), pattern: "stripes" },
  ];

  it("부모의 색은 물려받고 무늬는 그 조각만", () => {
    const s = sceneOf(
      { ...base("sunburst"), seriesConfig: config } as Partial<ChartProps>,
      rows,
    );
    const at = (title: string) => {
      const t = s.targets!.find((x) => x.title === title)!;
      return paths(s).find((m) => m.brighten?.[0] === t.id)!;
    };
    expect(at("A")).toMatchObject({ fillSeries: 4, fillPattern: "dots" });
    expect(at("A › x").fillSeries).toBe(4);
    expect(at("A › x").fillPattern).toBeUndefined();
    expect(at("A › y").fillSeries).toBe(2);
    expect(at("B").fillSeries).toBe(1);
    expect(at("B › x")).toMatchObject({
      fillSeries: 1,
      fillPattern: "stripes",
    });
    // 무늬 위 이름은 칠 대비가 아니라 바탕 글자 색.
    expect(texts(s).find((t) => t.text === "A")!.inkOn).toBeUndefined();
    expect(texts(s).find((t) => t.text === "B")!.inkOn).toBe(1);
  });

  it("드릴다운 · 강조 · 이어지는 색과 같이", () => {
    const s = sceneOf(
      {
        ...base("treemap"),
        highlight: "x",
        drillDown: true,
        selectionMode: "single",
        drill: { path: ["A"], press: true },
        seriesConfig: [
          { key: chartPathIdentity(["A"]), colorToken: token(4) },
          { key: chartPathIdentity(["A", "y"]), colorToken2: token(2) },
        ],
      } as Partial<ChartProps>,
      rows,
    );
    const [x, y] = paths(s).filter((m) => m.brighten);
    expect([x.fillSeries, y.fillSeries]).toEqual([4, 4]);
    expect(y.fillGradient!.stops).toMatchObject([
      { series: 4, opacity: 0.35 },
      { series: 2, opacity: 0.35 },
    ]);
  });

  it("가지 범례의 견본은 그린 것과 같다 — treemap 은 묶음을 그리지 않아 색만", () => {
    const swatch = (type: "sunburst" | "treemap") =>
      sceneOf(
        {
          ...base(type),
          branchLegend: true,
          seriesConfig: config,
        } as Partial<ChartProps>,
        rows,
      ).legend!.items[0].swatch;
    expect(swatch("sunburst")).toMatchObject({
      seriesIndex: 4,
      fillPattern: "dots",
    });
    expect(swatch("treemap").seriesIndex).toBe(4);
    expect(swatch("treemap").fillPattern).toBeUndefined();
  });

  it("타일 — 반씩 · 한 줄 (넓이 합 = 상자, 입력 순서, 값 0 은 빈 칸)", () => {
    const box = { x: 0, y: 0, w: 100, h: 50 };
    const area = (b: { w: number; h: number }) => b.w * b.h;
    const slice = sliceTiles([3, 0, 1], box);
    expect(slice[0]).toEqual({ x: 0, y: 0, w: 75, h: 50 });
    expect(area(slice[1])).toBe(0);
    expect(slice[2]).toEqual({ x: 75, y: 0, w: 25, h: 50 });
    // 왼쪽 반 = 4, 오른쪽 반은 세로가 길어 위아래로.
    const half = binaryTiles([4, 0, 2, 2], { ...box, w: 80 });
    expect(half[0]).toEqual({ x: 0, y: 0, w: 40, h: 50 });
    expect(area(half[1])).toBe(0);
    expect(half[2]).toEqual({ x: 40, y: 0, w: 40, h: 25 });
    expect(half[3]).toEqual({ x: 40, y: 25, w: 40, h: 25 });
    for (const tile of [sliceTiles, binaryTiles])
      expect(tile([0, 0], box).map(area)).toEqual([0, 0]);
    const treemap = (tileLayout?: ChartProps["tileLayout"]) =>
      sceneOf({ ...base("treemap"), tileLayout }, rows);
    expect(treemap("squarify")).toEqual(treemap());
    expect(paths(treemap("slice")).filter((m) => m.brighten)).toHaveLength(4);
    inside(treemap("binary"), 640, 340);
  });
});

describe("sankey", () => {
  const rows: ChartRow[] = [
    { s: "Web", t: "Home", v: 30 },
    { s: "Ads", t: "Home", v: 20 },
    { s: "Home", t: "Paid", v: 15 },
    { s: "Home", t: "Left", v: 35 },
  ];
  const base: Partial<ChartProps> = {
    chartType: "sankey",
    sourceField: "s",
    targetField: "t",
    metric: "v",
  };
  const id = (name: string) => seriesIdentity("group", name);
  const flow = (s: ChartScene, title: string) => {
    const t = s.targets!.find((x) => x.title === title)!;
    return paths(s).find((m) => m.focus?.[0] === t.id)!;
  };
  const node = (s: ChartScene, name: string) => {
    const t = s.targets!.find((x) => x.title === name)!;
    return rects(s).find((m) => m.focus?.[0] === t.id)!;
  };

  it("기본값을 적어도 적지 않은 것과 같다", () =>
    expect(
      sceneOf(
        { ...base, linkColor: "gradient", nodeLabelAngle: "horizontal" },
        rows,
      ),
    ).toEqual(sceneOf(base, rows)));

  it("노드의 색은 막대와 흐름에, 무늬는 들어가는 흐름에만", () => {
    const s = sceneOf(
      {
        ...base,
        showLegend: true,
        seriesConfig: [
          { key: id("Web"), colorToken: token(5) },
          { key: id("Left"), colorToken: token(3), pattern: "stripes" },
        ],
      } as Partial<ChartProps>,
      rows,
    );
    expect(node(s, "Web").seriesIndex).toBe(5);
    expect(s.legend!.items[0].seriesIndex).toBe(5);
    expect(flow(s, "Web → Home").fillGradient!.stops[0].series).toBe(5);
    expect(node(s, "Left").fillPattern).toBeUndefined();
    const into = flow(s, "Home → Left");
    expect(into).toMatchObject({ fillPattern: "stripes", fillSeries: 3 });
    expect(into.fillGradient).toBeUndefined();
    expect(flow(s, "Home → Paid").fillPattern).toBeUndefined();
  });

  it("흐름의 색 — 출발 · 도착 · 한 색", () => {
    const color = (linkColor: ChartProps["linkColor"]) =>
      flow(sceneOf({ ...base, linkColor }, rows), "Ads → Home");
    expect(color("source")).toMatchObject({ fillSeries: 2 });
    expect(color("target")).toMatchObject({ fillSeries: 1 });
    expect(color("single")).toMatchObject({ fillPaint: "accent" });
    // 저절로 정한 강조 (가장 큰 끝 노드) 는 색을 정한 흐름의 불투명도를 바꾸지 않는다 — 적은 강조는 바꾼다.
    const hot = (highlight?: ChartProps["highlight"]) =>
      flow(
        sceneOf({ ...base, linkColor: "single", highlight }, rows),
        "Home → Left",
      ).fillOpacity;
    expect([hot(), hot("Left")]).toEqual([0.32, 0.55]);
    for (const m of [color("source"), color("target"), color("single")]) {
      expect(m.fillGradient).toBeUndefined();
      expect(m.fillOpacity).toBe(0.32);
    }
  });

  it("세로 이름표 — 막대를 따라 서고 막대 길이 안에 든다", () => {
    for (const nodeLabelPosition of ["inside", "outside"] as const) {
      const s = sceneOf(
        { ...base, nodeLabelAngle: "vertical", nodeLabelPosition },
        [...rows, { s: "아주 긴 이름을 가진 유입 경로", t: "Home", v: 12 }],
        [320, 180],
      );
      expect(texts(s).length).toBeGreaterThan(4);
      for (const t of texts(s)) {
        expect(Math.abs(t.angle!)).toBe(90);
        expect(t.anchor).toBe("middle");
      }
      expect(
        texts(s).some((t) => t.text.startsWith("아주 긴 이름을 가진")),
      ).toBe(false);
      inside(s, 320, 180);
    }
  });
});

describe("이름표 — 값 적기 · 조각 안 · 가격 축의 자리", () => {
  const rows = [
    { a: "A", b: "one", v: 600 },
    { a: "B", b: "two", v: 400 },
  ];
  const all = (chartType: ChartType, props: Partial<ChartProps>) =>
    computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType,
        pathFields: ["a", "b"],
        metric: "v",
        showValueLabels: true,
        ...props,
      } as ChartProps,
      rows,
      { width: 320, height: 320 },
      CHART_DEFAULT_METRICS,
    );
  const words = (s: ChartScene) =>
    s.marks.flatMap((m) => (m.kind === "text" ? [m.text] : []));
  it("treemap · sunburst — 비율 대신 값", () => {
    expect(words(all("treemap", {}))).toContain("60%");
    const amounts = words(all("treemap", { labelAmount: true }));
    expect(amounts).toContain("600");
    expect(amounts).not.toContain("60%");
    expect(words(all("sunburst", { labelAmount: true }))).toContain("one 600");
  });
  it("sunburst — 이름을 안에 적으면 원이 커지고 바깥 이름이 없다", () => {
    const reach = (s: ChartScene) =>
      Math.max(
        ...s.marks.flatMap((m) => (m.kind === "path" ? [m.bbox.h] : [])),
      );
    const inside = all("sunburst", { labelInside: true });
    expect(words(inside)).toContain("one");
    expect(words(inside).some((t) => t.includes("%"))).toBe(false);
    expect(reach(inside)).toBeGreaterThan(reach(all("sunburst", {})));
  });
  it("candlestick — 가격 축은 기본 오른쪽, 정하면 왼쪽", () => {
    const at = (yAxisPosition?: "start") =>
      computeChartScene(
        {
          ...CHART_DEFAULT_PROPS,
          chartType: "candlestick",
          dimension: "d",
          metric: "c",
          openField: "o",
          highField: "h",
          lowField: "l",
          yAxisPosition,
          gridLine: "dashed",
        } as ChartProps,
        [
          { d: "1", o: 10, h: 14, l: 8, c: 12 },
          { d: "2", o: 12, h: 13, l: 6, c: 7 },
        ],
        { width: 480, height: 320 },
        CHART_DEFAULT_METRICS,
      ).axes.find((a) => a.axis === "y")!;
    const right = at();
    const left = at("start");
    expect(right.ticks.every((t) => t.anchor === "start" && t.x > 400)).toBe(
      true,
    );
    expect(left.ticks.every((t) => t.anchor === "end" && t.x < 80)).toBe(true);
    expect(left.grid[0]!.x1).toBeGreaterThan(left.ticks[0]!.x);
  });
});
