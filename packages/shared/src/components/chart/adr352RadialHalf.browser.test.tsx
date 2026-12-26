// ADR-352 G-Visual — radial Half 의 DOM 이 scene (Canvas) 과 같은 반지름 · 중심 · 눈금을 쓴다.
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  chartPresetPatch,
  computeChartScene,
  getChartDescriptor,
  type ChartProps,
  type PathMark,
  type TextMark,
} from "@composition/rendering";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { renderChartWindowTrack } from "./windowTrack";
import { RechartsChart } from "./RechartsChart";

let root: Root;
let host: HTMLDivElement;
afterEach(() => {
  root?.unmount();
  host?.remove();
});

const ROWS = [
  { category: "a", value: 40 },
  { category: "b", value: 70 },
];

it.each([
  [640, 360],
  [320, 240],
])("radial Half %i×%i — DOM = scene", async (width, height) => {
  const row = getChartDescriptor("radial");
  const base = {
    ...CHART_DEFAULT_PROPS,
    ...row.defaults,
    ...row.initial,
    chartType: "radial",
    dimension: "category",
    metric: "value",
    color: "",
    showLegend: false,
  };
  const half = row.presets.find((p) => p.id === "half")!;
  const props = {
    ...base,
    ...chartPresetPatch(half, base),
  } as unknown as ChartProps;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <RechartsChart
      renderWindowTrack={renderChartWindowTrack}
      props={{ ...props, isAnimationActive: false }}
      rows={ROWS}
      size={{ width, height }}
      metrics={CHART_DEFAULT_METRICS}
      label="radial half"
    />,
  );
  await vi.waitFor(() =>
    expect(
      host.querySelectorAll('[data-chart-text="tick"]').length,
    ).toBeGreaterThanOrEqual(3),
  );
  const scene = computeChartScene(
    props,
    ROWS,
    { width, height },
    CHART_DEFAULT_METRICS,
  );
  const ticks = scene.marks.filter(
    (m): m is TextMark => m.kind === "text" && m.role === "tick",
  );
  const drawn = [...host.querySelectorAll('[data-chart-text="tick"]')].map(
    (el) => ({
      text: el.textContent,
      x: Number(el.getAttribute("x")),
      y: Number(el.getAttribute("y")),
    }),
  );
  expect(ticks.map((t) => t.text)).toEqual(["0", "50", "100"]);
  expect(drawn).toHaveLength(ticks.length);
  ticks.forEach((t, i) => {
    expect(drawn[i]!.text).toBe(t.text);
    expect(Math.abs(drawn[i]!.x - t.x)).toBeLessThan(1);
    expect(Math.abs(drawn[i]!.y - t.y)).toBeLessThan(1);
  });
  // 바깥 고리의 트랙 — scene 의 가장 큰 호와 같은 폭.
  const outer = Math.max(
    ...scene.marks
      .filter((m): m is PathMark => m.kind === "path")
      .map((m) => m.bbox.w),
  );
  const track = Math.max(
    ...[...host.querySelectorAll<SVGGraphicsElement>(".recharts-sector")].map(
      (el) => el.getBBox().width,
    ),
  );
  expect(Math.abs(track - outer)).toBeLessThan(2.5);
});
