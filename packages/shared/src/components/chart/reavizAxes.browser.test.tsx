// reaviz 축 · 격자 옵션 (2단계 D2a 2026-12-01 — reaviz `LinearAxis` · `GridlineSeries`) — Publish (Recharts) 가 scene
//   과 같은 축을 그리는가: 축 자리 (위 · 오른쪽) · 눈금선 끄기 · 격자 방향 · 줄무늬 · 범주 글자 말줄임과 `<title>`.
//   기준은 같은 props 의 `computeChartScene` (Skia 가 그리는 것).
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import { RechartsChart } from "./RechartsChart";
import { renderChartWindowTrack } from "./windowTrack";

const LONG = "Quarterly revenue for the northern region";
const rows: ChartRow[] = [
  { category: LONG, value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Wed", value: 18, series: "A" },
  { category: "Thu", value: 24, series: "A" },
];
const SIZE = { width: 640, height: 300 };
let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

const full = (patch: Partial<ChartProps>) =>
  ({
    ...CHART_DEFAULT_PROPS,
    chartType: "bar",
    isAnimationActive: false,
    ...patch,
  }) as ChartProps;

function mount(patch: Partial<ChartProps>): HTMLElement {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  root.render(
    <RechartsChart
      renderWindowTrack={renderChartWindowTrack}
      props={full(patch)}
      rows={rows}
      size={SIZE}
      metrics={CHART_DEFAULT_METRICS}
      label="t"
    />,
  );
  cleanup = () => {
    root.unmount();
    host.remove();
  };
  return host;
}

const sceneOf = (patch: Partial<ChartProps>) =>
  computeChartScene(full(patch), rows, SIZE, CHART_DEFAULT_METRICS);

const num = (el: Element, a: string) => Number(el.getAttribute(a));

it("축 자리 · 눈금선 · 격자 방향 · 줄무늬 · 말줄임 — DOM 축 = scene 축", async () => {
  const patch: Partial<ChartProps> = {
    xAxisPosition: "start",
    yAxisPosition: "end",
    tickLines: false,
    showGrid: true,
    gridDirection: "y",
    gridStripes: true,
  };
  const scene = sceneOf(patch);
  const host = mount(patch);
  await vi.waitFor(() =>
    expect(host.querySelector("[data-chart-decoration] text")).not.toBeNull(),
  );

  // 눈금 글자 — 글자 · 자리 · 정렬이 scene 과 같다 (축 순서대로).
  const want = scene.axes.flatMap((a) => a.ticks);
  const texts = [
    ...host.querySelectorAll("[data-chart-decoration] text"),
  ].filter((t) => want.some((w) => w.text === t.lastChild?.textContent));
  expect(texts.map((t) => t.lastChild?.textContent)).toEqual(
    want.map((w) => w.text),
  );
  texts.forEach((t, i) => {
    expect(Math.abs(num(t, "x") - want[i].x)).toBeLessThan(0.01);
    expect(Math.abs(num(t, "y") - want[i].y)).toBeLessThan(0.01);
  });
  // 줄인 범주 글자의 전체 글자.
  const shortened = texts.find(
    (t) => t.lastChild?.textContent === "Quarterly revenue…",
  );
  expect(shortened?.querySelector("title")?.textContent).toBe(LONG);

  // 축선 — 위 (X) · 오른쪽 (Y), 눈금선 없음.
  const lines = [...host.querySelectorAll("[data-chart-decoration] line")];
  const wantLines = scene.axes.flatMap((a) => [
    ...(a.line ? [a.line] : []),
    ...(a.tickMarks ?? []),
  ]);
  expect(lines.length).toBe(wantLines.length);
  expect(wantLines.length).toBe(2);

  // 격자 — 가로선만 · 줄무늬 띠 둘 (범주 0 · 2).
  const grid = host.querySelector("[data-chart-grid]")!;
  const gridLines = [...grid.querySelectorAll("line")];
  expect(gridLines.length).toBeGreaterThan(0);
  for (const l of gridLines) expect(num(l, "y1")).toBe(num(l, "y2"));
  const wantStripes = scene.axes.flatMap((a) =>
    a.grid.filter((g) => g.kind === "rect"),
  );
  expect(wantStripes.length).toBe(2);
  const stripes = [...grid.querySelectorAll("rect, path")].filter(
    (el) => !gridLines.includes(el as SVGLineElement),
  );
  expect(stripes.length).toBe(wantStripes.length);
});
