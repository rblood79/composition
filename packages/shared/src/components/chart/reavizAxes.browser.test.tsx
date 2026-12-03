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
    gridLine: "dashed",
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

it("돌린 범주 글자 (2단계 D2b) — DOM 글자가 scene 의 각도 · 앵커 점에서 돈다 · 화면 상자가 차트 안", async () => {
  // 좁은 폭에 긴 범주 여섯 — 가장 넓은 글자가 칸을 넘어 돈다.
  const names = [
    "Northern territory",
    "Southern coastline",
    "Eastern highlands",
    "Western plateau",
    "Central valleys",
    "Island districts",
  ];
  const longRows: ChartRow[] = names.map((category, i) => ({
    category,
    value: 10 + i * 7,
    series: "A",
  }));
  const props = full({});
  const size = { width: 480, height: 300 };
  const scene = computeChartScene(props, longRows, size, CHART_DEFAULT_METRICS);
  const want = scene.axes.find((a) => a.axis === "x")!.ticks;
  expect(want.length).toBeGreaterThan(0);
  expect(want.every((t) => t.angle === -60)).toBe(true);

  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  root.render(
    <RechartsChart
      renderWindowTrack={renderChartWindowTrack}
      props={props}
      rows={longRows}
      size={size}
      metrics={CHART_DEFAULT_METRICS}
      label="t"
    />,
  );
  cleanup = () => {
    root.unmount();
    host.remove();
  };
  await vi.waitFor(() =>
    expect(
      host.querySelector("[data-chart-decoration] text[transform]"),
    ).not.toBeNull(),
  );
  const rotated = [
    ...host.querySelectorAll("[data-chart-decoration] text[transform]"),
  ];
  expect(rotated.map((t) => t.lastChild?.textContent)).toEqual(
    want.map((w) => w.text),
  );
  const svg = host.querySelector("svg")!.getBoundingClientRect();
  rotated.forEach((t, i) => {
    expect(t.getAttribute("transform")).toBe(
      `rotate(${want[i].angle} ${want[i].x} ${want[i].y})`,
    );
    expect(t.getAttribute("text-anchor")).toBe("end");
    // 화면 상자 — 차트 상자 안, 축선 아래 (돈 글자가 그림과 겹치지 않는다).
    const r = t.getBoundingClientRect();
    expect(r.left).toBeGreaterThanOrEqual(svg.left - 1);
    expect(r.bottom).toBeLessThanOrEqual(svg.top + size.height + 1);
    expect(r.top).toBeGreaterThanOrEqual(
      svg.top + scene.plot.y + scene.plot.h - 1,
    );
  });
});

it("보조 축 (2단계 D2c) — DOM 축 글자 · 축선이 scene (주 축 + 반대쪽 보조 축) 과 같다", async () => {
  const props = full({ secondaryAxis: "both", gridLine: "dashed" });
  const scene = computeChartScene(props, rows, SIZE, CHART_DEFAULT_METRICS);
  expect(scene.axes.filter((a) => a.secondary).length).toBe(2);
  const host = mount({ secondaryAxis: "both", gridLine: "dashed" });
  await vi.waitFor(() =>
    expect(host.querySelector("[data-chart-decoration] text")).not.toBeNull(),
  );
  const want = scene.axes.flatMap((a) => a.ticks);
  const texts = [
    ...host.querySelectorAll("[data-chart-decoration] text"),
  ].filter((t) => want.some((w) => w.text === t.lastChild?.textContent));
  expect(texts.length).toBe(want.length);
  texts.forEach((t, i) => {
    expect(t.lastChild?.textContent).toBe(want[i].text);
    expect(Math.abs(num(t, "x") - want[i].x)).toBeLessThan(0.01);
    expect(Math.abs(num(t, "y") - want[i].y)).toBeLessThan(0.01);
    expect(t.getAttribute("transform")).toBe(
      want[i].angle
        ? `rotate(${want[i].angle} ${want[i].x} ${want[i].y})`
        : null,
    );
  });
  // 축선 넷 (위 · 아래 · 왼쪽 · 오른쪽) + 눈금선.
  const wantLines = scene.axes.flatMap((a) => [
    ...(a.line ? [a.line] : []),
    ...(a.tickMarks ?? []),
  ]);
  expect(host.querySelectorAll("[data-chart-decoration] line").length).toBe(
    wantLines.length,
  );
  expect(scene.axes.filter((a) => a.line).length).toBe(4);
  // 격자는 주 축만 — 보조 축이 격자를 겹쳐 깔지 않는다.
  const gridLines = host.querySelectorAll("[data-chart-grid] line").length;
  expect(gridLines).toBe(
    scene.axes
      .filter((a) => !a.secondary)
      .flatMap((a) => a.grid.filter((g) => g.kind === "line")).length,
  );
});
