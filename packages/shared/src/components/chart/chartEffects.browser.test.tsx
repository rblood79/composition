// 막대 · 면 · 선 효과 (reaviz `Stripes` · `Glow` — 사용자 결정 2026-11-30) — Publish (Recharts) 가 scene · Skia 와
//   같은 값으로 그리는가: 빗금 = 원점 기준 45° · 4px 간격 · 1px 의 mask (`ChartStripesDefs`), 번짐 = CSS
//   SVG `feDropShadow` (σ `CHART_GLOW_SIGMA` — WebKit 은 SVG 요소의 CSS `drop-shadow()` 를 그리지 않는다). 막대는
//   shape 가, 면 채우기 · 선 (면의 위 경계선) 은 scoped style 이 준다.
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  CHART_GLOW_SIGMA,
  CHART_STRIPE_SPACING,
  CHART_STRIPE_WIDTH,
  computeChartScene,
  type ChartProps,
  type Mark,
} from "@composition/rendering";
import { RechartsChart } from "./RechartsChart";
import { renderChartWindowTrack } from "./windowTrack";

const rows = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Wed", value: 8, series: "A" },
  { category: "Mon", value: 5, series: "B" },
  { category: "Tue", value: 9, series: "B" },
  { category: "Wed", value: 4, series: "B" },
];
let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function mount(patch: Partial<ChartProps>): HTMLElement {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  root.render(
    <RechartsChart
      renderWindowTrack={renderChartWindowTrack}
      props={
        {
          ...CHART_DEFAULT_PROPS,
          color: "series",
          isAnimationActive: false,
          ...patch,
        } as ChartProps
      }
      rows={rows}
      size={{ width: 320, height: 240 }}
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

/** filter 참조 (속성 `url(#id)` · computed `url("#id")`) 가 σ = `CHART_GLOW_SIGMA` 의 feDropShadow filter 를 가리킨다. */
function expectGlowFilter(host: HTMLElement, ref: string | null) {
  const id = /url\(["']?#([^)"']+)/.exec(ref ?? "")?.[1];
  expect(id, String(ref)).toBeTruthy();
  const shadow = host.querySelector(`filter[id="${id}"] feDropShadow`);
  expect(shadow).toBeTruthy();
  expect(Number(shadow!.getAttribute("stdDeviation"))).toBe(CHART_GLOW_SIGMA);
}

/** mask id 가 가리키는 빗금 pattern — 4 × 4 tile, rotate(45), 폭 1 rect. */
function expectStripesMask(host: HTMLElement, maskRef: string) {
  const id = /url\(["']?#([^)"']+)/.exec(maskRef)?.[1];
  expect(id).toBeTruthy();
  const mask = host.querySelector(`mask[id="${id}"]`)!;
  expect(mask).toBeTruthy();
  const patternId = /url\(#([^)"']+)\)/.exec(
    mask.querySelector("rect")!.getAttribute("fill")!,
  )![1];
  const pattern = host.querySelector(`pattern[id="${patternId}"]`)!;
  expect(pattern.getAttribute("patternTransform")).toBe("rotate(45)");
  expect(Number(pattern.getAttribute("width"))).toBe(CHART_STRIPE_SPACING);
  expect(Number(pattern.getAttribute("height"))).toBe(CHART_STRIPE_SPACING);
  expect(Number(pattern.querySelector("rect")!.getAttribute("width"))).toBe(
    CHART_STRIPE_WIDTH,
  );
}

it("막대 — 빗금 mask · 번짐 filter 가 막대마다, 끄면 없다", async () => {
  const host = mount({ chartType: "bar", fillPattern: "stripes", glow: true });
  const bars = () =>
    Array.from(host.querySelectorAll<SVGPathElement>(".recharts-rectangle"));
  await vi.waitFor(() => expect(bars().length).toBe(6));
  for (const bar of bars()) {
    expectStripesMask(host, bar.getAttribute("mask") ?? "");
    expectGlowFilter(host, bar.getAttribute("filter"));
  }
  cleanup?.();
  const plain = mount({ chartType: "bar" });
  await vi.waitFor(() =>
    expect(plain.querySelectorAll(".recharts-rectangle").length).toBe(6),
  );
  for (const bar of plain.querySelectorAll<SVGPathElement>(
    ".recharts-rectangle",
  )) {
    expect(bar.getAttribute("mask")).toBeNull();
    expect(bar.getAttribute("filter")).toBeNull();
  }
});

it("면 — 채우기에 빗금 mask, 위 경계선에 번짐 (채우기에는 번짐 없음)", async () => {
  const host = mount({ chartType: "area", fillPattern: "stripes", glow: true });
  await vi.waitFor(() =>
    expect(host.querySelectorAll(".recharts-area-area").length).toBe(2),
  );
  for (const fill of host.querySelectorAll(".recharts-area-area")) {
    const style = getComputedStyle(fill);
    expectStripesMask(host, style.mask || style.getPropertyValue("mask"));
    expect(style.filter).toBe("none");
  }
  for (const curve of host.querySelectorAll(".recharts-area-curve"))
    expectGlowFilter(host, getComputedStyle(curve).filter);
});

it("선 — 곡선에 번짐, 빗금은 없다", async () => {
  const host = mount({ chartType: "line", fillPattern: "stripes", glow: true });
  await vi.waitFor(() =>
    expect(host.querySelectorAll(".recharts-line-curve").length).toBe(2),
  );
  for (const curve of host.querySelectorAll(".recharts-line-curve"))
    expectGlowFilter(host, getComputedStyle(curve).filter);
  expect(host.querySelector("mask")).toBeNull();
});

it("원형 바깥 이름표 — 진입 animation 이 켜지면 조각 뒤에 한 번 나타나고, 다시 그려도 되풀이하지 않는다", async () => {
  const pieRows = rows.filter((r) => r.series === "A");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const render = (width: number, animated: boolean) =>
    root.render(
      <RechartsChart
        renderWindowTrack={renderChartWindowTrack}
        props={
          {
            ...CHART_DEFAULT_PROPS,
            chartType: "pie",
            showValueLabels: true,
            isAnimationActive: animated,
            animationBegin: 100,
            animationDuration: 400,
          } as ChartProps
        }
        rows={pieRows}
        size={{ width, height: 240 }}
        metrics={CHART_DEFAULT_METRICS}
        label="t"
      />,
    );
  cleanup = () => {
    root.unmount();
    host.remove();
  };
  const group = () =>
    host.querySelector<SVGGElement>("[data-chart-pie-labels]");
  render(320, true);
  await vi.waitFor(() => expect(group()).toBeTruthy());
  await vi.waitFor(() => expect(group()!.getAnimations()).toHaveLength(1));
  const timing = group()!.getAnimations()[0].effect!.getTiming();
  expect(timing.delay).toBe(500);
  const first = group()!.getAnimations()[0];
  render(330, true);
  await new Promise((r) => setTimeout(r, 50));
  // 같은 animation 하나 그대로 — 새로 시작하지 않는다 (요소가 다시 만들어지지도 않는다).
  expect(group()!.getAnimations()).toEqual([first]);
  cleanup();
  cleanup = null;
  // 끄면 바로 보인다.
  const host2 = document.createElement("div");
  document.body.append(host2);
  const root2 = createRoot(host2);
  root2.render(
    <RechartsChart
      renderWindowTrack={renderChartWindowTrack}
      props={
        {
          ...CHART_DEFAULT_PROPS,
          chartType: "pie",
          showValueLabels: true,
          isAnimationActive: false,
        } as ChartProps
      }
      rows={pieRows}
      size={{ width: 320, height: 240 }}
      metrics={CHART_DEFAULT_METRICS}
      label="t"
    />,
  );
  cleanup = () => {
    root2.unmount();
    host2.remove();
  };
  await vi.waitFor(() =>
    expect(host2.querySelector("[data-chart-pie-labels]")).toBeTruthy(),
  );
  expect(
    host2
      .querySelector<SVGGElement>("[data-chart-pie-labels]")!
      .getAnimations(),
  ).toHaveLength(0);
});

it("예측 주석 — 나눠 칠한 선 · 면 (Recharts 대신 그린 시리즈) 에도 번짐 · 빗금", async () => {
  const host = mount({
    chartType: "line",
    glow: true,
    annotations: [{ type: "forecast", x: "Tue" }],
  });
  const styled = () =>
    Array.from(
      host.querySelectorAll<SVGPathElement>("[data-chart-series-style] path"),
    ).filter((p) => p.getAttribute("stroke") !== "none");
  await vi.waitFor(() => expect(styled().length).toBeGreaterThanOrEqual(4));
  for (const p of styled()) expectGlowFilter(host, p.getAttribute("filter"));
  cleanup?.();
  const area = mount({
    chartType: "area",
    fillPattern: "stripes",
    annotations: [{ type: "forecast", x: "Tue" }],
  });
  const masked = () =>
    Array.from(
      area.querySelectorAll<SVGPathElement>("[data-chart-series-style] path"),
    ).filter((p) => p.getAttribute("mask"));
  await vi.waitFor(() => expect(masked().length).toBeGreaterThanOrEqual(2));
  for (const p of masked()) expectStripesMask(area, p.getAttribute("mask")!);
});

it("누적 원형 — 첫 시리즈가 비어도 Publish 링 반지름 = scene (값 라벨 켬)", async () => {
  const stacked = [
    { category: "Mon", value: 0, series: "A" },
    { category: "Tue", value: 0, series: "A" },
    { category: "Mon", value: 5, series: "B" },
    { category: "Tue", value: 9, series: "B" },
  ];
  const props = {
    ...CHART_DEFAULT_PROPS,
    chartType: "pie",
    color: "series",
    stackType: "stacked",
    showValueLabels: true,
    showLegend: false,
    isAnimationActive: false,
  } as ChartProps;
  const size = { width: 320, height: 240 };
  const scene = computeChartScene(props, stacked, size);
  const slices = scene.marks.filter(
    (m): m is Extract<Mark, { kind: "path" }> =>
      m.kind === "path" && m.fillSeries !== undefined,
  );
  expect(slices.length).toBeGreaterThan(0);
  const sceneOuter = Math.max(...slices.map((m) => m.bbox.w / 2));
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  root.render(
    <RechartsChart
      renderWindowTrack={renderChartWindowTrack}
      props={props}
      rows={stacked}
      size={size}
      metrics={CHART_DEFAULT_METRICS}
      label="t"
    />,
  );
  cleanup = () => {
    root.unmount();
    host.remove();
  };
  const sectors = () =>
    Array.from(host.querySelectorAll<SVGPathElement>(".recharts-sector"));
  await vi.waitFor(() => expect(sectors().length).toBeGreaterThan(0));
  const boxes = sectors().map((s) => s.getBBox());
  const left = Math.min(...boxes.map((b) => b.x));
  const right = Math.max(...boxes.map((b) => b.x + b.width));
  expect(Math.abs((right - left) / 2 - sceneOuter)).toBeLessThanOrEqual(1);
});
