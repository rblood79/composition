/**
 * ADR-327 Phase 2-d — 숨긴 범례 항목 (`hiddenSeries` · `defaultHiddenSeries`, breakdown §5 「숨김」).
 *
 * 불변식:
 * 1. 숨긴 시리즈 · 범주는 layout 전에 격자에서 빠진다 — 축 범위 · 비율이 남은 것에 맞는다 (oracle = 숨긴 행을 손으로 뺀
 *    입력의 scene).
 * 2. 범례는 숨김 전 항목 그대로 — 숨긴 항목은 `hidden` · neutral 띠 · neutral 글자, 범례 hover 색 번호는 원래 색.
 * 3. 남은 범주의 색은 숨김 전 색 (범주색 범례 — pie · 범주색 bar), 창 · 정렬을 지나도 — 창은 숨김 전 창 안 자리.
 *    숨긴 뒤 정렬은 보이는 값으로 다시. 숫자 x 축 (산점도) 은 숨긴 시리즈에만 있던 위치를 뺀다.
 * 4. 시리즈 둘인 radial 에서 하나를 숨겨도 시리즈 범례 · 시리즈 색 (범례 종류 = 숨김 전 시리즈 수).
 * 5. 모두 숨기면 「No data」 와 흐린 범례 (다시 보이게 할 자리).
 * 6. 맞는 항목이 없으면 scene 그대로 (HC1). Canvas 기본값 = DOM 실행 값 (같은 그림).
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { chartCategoryIdentity, seriesIdentity } from "../presentation";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import { resolveChartModel } from "../model";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../types";

const SIZE = { width: 400, height: 300 };
const P = (patch: Partial<ChartProps>): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    color: "series",
    showLegend: true,
    isAnimationActive: false,
    ...patch,
  }) as ChartProps;

const ROWS: ChartRow[] = [
  { category: "Mon", series: "a", value: 1 },
  { category: "Mon", series: "b", value: 3 },
  { category: "Tue", series: "a", value: 5 },
  { category: "Tue", series: "b", value: 2 },
];
const A = seriesIdentity("group", "a");
const B = seriesIdentity("group", "b");
const cat = chartCategoryIdentity;

const scene = (
  props: ChartProps,
  rows: readonly ChartRow[] = ROWS,
  hiddenSeries?: readonly string[],
  metrics = CHART_DEFAULT_METRICS,
): ChartScene =>
  computeChartScene(
    props,
    rows,
    SIZE,
    metrics,
    hiddenSeries ? { hiddenSeries } : undefined,
  );

const ticks = (s: ChartScene) =>
  s.axes.map((axis) => axis.ticks.map((t) => t.text));
/** 표시 영역과 더보기 목록에서 같은 색 번호를 유지한다. */
const colours = (s: ChartScene) =>
  new Map([
    ...(s.legend?.items ?? [])
      .filter((i) => !i.hidden)
      .map((i) => [i.label, i.seriesIndex] as const),
    ...(s.legend?.overflow?.entries ?? [])
      .filter((i) => !i.hidden)
      .map((i) => [i.label, i.colorIndex] as const),
  ]);
const legend = (s: ChartScene) =>
  s.legend?.items.map((item) => ({
    label: item.label,
    color: item.seriesIndex,
    hidden: item.hidden === true,
    swatch: item.swatch.fillPaint ?? item.swatch.seriesIndex,
    text: item.text.paint ?? "legend",
  }));
/** 막대 · 조각의 칠 번호 (gradient 막대는 `seriesIndex`, 조각 path 는 `fillSeries`). */
const paints = (marks: readonly Mark[]) =>
  marks.flatMap((m) =>
    m.kind === "rect"
      ? [m.seriesIndex]
      : m.kind === "path" && m.fillSeries !== undefined
        ? [m.fillSeries]
        : [],
  );

describe("ADR-327 2-d — hidden legend items", () => {
  it("1 · a hidden series leaves the grid — the value axis fits what is left (stacked · 100%)", () => {
    // 손계산: 누적 합 Mon 4 · Tue 7 → 축 0..7. b 를 숨기면 a 만 (1 · 5) → 축 0..5.
    const stacked = P({ chartType: "bar", stackType: "stacked" });
    const shown = scene(stacked);
    const hidden = scene({ ...stacked, defaultHiddenSeries: [B] });
    const onlyA = scene(
      stacked,
      ROWS.filter((r) => r.series === "a"),
    );
    expect(ticks(shown)[1]!.at(-1)).toBe("7");
    expect(ticks(hidden)[1]!.at(-1)).toBe("5");
    expect(ticks(hidden)).toEqual(ticks(onlyA));
    // 막대 자리는 a 만 그린 것과 같다 (칠 gradient 는 누적 막대의 것 그대로 — 누적 방식은 숨김 전 시리즈 수).
    const boxes = (s: ChartScene) =>
      s.marks.flatMap((m) =>
        m.kind === "rect" ? [[m.x, m.y, m.w, m.h, m.seriesIndex]] : [],
      );
    expect(boxes(hidden)).toEqual(boxes(onlyA));
    // 100% 누적: 숨긴 b 의 몫이 남지 않는다 — 시리즈 셋 중 c 를 숨기면 a + b 가 막대 높이 전체, 하나만 남아도 100%
    //   그대로 (누적 방식은 숨김 전 시리즈 수 — 축이 % 에서 원래 값으로 넘어가지 않는다).
    const three = [...ROWS, { category: "Mon", series: "c", value: 4 }];
    const expand = P({ chartType: "bar", stackType: "expand" });
    for (const hide of [
      [seriesIdentity("group", "c")],
      [B, seriesIdentity("group", "c")],
    ]) {
      const full = scene({ ...expand, defaultHiddenSeries: hide }, three);
      const bars = full.marks.filter((m) => m.kind === "rect");
      for (const ci of [0, 1]) {
        const column = bars.filter(
          (m) =>
            m.kind === "rect" &&
            Math.abs(m.x - bars[ci === 0 ? 0 : bars.length - 1]!.x) < 1,
        );
        const h = column.reduce(
          (sum, m) => sum + (m.kind === "rect" ? m.h : 0),
          0,
        );
        // 누적 칸 사이 틈 2px.
        expect(h, `${hide.length} hidden · column ${ci}`).toBeCloseTo(
          full.plot.h - 2 * (column.length - 1),
          0,
        );
      }
    }
  });

  it("2 · the legend keeps the hidden item — dimmed, with its own colour number", () => {
    const s = scene(P({ chartType: "bar", defaultHiddenSeries: [B] }));
    expect(legend(s)).toEqual([
      { label: "a", color: 0, hidden: false, swatch: 0, text: "legend" },
      {
        label: "b",
        color: 1,
        hidden: true,
        swatch: "neutral",
        text: "neutral",
      },
    ]);
    // 범례 상자 · 그림 영역은 숨김과 무관 (항목을 숨겨도 그림이 움직이지 않는다).
    expect(s.plot).toEqual(scene(P({ chartType: "bar" })).plot);
  });

  it("3 · category legends — a hidden category leaves; the rest keep their colours (pie · bar by category · window)", () => {
    const pie = scene(
      P({ chartType: "pie", defaultHiddenSeries: [cat("Mon")] }),
    );
    // 손계산: Mon 4 · Tue 7 → Mon 을 숨기면 Tue 조각 하나 (색 1 — 숨김 전 자리).
    expect(paints(pie.marks)).toEqual([1]);
    expect(legend(pie)!.map((e) => [e.label, e.hidden, e.swatch])).toEqual([
      ["Mon", true, "neutral"],
      ["Tue", false, 1],
    ]);
    const bar = scene(
      P({
        chartType: "bar",
        colorBy: "category",
        color: undefined,
        defaultHiddenSeries: [cat("Mon")],
      }),
    );
    // (막대 하나 — 배경 막대가 같은 색 번호로 그려질 수 있다.)
    expect(new Set(paints(bar.marks))).toEqual(new Set([1]));
    // 창 (범주가 넘쳐 창으로 자름) 을 지나도 원래 자리 — C0 을 숨기면 보이는 첫 막대는 C1 의 색.
    const many: ChartRow[] = Array.from({ length: 300 }, (_, i) => ({
      category: `C${i}`,
      value: i + 1,
    }));
    const windowProps = (hidden: readonly string[]) =>
      P({
        chartType: "bar",
        colorBy: "category",
        color: undefined,
        budgetOverflow: "window",
        showLegend: false,
        defaultHiddenSeries: hidden,
      });
    const win = (hidden: readonly string[], windowStart: number) =>
      computeChartScene(
        windowProps(hidden),
        many,
        SIZE,
        CHART_DEFAULT_METRICS,
        {
          windowStart,
        },
      );
    const palette = CHART_DEFAULT_METRICS.seriesCount;
    // 창 범주색은 창 안 자리다 (숨김 전). 창 시작 10 에서 창 밖 C290 을 숨겨도 그림이 같다 (Codex 종료 리뷰 재현 —
    //   숨김 전 격자의 전체 자리를 옮기면 첫 막대 C10 이 0 → 10 번 색).
    const before = paints(win([], 10).marks);
    expect(before.length).toBeLessThan(299);
    expect(paints(win([cat("C290")], 10).marks)).toEqual(before);
    // 창 안 C12 를 숨기면: 남은 막대는 숨김 전 자리 (C10 0 · C11 1 · C13 3 …). 새로 들어온 마지막 범주는 전체 범주
    //   (범례가 만드는 목록) 에서 고른 빈 자리 — 범례와 같은 색이어야 해서 창 안 빈 자리 (2) 가 아니다 (4차 재현, 3g).
    const n = before.length;
    const inside = paints(win([cat("C12")], 10).marks);
    const kept = [0, 1, ...Array.from({ length: n - 3 }, (_, i) => i + 3)];
    expect(inside.slice(0, n - 1)).toEqual(kept.map((slot) => slot % palette));
    expect(inside).toHaveLength(n);
  });

  it("3d · pie with 「Others」 — the kept slices keep the colours they had before the hide", () => {
    // 큰 값은 짝수 범주 — 기타로 묶을 때 남는 범주가 띄엄띄엄이다 (자리 0 · 1 · 2 … 이지 원래 index 0 · 2 · 4 가 아님).
    const rows: ChartRow[] = Array.from({ length: 200 }, (_, i) => ({
      category: `P${i}`,
      value: i % 2 === 0 ? 10000 - i : 1,
    }));
    const props = P({
      chartType: "pie",
      color: undefined,
      budgetOverflow: "others",
    });
    const before = colours(scene(props, rows));
    expect(before.has("Other")).toBe(true);
    const after = colours(
      scene({ ...props, defaultHiddenSeries: [cat("P2")] }, rows),
    );
    const shared = [...after.keys()].filter((label) => before.has(label));
    expect(shared.length).toBeGreaterThan(2);
    for (const label of shared)
      expect([label, after.get(label)]).toEqual([label, before.get(label)]);
  });

  it("3b · hiding a series re-sorts the categories by the visible values (Codex 종료 리뷰 재현)", () => {
    const rows: ChartRow[] = [
      { category: "X", series: "a", value: 1 },
      { category: "X", series: "b", value: 100 },
      { category: "Y", series: "a", value: 9 },
      { category: "Y", series: "b", value: 1 },
    ];
    const props = P({ chartType: "bar", sort: "descending" });
    const categories = (s: ChartScene) =>
      s.axes.flatMap((axis) =>
        axis.ticks.map((t) => t.text).filter((t) => t === "X" || t === "Y"),
      );
    expect(categories(scene(props, rows))).toEqual(["X", "Y"]);
    // b 를 숨기면 보이는 값 X 1 · Y 9 — 내림차순 Y, X (= a 만 입력한 scene).
    const hidden = scene({ ...props, defaultHiddenSeries: [B] }, rows);
    expect(categories(hidden)).toEqual(["Y", "X"]);
  });

  it("3c · scatter — a series hidden leaves its x positions; the x axis fits the rest (Codex 종료 리뷰 재현)", () => {
    const rows: ChartRow[] = [
      { category: 1, series: "a", value: 3 },
      { category: 2, series: "a", value: 4 },
      { category: 10000, series: "b", value: 5 },
    ] as unknown as ChartRow[];
    const props = P({ chartType: "scatter" });
    const onlyA = scene(
      props,
      rows.filter((r) => r.series === "a"),
    );
    const hidden = scene({ ...props, defaultHiddenSeries: [B] }, rows);
    expect(ticks(scene(props, rows))).not.toEqual(ticks(onlyA));
    expect(ticks(hidden)).toEqual(ticks(onlyA));
    const dots = (s: ChartScene) =>
      s.marks.flatMap((m) => (m.kind === "path" ? [m.d] : []));
    expect(dots(hidden)).toEqual(dots(onlyA));
  });

  it("3e · Codex 종료 리뷰 2차 재현 — 빈 값 행의 x 위치 · 동률 정렬 · 「기타」 가 풀리는 pie", () => {
    // 산점도: 숨긴 B 의 값 없는 행 (x 10000) 도 B 의 위치다 — 숨기면 축이 A 만 입력한 것과 같다.
    const points = [
      { category: 1, series: "a", value: 3 },
      { category: 2, series: "a", value: 4 },
      { category: 3, series: "b", value: 5 },
      { category: 10000, series: "b", value: null },
    ] as unknown as ChartRow[];
    const scatter = P({ chartType: "scatter" });
    expect(
      ticks(scene({ ...scatter, defaultHiddenSeries: [B] }, points)),
    ).toEqual(
      ticks(
        scene(
          scatter,
          points.filter((r) => r.series === "a"),
        ),
      ),
    );
    // 동률: a 의 X 1 · Y 1 (입력 순서 X, Y), b 의 Y 10 — b 를 숨기면 a 만 입력한 것과 같은 X, Y.
    const tie: ChartRow[] = [
      { category: "X", series: "a", value: 1 },
      { category: "Y", series: "a", value: 1 },
      { category: "Y", series: "b", value: 10 },
    ];
    const sorted = P({ chartType: "bar", sort: "descending" });
    const order = (sc: ChartScene) =>
      sc.axes.flatMap((axis) =>
        axis.ticks.map((t) => t.text).filter((t) => t === "X" || t === "Y"),
      );
    expect(order(scene({ ...sorted, defaultHiddenSeries: [B] }, tie))).toEqual(
      order(
        scene(
          sorted,
          tie.filter((r) => r.series === "a"),
        ),
      ),
    );
    // pie: 숨김 전 「기타」 로 묶였다가 P6 을 숨겨 묶음이 풀려도, 계속 보이던 조각과 범례의 색은 숨김 전 색이다.
    const slices: ChartRow[] = Array.from({ length: 105 }, (_, i) => ({
      category: `P${i}`,
      value: i + 1,
    }));
    const pie = P({ chartType: "pie", color: undefined });
    const before = colours(scene(pie, slices));
    const after = scene({ ...pie, defaultHiddenSeries: [cat("P6")] }, slices);
    expect([before.has("Other"), colours(after).has("Other")]).toEqual([
      true,
      false,
    ]);
    const shared = [...colours(after).keys()].filter((label) =>
      before.has(label),
    );
    expect(shared.length).toBeGreaterThan(2);
    for (const label of shared)
      expect([label, colours(after).get(label)]).toEqual([
        label,
        before.get(label),
      ]);
    // 조각 칠 = 범례 색 (그린 조각의 색 집합이 보이는 범례 색 집합과 같다).
    const palette = CHART_DEFAULT_METRICS.seriesCount;
    expect(new Set(paints(after.marks))).toEqual(
      new Set([...colours(after).values()].map((c) => c % palette)),
    );
  });

  it("3f · Codex 종료 리뷰 3차 재현 — 열 모드 산점도 · 시간 축 100% 누적 면 · 숨겨서 창이 사라지는 범주색", () => {
    // 열 모드 산점도: 시리즈 = 열. b 열에만 값이 있는 x 10000 은 b 를 숨기면 빠진다 (a 열만 둔 입력과 같은 축).
    const wide = [
      { x: 1, a: 3, b: null },
      { x: 2, a: 4, b: null },
      { x: 10000, a: null, b: 5 },
    ] as unknown as ChartRow[];
    const columns = P({
      chartType: "scatter",
      dataMode: "columns",
      dimension: "x",
      valueFields: ["a", "b"],
    } as Partial<ChartProps>);
    expect(scene(columns, wide).legend!.items.map((i) => i.label)).toEqual([
      "a",
      "b",
    ]);
    const hiddenWide = scene(
      { ...columns, defaultHiddenSeries: [seriesIdentity("field", "b")] },
      wide,
    );
    // 열 모드의 「a 만」 = 숨긴 열을 뺀 같은 행 (`valueFields: ["a"]`) — a 가 빈 행 (x 10000) 도 범주로 남는다.
    //   (Codex 3차의 「a 만 입력」 은 행을 걸러낸 입력이라 열 모드의 같은 그림이 아니다 — 4차 결측 구간과 충돌.)
    const onlyA = scene({ ...columns, valueFields: ["a"] } as ChartProps, wide);
    expect(ticks(hiddenWide)).toEqual(ticks(onlyA));
    const dotsOf = (sc: ChartScene) =>
      sc.marks.flatMap((m) => (m.kind === "path" ? [m.d] : []));
    expect(dotsOf(hiddenWide)).toEqual(dotsOf(onlyA));
    // 시간 축 100% 누적 면: b 만 있는 날짜를 숨겨 빼도 누적 방식 (expand) 이 그대로 — 값 축 0 … 100 %.
    const days: ChartRow[] = [
      { category: "2024-01-01", series: "a", value: 4 },
      { category: "2024-01-02", series: "a", value: 5 },
      { category: "2024-01-01", series: "b", value: 1 },
      { category: "2024-01-03", series: "b", value: 2 },
    ];
    const area = P({
      chartType: "area",
      stackType: "expand",
      dimensionScale: "time",
    } as Partial<ChartProps>);
    // (값 축 = 두 번째 축. 100% 누적은 0 … 100, 원래 값이면 a 의 4 · 5 로 0 … 5.)
    const valueTicks = (sc: ChartScene) => ticks(sc)[1];
    expect(valueTicks(scene(area, days))).toEqual([
      "0",
      "20",
      "40",
      "60",
      "80",
      "100",
    ]);
    const hiddenArea = scene({ ...area, defaultHiddenSeries: [B] }, days);
    // b 만 있던 날짜 (01-03) 는 빠지고 (시간 축 범위가 남은 점에), 누적 방식은 그대로.
    expect(ticks(hiddenArea)[0]).not.toEqual(ticks(scene(area, days))[0]);
    expect(valueTicks(hiddenArea)).toEqual([
      "0",
      "20",
      "40",
      "60",
      "80",
      "100",
    ]);
    // 범주색 막대: 44 개 중 창 (C1 부터) 에서 창 밖 C0 을 숨기면 창이 사라져도 같은 막대 43 개의 색은 그대로.
    const many: ChartRow[] = Array.from({ length: 44 }, (_, i) => ({
      category: `C${i}`,
      value: i + 1,
    }));
    const bars = P({
      chartType: "bar",
      colorBy: "category",
      color: undefined,
      budgetOverflow: "window",
      showLegend: false,
    });
    const win = computeChartScene(bars, many, SIZE, CHART_DEFAULT_METRICS, {
      windowStart: 1,
    });
    const after = computeChartScene(
      { ...bars, defaultHiddenSeries: [cat("C0")] },
      many,
      SIZE,
      CHART_DEFAULT_METRICS,
      { windowStart: 1 },
    );
    expect(paints(after.marks)).toEqual(paints(win.marks));
  });

  it("3g · Codex 종료 리뷰 4차 재현 — 숨겨도 남은 선의 결측 구간은 끊긴 채 · 창 안 막대와 범례가 같은 색", () => {
    const line = (mode: "rows" | "columns") =>
      P({
        chartType: "line",
        dimensionScale: "time",
        connectNulls: false,
        ...(mode === "columns"
          ? { dataMode: "columns", dimension: "day", valueFields: ["a", "b"] }
          : {}),
      } as Partial<ChartProps>);
    const dates = [
      "2024-01-01",
      "2024-01-02",
      "2024-01-03",
      "2024-01-04",
      "2024-01-05",
    ];
    const a = [2, 3, null, 7, 9];
    const paths = (sc: ChartScene) =>
      sc.marks.flatMap((m) => (m.kind === "path" ? [m.d] : []));
    // 열 모드: 숨긴 열을 뺀 같은 행과 같은 그림 (a 의 3 · 7 사이가 끊긴다).
    const wide = dates.map((day, i) => ({
      day,
      a: a[i],
      b: 4,
    })) as unknown as ChartRow[];
    const hiddenColumns = scene(
      {
        ...line("columns"),
        defaultHiddenSeries: [seriesIdentity("field", "b")],
      },
      wide,
    );
    expect(paths(hiddenColumns)).toEqual(
      paths(
        scene({ ...line("columns"), valueFields: ["a"] } as ChartProps, wide),
      ),
    );
    // 행 모드: a 의 빈 행 (01-03) 은 a 의 위치라 남는다 — b 를 숨긴 그림 = a 행만 둔 입력.
    const long: ChartRow[] = dates.flatMap((day, i) => [
      { category: day, series: "a", value: a[i] } as unknown as ChartRow,
      { category: day, series: "b", value: 4 },
    ]);
    expect(
      paths(scene({ ...line("rows"), defaultHiddenSeries: [B] }, long)),
    ).toEqual(
      paths(
        scene(
          line("rows"),
          long.filter((r) => r.series === "a"),
        ),
      ),
    );
    // 창 (C8 부터) 에서 C11 을 숨기면 새로 들어온 범주의 막대 색 = 범례 색 (전체 범례 · 창이 빈 자리를 따로 고르지 않는다).
    const many: ChartRow[] = Array.from({ length: 60 }, (_, i) => ({
      category: `C${i}`,
      value: i + 1,
    }));
    const bars = P({
      chartType: "bar",
      colorBy: "category",
      color: undefined,
      budgetOverflow: "window",
      defaultHiddenSeries: [cat("C11")],
    });
    const size = { width: 400, height: 600 };
    const view = { windowStart: 8 };
    const drawn = computeChartScene(
      bars,
      many,
      size,
      CHART_DEFAULT_METRICS,
      view,
    );
    const visible = resolveChartModel(many, bars, {
      size,
      metrics: CHART_DEFAULT_METRICS,
      ...view,
    }).visible.categories;
    const legendColour = colours(drawn);
    const palette = CHART_DEFAULT_METRICS.seriesCount;
    expect(visible.length).toBe(paints(drawn.marks).length);
    expect(paints(drawn.marks)).toEqual(
      visible.map((label) => (legendColour.get(label) ?? -1) % palette),
    );
  });

  it("3h · Codex 종료 리뷰 5차 재현 — 넓힌 창이 집계한 막대는 구성이 같으면 숨김 전 색", () => {
    const many: ChartRow[] = Array.from({ length: 160 }, (_, i) => ({
      category: `C${i}`,
      value: i + 1,
    }));
    const bars = P({
      chartType: "bar",
      colorBy: "category",
      color: undefined,
      budgetOverflow: "window",
      showLegend: false,
    });
    // 글자 11px 의 최소 칸 폭에서 창이 집계한다.
    const metrics = { ...CHART_DEFAULT_METRICS, fontSize: 11 };
    const view = {
      size: SIZE,
      metrics,
      windowStart: 0,
      windowEnd: 86,
    };
    const coloured = (hidden: readonly string[]) => {
      const props = { ...bars, defaultHiddenSeries: hidden };
      const labels = resolveChartModel(many, props, view).visible.categories;
      const drawn = paints(
        computeChartScene(props, many, SIZE, metrics, {
          windowStart: 0,
          windowEnd: 86,
        }).marks,
      );
      return new Map(labels.map((label, i) => [label, drawn[i]] as const));
    };
    const before = coloured([]);
    expect([...before.keys()].some((label) => label.includes("~"))).toBe(true);
    const after = coloured([cat("C0"), cat("C1")]);
    const same = [...after.keys()].filter((label) => before.has(label));
    expect(same.length).toBeGreaterThan(10);
    for (const label of same)
      expect([label, after.get(label)]).toEqual([label, before.get(label)]);
  });

  it("4 · a radial with two series hides one — still a series legend and series colours", () => {
    const s = scene(P({ chartType: "radial", defaultHiddenSeries: [B] }));
    expect(legend(s)!.map((e) => [e.label, e.hidden])).toEqual([
      ["a", false],
      ["b", true],
    ]);
    // 남은 시리즈 a 의 고리는 시리즈 색 0 (범주색 0 · 1 이 아니다).
    expect(new Set(paints(s.marks))).toEqual(new Set([0]));
  });

  it("5 · everything hidden — 「No data」 and the dimmed legend stay", () => {
    for (const [props, hidden] of [
      [P({ chartType: "bar" }), [A, B]],
      [P({ chartType: "pie" }), [cat("Mon"), cat("Tue")]],
    ] as const) {
      const s = scene({ ...props, defaultHiddenSeries: hidden });
      expect(s.empty).toBe(true);
      expect(
        s.marks.some((m) => m.kind === "text" && m.text === "No data"),
      ).toBe(true);
      expect(legend(s)!.every((e) => e.hidden)).toBe(true);
    }
  });

  it("6 · nothing matched → the same scene (HC1); Canvas default = DOM run value", () => {
    const base = P({ chartType: "line" });
    const plain = scene(base);
    expect(scene({ ...base, defaultHiddenSeries: [] })).toEqual(plain);
    expect(
      scene({ ...base, defaultHiddenSeries: [seriesIdentity("group", "z")] }),
    ).toEqual(plain);
    expect(scene(base, ROWS, [B])).toEqual(
      scene({ ...base, defaultHiddenSeries: [B] }),
    );
    // 실행 값이 기본값보다 앞선다 (빈 실행 값 = 모두 보임).
    expect(scene({ ...base, defaultHiddenSeries: [B] }, ROWS, [])).toEqual(
      plain,
    );
  });
  it("7 · Canvas (Skia primitive) — reads `defaultHiddenSeries`: no shapes for the hidden series, the legend dimmed, all hidden keeps it", () => {
    const draw = (hidden: readonly string[]) =>
      SKIA_PRIMITIVES.chart_scene!({
        props: {
          ...P({ chartType: "bar" }),
          defaultHiddenSeries: hidden,
          data: ROWS,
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
      } as never) as Array<Record<string, unknown>>;
    const fillOf = (shapes: Array<Record<string, unknown>>, text: string) =>
      shapes.find((shape) => shape.type === "text" && shape.text === text)
        ?.fill;
    // 숨긴 칠 = neutral 역할 토큰 (Skia `paintToken("neutral")`).
    const NEUTRAL_TOKEN = "{color.neutral-subdued}";
    const one = draw([B]);
    expect(one.some((shape) => shape.fill === "{color.b}")).toBe(false);
    expect(one.some((shape) => shape.fill === "{color.a}")).toBe(true);
    expect(fillOf(one, "b")).toBe(NEUTRAL_TOKEN);
    expect(fillOf(one, "a")).not.toBe(NEUTRAL_TOKEN);
    // 띠 (막대 gradient 가 아닌 rect 갈래) 도 neutral 역할 칠.
    const swatches = one.filter((shape) => shape.type === "rect");
    expect(swatches.map((shape) => shape.fill)).toEqual([
      "{color.a}",
      NEUTRAL_TOKEN,
    ]);
    const none = draw([A, B]);
    expect(fillOf(none, "No data")).toBeDefined();
    expect([fillOf(none, "a"), fillOf(none, "b")]).toEqual([
      NEUTRAL_TOKEN,
      NEUTRAL_TOKEN,
    ]);
  });
});
