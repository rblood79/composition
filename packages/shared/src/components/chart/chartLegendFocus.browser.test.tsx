/**
 * 범례 hover 흐리기 (사용자 2026-11-30 — reaviz 대조 6차 9번).
 *
 * 범례 항목을 가리키면 그 색이 아닌 시리즈 · 조각과 다른 범례 항목이 흐려지고 (`CHART_LEGEND_DIM_OPACITY`),
 * 벗어나면 돌아온다. 시리즈 범례는 시리즈 층, 범주 범례 (pie · radial 단일 · bar 범주색) 는 조각 · 막대가 대상.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  createChartInitialProps,
  loadChartFamily,
} from "@composition/rendering";
import type { ChartProps } from "@composition/rendering";
import { Chart } from "../Chart";
import { CHART_LEGEND_DIM_OPACITY } from "./svgDecorations";

let root: Root;
let host: HTMLDivElement;
afterEach(() => {
  root?.unmount();
  host?.remove();
});

function mount(
  props: Partial<ChartProps> & { chartType: ChartProps["chartType"] },
) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      {...createChartInitialProps(props.chartType)}
      {...props}
      showLegend
      isAnimationActive={false}
      variant="default"
      style={{ width: 520, height: 360, padding: 12, boxSizing: "border-box" }}
    />,
  );
}

/** 화면에 보이는 불투명도 — 자기와 조상의 opacity 곱 (층과 막대가 둘 다 흐려지면 0.09 가 된다). */
const opacity = (el: Element) => {
  let o = 1;
  for (let e: Element | null = el; e && e !== host; e = e.parentElement)
    o *= Number(getComputedStyle(e).opacity);
  return Math.round(o * 1000) / 1000;
};

/**
 * 시리즈 색으로 칠한 모든 요소 (범례 밖) — 칠 변수 (`--chart-series-N`) 나 색 표시 class 로 색 번호를 읽어, 가리킨
 * 번호면 1 · 아니면 흐린 값인지 본다. Recharts 가 시리즈 층 밖 (z 층) 에 그리는 점처럼 표시가 빠진 요소를 잡는다.
 */
function expectEveryPaintedMark(key: string) {
  const wrong: string[] = [];
  let seen = 0;
  for (const el of host.querySelectorAll("svg *")) {
    if (el.closest("[data-chart-legend-key], defs, clipPath, mask, style"))
      continue;
    if (el.children.length > 0) continue;
    const paint = `${el.getAttribute("fill") ?? ""} ${el.getAttribute("stroke") ?? ""}`;
    const n =
      paint.match(/--chart-series-(\d+)/)?.[1] !== undefined
        ? String(Number(paint.match(/--chart-series-(\d+)/)![1]) - 1)
        : el
            .closest(".chart-key")
            ?.getAttribute("class")
            ?.match(/chart-key-(-?\d+)/)?.[1];
    if (n === undefined) continue;
    seen++;
    const want = n === key ? 1 : CHART_LEGEND_DIM_OPACITY;
    if (Math.abs(opacity(el) - want) > 0.01)
      wrong.push(
        `${el.tagName}.${el.getAttribute("class")} #${n} ${opacity(el)}`,
      );
  }
  expect(seen).toBeGreaterThan(0);
  expect(wrong).toEqual([]);
}

async function legendItems() {
  await vi.waitFor(() =>
    expect(
      host.querySelectorAll("[data-chart-legend-key]").length,
    ).toBeGreaterThanOrEqual(2),
  );
  return Array.from(
    host.querySelectorAll<SVGGElement>("[data-chart-legend-key]"),
  );
}

/** 가리킨 항목의 색만 남고 나머지는 흐리다 — 대상 층 selector 로 몇 개가 바뀌었는지 센다. */
async function expectFocused(item: SVGGElement, target: string) {
  const key = item.getAttribute("data-chart-legend-key")!;
  await userEvent.hover(item);
  const marks = Array.from(host.querySelectorAll(target)).filter((el) =>
    el.classList.contains("chart-key"),
  );
  const kept = marks.filter((el) => el.classList.contains(`chart-key-${key}`));
  const dimmed = marks.filter(
    (el) => !el.classList.contains(`chart-key-${key}`),
  );
  expect(kept.length).toBeGreaterThan(0);
  expect(dimmed.length).toBeGreaterThan(0);
  await vi.waitFor(() => {
    for (const el of dimmed)
      expect(opacity(el)).toBeCloseTo(CHART_LEGEND_DIM_OPACITY, 2);
    for (const el of kept) expect(opacity(el)).toBe(1);
  });
  const others = Array.from(
    host.querySelectorAll("[data-chart-legend-key]"),
  ).filter((el) => el !== item);
  for (const el of others)
    expect(opacity(el)).toBeCloseTo(CHART_LEGEND_DIM_OPACITY, 2);
  expect(opacity(item)).toBe(1);
  return marks;
}

async function expectRestored(marks: Element[]) {
  await userEvent.hover(host.firstElementChild!, { position: { x: 1, y: 1 } });
  await vi.waitFor(() => {
    for (const el of marks) expect(opacity(el)).toBe(1);
    for (const el of host.querySelectorAll("[data-chart-legend-key]"))
      expect(opacity(el)).toBe(1);
  });
}

const SERIES_CASES: [ChartProps["chartType"], string][] = [
  ["bar", ".recharts-bar"],
  ["line", ".recharts-line"],
  ["area", ".recharts-area"],
  ["radar", ".recharts-radar"],
  ["scatter", "[data-chart-scatter-series]"],
];

for (const [chartType, target] of SERIES_CASES) {
  it(`${chartType} — 범례 항목을 가리키면 다른 시리즈 층이 흐려지고 벗어나면 돌아온다`, async () => {
    // (동심선의 값을 켠 새 radar 는 scene host 가 그린다 — 아래 「모든 요소」 가 본다.)
    mount({ chartType, ringLabels: false });
    const items = await legendItems();
    const marks = await expectFocused(items[1], target);
    await expectRestored(marks);
  });
}

// Codex 판독 2026-11-30 — 점 (선 · 면 · radar 의 z 층) 은 흐려지지 않았고, 막대는 층과 막대가 둘 다 흐려져 0.09 였다.
for (const chartType of [
  "line",
  "area",
  "radar",
  "bar",
  "radial",
  "scatter",
] as const)
  it(`${chartType} 점 · 값 표시 켬 — 시리즈 색으로 칠한 모든 요소가 가리킨 색이면 1, 아니면 한 번만 흐리다`, async () => {
    mount({ chartType, showDots: true });
    const items = await legendItems();
    await userEvent.hover(items[1]);
    await vi.waitFor(() =>
      expectEveryPaintedMark(items[1].getAttribute("data-chart-legend-key")!),
    );
  });

/**
 * 값 라벨 (reaviz 대조 — 사용자 2026-12-01 「범례 흐리기에 값 라벨 포함」): Recharts 3 는 `LabelList` 를 시리즈 층 밖
 * z 층 (`recharts-zIndex-layer_*`) 에 그려 층의 흐림이 닿지 않았다. 가리킨 색의 라벨만 1, 나머지는 한 번만 흐리다.
 * 원형 바깥 이름표는 이름표 선도 같이.
 */
const LABEL_CASES: [ChartProps["chartType"], Partial<ChartProps>, boolean][] = [
  ["bar", {}, true],
  ["bar", { colorBy: "category" }, true],
  ["line", {}, true],
  ["area", {}, true],
  ["radar", {}, true],
  ["pie", {}, true],
  ["pie", { stackMode: "stacked" } as Partial<ChartProps>, false],
  ["radial", {}, false],
  ["scatter", {}, false],
];
for (const [chartType, patch, balanced] of LABEL_CASES)
  it(`${chartType} ${JSON.stringify(patch)} 값 라벨 켬 — 범례를 가리키면 다른 색의 값 라벨도 흐리다`, async () => {
    mount({ chartType, showValueLabels: true, ...patch });
    const items = await legendItems();
    const labels = () =>
      Array.from(
        host.querySelectorAll(
          ".recharts-label-list text, [data-chart-scatter] text, [data-chart-pie-labels] text, [data-chart-family] .chart-key text",
        ),
      );
    await vi.waitFor(() => expect(labels().length).toBeGreaterThan(2));
    const key = items[1].getAttribute("data-chart-legend-key")!;
    await userEvent.hover(items[1]);
    await vi.waitFor(() => {
      const all = labels();
      const kept = all.filter((el) => opacity(el) === 1);
      const dim = all.filter(
        (el) => Math.abs(opacity(el) - CHART_LEGEND_DIM_OPACITY) < 0.01,
      );
      expect(kept.length + dim.length).toBe(all.length);
      expect(kept.length).toBeGreaterThan(0);
      expect(dim.length).toBeGreaterThan(0);
      if (balanced) expect(kept.length).toBe(all.length / items.length);
      // 남은 라벨은 가리킨 색의 표시 안 (`chart-key-N`).
      for (const el of kept)
        expect(
          el.closest(`.chart-key-${key}`),
          el.textContent ?? "",
        ).toBeTruthy();
    });
    await userEvent.hover(host.firstElementChild!, {
      position: { x: 1, y: 1 },
    });
    await vi.waitFor(() => {
      for (const el of labels()) expect(opacity(el)).toBe(1);
    });
  });

it("pie 이름표 선은 자기 글자와 같이 흐리다", async () => {
  mount({ chartType: "pie", showValueLabels: true });
  const items = await legendItems();
  await userEvent.hover(items[1]);
  const key = items[1].getAttribute("data-chart-legend-key")!;
  await vi.waitFor(() => {
    const groups = Array.from(
      host.querySelectorAll("[data-chart-pie-labels] .chart-key"),
    );
    expect(groups.length).toBeGreaterThan(2);
    for (const g of groups) {
      const mine = g.classList.contains(`chart-key-${key}`);
      for (const el of g.querySelectorAll("path, text"))
        expect(opacity(el)).toBeCloseTo(mine ? 1 : CHART_LEGEND_DIM_OPACITY, 2);
    }
    // 선 · 글자 모두 표시 안 — 빠진 요소가 없다.
    for (const el of host.querySelectorAll(
      "[data-chart-pie-labels] path, [data-chart-pie-labels] text",
    ))
      expect(el.closest(".chart-key")).toBeTruthy();
  });
});

it("가리키던 범례를 끄고 다시 켜면 (가리키지 않는 중) 흐린 것이 남지 않는다", async () => {
  mount({ chartType: "line" });
  const items = await legendItems();
  await userEvent.hover(items[1]);
  await vi.waitFor(() =>
    expect(opacity(host.querySelector(".recharts-line.chart-key-0")!)).toBe(
      CHART_LEGEND_DIM_OPACITY,
    ),
  );
  const render = (showLegend: boolean) =>
    root.render(
      <Chart
        {...createChartInitialProps("line")}
        showLegend={showLegend}
        isAnimationActive={false}
        variant="default"
        style={{
          width: 520,
          height: 360,
          padding: 12,
          boxSizing: "border-box",
        }}
      />,
    );
  render(false);
  await vi.waitFor(() =>
    expect(host.querySelector("[data-chart-legend-key]")).toBeNull(),
  );
  await userEvent.hover(host.firstElementChild!, { position: { x: 1, y: 1 } });
  render(true);
  await legendItems();
  await new Promise((r) => setTimeout(r, 300));
  for (const el of host.querySelectorAll(".chart-key, [data-chart-legend-key]"))
    expect(opacity(el)).toBe(1);
});

it("pie — 범주 범례는 그 범주 조각만 남긴다", async () => {
  mount({ chartType: "pie" });
  const items = await legendItems();
  const marks = await expectFocused(items[0], "path.recharts-sector");
  await expectRestored(marks);
});

it("radial — 링 범례 (단일 시리즈면 범주, 여럿이면 시리즈) 의 색만 남긴다", async () => {
  mount({ chartType: "radial" });
  const items = await legendItems();
  const marks = await expectFocused(items[1], ".chart-key");
  await expectRestored(marks);
});

it("bar 범주색 — 그 범주 막대만 남긴다 (시리즈 층은 표시 없음)", async () => {
  mount({ chartType: "bar", colorBy: "category" });
  const items = await legendItems();
  await expectFocused(items[2], "path.recharts-rectangle");
  expect(host.querySelectorAll(".recharts-bar.chart-key")).toHaveLength(0);
});

it("family (stream) — scene 의 시리즈 mark 묶음이 흐려진다", async () => {
  const family = await loadChartFamily("category");
  mount({
    chartType: "stream",
    ...family.sampleProps("stream"),
    data: [...family.sample("stream")],
  } as Partial<ChartProps> & { chartType: "stream" });
  const items = await legendItems();
  const marks = await expectFocused(items[0], "g.chart-key");
  await expectRestored(marks);
});

it("범례를 끄면 표시 · 규칙이 없다", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      {...createChartInitialProps("line")}
      showLegend={false}
      isAnimationActive={false}
      variant="default"
      style={{ width: 520, height: 360 }}
    />,
  );
  await vi.waitFor(() =>
    expect(host.querySelector(".recharts-line")).toBeTruthy(),
  );
  expect(host.querySelectorAll(".chart-key")).toHaveLength(0);
  expect(host.querySelector("[data-chart-legend-focus]")).toBeNull();
});

it("가리키는 중 차트가 다시 그려져도 (데이터 새 배열) 흐린 상태가 이어진다", async () => {
  mount({ chartType: "line" });
  const items = await legendItems();
  await userEvent.hover(items[1]);
  const dimmed = () =>
    opacity(host.querySelector(".recharts-line.chart-key-0")!);
  await vi.waitFor(() => expect(dimmed()).toBe(CHART_LEGEND_DIM_OPACITY));
  root.render(
    <Chart
      {...createChartInitialProps("line")}
      showLegend
      isAnimationActive={false}
      variant="default"
      data={[...createChartInitialProps("line").data]}
      style={{ width: 520, height: 360, padding: 12, boxSizing: "border-box" }}
    />,
  );
  await new Promise((r) => setTimeout(r, 400));
  expect(dimmed()).toBe(CHART_LEGEND_DIM_OPACITY);
});

it("터치로 들어온 범례는 `:hover` 가 남아도 흐리지 않고, 같은 기기에서 마우스가 들어오면 흐린다", async () => {
  mount({ chartType: "line" });
  const items = await legendItems();
  const other = () =>
    opacity(host.querySelector(".recharts-line.chart-key-0")!);
  await userEvent.hover(items[1]);
  await vi.waitFor(() => expect(other()).toBe(CHART_LEGEND_DIM_OPACITY));
  // 터치 탭 — 터치 브라우저는 탭한 요소에 `:hover` 를 남긴다 (여기서는 마우스가 그대로 위에 있어 `:hover` 가 남는다).
  const send = (type: string, pointerType: string) =>
    items[1].dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerType, isPrimary: true }),
    );
  send("pointerover", "touch");
  send("pointerdown", "touch");
  expect(items[1].matches(":hover")).toBe(true);
  await vi.waitFor(() => expect(other()).toBe(1));
  // 마우스를 항목 위에 둔 채 같은 항목을 터치한 뒤 — 마우스가 항목 안에서 움직이면 (enter 없이) 다시 흐린다.
  send("pointermove", "mouse");
  await vi.waitFor(() => expect(other()).toBe(CHART_LEGEND_DIM_OPACITY));
  send("pointerdown", "touch");
  await vi.waitFor(() => expect(other()).toBe(1));
  // 터치가 주 입력인 기기에 연결한 마우스 — 마우스로 들어오면 다시 흐린다 (기기 단위 media 로 막지 않는다).
  send("pointerout", "touch");
  send("pointerover", "mouse");
  await vi.waitFor(() => expect(other()).toBe(CHART_LEGEND_DIM_OPACITY));
});
