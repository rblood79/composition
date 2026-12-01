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
  loadChartFamily,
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

function mount(
  patch: Partial<ChartProps>,
  data: typeof rows = rows,
): HTMLElement {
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
      rows={data}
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

// 5단계 D5b — 번짐 세기 · 자리 · 불투명도가 Publish 의 filter 에 (Skia `chartGlow` 와 같은 값) — Recharts 막대 ·
//   선 · family (pareto) 셋 다, 영역은 3σ + 자리만큼 넓다.
it("번짐 값 — glowBlur · glowX · glowY · glowOpacity = feDropShadow (Recharts · family)", async () => {
  const glow = {
    glow: true,
    glowBlur: 8,
    glowX: 3,
    glowY: -4,
    glowOpacity: 40,
  } as const;
  const check = (host: HTMLElement, ref: string | null) => {
    const id = /url\(["']?#([^)"']+)/.exec(ref ?? "")?.[1];
    expect(id, String(ref)).toBeTruthy();
    const filter = host.querySelector(`filter[id="${id}"]`)!;
    const shadow = filter.querySelector("feDropShadow")!;
    expect(
      ["stdDeviation", "dx", "dy"].map((a) => Number(shadow.getAttribute(a))),
    ).toEqual([8, 3, -4]);
    expect(getComputedStyle(shadow).floodOpacity).toBe("0.4");
    return filter;
  };
  const bar = mount({ chartType: "bar", ...glow });
  await vi.waitFor(() =>
    expect(bar.querySelectorAll(".recharts-rectangle").length).toBe(6),
  );
  const rect = bar.querySelector<SVGPathElement>(".recharts-rectangle")!;
  const filter = check(bar, rect.getAttribute("filter"));
  // 영역 = 막대 상자를 8 · 3 + 4 = 28 넓힌 것.
  const box = rect.getBBox();
  expect(Number(filter.getAttribute("x"))).toBeCloseTo(box.x - 28, 0);
  cleanup?.();
  const line = mount({ chartType: "line", ...glow });
  await vi.waitFor(() =>
    expect(line.querySelectorAll(".recharts-line-curve").length).toBe(2),
  );
  check(
    line,
    getComputedStyle(line.querySelector(".recharts-line-curve")!).filter,
  );
  cleanup?.();
  await loadChartFamily("category");
  const pareto = mount({
    chartType: "pareto",
    dimension: "category",
    metric: "value",
    ...glow,
  });
  await vi.waitFor(() => expect(pareto.querySelector("[filter]")).toBeTruthy());
  check(pareto, pareto.querySelector("[filter]")!.getAttribute("filter"));
});

// 5단계 D5c — 선 gradient · 값 0 구간 끊기는 Recharts 가 못 그린다: DOM 이 scene 과 같은 builder 의 path 를 그리고
//   (나눠 칠한 시리즈 층) Recharts 선은 숨는다. 점 (Recharts) 은 그대로 — 끊긴 0 구간에도 점이 남는다 (reaviz 도 같다).
it("선 gradient · 0 구간 끊기 — DOM path d · gradient = scene, Recharts 선은 숨고 점 수는 scene 과 같다", async () => {
  const zeros = [5, 0, 0, 0, 5, 0, 0, 5].map((value, i) => ({
    category: `c${i}`,
    value,
    series: "A",
  }));
  const patch: Partial<ChartProps> = {
    chartType: "line",
    showDots: true,
    showZeroStroke: false,
    lineGradient: true,
  };
  const host = mount(patch, zeros);
  await vi.waitFor(() =>
    expect(host.querySelector("[data-chart-series-style] path")).toBeTruthy(),
  );
  const scene = computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      color: "series",
      isAnimationActive: false,
      ...patch,
    } as ChartProps,
    zeros,
    { width: 320, height: 240 },
    CHART_DEFAULT_METRICS,
  );
  const line = scene.marks.find(
    (m): m is Extract<Mark, { kind: "path" }> =>
      m.kind === "path" && m.strokeGradient !== undefined,
  )!;
  const path = host.querySelector<SVGPathElement>(
    "[data-chart-series-style] path[stroke^='url(']",
  )!;
  expect(path.getAttribute("d")).toBe(line.d);
  expect((line.d.match(/M/g) ?? []).length).toBe(2);
  const gid = /url\(#([^)]+)\)/.exec(path.getAttribute("stroke")!)![1];
  const grad = host.querySelector(`linearGradient[id="${gid}"]`)!;
  expect(
    ["x1", "y1", "x2", "y2"].map((a) => Number(grad.getAttribute(a))),
  ).toEqual([
    line.strokeGradient!.x1,
    line.strokeGradient!.y1,
    line.strokeGradient!.x2,
    line.strokeGradient!.y2,
  ]);
  expect(
    [...grad.querySelectorAll("stop")].map((s) => [
      Number(s.getAttribute("offset")),
      Number(getComputedStyle(s).stopOpacity),
    ]),
  ).toEqual([
    [0, 0.3],
    [0.8, 1],
  ]);
  for (const curve of host.querySelectorAll(".recharts-line-curve"))
    expect(curve.getAttribute("stroke")).toBe("none");
  await vi.waitFor(() =>
    expect(host.querySelectorAll(".recharts-line-dot").length).toBe(8),
  );
  // 누적 면 + 선 gradient — DOM 이 그리는 면 path 도 scene 의 누적 모양 (누적 아닌 path 가 아니다).
  cleanup?.();
  const stackedPatch: Partial<ChartProps> = {
    chartType: "area",
    stackType: "stacked",
    lineGradient: true,
  };
  const area = mount(stackedPatch);
  await vi.waitFor(() =>
    expect(
      area.querySelectorAll("[data-chart-series-style] path[d]").length,
    ).toBeGreaterThan(0),
  );
  const areaScene = computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      color: "series",
      isAnimationActive: false,
      ...stackedPatch,
    } as ChartProps,
    rows,
    { width: 320, height: 240 },
    CHART_DEFAULT_METRICS,
  );
  const sceneFills = areaScene.marks
    .filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.fillGradient !== undefined,
    )
    .map((m) => m.d);
  const domFills = [
    ...area.querySelectorAll<SVGPathElement>(
      "[data-chart-series-style] path[fill^='url(']",
    ),
  ].map((p) => p.getAttribute("d"));
  expect(sceneFills).toHaveLength(2);
  expect(domFills).toEqual(sceneFills);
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
