/** ADR-352 Phase 5 (G5) — 차트의 표: 툴팁과 같은 값, 화면 축약 없음, 숨김 · 가지 반영. */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  CHART_KINDS,
  chartTable,
  computeChartScene,
  createChartInitialProps,
  getChartDescriptor,
  loadChartFamily,
  type ChartProps,
  type ChartRow,
  type ChartType,
  type FamilyChartType,
} from "../index";

beforeAll(async () => {
  for (const id of [
    "kpi",
    "category",
    "distribution",
    "matrix",
    "network",
    "geo",
    "layers",
    "art",
  ] as const)
    await loadChartFamily(id);
});

async function sampleOf(chartType: ChartType) {
  const { family, defaults } = getChartDescriptor(chartType);
  const own = family ? await loadChartFamily(family) : null;
  const initial = createChartInitialProps(
    chartType,
  ) as unknown as Partial<ChartProps> & { data?: ChartRow[] };
  const type = chartType as FamilyChartType;
  return {
    rows: own ? own.sample(type) : (initial.data ?? []),
    props: {
      ...CHART_DEFAULT_PROPS,
      ...initial,
      ...defaults,
      ...own?.sampleProps(type),
      chartType,
      showTooltip: true,
    } as ChartProps,
  };
}
const SIZE = { width: 520, height: 360 };
const table = (
  props: ChartProps,
  rows: readonly ChartRow[],
  hidden?: string[],
) => {
  const own = chartTable(props, rows, CHART_DEFAULT_METRICS, hidden, SIZE);
  return {
    ...own,
    rows: Array.from({ length: own.count }, (_, i) => own.row(i)),
  };
};
const line = (more: Partial<ChartProps> = {}): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  chartType: "bar",
  dimension: "day",
  metric: "v",
  color: "s",
  showTooltip: true,
  ...more,
});

describe("표", () => {
  it.each(CHART_KINDS.map((k) => k.chartType))(
    "%s — 화면에서 가리킬 수 있는 모든 것이 툴팁과 같은 글자로 있다",
    async (chartType) => {
      const { props, rows } = await sampleOf(chartType);
      const drawn = computeChartScene(
        props,
        rows,
        SIZE,
        CHART_DEFAULT_METRICS,
        // (choropleth 는 데이터가 없는 나라도 이름을 말한다 — 표에 실을 값은 없다.)
      ).targets!.filter((t) => t.rows.length > 0);
      const own = table(props, rows);
      expect(drawn.length).toBeGreaterThan(0);
      expect(own.count).toBeGreaterThanOrEqual(drawn.length);
      const said = own.rows.map((r) =>
        JSON.stringify([
          r.title,
          r.cells.filter((c) => c !== undefined).sort(),
        ]),
      );
      for (const t of drawn)
        expect(said).toContain(
          JSON.stringify([t.title, t.entries.map((e) => e.text).sort()]),
        );
    },
  );

  it("좁아서 묶거나 창으로 넘긴 범주도 모두 있다", () => {
    const rows = Array.from({ length: 700 }, (_, i) => ({
      day: `d${i}`,
      v: i,
    }));
    for (const budgetOverflow of ["others", "window", undefined] as const) {
      const own = table(
        line({ color: "", budgetOverflow } as Partial<ChartProps>),
        rows,
      );
      expect(own.count, String(budgetOverflow)).toBe(700);
      expect(own.rows[699]).toEqual({ title: "d699", cells: ["699"] });
    }
  });

  it("표식 · 점의 상한과 그 종류의 상한을 넘어도 모두 있다", () => {
    const many = (n: number, s = 1) =>
      Array.from({ length: n }, (_, i) =>
        Array.from({ length: s }, (_, k) => ({
          day: `d${i}`,
          s: `S${k}`,
          g: `G${i % 3}`,
          v: i + k + 1,
          w: (i * 37) % 101,
        })),
      ).flat();
    const all: [Partial<ChartProps>, number, number?][] = [
      [{ chartType: "bar" }, 365, 4],
      [{ chartType: "bar", color: "" }, 1000],
      [{ chartType: "line" }, 2000, 5],
      [{ chartType: "scatter", dimension: "v", metric: "w", color: "" }, 6000],
      [{ chartType: "pie", color: "" }, 1000],
      [{ chartType: "beeswarm", dimension: "g", color: "" }, 2500],
      [{ chartType: "parallel", valueFields: ["v", "w"], color: "" }, 1800],
      [{ chartType: "skyline" }, 200, 3],
      [{ chartType: "wordCloud", color: "" }, 500],
      [{ chartType: "barList", color: "" }, 500],
      [{ chartType: "bubble", color: "" }, 1000],
      [{ chartType: "waffle", color: "" }, 600],
      [{ chartType: "segmented", color: "", showLegend: true }, 600],
    ];
    for (const [own, n, series] of all) {
      const { count, partial } = table(line(own), many(n, series));
      expect([own.chartType, count, partial]).toEqual([
        own.chartType,
        n,
        false,
      ]);
    }
  });

  it("행 상한 · 풀 수 없는 상한을 넘으면 빠진 것이 있다고 알린다", () => {
    const rows = Array.from({ length: 20_001 }, (_, i) => ({
      day: `d${i}`,
      v: i,
    }));
    const own = chartTable(line({ color: "" }), rows, CHART_DEFAULT_METRICS);
    expect([own.count, own.partial]).toEqual([20_000, true]);
    const gauges = chartTable(
      line({ chartType: "gauge", color: "" }),
      rows.slice(0, 30),
      CHART_DEFAULT_METRICS,
    );
    expect([gauges.count, gauges.partial]).toEqual([24, true]);
  });

  it("너무 작아 그리지 않은 칸도 있다", () => {
    const rows = [
      { a: "Big", b: "one", v: 1_000_000 },
      { a: "Big", b: "tiny", v: 1 },
      { a: "Big", b: "zero", v: 0 },
    ];
    for (const chartType of ["treemap", "sunburst"] as const) {
      const props = line({ chartType, pathFields: ["a", "b"], color: "" });
      expect(
        computeChartScene(props, rows, {
          width: 300,
          height: 200,
        }).targets!.map((t) => t.title),
      ).not.toContain("Big › tiny");
      expect(table(props, rows).rows).toEqual(
        expect.arrayContaining([
          { title: "Big › tiny", cells: ["1", "0%"] },
          { title: "Big › zero", cells: ["0", "0%"] },
        ]),
      );
    }
  });

  it("숨긴 계열은 열도 값도 없고, 없는 값은 빈 칸이다", () => {
    const rows = [
      { day: "Mon", s: "A", v: 1 },
      { day: "Mon", s: "B", v: 2 },
      { day: "Tue", s: "B", v: 3 },
    ];
    const own = table(line(), rows);
    expect(own.columns).toEqual(["A", "B"]);
    expect(own.rows[1]).toEqual({ title: "Tue", cells: [undefined, "3"] });
    const [first] = computeChartScene(line({ showLegend: true }), rows, {
      width: 300,
      height: 200,
    }).legend!.items;
    const hid = table(line(), rows, [first!.id!]);
    expect(hid.columns).toEqual(["B"]);
    expect(JSON.stringify(hid.rows)).not.toContain('"1"');
  });

  it("들어간 가지만 있고, 누르기용 표식 (머리글 · 가운데) 은 행이 아니다", () => {
    const rows = [
      { a: "P", b: "x", v: 1 },
      { a: "P", b: "y", v: 2 },
      { a: "Q", b: "z", v: 3 },
    ];
    const own = table(
      line({
        chartType: "treemap",
        pathFields: ["a", "b"],
        drillDown: true,
        drill: { path: ["P"], press: true },
      }),
      rows,
    );
    expect(own.head).toBe("a › b");
    expect(own.rows.map((r) => r.title).sort()).toEqual(["P › x", "P › y"]);
  });
});
