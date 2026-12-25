/**
 * hover 디자인 (사용자 결정 2026-11-30 — reaviz 대조 6차 1 · 2 · 3 · 5 · 6번).
 *
 * - 툴팁: 값 줄 앞 시리즈 색 띠 · 제목이 값 줄보다 큰 글자 · 15 줄 상한 (`ChartTooltip`)
 * - 선 · 면: 점선 안내선 (`4 4` · 둥근 끝 · 축 색) — Recharts 기본 고정 회색 실선이 아니다
 * - 막대: 띠 없이 가리킨 범주의 막대만 밝게 (`ChartActiveBars`)
 * - 원형 · radial: 가리킨 호만 같은 배율로 밝게 (`ChartActiveArcs` — 7차 1번)
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { createChartInitialProps } from "@composition/rendering";
import { Chart } from "../Chart";
import {
  CHART_ACTIVE_BAR_BRIGHTNESS,
  CHART_TOOLTIP_MAX_ROWS,
  ChartTooltip,
} from "./chartInteraction";

let root: Root;
let host: HTMLDivElement;
afterEach(() => {
  root?.unmount();
  host?.remove();
});

function mount(type: "area" | "bar" | "line" | "pie" | "radial") {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  host.style.setProperty("--chart-series-1", "rgb(201, 10, 20)");
  host.style.setProperty("--chart-series-2", "rgb(20, 30, 202)");
  host.style.setProperty("--chart-axis", "rgb(90, 91, 92)");
  host.style.setProperty("--chart-tooltip-font-size", "12px");
  host.style.setProperty("--chart-tooltip-title-font-size", "14px");
  root.render(
    <Chart
      {...createChartInitialProps(type)}
      // 새 pie 의 바깥 이름표 (2026-12-01) 는 원을 줄여 `userEvent.hover` 가 겨누는 조각 상자 가운데가 옆 조각에
      //   떨어진다 — 여기는 hover 모양만 잰다 (이름표 + hover 는 live 하니스).
      //   이 파일은 「지금 표시」 (점선 안내선 · 가리킨 호 · 막대를 밝게) 를 잰다 — 새 차트가 시작하는 가리킴 강조
      //   (`hoverStyle: spotlight`, ADR-352 Phase 1-C) 는 `adr352Spotlight.browser.test.tsx` 가 본다.
      {...(type === "pie" ? { showValueLabels: false } : {})}
      {...{ hoverStyle: "default" as const }}
      showTooltip
      isAnimationActive={false}
      variant="default"
      style={{ width: 480, height: 320, padding: 12, boxSizing: "border-box" }}
    />,
  );
}

async function openTooltip() {
  await vi.waitFor(() =>
    expect(host.querySelector("[data-chart-targets]")).toBeTruthy(),
  );
  host.querySelector<HTMLElement>("[data-chart-targets]")!.focus();
  await userEvent.keyboard("{ArrowRight}");
  await vi.waitFor(() =>
    expect(host.querySelector(".react-aria-Chart-tooltip")).toBeTruthy(),
  );
  return host.querySelector<HTMLElement>(".react-aria-Chart-tooltip")!;
}

it("면 차트 툴팁 — 제목이 값 줄보다 크고 줄마다 시리즈 색 띠가 붙는다", async () => {
  mount("area");
  const tooltip = await openTooltip();
  const title = tooltip.querySelector<HTMLElement>(
    "[data-chart-tooltip-title]",
  )!;
  expect(title.textContent).toBeTruthy();
  expect(getComputedStyle(title).fontSize).toBe("14px");
  const rows = Array.from(
    tooltip.querySelectorAll<HTMLElement>("[data-chart-tooltip-row]"),
  );
  expect(rows).toHaveLength(2);
  expect(getComputedStyle(rows[0]).fontSize).toBe("12px");
  const swatches = rows.map((row) =>
    row.querySelector<HTMLElement>("[data-chart-tooltip-swatch]")!,
  );
  expect(swatches.map((s) => getComputedStyle(s).backgroundColor)).toEqual([
    "rgb(201, 10, 20)",
    "rgb(20, 30, 202)",
  ]);
  for (const swatch of swatches) {
    const box = swatch.getBoundingClientRect();
    expect(box.width).toBe(5);
    expect(box.height).toBe(15);
  }
});

it("면 차트 안내선 — 점선 4 4 · 둥근 끝 · 축 색 (고정 회색 아님)", async () => {
  mount("area");
  await openTooltip();
  // (ADR-327 Phase 2 — the guide is the shared target hook's, drawn over the chart.)
  const cursor = host.querySelector<SVGElement>(
    "[data-chart-interaction] line",
  )!;
  expect(cursor).toBeTruthy();
  const style = getComputedStyle(cursor);
  expect(style.strokeDasharray.replace(/px/g, "").replace(/,\s*/g, " ")).toBe(
    "4 4",
  );
  expect(style.strokeLinecap).toBe("round");
  expect(style.stroke).toBe("rgb(90, 91, 92)");
  expect(style.strokeWidth).toBe("1px");
});

it("막대 차트 hover — 띠가 없고 가리킨 범주의 막대만 밝다", async () => {
  mount("bar");
  await vi.waitFor(() =>
    expect(host.querySelectorAll("[data-chart-bar]").length).toBeGreaterThan(0),
  );
  const layers = () =>
    Array.from(host.querySelectorAll<SVGGElement>(".recharts-bar-rectangle"));
  // 가리키지 않은 차트 — 밝은 막대 없음. (같은 브라우저의 앞 테스트가 남긴 포인터가 차트 위에 있으면
  //   마운트 때 이미 툴팁이 열려 있다 — 그때는 이 판정을 건너뛴다. 전체 실행에서만 나던 간헐 실패.)
  if (!host.querySelector(".react-aria-Chart-tooltip"))
    expect(layers().every((g) => getComputedStyle(g).filter === "none")).toBe(
      true,
    );
  await openTooltip();
  expect(host.querySelector(".recharts-tooltip-cursor")).toBeNull();
  const rule = host.querySelector("[data-chart-active-bars] style")!;
  const active = /data-chart-bar="([^"]+)"/.exec(rule.textContent ?? "")?.[1];
  expect(active).toBeDefined();
  const bright = layers().filter((g) => getComputedStyle(g).filter !== "none");
  expect(bright.length).toBeGreaterThan(0);
  // 밝은 layer = 가리킨 범주의 막대를 담은 layer 전부, 그 밖은 그대로.
  for (const g of layers()) {
    const index = g
      .querySelector("[data-chart-bar]")
      ?.getAttribute("data-chart-bar");
    expect(getComputedStyle(g).filter !== "none").toBe(index === active);
  }
  expect(getComputedStyle(bright[0]).filter).toContain("url(");
  // filter 가 실제로 있는 요소를 가리킨다.
  const id = /#([^"')]+)/.exec(getComputedStyle(bright[0]).filter)?.[1];
  expect(document.getElementById(id!)?.tagName.toLowerCase()).toBe("filter");
});

it("막대 차트 둘 — 한 차트를 가리켜도 다른 차트의 막대는 밝아지지 않는다", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const chart = (key: string) => (
    <Chart
      key={key}
      {...createChartInitialProps("bar")}
      showTooltip
      isAnimationActive={false}
      variant="default"
      style={{ width: 480, height: 320, padding: 12, boxSizing: "border-box" }}
    />
  );
  root.render(
    <>
      {chart("a")}
      {chart("b")}
    </>,
  );
  await vi.waitFor(() =>
    expect(host.querySelectorAll("[data-chart-targets]")).toHaveLength(2),
  );
  await vi.waitFor(() =>
    expect(host.querySelectorAll("[data-chart-bar]").length).toBeGreaterThan(0),
  );
  const [first, second] = Array.from(
    host.querySelectorAll<HTMLElement>(".react-aria-Chart"),
  );
  // 두 차트의 막대 표시는 겹치지 않는다 (같은 데이터 · 같은 범주 자리여도).
  const marks = (el: HTMLElement) =>
    new Set(
      Array.from(el.querySelectorAll("[data-chart-bar]")).map((n) =>
        n.getAttribute("data-chart-bar"),
      ),
    );
  const firstMarks = marks(first);
  expect([...marks(second)].some((m) => firstMarks.has(m))).toBe(false);
  // 포인터를 두 차트 밖으로 — 앞 파일이 남긴 포인터가 둘째 차트 위에 있으면 Recharts 가 (정상적으로) 그 차트를 밝혀
  //   전체 실행에서만 실패했다 (2026-12-01 — 이 검사는 키보드로 가리킨 차트만 본다).
  const away = document.createElement("div");
  away.style.height = "24px";
  host.append(away);
  await userEvent.hover(away);
  first.querySelector<HTMLElement>("[data-chart-targets]")!.focus();
  await userEvent.keyboard("{ArrowRight}");
  await vi.waitFor(() =>
    expect(first.querySelector(".react-aria-Chart-tooltip")).toBeTruthy(),
  );
  const bright = (el: HTMLElement) =>
    Array.from(el.querySelectorAll(".recharts-bar-rectangle")).filter(
      (g) => getComputedStyle(g).filter !== "none",
    ).length;
  expect(bright(first)).toBeGreaterThan(0);
  expect(bright(second)).toBe(0);
});

it(`툴팁 줄 수 상한 — ${CHART_TOOLTIP_MAX_ROWS} 줄을 넘으면 나머지는 개수만`, async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const rows = Array.from({ length: 17 }, (_, i) => ({
    color: "rgb(1, 2, 3)",
    label: `S${i}`,
    text: String(i),
  }));
  root.render(<ChartTooltip title="Mon" rows={rows} />);
  await vi.waitFor(() =>
    expect(host.querySelector(".react-aria-Chart-tooltip")).toBeTruthy(),
  );
  expect(host.querySelectorAll("[data-chart-tooltip-row]")).toHaveLength(15);
  expect(host.querySelector("[data-chart-tooltip-more]")?.textContent).toBe(
    "…2 more",
  );
  root.render(<ChartTooltip title="Mon" rows={rows.slice(0, 15)} />);
  await vi.waitFor(() =>
    expect(host.querySelector("[data-chart-tooltip-more]")).toBeNull(),
  );
  expect(host.querySelectorAll("[data-chart-tooltip-row]")).toHaveLength(15);
});

for (const [type, sector] of [
  ["pie", ".recharts-pie-sector path"],
  ["radial", "path.recharts-radial-bar-sector"],
] as const) {
  it(`${type} hover — 가리킨 호만 막대와 같은 filter 로 밝다`, async () => {
    mount(type);
    await vi.waitFor(() =>
      expect(host.querySelectorAll(sector).length).toBeGreaterThan(1),
    );
    const arcs = () =>
      Array.from(host.querySelectorAll<SVGPathElement>(sector));
    const brightArcs = () =>
      arcs().filter((path) => path.closest("[data-chart-active-arc]"));
    if (!host.querySelector(".react-aria-Chart-tooltip"))
      expect(brightArcs()).toHaveLength(0);
    // pie = 조각에 포인터 (항목 툴팁). radial 은 범주 툴팁이고 호의 상자 가운데가 빈 자리라 키보드로 연다.
    if (type === "pie") await userEvent.hover(arcs()[1]);
    else await openTooltip();
    await vi.waitFor(() => expect(brightArcs().length).toBeGreaterThan(0));
    const g = brightArcs()[0].closest<SVGGElement>("[data-chart-active-arc]")!;
    const id = /#([^"')]+)/.exec(g.getAttribute("filter") ?? "")?.[1];
    const filter = document.getElementById(id!)!;
    expect(filter.tagName.toLowerCase()).toBe("filter");
    expect(filter.querySelector("feFuncR")?.getAttribute("slope")).toBe(
      String(CHART_ACTIVE_BAR_BRIGHTNESS),
    );
    // pie = 가리킨 조각 하나. radial = 가리킨 범주의 링 (시리즈 수만큼).
    if (type === "pie") expect(brightArcs()).toHaveLength(1);
    expect(brightArcs().length).toBeLessThan(arcs().length);
  });
}
