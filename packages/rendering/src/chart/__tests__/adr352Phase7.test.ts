/** ADR-352 Phase 7 — 넘어온 네 쌍과 「일부만」 이던 예제의 그림. 기대값은 손으로 셈한 것이다. */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  chartFacetProps,
  computeChartScene,
  createChartInitialProps,
  loadChartFamily,
  pickChartFamilyProps,
  type ChartFamilyId,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type ChartType,
  type PathMark,
  type TextMark,
} from "../index";

beforeAll(async () => {
  for (const id of ["kpi", "category", "matrix", "layers", "look", "facets"])
    await loadChartFamily(id as ChartFamilyId);
});

const SIZE = { width: 640, height: 360 };
const draw = (
  chartType: ChartType,
  rows: readonly ChartRow[],
  own: Partial<ChartProps> = {},
  size = SIZE,
): ChartScene =>
  computeChartScene(
    { ...createChartInitialProps(chartType), data: undefined, ...own } as never,
    rows,
    size,
    CHART_DEFAULT_METRICS,
  );
const texts = (scene: ChartScene) =>
  scene.marks.filter((m): m is TextMark => m.kind === "text");
const said = (scene: ChartScene) => texts(scene).map((m) => m.text);

describe("넘어온 네 쌍", () => {
  it("meter — 값과 이름이 칸 위에 서고, 끄면 칸만", () => {
    const rows = [{ label: "가용 연료", value: 64 }];
    const on = draw("meter", rows);
    expect(said(on)).toEqual(["64", "가용 연료"]);
    const cells = on.marks.filter((m) => m.kind === "path") as PathMark[];
    for (const text of texts(on)) expect(text.y).toBeLessThan(cells[0]!.bbox.y);
    const off = draw("meter", rows, { showValueLabels: false });
    expect(said(off)).toEqual([]);
    // 낮은 상자는 글자를 버리고 칸을 지킨다.
    const low = draw("meter", rows, {}, { width: 320, height: 60 });
    expect(said(low)).toEqual([]);
    expect(low.marks.length).toBe(cells.length);
  });
  it("marimekko — 넓은 칸에만 열 안의 백분율", () => {
    const rows = [
      { category: "A", series: "x", value: 30 },
      { category: "A", series: "y", value: 70 },
      { category: "B", series: "x", value: 1 },
      { category: "B", series: "y", value: 1 },
    ];
    const inside = (scene: ChartScene) =>
      texts(scene)
        .filter((m) => m.inkOn !== undefined)
        .map((m) => m.text);
    expect(inside(draw("marimekko", rows))).toEqual(["30%", "70%"]);
    expect(inside(draw("marimekko", rows, { showValueLabels: false }))).toEqual(
      [],
    );
  });
  it("calendar — 범위 범례는 두 이름 사이 다섯 칸, 이름을 지우면 단계 범례", () => {
    const rows = Array.from({ length: 60 }, (_, i) => ({
      category: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      value: i % 9,
    }));
    const range = draw("calendar", rows);
    expect(range.legend).toBeNull();
    expect(said(range)).toEqual(expect.arrayContaining(["Less", "More"]));
    const at = (name: string) => texts(range).find((m) => m.text === name)!;
    const swatches = range.marks.filter(
      (m) => m.kind === "rect" && Math.abs(m.y + m.h / 2 - at("Less").y) < 0.1,
    );
    expect(swatches).toHaveLength(5);
    const steps = draw("calendar", rows, { legendLabels: undefined });
    expect(steps.legend?.items).toHaveLength(4);
  });
});

describe("「일부만」 이던 것", () => {
  it("가운데 합계 아래 둘째 줄 — 좁은 구멍은 첫 줄까지만", () => {
    const rows = ["A", "B"].map((category) => ({ category, value: 50 }));
    const own = {
      innerRadius: 60,
      arcWidth: "medium",
      showTotal: true,
      showValueLabels: false,
      centerLabel: "All lines",
      centerNote: "units sold",
    } as Partial<ChartProps>;
    const three = said(draw("pie", rows, own));
    expect(three).toEqual(["100", "All lines", "units sold"]);
    expect(
      said(draw("pie", rows, own, { width: 150, height: 130 })),
    ).not.toContain("units sold");
  });

  it("radial — 고리마다 자기 목표가 한 바퀴다", () => {
    const rows = [
      { category: "A", value: 30, target: 60 },
      { category: "B", value: 30, target: 120 },
    ];
    const sweepOf = (scene: ChartScene) =>
      (scene.targets ?? []).map((t) => t.arc && t.arc.a1 - t.arc.a0);
    const arcs = (own: Partial<ChartProps>) =>
      (
        draw("radial", rows, { showTooltip: true, ...own }).marks.filter(
          (m) => m.kind === "path" && m.fillSeries !== undefined,
        ) as PathMark[]
      ).map((m) => m.d);
    // 목표가 값의 두 배 · 네 배 — 반 바퀴와 반의반 바퀴: 같은 비율의 자료를 상한 60 으로 그린 것과 같다.
    const half = draw(
      "radial",
      [
        { category: "A", value: 30 },
        { category: "B", value: 15 },
      ],
      { valueMax: 60 },
    ).marks.filter((m) => m.kind === "path" && m.fillSeries !== undefined);
    expect(arcs({ goalField: "target", valueMax: 60 })).toEqual(
      (half as PathMark[]).map((m) => m.d),
    );
    expect(arcs({ goalField: "none", valueMax: 60 })).toEqual(
      arcs({ valueMax: 60 }),
    );
    expect(sweepOf(draw("radial", rows))).toBeDefined();
  });

  it("보조 축 레이어의 형식은 그 축과 그 값에만 듣는다", () => {
    const rows = [1, 2, 3].map((i) => ({
      category: `D${i}`,
      value: i * 1000,
      rate: i,
    }));
    const scene = draw("line", rows, {
      color: "",
      layers: [
        {
          id: "r",
          type: "line",
          value: "rate",
          axis: "secondary",
          format: "percent",
        },
      ] as ChartProps["layers"],
    });
    const second = scene.axes.find((a) => a.secondary)!;
    expect(second.ticks.every((t) => t.text.endsWith("%"))).toBe(true);
    const first = scene.axes.find((a) => a.axis === "y" && !a.secondary)!;
    expect(first.ticks.some((t) => t.text.includes("%"))).toBe(false);
    const entry = scene.targets![0]!.entries.find((e) => e.label === "rate")!;
    expect(entry.text).toBe("1%");
  });

  it("주말 음영은 하루가 최소 폭보다 좁으면 서지 않는다", () => {
    const rows = Array.from({ length: 60 }, (_, i) => ({
      category: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      value: 10 + (i % 7),
    }));
    const shades = (days: number, minDayWidth?: number) =>
      draw("line", rows.slice(0, days), {
        color: "",
        dimensionScale: "time",
        annotations: [
          { type: "weekends", ...(minDayWidth ? { minDayWidth } : {}) },
        ],
      } as Partial<ChartProps>).marks.length;
    const none = draw("line", rows, { color: "", dimensionScale: "time" }).marks
      .length;
    expect(shades(60)).toBeGreaterThan(none);
    expect(shades(60, 24)).toBe(none);
    expect(shades(14, 24)).toBeGreaterThan(none);
  });

  it("작은 차트 — 기간의 방향 색과 값의 부호 색", () => {
    const rows = [5, 3, 9, -2].map((value, i) => ({ category: `${i}`, value }));
    const paints = (scene: ChartScene) =>
      scene.marks.map((m) =>
        m.kind === "path"
          ? (m.fillPaint ?? m.strokePaint)
          : m.kind === "text"
            ? m.paint
            : null,
      );
    expect(
      new Set(
        paints(draw("sparkline", rows, { trendColor: true, showTotal: true })),
      ),
    ).toEqual(new Set(["negative"]));
    const bars = draw("sparkline", rows, {
      shape: "bar",
      signColors: true,
      showTotal: true,
    });
    expect(paints(bars)).toEqual([
      "positive",
      "positive",
      "positive",
      "negative",
      "negative",
    ]);
  });
});

describe("필드로 나눈 차트", () => {
  const rows = ["Base A", "Base B", "Base C"].flatMap((base, b) =>
    ["Jan", "Feb", "Mar"].map((category, i) => ({
      category,
      base,
      value: (b + 1) * 10 * (i + 1),
    })),
  );
  const own = {
    color: "",
    facetField: "base",
    showTooltip: true,
  } as Partial<ChartProps>;

  for (const type of ["line", "area", "bar"] as const)
    it(`${type} — 패널마다 제목 · 마지막 값, 같은 값 축, 원래 행 번호`, () => {
      const scene = draw(type, rows, own);
      expect(scene.empty).toBe(false);
      expect(said(scene)).toEqual(
        expect.arrayContaining([
          "Base A",
          "30",
          "Base B",
          "60",
          "Base C",
          "90",
        ]),
      );
      // 같은 값은 어느 패널에서나 같은 높이다 — A 의 Mar (30) 과 C 의 Jan (30).
      const at = (panel: number, id: string) =>
        scene.targets!.find((t) => t.id === `${panel}:${id}`)!;
      const y = scene.axes
        .filter((a) => a.axis === "y")
        .map((a) => a.ticks.map((t) => t.text).join());
      expect(new Set(y).size).toBe(1);
      expect(at(1, "band-0").rows).toEqual([3]);
      expect(at(2, "band-2").rows).toEqual([8]);
      expect(at(1, "band-0").title).toBe("Base B · Jan");
      if (type !== "bar") expect(at(0, "band-0").points).toHaveLength(3);
    });

  it("상자 밖으로 나가지 않는다 — 열 수를 적어도, 좁아도", () => {
    for (const [size, columns] of [
      [SIZE, undefined],
      [SIZE, 1],
      [{ width: 320, height: 180 }, undefined],
      [{ width: 1280, height: 720 }, 3],
    ] as const) {
      const scene = draw("area", rows, { ...own, facetColumns: columns }, size);
      for (const mark of scene.marks)
        if (mark.kind === "path") {
          expect(mark.bbox.x).toBeGreaterThanOrEqual(-1);
          expect(mark.bbox.x + mark.bbox.w).toBeLessThanOrEqual(size.width + 1);
          expect(mark.bbox.y + mark.bbox.h).toBeLessThanOrEqual(
            size.height + 1,
          );
        }
    }
  });

  it("구간 · 겹침 · 선택은 두 consumer 가 같이 받지 않는다", () => {
    const picked = chartFacetProps({
      chartType: "line",
      facetField: "base",
      brush: "zoom",
      layers: [],
      selectionMode: "single",
    });
    expect(picked).toEqual({ chartType: "line", facetField: "base" });
    expect(
      chartFacetProps({
        chartType: "pie",
        facetField: "base",
        brush: "zoom",
      }),
    ).toMatchObject({ brush: "zoom" });
  });
});

describe("같은 데이터로 참조와 대조해 고친 것", () => {
  const SPLIT = ["Phone", "Laptop"].flatMap((category) =>
    ["Photos", "Apps"].map((series) => ({ category, series, value: 30 })),
  );
  const half = {
    color: "series",
    stackType: "stacked",
    startAngle: -90,
    endAngle: 90,
    valueMax: 100,
    arcWidth: "medium",
  } as Partial<ChartProps>;

  it("radial 누적 — 값 글자는 저마다 자기 조각 가운데이고, 조각보다 길면 없다", () => {
    const own = { ...half, showValueLabels: true };
    const at = texts(draw("radial", SPLIT, own)).filter((m) => m.text === "30");
    expect(new Set(at.map((m) => `${m.x},${m.y}`)).size).toBe(4);
    const thin = SPLIT.map((row, i) => (i % 2 ? { ...row, value: 1 } : row));
    expect(said(draw("radial", thin, own))).not.toContain("1");
  });
  it("radial 반원 — 축을 켜면 고리마다 이름이 시작 아래에 서고, 끄면 없다", () => {
    const names = (showAxis: boolean) =>
      texts(draw("radial", SPLIT, { ...half, showAxis })).filter(
        (m) => m.angle === -90,
      );
    expect(names(false)).toEqual([]);
    const on = names(true);
    expect(on.map((m) => m.text)).toEqual(["Phone", "Laptop"]);
    const scene = draw("radial", SPLIT, { ...half, showAxis: true });
    const arcs = scene.marks.filter((m) => m.kind === "path") as PathMark[];
    const floor = Math.max(...arcs.map((m) => m.bbox.y + m.bbox.h / 2));
    for (const name of on) {
      expect(name.y).toBeGreaterThan(floor);
      expect(name.y).toBeLessThan(SIZE.height);
    }
  });
  it("radial 반원 — 설명을 적으면 세 줄이 반원 안에 있고, 적지 않은 저장본은 그전 자리다", () => {
    const own = { ...half, showTotal: true, showLegend: true };
    const center = (more: Partial<ChartProps>) => {
      const scene = draw("radial", SPLIT, { ...own, ...more });
      const arcs = scene.marks.filter((m) => m.kind === "path") as PathMark[];
      const floor = Math.max(...arcs.map((m) => m.bbox.y + m.bbox.h / 2));
      return { floor, all: texts(scene) };
    };
    const written = center({ centerLabel: "used", centerNote: "638 free" });
    for (const text of ["120", "used", "638 free"])
      expect(written.all.find((m) => m.text === text)!.y, text).toBeLessThan(
        written.floor,
      );
    const plain = center({ centerLabel: undefined });
    expect(plain.all.find((m) => m.text === "120")!.y).toBeGreaterThan(
      plain.floor - 12,
    );
  });
  it("radial — 모서리 0 은 각진 끝이다", () => {
    const rows = [{ category: "A", value: 40 }];
    const d = (own: Partial<ChartProps>) =>
      (
        draw("radial", rows, own).marks.filter(
          (m) => m.kind === "path",
        ) as PathMark[]
      )
        .map((m) => m.d)
        .join();
    expect(d({ cornerRadius: 0 })).not.toBe(d({}));
    expect(d({ cornerRadius: 0 }).match(/A/g)!.length).toBeLessThan(
      d({}).match(/A/g)!.length,
    );
  });
  it("radialArea — 가운데 합계를 켜면 면이 글자 자리를 비우고, 끄면 path 가 그대로다", async () => {
    const rows = ["a", "b", "c", "d"].map((category, i) => ({
      category,
      value: 10 + i,
    }));
    const fills = (own: Partial<ChartProps>) =>
      draw("radialArea", rows, { color: undefined, ...own }).marks.filter(
        (m): m is PathMark => m.kind === "path" && m.fillSeries !== undefined,
      );
    const [open] = fills({ showTotal: true });
    expect(open).toMatchObject({ fillRule: "evenodd" });
    expect(open!.strokeSeries).toBeUndefined();
    const [shut] = fills({
      showTotal: false,
      centerLabel: undefined,
    });
    expect(shut!.fillRule).toBeUndefined();
    expect(shut!.strokeSeries).toBeDefined();
  });
  it("histogram — 묶음 둘은 범례가 막대와 윤곽선의 이름을 말하고, 묶음이 없으면 범례가 없다", async () => {
    await loadChartFamily("distribution" as ChartFamilyId);
    const rows = Array.from({ length: 40 }, (_, i) => ({
      ms: 100 + i * 5,
      week: i % 2 ? "After" : "Before",
    }));
    const own = {
      metric: "ms",
      showLegend: true,
      threshold: undefined,
    } as Partial<ChartProps>;
    const two = draw("histogram", rows, { ...own, color: "week" });
    expect(two.legend!.items.map((item) => item.label)).toEqual([
      "Before",
      "After",
    ]);
    expect(draw("histogram", rows, { ...own, color: undefined }).legend).toBe(
      null,
    );
    // 개수 축은 값의 형식을 따르지 않는다.
    const money = draw("histogram", rows, {
      ...own,
      color: undefined,
      valueFormat: "currency",
      valueCurrency: "USD",
    });
    const count = money.axes.find((axis) => axis.axis === "y")!;
    expect(count.ticks.every((t) => /^\d+$/.test(t.text))).toBe(true);
  });
  it("calendar — 범위 범례가 있으면 0 인 날도 첫 칸의 칠로 보인다", () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({
      category: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      value: i % 3,
    }));
    const blanks = (own: Partial<ChartProps>) =>
      draw("calendar", rows, own).marks.filter(
        (m) => m.kind === "path" && m.fillPaint === "step-0",
      ).length;
    expect(blanks({})).toBeGreaterThanOrEqual(10);
    expect(blanks({ legendLabels: undefined })).toBe(0);
  });
  it("scatter — 고리를 끄면 점마다 원 하나", () => {
    const rows = [1, 2, 3].map((x) => ({ category: x, value: x }));
    const own = {
      dimensionScale: undefined,
      color: undefined,
    } as Partial<ChartProps>;
    const circles = (more: Partial<ChartProps>) =>
      computeChartScene(
        {
          ...createChartInitialProps("scatter"),
          data: undefined,
          ...own,
          ...more,
        } as never,
        rows,
        SIZE,
        { ...CHART_DEFAULT_METRICS, pointRing: 2 },
      )
        .marks.filter((m): m is PathMark => m.kind === "path")
        .map((m) => m.d.match(/M/g)!.length)
        .reduce((a, b) => a + b, 0);
    expect(circles({})).toBe(9);
    expect(circles({ dotRing: false })).toBe(3);
  });
  it("forecast — 음영을 끄면 점선만 남는다 (이름은 적었을 때만)", () => {
    const rows = ["a", "b", "c", "d"].map((category, i) => ({
      category,
      value: 10 + i,
      series: "s",
    }));
    const scene = (shade?: false, label?: string) =>
      draw("line", rows, {
        annotations: [
          {
            type: "forecast",
            x: "c",
            ...(shade === false ? { shade } : {}),
            label,
          },
        ],
      } as Partial<ChartProps>);
    const shades = (s: ChartScene) =>
      s.marks.filter((m) => m.kind === "rect" && m.fillPaint === "neutral");
    const dashed = (s: ChartScene) =>
      s.marks.filter((m) => m.kind === "path" && m.dash?.length).length;
    expect(shades(scene())).toHaveLength(1);
    expect(said(scene())).toContain("Forecast");
    const quiet = scene(false);
    expect(shades(quiet)).toHaveLength(0);
    expect(said(quiet)).not.toContain("Forecast");
    expect(dashed(quiet)).toBe(dashed(scene()));
    expect(dashed(quiet)).toBeGreaterThan(0);
    expect(said(scene(false, "Provisional"))).toContain("Provisional");
  });
  it("funnel — Center 는 단계마다 값 · 전환율 · 이름이 한 줄기다", () => {
    const rows = [100, 60, 20].map((value, i) => ({
      category: `S${i}`,
      value,
    }));
    for (const funnelOrientation of ["horizontal", "vertical"] as const) {
      const all = texts(
        draw("funnel", rows, {
          stageLabelPosition: "center",
          rateBase: "first",
          funnelOrientation,
        }),
      );
      const of = (text: string) => all.find((m) => m.text === text)!;
      expect(of("60").x).toBeCloseTo(of("S1").x, 1);
      expect(of("60%").x).toBeCloseTo(of("S1").x, 1);
      expect(of("60").y).toBeLessThan(of("60%").y);
      expect(of("60%").y).toBeLessThan(of("S1").y);
    }
  });
});

describe("판독에서 나온 것", () => {
  const bars = (scene: ChartScene, panel: number) =>
    (scene.targets ?? [])
      .filter((t) => t.id.startsWith(`${panel}:`))
      .flatMap((t) => t.entries.map((e) => [e.label, e.text] as const));
  const facet = (rows: ChartRow[], own: Partial<ChartProps> = {}) =>
    draw("bar", rows, {
      facetField: "base",
      facetColumns: 2,
      showTooltip: true,
      ...own,
    });
  const axisTexts = (scene: ChartScene) =>
    scene.axes
      .filter((axis) => axis.axis === "y")
      .map((axis) => axis.ticks.map((t) => t.text).join());

  it("나눈 차트 — 한 패널에 없는 계열이 있어도 색은 범례와 같다", () => {
    const rows = [
      { base: "P", category: "a", series: "X", value: 1 },
      { base: "P", category: "a", series: "Y", value: 2 },
      { base: "Q", category: "a", series: "Y", value: 3 },
    ];
    const scene = facet(rows);
    const legend = new Map(
      scene.legend!.items.map((item) => [item.label, item.seriesIndex]),
    );
    expect(bars(scene, 1)).toEqual([["Y", "3"]]);
    const drawn = scene.marks.flatMap((m) =>
      m.kind === "rect" && m.fillGradient ? [m.seriesIndex] : [],
    );
    expect(drawn.at(-1)).toBe(legend.get("Y"));
    expect(new Set(drawn).size).toBe(2);
    // 범주색도 같다.
    const own = facet(
      [
        { base: "P", category: "a", value: 1 },
        { base: "P", category: "b", value: 2 },
        { base: "Q", category: "b", value: 3 },
      ],
      { color: "", colorBy: "category" },
    );
    const of = new Map(
      own.legend!.items.map((item) => [item.label, item.seriesIndex]),
    );
    const fills = own.marks.flatMap((m) =>
      m.kind === "rect" && m.fillGradient ? [m.seriesIndex] : [],
    );
    expect(fills.at(-1)).toBe(of.get("b"));
  });
  it("나눈 차트 — 작성한 끝 · 누적의 음수 · 100 % 누적에서도 모든 패널의 값 축이 같다", () => {
    const two = (p: number[], q: number[]) =>
      [p, q].flatMap((list, k) =>
        list.map((value, i) => ({
          base: "PQ"[k]!,
          category: "a",
          series: `s${i}`,
          value,
        })),
      );
    for (const [rows, own] of [
      [two([10, 20], [20, 40]), { valueMax: 30 }],
      [two([10, 20], [20, 40]), { valueMin: 15 }],
      [two([-30, 5], [100, 50]), { stackType: "stacked" }],
      [two([-30, 5], [100, 50]), { stackType: "expand" }],
    ] as const) {
      const [a, b] = axisTexts(facet([...rows], own as Partial<ChartProps>));
      expect(a, JSON.stringify(own)).toBe(b);
      expect(a!.length).toBeGreaterThan(0);
    }
  });
  it("나눈 차트 — 패널에 다 들어가지 않는 범주는 묶는다 (잘라 내지 않는다)", () => {
    const rows = ["P", "Q"].flatMap((base) =>
      Array.from({ length: 60 }, (_, i) => ({
        base,
        category: `c${i}`,
        value: 1,
      })),
    );
    for (const own of [{}, { stackType: "stacked" }] as Partial<ChartProps>[]) {
      const scene = facet(rows, { ...own, color: "" });
      for (const panel of [0, 1]) {
        const values = bars(scene, panel).map(([, text]) => parseFloat(text));
        expect(values.reduce((a, b) => a + b, 0)).toBe(60);
        expect(values.length).toBeLessThan(60);
      }
      const titles = (scene.targets ?? []).map((t) => t.title);
      expect(titles.some((title) => title.includes("c59"))).toBe(true);
    }
    // 선은 묶지 않고 극값을 고른다 — 끝 범주까지 있다.
    const line = draw("line", rows, {
      facetField: "base",
      facetColumns: 8,
      showTooltip: true,
      color: "",
    });
    expect(line.empty).toBe(false);
  });
  it("나눈 차트가 받지 않는 설정은 두 consumer 가 같은 함수로 뺀다 — 데이터 파일은 나누지 않는다", () => {
    const own = {
      chartType: "bar",
      facetField: "base",
      brush: "zoom",
      selectionMode: "single",
      legendToggle: true,
      layers: [],
      valueMax: 5,
    };
    expect(chartFacetProps(own)).toEqual({
      chartType: "bar",
      facetField: "base",
      valueMax: 5,
    });
    expect(chartFacetProps({ ...own, dataAsset: "x" }).facetField).toBe(
      undefined,
    );
    const pie = { ...own, chartType: "pie" };
    expect(chartFacetProps(pie)).toBe(pie);
  });
  it("radial 목표 — 넘긴 조각도 합계에 들고, 목표는 적었을 때만 읽는다", () => {
    const rows = [
      { category: "A", series: "x", value: 80, target: 60, goal: 60 },
      { category: "A", series: "y", value: 40, target: 60, goal: 60 },
    ];
    const own = {
      stackType: "stacked",
      showTotal: true,
      arcWidth: "medium",
    } as Partial<ChartProps>;
    expect(
      said(draw("radial", rows, { ...own, goalField: "target" })),
    ).toContain("120");
    const arcs = (list: ChartRow[]) =>
      JSON.stringify(draw("radial", list, own).marks);
    expect(arcs(rows)).toBe(arcs(rows.map(({ goal: _goal, ...row }) => row)));
  });
  it("radial 목표 — 범례 막대와 반원 눈금도 고리마다의 목표를 따른다", () => {
    const rows = [
      { category: "A", value: 30, target: 60 },
      { category: "B", value: 30, target: 120 },
    ];
    const scene = draw("radial", rows, {
      goalField: "target",
      color: "",
      startAngle: -90,
      endAngle: 90,
      showLegend: true,
      legendBar: true,
      legendValues: "share",
    });
    expect(scene.legend!.items.map((item) => item.value?.text)).toEqual([
      "50%",
      "25%",
    ]);
    expect(said(scene)).toEqual(expect.arrayContaining(["0%", "50%", "100%"]));
  });
  it("radial 목표 — 100 % 누적은 목표를 읽지 않는다", () => {
    const rows = [
      { category: "A", series: "p", value: 30, target: 60 },
      { category: "A", series: "q", value: 10, target: 60 },
      { category: "B", series: "p", value: 30, target: 120 },
      { category: "B", series: "q", value: 30, target: 120 },
    ];
    const marks = (own: Partial<ChartProps>) =>
      draw("radial", rows, {
        stackType: "expand",
        showLegend: true,
        ...own,
      }).marks;
    expect(marks({ goalField: "target" })).toEqual(marks({}));
  });
  it("radial 목표 — 목표가 없는 고리의 범례는 값 축 끝을 분모로 한다", () => {
    const scene = draw(
      "radial",
      [
        { category: "A", value: 30, target: 60 },
        { category: "B", value: 50 },
      ],
      {
        goalField: "target",
        valueMax: 100,
        color: "",
        showLegend: true,
        legendValues: "share",
      },
    );
    expect(scene.legend!.items.map((item) => item.value?.text)).toEqual([
      "50%",
      "50%",
    ]);
  });
  it("범위 레이어의 아래 값도 레이어의 형식으로 적는다", () => {
    const scene = draw(
      "line",
      [
        { category: "a", value: 1000, lo: 1, hi: 3 },
        { category: "b", value: 2000, lo: 2, hi: 4 },
      ],
      {
        color: "",
        showTooltip: true,
        layers: [
          {
            id: "L1",
            type: "area",
            value: "hi",
            valueLow: "lo",
            format: "percent",
          },
        ],
      },
    );
    expect(scene.targets![0]!.entries.map((e) => e.text)).toEqual([
      "1,000",
      "3%",
      "1%",
    ]);
  });
  it("레이어의 형식은 이름이 같은 base 의 줄을 바꾸지 않는다", () => {
    const scene = draw(
      "line",
      [
        { category: "a", value: 1000, rate: 12 },
        { category: "b", value: 2000, rate: 14 },
      ],
      {
        color: "",
        showTooltip: true,
        layers: [
          {
            id: "L1",
            type: "line",
            value: "rate",
            label: "value",
            axis: "secondary",
            format: "percent",
          },
        ],
      },
    );
    expect(scene.targets![0]!.entries.map((e) => e.text)).toEqual([
      "1,000",
      "12%",
    ]);
  });
});
