/**
 * ADR-327 Phase 2-e — HC2 parity: a Chart given a selection default or a hide default draws the same
 * marks on Canvas (`computeChartScene` with `defaultSelectedKeys` · `defaultHiddenSeries` — the Skia
 * path's input) and in the DOM host (the run value the Chart component hands over). Bars: x · y · w · h
 * within 0.6px (the existing bar parity bound — `barGroupGap.browser.test.tsx`) and the same colour
 * slot (`var(--chart-series-N)` = scene slot N − 1, `var(--chart-others)` = −1). Slices · rings: the
 * same count and colour slots in order.
 *
 * Forms (breakdown §10 2-d — where the two consumers could part): a selection on two-series bars ·
 * 100% stack with one series left · radial two series, one hidden · pie category hidden · everything
 * hidden · columns mode with sparse columns · an aggregated axis whose buckets move when categories
 * are hidden · a family kind's selection · a family kind's hidden series (Phase 4 — marimekko).
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  CHART_OTHERS_COLOR_INDEX,
  chartCategoryIdentity,
  computeChartScene,
  loadChartFamily,
  seriesIdentity,
  type ChartProps,
  type ChartRow,
  type Mark,
} from "@composition/rendering";
import { RechartsChart } from "./RechartsChart";
import { renderChartWindowTrack } from "./windowTrack";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

const SIZE = { width: 480, height: 320 };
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
const B = seriesIdentity("group", "b");

const P = (patch: Partial<ChartProps>): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    dimension: "category",
    metric: "value",
    color: "series",
    showLegend: false,
    isAnimationActive: false,
    ...patch,
  }) as ChartProps;

/** Canvas = 기본값 입력의 scene · DOM = 같은 값을 실행 값으로 받은 host (Chart 컴포넌트가 넘기는 모양). */
function both(props: ChartProps, rows: readonly ChartRow[] = ROWS) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <RechartsChart
      renderWindowTrack={renderChartWindowTrack}
      props={props}
      rows={rows}
      size={SIZE}
      metrics={CHART_DEFAULT_METRICS}
      label="t"
      {...(props.defaultSelectedKeys
        ? { selectedKeys: props.defaultSelectedKeys }
        : {})}
      {...(props.defaultHiddenSeries
        ? { hiddenSeries: props.defaultHiddenSeries }
        : {})}
    />,
  );
  return computeChartScene(props, rows, SIZE, CHART_DEFAULT_METRICS);
}

/** CSS 칠 → 색 자리 (others = −1). gradient 칠이면 첫 stop. */
function slotOf(el: Element): number | null {
  const fill = el.getAttribute("fill") ?? "";
  const paint = fill.startsWith("url(#")
    ? (host!
        .querySelector(`[id="${fill.slice(5, -1)}"] stop`)
        ?.getAttribute("style") ?? "")
    : (el.querySelector("stop")?.getAttribute("style") ?? fill);
  if (paint.includes("--chart-others")) return CHART_OTHERS_COLOR_INDEX;
  const n = paint.match(/--chart-series-(\d+)/)?.[1];
  return n === undefined ? null : Number(n) - 1;
}

type Box = { x: number; y: number; w: number; h: number; slot: number | null };
const order = (a: Box, b: Box) => a.x - b.x || a.y - b.y;

function domBars(): Box[] {
  return [
    ...host!.querySelectorAll<SVGGraphicsElement>(".recharts-bar-rectangle"),
  ]
    .map((g) => {
      const shape = g.querySelector<SVGGraphicsElement>("path, rect");
      if (!shape) return null;
      const b = shape.getBBox();
      return { x: b.x, y: b.y, w: b.width, h: b.height, slot: slotOf(shape) };
    })
    .filter((b): b is Box => b !== null && b.h > 0 && b.w > 0)
    .sort(order);
}

function sceneBars(marks: readonly Mark[]): Box[] {
  return marks
    .filter((m) => m.kind === "rect" && m.w > 0 && m.h > 0)
    .map((m) => {
      const r = m as Extract<Mark, { kind: "rect" }>;
      return { x: r.x, y: r.y, w: r.w, h: r.h, slot: r.seriesIndex };
    })
    .sort(order);
}

/** 막대 대조 — 수 · 자리 (0.6px) · 색 자리. 다르면 다른 막대들을 돌려준다. */
async function expectSameBars(marks: readonly Mark[]) {
  const scene = sceneBars(marks);
  expect(scene.length).toBeGreaterThan(0);
  await vi.waitFor(() => expect(domBars()).toHaveLength(scene.length));
  const dom = domBars();
  const off = dom.filter((d, i) => {
    const s = scene[i]!;
    return (
      Math.abs(d.x - s.x) > 0.6 ||
      Math.abs(d.y - s.y) > 0.6 ||
      Math.abs(d.w - s.w) > 0.6 ||
      Math.abs(d.h - s.h) > 0.6 ||
      d.slot !== s.slot
    );
  });
  expect(off).toEqual([]);
}

/** scene 의 채운 path (조각 · 고리) 색 자리 — 그린 차례. */
const scenePaths = (marks: readonly Mark[]) =>
  marks
    .filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.fillSeries !== undefined && !m.role,
    )
    .map((m) => m.fillSeries);

describe("ADR-327 2-e HC2 — Canvas (defaults) ↔ DOM (run value)", () => {
  it("selection — two-series bars, one cell chosen", async () => {
    await expectSameBars(
      both(
        P({
          chartType: "bar",
          selectionMode: "multiple",
          defaultSelectedKeys: [JSON.stringify(["Tue", "b"])],
        }),
      ).marks,
    );
  });

  it("hide — 100% stack with one series left", async () => {
    await expectSameBars(
      both(
        P({
          chartType: "bar",
          stackType: "expand",
          defaultHiddenSeries: [B],
        }),
      ).marks,
    );
  });

  it("hide — columns mode with sparse columns (empty categories stay)", async () => {
    const rows: ChartRow[] = Array.from({ length: 12 }, (_, i) => ({
      day: `D${i}`,
      a: i % 3 === 0 ? i + 1 : null,
      b: i % 3 === 0 ? null : i + 2,
    }));
    await expectSameBars(
      both(
        P({
          chartType: "bar",
          dimension: "day",
          metric: undefined,
          color: undefined,
          dataMode: "columns",
          valueFields: ["a", "b"],
          defaultHiddenSeries: [seriesIdentity("field", "b")],
        }),
        rows,
      ).marks,
    );
  });

  it("hide — aggregated axis whose buckets move when categories are hidden", async () => {
    const rows: ChartRow[] = Array.from({ length: 160 }, (_, i) => ({
      category: `C${i}`,
      value: i + 1,
    }));
    await expectSameBars(
      both(
        P({
          chartType: "bar",
          color: undefined,
          colorBy: "category",
          budgetOverflow: "aggregate",
          defaultHiddenSeries: [
            chartCategoryIdentity("C0"),
            chartCategoryIdentity("C1"),
            chartCategoryIdentity("C2"),
          ],
        }),
        rows,
      ).marks,
    );
  });

  it("hide — radial two series, one hidden: same rings and series slots", async () => {
    const scene = both(P({ chartType: "radial", defaultHiddenSeries: [B] }));
    const want = scenePaths(scene.marks);
    expect(want.length).toBeGreaterThan(0);
    await vi.waitFor(() =>
      expect(
        [...host!.querySelectorAll(".recharts-radial-bar-sector")]
          .map((el) => slotOf(el.querySelector("path") ?? el))
          .filter((slot) => slot !== null),
      ).toEqual(want),
    );
  });

  it("hide — pie category: same slices and colour slots", async () => {
    const scene = both(
      P({
        chartType: "pie",
        color: undefined,
        defaultHiddenSeries: [chartCategoryIdentity("Mon")],
      }),
    );
    const want = scenePaths(scene.marks);
    expect(want).toHaveLength(3);
    await vi.waitFor(() =>
      expect(
        [
          ...host!.querySelectorAll(".recharts-pie-sector .recharts-sector"),
        ].map(slotOf),
      ).toEqual(want),
    );
  });

  // 범주별 지정 색 (`seriesConfig` 의 범주 항목) — 두 조각이 같은 색이고 하나를 숨겨도 같은 자리.
  it.each([
    ["pie", ".recharts-pie-sector .recharts-sector"],
    ["radial", ".recharts-radial-bar-sector"],
  ] as const)("category colors — %s: same slots", async (chartType, at) => {
    const scene = both(
      P({
        chartType,
        color: undefined,
        seriesConfig: ["Tue", "Thu"].map((name) => ({
          key: chartCategoryIdentity(name),
          colorToken: "--chart-series-6",
        })),
        defaultHiddenSeries: [chartCategoryIdentity("Mon")],
      }),
      // (시리즈 열이 있으면 radial 은 그 열을 기본으로 읽어 시리즈 색이 된다.)
      ROWS.map(({ category, value }) => ({ category, value })),
    );
    const want = scenePaths(scene.marks);
    expect(want.filter((slot) => slot === 5)).toHaveLength(2);
    await vi.waitFor(() =>
      expect(
        [...host!.querySelectorAll(at)]
          .map((el) =>
            slotOf(el.matches("path") ? el : (el.querySelector("path") ?? el)),
          )
          .filter((slot) => slot !== null),
      ).toEqual(want),
    );
  });

  it("category colors — bar: same bars and colour slots", async () => {
    await expectSameBars(
      both(
        P({
          chartType: "bar",
          color: undefined,
          colorBy: "category",
          sort: "descending",
          seriesConfig: [
            {
              key: chartCategoryIdentity("Tue"),
              colorToken: "--chart-series-6",
            },
          ],
        }),
      ).marks,
    );
  });

  it("hide — everything: both draw 「No data」 and no bars", async () => {
    const scene = both(
      P({
        chartType: "bar",
        defaultHiddenSeries: [seriesIdentity("group", "a"), B],
      }),
    );
    expect(sceneBars(scene.marks)).toEqual([]);
    expect(
      scene.marks.some((m) => m.kind === "text" && m.text === "No data"),
    ).toBe(true);
    // (범례를 끈 Chart — 다시 보이게 할 범례가 없어 두 경로 모두 범례 없는 「No data」. 범례가 있는 모양은
    //  `adr327HiddenSeries.browser.test.tsx` 의 흐린 범례 대조.)
    await vi.waitFor(() => expect(host!.textContent).toContain("No data"));
    expect(domBars()).toEqual([]);
  });

  it("selection — a family kind (Bar List): the drawn scene is the Canvas scene", async () => {
    await loadChartFamily("category");
    const items: ChartRow[] = [
      { category: "Mon", value: 4 },
      { category: "Tue", value: 3 },
      { category: "Wed", value: 2 },
      { category: "Thu", value: 1 },
    ];
    const scene = both(
      P({
        chartType: "barList",
        color: undefined,
        selectionMode: "multiple",
        defaultSelectedKeys: [JSON.stringify(["Wed"])],
      }),
      items,
    );
    const want = sceneBars(scene.marks).map((b) => b.slot);
    expect(
      want.filter((slot) => slot === CHART_OTHERS_COLOR_INDEX),
    ).toHaveLength(3);
    await vi.waitFor(() =>
      expect(
        [...host!.querySelectorAll("[data-chart-mark-count] rect")]
          .map(slotOf)
          .filter((slot) => slot !== null),
      ).toEqual(want),
    );
  });

  it("hide — a family kind (marimekko): the drawn scene is the Canvas scene (Phase 4)", async () => {
    await loadChartFamily("category");
    const full = computeChartScene(
      P({ chartType: "marimekko" }),
      ROWS,
      SIZE,
      CHART_DEFAULT_METRICS,
    );
    const scene = both(P({ chartType: "marimekko", defaultHiddenSeries: [B] }));
    const cells = (marks: readonly Mark[]) =>
      scenePaths(marks.filter((m) => m.kind === "path" && m.brighten));
    const want = cells(scene.marks);
    // (숨긴 b 의 칸이 빠진다 — 남은 것은 a 의 색 자리뿐. 칸은 테두리가 있어 path 다.)
    expect(want.length).toBeGreaterThan(0);
    expect(want.length).toBeLessThan(cells(full.marks).length);
    expect(new Set(want)).toEqual(new Set([0]));
    await vi.waitFor(() =>
      expect(
        [
          ...host!.querySelectorAll(
            "[data-chart-mark-count] rect, [data-chart-mark-count] path",
          ),
        ]
          .map(slotOf)
          .filter((slot) => slot !== null),
      ).toEqual(want),
    );
  });
});
