/**
 * ADR-327 Phase 2-c — 선택 밖 neutral 칠 (breakdown §5 칠 규칙, 사용자 결정 3 = neutral).
 *
 * 불변식:
 * 1. 고른 부분 (`ChartTarget.parts` 의 key) 의 표식만 제 색, 나머지 칸은 neutral (`CHART_OTHERS_COLOR_INDEX`).
 * 2. 선 · 면 · radar 는 부분이 하나라도 골라졌으면 제 색, 아니면 neutral — 점은 부분마다.
 * 3. key 가 없는 칸 (집계 bucket · 기타) 은 선택이 있으면 neutral.
 * 4. 선택이 있으면 작성한 `highlight` 는 꺼진다.
 * 5. 선택이 비면 scene 그대로 (HC1). Canvas 는 `defaultSelectedKeys` 를 읽는다 (view 의 실행 값과 같은 그림).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { loadChartFamily } from "../families/registry";
import { CHART_OTHERS_COLOR_INDEX } from "../budget";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../types";

const SIZE = { width: 400, height: 300 };
const NEUTRAL = CHART_OTHERS_COLOR_INDEX;
const P = (patch: Partial<ChartProps>): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    showTooltip: true,
    selectionMode: "multiple",
    ...patch,
  }) as ChartProps;

const ROWS: ChartRow[] = [
  { category: "Mon", series: "a", value: 1 },
  { category: "Tue", series: "b", value: 2 },
  { category: "Mon", series: "b", value: 3 },
  { category: "Wed", series: "a", value: 4 },
  { category: "Tue", series: "a", value: 5 },
  { category: "Wed", series: "b", value: 6 },
  { category: "Thu", series: "a", value: 8 },
  { category: "Thu", series: "b", value: 9 },
];
const key = (category: string, series: string) =>
  JSON.stringify([category, series]);

const scene = (
  props: ChartProps,
  selectedKeys?: readonly string[],
  rows: readonly ChartRow[] = ROWS,
  metrics = CHART_DEFAULT_METRICS,
): ChartScene =>
  computeChartScene(
    props,
    rows,
    SIZE,
    metrics,
    selectedKeys ? { selectedKeys } : undefined,
  );

/** 점 path (원 subpath 들) 의 원 중심 · 칠. */
function dots(
  marks: readonly Mark[],
): { x: number; y: number; fill: number }[] {
  const out: { x: number; y: number; fill: number }[] = [];
  const circle =
    /M (-?[\d.]+) (-?[\d.]+) A [\d.]+ [\d.]+ 0 1 1 (-?[\d.]+) -?[\d.]+ A [^Z]*Z/g;
  for (const mark of marks) {
    if (mark.kind !== "path" || mark.fillSeries === undefined) continue;
    for (const m of mark.d.matchAll(circle))
      out.push({
        x: (Number(m[1]) + Number(m[3])) / 2,
        y: Number(m[2]),
        fill: mark.fillSeries,
      });
  }
  return out;
}
const near = (a: { x: number; y: number }, b: { x?: number; y?: number }) =>
  Math.abs(a.x - (b.x ?? NaN)) < 0.02 && Math.abs(a.y - (b.y ?? NaN)) < 0.02;

/** 모든 부분 — key · 시리즈 자리 · 모양. */
const partsOf = (s: ChartScene) =>
  (s.targets ?? []).flatMap((t) => t.parts ?? []);

// (범위 띠 · 끝 이름표의 그림은 켠 차트만 받는 묶음이다.)
beforeAll(async () => {
  await loadChartFamily("look");
});

describe("ADR-327 2-c — selection paints the rest neutral", () => {
  it("bar — only the chosen cells keep their colour (part rect → bar mark)", () => {
    const props = P({ chartType: "bar" });
    const chosen = [key("Mon", "a"), key("Wed", "b")];
    const s = scene(props, chosen);
    const rects = s.marks.filter(
      (m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect",
    );
    const parts = partsOf(s);
    expect(parts).toHaveLength(8);
    for (const part of parts) {
      const r = part.rect!;
      const mark = rects.find(
        (m) => m.x === r.x && m.y === r.y && m.w === r.w && m.h === r.h,
      );
      expect(mark, part.selectKey).toBeDefined();
      if (chosen.includes(part.selectKey))
        expect(mark!.seriesIndex, part.selectKey).not.toBe(NEUTRAL);
      else expect(mark!.seriesIndex, part.selectKey).toBe(NEUTRAL);
    }
  });

  it("bar by category · stacked — the chosen cell only", () => {
    for (const patch of [
      { colorBy: "category" as const },
      { stackType: "stacked" as const },
    ]) {
      const s = scene(P({ chartType: "bar", ...patch }), [key("Tue", "b")]);
      const colored = s.marks.filter(
        (m) => m.kind === "rect" && m.seriesIndex !== NEUTRAL,
      );
      expect(colored, JSON.stringify(patch)).toHaveLength(1);
    }
  });

  it("line — a series with a chosen part keeps its stroke; dots per part", () => {
    const props = P({ chartType: "line", showDots: true });
    const s = scene(props, [key("Tue", "a")]);
    const strokes = s.marks
      .filter((m) => m.kind === "path" && m.strokeSeries !== undefined)
      .map((m) => (m as { strokeSeries: number }).strokeSeries);
    expect(strokes).toHaveLength(2);
    expect(strokes.filter((c) => c === NEUTRAL)).toHaveLength(1);
    const points = dots(s.marks);
    expect(points).toHaveLength(8);
    for (const part of partsOf(s)) {
      const dot = points.find((p) => near(p, part));
      expect(dot, part.selectKey).toBeDefined();
      expect(dot!.fill === NEUTRAL, part.selectKey).toBe(
        part.selectKey !== key("Tue", "a"),
      );
    }
  });

  it("area — the same for the fill and the dots", () => {
    const s = scene(P({ chartType: "area", showDots: true }), [
      key("Thu", "b"),
    ]);
    const fills = s.marks
      .filter(
        (m) =>
          m.kind === "path" &&
          m.fillSeries !== undefined &&
          !/A [\d.]+ [\d.]+ 0 1 1/.test(m.d),
      )
      .map((m) => (m as { fillSeries: number }).fillSeries);
    expect(fills.filter((c) => c !== NEUTRAL)).toHaveLength(1);
    expect(dots(s.marks).filter((p) => p.fill !== NEUTRAL)).toHaveLength(1);
  });

  it("scatter — the chosen point only", () => {
    const rows: ChartRow[] = Array.from({ length: 12 }, (_, i) => ({
      id: `p${i}`,
      category: i,
      value: (i * 7) % 11,
    }));
    const props = P({ chartType: "scatter", idKey: "id", color: undefined });
    const s = scene(props, ["p3"], rows);
    const points = dots(s.marks);
    expect(points).toHaveLength(12);
    const colored = points.filter((p) => p.fill !== NEUTRAL);
    expect(colored).toHaveLength(1);
    const target = s.targets!.find((t) => t.selectKey === "p3")!;
    expect(near(colored[0]!, target)).toBe(true);
  });

  it("pie · stacked pie · radial — the chosen slice / ring piece only", () => {
    const single: ChartRow[] = ["A", "B", "C", "D"].map((c, i) => ({
      category: c,
      value: i + 1,
    }));
    const pie = scene(
      P({ chartType: "pie", color: undefined }),
      [JSON.stringify(["C"])],
      single,
    );
    expect(
      pie.marks
        .filter((m) => m.kind === "path" && m.fillSeries !== undefined)
        .filter((m) => (m as { fillSeries: number }).fillSeries !== NEUTRAL),
    ).toHaveLength(1);
    for (const patch of [
      { chartType: "pie" as const },
      { chartType: "pie" as const, stackType: "stacked" as const },
      { chartType: "radial" as const },
    ]) {
      const chartType = JSON.stringify(patch);
      const s = scene(P(patch), [key("Wed", "a")]);
      const colored = s.marks.filter(
        (m) =>
          m.kind === "path" &&
          m.fillSeries !== undefined &&
          m.fillSeries !== NEUTRAL &&
          m.fillRole === undefined,
      );
      expect(colored, chartType).toHaveLength(1);
    }
  });

  it("radar — stroke per series, dots per part", () => {
    const s = scene(P({ chartType: "radar", showDots: true }), [
      key("Mon", "b"),
    ]);
    const strokes = s.marks
      .filter((m) => m.kind === "path" && m.strokeSeries !== undefined)
      .map((m) => (m as { strokeSeries: number }).strokeSeries);
    expect(strokes.filter((c) => c !== NEUTRAL)).toHaveLength(1);
    expect(dots(s.marks).filter((p) => p.fill !== NEUTRAL)).toHaveLength(1);
  });

  it("key-less cells (aggregate buckets) are neutral while something is chosen", () => {
    const rows: ChartRow[] = [];
    for (let i = 0; i < 40; i++)
      for (const series of ["a", "b"])
        rows.push({
          category: `c${String(i).padStart(2, "0")}`,
          series,
          value: i + 1,
        });
    const tight = { ...CHART_DEFAULT_METRICS, minSlot: 40 };
    const props = P({ chartType: "bar", budgetOverflow: "aggregate" });
    const s = scene(props, [key("c00", "a")], rows, tight);
    expect(partsOf(s)).toHaveLength(0);
    expect(
      s.marks.filter((m) => m.kind === "rect" && m.seriesIndex !== NEUTRAL),
    ).toHaveLength(0);
  });

  it("a selection turns the authored highlight off", () => {
    const props = P({ chartType: "line", highlight: ["a"] });
    const strokes = (s: ChartScene) =>
      s.marks
        .filter((m) => m.kind === "path" && m.strokeSeries !== undefined)
        .map((m) => (m as { strokeSeries: number }).strokeSeries);
    // (강조만 — b 가 neutral.)
    expect(strokes(scene(props))[1]).toBe(NEUTRAL);
    // (b 의 부분을 고르면 b 가 제 색, a 는 고른 부분이 없어 neutral.)
    const chosen = strokes(scene(props, [key("Mon", "b")]));
    expect(chosen[0]).toBe(NEUTRAL);
    expect(chosen[1]).not.toBe(NEUTRAL);
  });

  it("an empty selection leaves the scene as it is (HC1)", () => {
    for (const chartType of ["bar", "line", "pie", "scatter"] as const) {
      const props = P({ chartType, showDots: true });
      expect(JSON.stringify(scene(props, [])), chartType).toBe(
        JSON.stringify(scene(props)),
      );
    }
  });

  it("selection off — the keys paint nothing", () => {
    const props = P({ chartType: "bar", selectionMode: undefined });
    expect(JSON.stringify(scene(props, [key("Mon", "a")]))).toBe(
      JSON.stringify(scene(props)),
    );
  });

  it("Canvas reads defaultSelectedKeys — the same picture as the run-time value", () => {
    for (const chartType of ["bar", "line", "pie"] as const) {
      const chosen = [key("Tue", "b")];
      const props = P({ chartType, showDots: true });
      expect(
        JSON.stringify(
          scene({ ...props, defaultSelectedKeys: chosen } as ChartProps),
        ),
        chartType,
      ).toBe(JSON.stringify(scene(props, chosen)));
    }
  });

  it("Canvas (Skia primitive) — the document's selection props reach the scene (allowlist)", () => {
    const draw = (props: Record<string, unknown>, rows: readonly ChartRow[]) =>
      (
        SKIA_PRIMITIVES.chart_scene!({
          props: {
            ...props,
            data: rows,
            _containerWidth: SIZE.width,
            _containerHeight: SIZE.height,
            _chartRule: {
              series: ["{color.a}", "{color.b}"],
              others: "{color.others}",
              axis: "{color.axis}",
              grid: "{color.grid}",
              metrics: { padding: 12, fontSize: 11 },
            },
          },
          size: { height: SIZE.height } as never,
          visual: undefined,
          paint: {
            backgroundColor: "{color.layer-1}",
            color: "{color.neutral}",
          } as never,
          style: undefined,
        }) as Array<Record<string, unknown>>
      ).filter((shape) => shape.type === "path" || shape.type === "box");
    const others = (shapes: Array<Record<string, unknown>>) =>
      shapes.filter((shape) => shape.fill === "{color.others}").length;
    // (Bar — group keys: 7 of 8 neutral.)
    const bar = draw(
      {
        chartType: "bar",
        dimension: "category",
        metric: "value",
        color: "series",
        selectionMode: "multiple",
        defaultSelectedKeys: [key("Mon", "a")],
      },
      ROWS,
    );
    expect(others(bar)).toBe(7);
    // (Scatter — row keys from the source (`dataKeys`, the resolver's): the chosen row only.)
    const rows: ChartRow[] = Array.from({ length: 6 }, (_, i) => ({
      x: i,
      value: i + 1,
    }));
    const scatter = draw(
      {
        chartType: "scatter",
        dimension: "x",
        metric: "value",
        color: "",
        selectionMode: "single",
        dataKeys: rows.map((_, i) => `k${i}`),
        defaultSelectedKeys: ["k2"],
      },
      rows,
    );
    expect(others(scatter)).toBe(1);
    expect(
      scatter.filter((shape) => String(shape.fill).startsWith("{color.a")),
    ).toHaveLength(1);
  });

  it("scatter sizeField · band outside dots — one chosen point, one own-colour circle (Codex stop review 2026-12-02)", () => {
    // (Sized scatter — the extras' dots path: the chosen row only, not its whole series.)
    const pts: ChartRow[] = [
      { x: 1, y: 2, size: 150 },
      { x: 2, y: 7, size: 15 },
      { x: 3, y: 5, size: 60 },
      { x: 4, y: 9, size: 30 },
    ];
    const sized = scene(
      P({
        chartType: "scatter",
        dimension: "x",
        metric: "y",
        color: "",
        sizeField: "size",
        dataKeys: ["k0", "k1", "k2", "k3"],
      }),
      ["k2"],
      pts,
    );
    const circles = (marks: readonly Mark[]) =>
      marks.flatMap((m) =>
        m.kind === "path" &&
        m.fillSeries !== undefined &&
        /A [\d.]+ [\d.]+ 0 1 1/.test(m.d)
          ? [{ fill: m.fillSeries, n: (m.d.match(/Z/g) ?? []).length }]
          : [],
      );
    const count = (marks: readonly Mark[]) => {
      let own = 0;
      let neutral = 0;
      for (const c of circles(marks))
        if (c.fill === NEUTRAL) neutral += c.n;
        else own += c.n;
      return { own, neutral };
    };
    expect(count(sized.marks)).toEqual({ own: 1, neutral: 3 });
    // (Band outside dots — A's Tue −5 and Thu 20 are outside: choosing Tue keeps Thu neutral.)
    const rows: ChartRow[] = ROWS.map((r) => ({
      ...r,
      value:
        r.series === "a" && r.category === "Tue"
          ? -5
          : r.series === "a" && r.category === "Thu"
            ? 20
            : r.value,
      lo: (r.value as number) - 1,
      hi: (r.value as number) + 1,
    }));
    const band = (selected?: readonly string[]) =>
      circles(
        scene(
          P({
            chartType: "line",
            lowerFields: ["lo"],
            upperFields: ["hi"],
            outside: true,
          }),
          selected,
          rows,
        ).marks,
      );
    // (Unselected: two own-colour outside dots in one path.)
    expect(band().filter((c) => c.fill === 0)).toEqual([{ fill: 0, n: 2 }]);
    const chosen = band([key("Tue", "a")]);
    expect(chosen.filter((c) => c.fill === 0)).toEqual([{ fill: 0, n: 1 }]);
  });

  it("overlapping dots of two series — the chosen dot is drawn over the neutral ones (Codex stop review 2026-12-02)", () => {
    // (Both series −5 on Tue: their outside dots sit on the same spot. a's is chosen; b's is drawn later by series.)
    const rows: ChartRow[] = ROWS.map((r) => ({
      ...r,
      value: r.category === "Tue" ? -5 : r.value,
      lo: (r.value as number) - 1,
      hi: (r.value as number) + 1,
    }));
    const circleFills = (marks: readonly Mark[]) =>
      marks.flatMap((m) =>
        m.kind === "path" &&
        m.fillSeries !== undefined &&
        /A [\d.]+ [\d.]+ 0 1 1/.test(m.d)
          ? [m.fillSeries]
          : [],
      );
    const outside = scene(
      P({
        chartType: "line",
        lowerFields: ["lo"],
        upperFields: ["hi"],
        outside: true,
      }),
      [key("Tue", "a")],
      rows,
    );
    const fills = circleFills(outside.marks);
    expect(fills.lastIndexOf(NEUTRAL)).toBeLessThan(fills.indexOf(0));
    // (Line dots · scatter · radar — every neutral dot path before every own one.)
    for (const patch of [
      { chartType: "line" as const, showDots: true },
      { chartType: "area" as const, showDots: true },
      { chartType: "radar" as const, showDots: true },
    ]) {
      const f = circleFills(scene(P(patch), [key("Tue", "a")], rows).marks);
      expect(f.lastIndexOf(NEUTRAL), patch.chartType).toBeLessThan(
        f.indexOf(0),
      );
    }
    const pts: ChartRow[] = [
      { x: 1, y: 2, s: "a" },
      { x: 2, y: 3, s: "a" },
      { x: 1, y: 2, s: "b" },
      { x: 3, y: 1, s: "b" },
    ];
    const f = circleFills(
      scene(
        P({
          chartType: "scatter",
          dimension: "x",
          metric: "y",
          color: "s",
          dataKeys: ["k0", "k1", "k2", "k3"],
        }),
        ["k0"],
        pts,
      ).marks,
    );
    expect(f.lastIndexOf(NEUTRAL)).toBeLessThan(f.indexOf(0));
  });
});
