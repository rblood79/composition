/**
 * ADR-328 Phase 4 (G4) — 값 모양 확장 (범위 띠 · 계산 선) 과 family · radar base 의 DOM 경로. 레이어가 있는 Chart 는
 * 종류와 무관하게 scene host 가 Canvas 와 같은 scene 을 그린다 (HC2) — 표식 수 · 레이어 표식의 path 가 scene 과 같다.
 *
 * 1. 직교 base 의 범위 띠 · 추세 · 이동 평균 — scene 의 표식 그대로.
 * 2. family base (lollipop · waterfall · box · candlestick) — scene host 가 레이어까지 그린다.
 * 3. radar base — 레이어가 있으면 scene host (다각형 격자 · 각도 이름표 포함), 없으면 Recharts host 그대로 (HC1).
 * 4. radar 의 레이어 점 — hover · 선택 key.
 */
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  resolveChartMetrics,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  getChartDescriptor,
  loadChartFamily,
  type ChartLayer,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type ChartType,
  type PathMark,
} from "@composition/rendering";
import { Chart } from "../Chart";
import { resolveComponentRule } from "../../catalog/resolvers/resolveComponentRule";

// (기대 scene 을 이 파일이 직접 계산한다 — family chunk 를 먼저 올린다.)
beforeAll(async () => {
  await Promise.all(
    (["category", "layers", "distribution", "matrix"] as const).map(
      loadChartFamily,
    ),
  );
});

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
  { id: "r0", month: "A", sales: 10, plan: 40, low: 5, high: 20 },
  { id: "r1", month: "B", sales: 20, plan: 30, low: 12, high: 28 },
  { id: "r2", month: "C", sales: 30, plan: 20, low: 22, high: 41 },
  { id: "r3", month: "D", sales: 40, plan: 10, low: 30, high: 52 },
];
const BASE = { dimension: "month", metric: "sales" };

function draw(
  chartType: ChartType,
  props: Record<string, unknown>,
  rows: readonly ChartRow[] = ROWS,
) {
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(
    <Chart
      {...(getChartDescriptor(chartType).defaults as object)}
      chartType={chartType}
      showLegend
      showTooltip
      isAnimationActive={false}
      {...(props as object)}
      data={rows as ChartRow[]}
      style={{ width: SIZE.width, height: SIZE.height }}
    />,
  );
}
const sceneOf = (
  chartType: ChartType,
  props: Record<string, unknown>,
  rows: readonly ChartRow[] = ROWS,
  view: Parameters<typeof computeChartScene>[4] = {},
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(chartType).defaults,
      chartType,
      showLegend: true,
      showTooltip: true,
      ...props,
    } as ChartProps,
    rows,
    SIZE,
    // DOM 과 같은 rule 채널의 metrics — rule 이 가진 모양 (막대 모서리 · 점 고리) 이 scene 에도 같아야 한다.
    resolveChartMetrics(resolveComponentRule("Chart")?.chart),
    { windowControl: true, ...view },
  );
const layer = () => host!.querySelector<SVGGElement>("[data-chart-family]");
const settled = (scene: ChartScene) =>
  vi.waitFor(() =>
    expect(Number(layer()?.dataset.chartMarkCount)).toBe(scene.marks.length),
  );
const drawnPaths = () =>
  new Set(
    [...host!.querySelectorAll<SVGPathElement>("[data-chart-family] path")].map(
      (el) => el.getAttribute("d"),
    ),
  );
const texts = () =>
  [...host!.querySelectorAll("[data-chart-family] text")].map(
    (t) => t.textContent,
  );
const surface = () => host!.querySelector<HTMLElement>("[data-chart-targets]")!;
/** scene 이 레이어 때문에 더 그린 path — 레이어 없는 scene 에 없는 `d`. */
const layerPaths = (withLayers: ChartScene, without: ChartScene) => {
  const base = new Set(
    without.marks.flatMap((m) => (m.kind === "path" ? [m.d] : [])),
  );
  return withLayers.marks.filter(
    (m): m is PathMark => m.kind === "path" && !base.has(m.d),
  );
};

async function tooltipAt(x: number, y: number): Promise<string> {
  const rect = surface().getBoundingClientRect();
  surface().dispatchEvent(
    new PointerEvent("pointermove", {
      bubbles: true,
      clientX: rect.left + x,
      clientY: rect.top + y,
    }),
  );
  await vi.waitFor(() =>
    expect(host!.querySelector(".react-aria-Chart-tooltip")).not.toBeNull(),
  );
  return host!.querySelector(".react-aria-Chart-tooltip")!.textContent ?? "";
}
function press(x: number, y: number) {
  const rect = surface().getBoundingClientRect();
  const init = {
    bubbles: true,
    clientX: rect.left + x,
    clientY: rect.top + y,
    pointerType: "mouse",
    isPrimary: true,
    button: 0,
  };
  flushSync(() =>
    surface().dispatchEvent(new PointerEvent("pointerdown", init)),
  );
  flushSync(() => surface().dispatchEvent(new PointerEvent("pointerup", init)));
}

describe("ADR-328 G4 — 값 모양 확장 (직교 base)", () => {
  it("범위 띠 · 추세 · 이동 평균 — scene host 가 scene 의 표식 그대로 그린다", async () => {
    const layers: ChartLayer[] = [
      { id: "band", type: "area", value: "high", valueLow: "low" },
      { id: "trend", type: "line", value: "plan", derive: { kind: "trend" } },
      {
        id: "avg",
        type: "line",
        value: "plan",
        derive: { kind: "movingAverage", window: 2 },
      },
    ];
    const props = { ...BASE, layers };
    draw("bar", props);
    const scene = sceneOf("bar", props);
    await settled(scene);
    expect(layer()!.dataset.chartFamily).toBe("bar");
    const added = layerPaths(scene, sceneOf("bar", BASE));
    // 띠 하나 + 선 둘 (계산 선) — 모두 DOM 에 같은 path.
    expect(added.length).toBeGreaterThanOrEqual(3);
    const drawn = drawnPaths();
    for (const mark of added) expect(drawn.has(mark.d)).toBe(true);
  });
});

describe("ADR-328 G4 — family base", () => {
  const FAMILY: [ChartType, Record<string, unknown>, ChartRow[]][] = [
    ["lollipop", { ...BASE, orientation: "vertical" }, ROWS],
    ["waterfall", BASE, ROWS],
    [
      "box",
      { dimension: "g", metric: "v" },
      [
        ...[1, 2, 3, 4, 5].map((v, i) => ({ id: `a${i}`, g: "A", v, plan: 2 })),
        ...[4, 6, 8, 10, 12].map((v, i) => ({
          id: `b${i}`,
          g: "B",
          v,
          plan: 9,
        })),
      ],
    ],
    [
      "candlestick",
      {
        dimension: "d",
        metric: "c",
        openField: "o",
        highField: "h",
        lowField: "l",
      },
      [
        { id: "a", d: "2026-01-01", o: 10, h: 14, l: 9, c: 12, plan: 11 },
        { id: "b", d: "2026-01-02", o: 12, h: 18, l: 11, c: 17, plan: 13 },
        { id: "c", d: "2026-01-03", o: 17, h: 19, l: 13, c: 14, plan: 16 },
      ],
    ],
  ];
  it.each(FAMILY)(
    "%s — 선 · 점 레이어가 base 위에 그려진다 (scene 의 표식 · 범례 항목)",
    async (type, base, rows) => {
      const layers: ChartLayer[] = [
        {
          id: "L1",
          type: "line",
          value: "plan",
          label: "Plan",
          curve: "linear",
        },
        { id: "P1", type: "scatter", value: "plan", label: "Dots" },
      ];
      const props = { ...base, layers };
      draw(type, props, rows);
      const scene = sceneOf(type, props, rows);
      await settled(scene);
      const added = layerPaths(scene, sceneOf(type, base, rows));
      expect(added.length).toBeGreaterThanOrEqual(2);
      const drawn = drawnPaths();
      for (const mark of added) expect(drawn.has(mark.d)).toBe(true);
      expect(texts()).toContain("Plan");
      expect(texts()).toContain("Dots");
      // 점 레이어의 대상 — hover 가 그 점의 이름 · 값.
      const dot = scene.targets!.find((t) => t.id === "P1:pt-0")!;
      expect(await tooltipAt(dot.x!, dot.y!)).toContain("Dots");
    },
  );
});

describe("ADR-328 G4 — radar base", () => {
  const POINT: ChartLayer = {
    id: "L1",
    type: "radialScatter",
    value: "plan",
    label: "Plan",
    dotRadius: 5,
  };
  const AREA: ChartLayer = {
    id: "L2",
    type: "radialArea",
    value: "high",
    label: "High",
  };

  it("레이어가 있으면 scene host — 다각형 격자 · 각도 이름표 · 레이어 표식 · 범례", async () => {
    const props = { ...BASE, layers: [AREA, POINT] };
    draw("radar", props);
    const scene = sceneOf("radar", props);
    await settled(scene);
    expect(layer()!.dataset.chartFamily).toBe("radar");
    expect(host!.querySelector(".recharts-radar")).toBeNull();
    for (const label of ["A", "B", "C", "D", "Plan", "High"])
      expect(texts()).toContain(label);
    const added = layerPaths(scene, sceneOf("radar", BASE));
    expect(added.length).toBeGreaterThanOrEqual(2);
    const drawn = drawnPaths();
    for (const mark of added) expect(drawn.has(mark.d)).toBe(true);
    // 격자 (scene 의 축) 도 그려진다 — 축 요소가 하나 이상.
    expect(scene.axes.some((a) => a.grid.length > 0)).toBe(true);
  });

  it.each([
    ["없음", undefined],
    ["빈 배열", []],
  ])("HC1 — 레이어 %s: 지금의 Recharts host 그대로", async (_name, layers) => {
    draw("radar", { ...BASE, layers });
    await vi.waitFor(() =>
      expect(host!.querySelector(".recharts-wrapper")).not.toBeNull(),
    );
    await vi.waitFor(() =>
      expect(host!.querySelector(".recharts-radar")).not.toBeNull(),
    );
    expect(layer()).toBeNull();
  });

  it('레이어 점 — hover 는 그 점 (이름 · 값), 누르면 [행 key, ["layer", id]]', async () => {
    const changes: string[][] = [];
    const props = { ...BASE, layers: [POINT], selectionMode: "single" };
    draw("radar", {
      ...props,
      onSelectionChange: (keys: Set<string>) => changes.push([...keys]),
    });
    const scene = sceneOf("radar", props);
    await settled(scene);
    const point = scene.targets!.find((t) => t.id === "L1:pt-1")!;
    const tip = await tooltipAt(point.x!, point.y!);
    expect(tip).toContain("Plan");
    expect(tip).toContain("30");
    press(point.x!, point.y!);
    await vi.waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]).toEqual([JSON.stringify(["r1", ["layer", "L1"]])]);
  });
});
