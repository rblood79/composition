/**
 * ADR-352 Phase 7-B — 새 모양을 실제 브라우저의 Preview DOM 에서: 설정 하나만 켠 차트도 제 묶음을 받아 그리고 (다른 차트가 먼저 받아
 * 두지 않아도), 툴팁 · 범례 · 가리킴이 그린 색과 같다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { __setChartFamilyLoaderForTest } from "@composition/rendering/chart/families/registry";
import { Chart } from "../Chart";
import {
  CHART_DEFAULT_PROPS,
  getChartFamily,
  type ChartRow,
} from "@composition/rendering";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(async () => {
  root?.unmount();
  host?.remove();
  root = host = undefined;
  // (포인터는 시험 파일끼리 같이 쓴다 — 차트 자리에 두고 가면 다음 시험의 차트가 가리킨 채로 그려진다.)
  if (!pointed) return;
  pointed = false;
  const corner = document.body.appendChild(document.createElement("div"));
  corner.style.cssText = "position:fixed;right:0;bottom:0;width:4px;height:4px";
  await userEvent.hover(corner);
  corner.remove();
});
let pointed = false;
const ROWS: ChartRow[] = ["A", "B", "C", "D"].flatMap((c, i) => [
  { c, s: "x", v: 10 + i * 5, w: 3 + i },
  { c, s: "y", v: 20 - i * 2, w: 5 },
]);
const ONE = ROWS.filter((row) => row.s === "x");
const TONE = { fontSize: "11px", "--chart-paint-positive": "#008000" };
function show(own: Record<string, unknown>, data: ChartRow[] = ONE) {
  host ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(host);
  root.render(
    <Chart
      {...(CHART_DEFAULT_PROPS as object)}
      chartType="bar"
      dimension="c"
      metric="v"
      color=""
      showTooltip
      isAnimationActive={false}
      data={data}
      style={{ width: 480, height: 260, ...TONE } as object}
      {...(own as object)}
    />,
  );
}
const chart = () => host!.querySelector<HTMLElement>(".react-aria-Chart")!;
const until = (fn: () => void) => vi.waitFor(fn, { timeout: 8000 });
const marks = (selector: string) => [...chart().querySelectorAll(selector)];
const tooltip = () =>
  document.querySelector<HTMLElement>(".react-aria-Chart-tooltip");
async function point(x: number, y: number) {
  const box = chart().getBoundingClientRect();
  pointed = true;
  await userEvent.hover(chart(), {
    position: { x: box.width * x, y: box.height * y },
  });
}

describe("설정 하나만 켠 차트도 제 묶음을 받는다", () => {
  const item = (key: string, look: Record<string, unknown>) => ({
    seriesConfig: [{ key: JSON.stringify(["category", key]), ...look }],
  });
  it.each([
    ["가운데 맞춤 100%", { color: "s", stackType: "centered" }, ROWS],
    [
      "조각의 무늬",
      { chartType: "pie", ...item("B", { pattern: "dots" }) },
      ONE,
    ],
    [
      "조각의 두 색",
      { chartType: "pie", ...item("B", { colorToken2: "--chart-series-3" }) },
      ONE,
    ],
    ["이어지는 색", { colorRamp: true }, ONE],
    [
      "기한",
      { chartType: "line", annotations: [{ type: "deadline", x: "C" }] },
      ONE,
    ],
  ] as const)("%s", async (_name, own, rows) => {
    // 받은 것을 지운다 — 앞 차트가 받아 둔 묶음에 기대면 문서에 그 차트만 있을 때 비어 보인다 (live 2026-12-28).
    __setChartFamilyLoaderForTest("art", () =>
      import("@composition/rendering/chart/families/art").then(
        (module) => module.artFamily,
      ),
    );
    expect(getChartFamily("art")).toBeUndefined();
    show(own as never, rows as never);
    await until(() => {
      expect(getChartFamily("art")).toBeDefined();
      const drawn = chart().querySelector("[data-chart-mark-count]");
      expect(
        Number(drawn?.getAttribute("data-chart-mark-count")),
      ).toBeGreaterThan(0);
    });
  });
});

describe("그린 것과 같은 색 · 모양", () => {
  const signs = {
    chartType: "line",
    signColors: true,
    baseline: 0,
    seriesConfig: [
      { key: '["sign","up"]', colorToken: "--chart-positive" },
      { key: '["sign","down"]', colorToken: "--chart-negative" },
    ],
  };
  it("손익 색 — 레이어를 얹어도 툴팁의 견본이 그 부호의 색이다", async () => {
    show({
      ...signs,
      layers: [{ id: "L", type: "bar", value: "w", axis: "secondary" }],
    });
    await until(() =>
      expect(marks("[data-chart-targets]").length).toBeGreaterThan(0),
    );
    await point(0.6, 0.5);
    await until(() => expect(tooltip()?.textContent).toMatch(/v/));
    expect(tooltip()!.innerHTML).toContain("--chart-paint-positive");
  });
  it("번짐을 켠 게이지는 가리켜도 번짐이 남는다", async () => {
    show({ chartType: "gauge", metric: "v", shape: "arc", glow: true }, [
      { v: 70 },
    ]);
    const glowing = () =>
      marks("path[filter]").filter((path) =>
        path.getAttribute("filter")!.includes("glow"),
      ).length;
    await until(() => expect(glowing()).toBeGreaterThan(0));
    const rest = glowing();
    const arc = marks("path[filter]")[0]!.getBoundingClientRect();
    const box = chart().getBoundingClientRect();
    await point(
      (arc.x + arc.width / 2 - box.x) / box.width,
      (arc.y - box.y + 6) / box.height,
    );
    await until(() =>
      expect(chart().querySelector("[data-chart-hot]")).not.toBeNull(),
    );
    expect(glowing()).toBe(rest);
  });
  it("범례의 견본도 무늬를 갖고, 눌러 숨기면 그 계열만 빠진다", async () => {
    show(
      {
        chartType: "area",
        color: "s",
        showLegend: true,
        legendToggle: true,
        seriesConfig: [{ key: '["group","y"]', pattern: "stripes" }],
      },
      ROWS,
    );
    const masked = () => marks("path[mask]").length;
    await until(() => expect(masked()).toBeGreaterThan(1));
    const before = masked();
    // (범례 항목의 버튼은 따로 받는 묶음이라 늦게 선다.)
    const button = () =>
      marks("button").find((el) =>
        /^y$/.test((el.getAttribute("aria-label") ?? el.textContent)!.trim()),
      );
    await until(() => expect(button()).toBeDefined());
    await userEvent.click(button()!);
    await until(() => expect(masked()).toBeLessThan(before));
  });
});
