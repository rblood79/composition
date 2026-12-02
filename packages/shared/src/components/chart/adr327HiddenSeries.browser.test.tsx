/**
 * ADR-327 Phase 2-d — the DOM host (Recharts) draws hidden legend items as the scene does: the hidden series or
 * category leaves the grid (`applyChartHidden` — the model both consumers read, HC2), the legend keeps the item
 * dimmed (neutral swatch · neutral text), and everything hidden still leaves the legend to show them again.
 *
 * Oracle = 손계산 on the fixture (4 categories × 2 series): hide b → 4 bars, legend 2 items (b dimmed).
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  chartCategoryIdentity,
  seriesIdentity,
  type ChartRow,
} from "@composition/rendering";
import { Chart } from "../Chart";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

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
const NEUTRAL = "var(--chart-paint-neutral";

function draw(props: Record<string, unknown>) {
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(
    <Chart
      dimension="category"
      metric="value"
      color="series"
      showLegend
      isAnimationActive={false}
      {...(props as object)}
      data={ROWS}
      style={{ width: 480, height: 320 }}
    />,
  );
}

/** 범례 항목 — 글자 · 글자 칠 · 띠 칠 (이 fixture 에서 범례 글자는 축 · 값 글자와 겹치지 않는다). */
const legend = () =>
  [...host!.querySelectorAll("text")]
    .filter((t) =>
      ["a", "b", "Mon", "Tue", "Wed", "Thu"].includes(t.textContent ?? ""),
    )
    .map((t) => ({
      text: t.textContent,
      dim: (t.getAttribute("fill") ?? "").startsWith(NEUTRAL),
      swatch: (
        t.previousElementSibling?.getAttribute("fill") ??
        t.previousElementSibling
          ?.querySelector("stop")
          ?.getAttribute("style") ??
        ""
      ).startsWith(NEUTRAL),
    }));

describe("ADR-327 2-d — DOM host hides legend items", () => {
  it("a hidden series leaves the bars; the legend keeps it dimmed (run value and default)", async () => {
    for (const props of [{ hiddenSeries: [B] }, { defaultHiddenSeries: [B] }]) {
      draw({ chartType: "bar", ...props });
      await vi.waitFor(() =>
        expect(host!.querySelectorAll(".recharts-bar-rectangle").length).toBe(
          4,
        ),
      );
      const items = legend().filter((i) => i.text === "a" || i.text === "b");
      expect(items).toEqual([
        { text: "a", dim: false, swatch: false },
        { text: "b", dim: true, swatch: true },
      ]);
      root!.unmount();
      root = undefined;
    }
  });

  it("pie — a hidden category leaves the slices; the rest keep their colours", async () => {
    draw({
      chartType: "pie",
      color: undefined,
      hiddenSeries: [chartCategoryIdentity("Mon")],
    });
    await vi.waitFor(() =>
      expect(
        host!.querySelectorAll(".recharts-pie-sector .recharts-sector").length,
      ).toBe(3),
    );
    const fills = [
      ...host!.querySelectorAll(".recharts-pie-sector .recharts-sector"),
    ].map((el) => el.getAttribute("fill"));
    // 손계산: Mon (색 자리 0) 을 숨기면 Tue · Wed · Thu 는 숨김 전 자리 1 · 2 · 3 (CSS 변수는 1 부터 — 2 · 3 · 4).
    expect(fills).toEqual(
      [2, 3, 4].map((n) => `var(--chart-series-${n}, currentColor)`),
    );
    expect(legend().find((i) => i.text === "Mon")).toMatchObject({
      dim: true,
    });
  });

  it("everything hidden — 「No data」 with the dimmed legend", async () => {
    draw({
      chartType: "bar",
      hiddenSeries: [seriesIdentity("group", "a"), B],
    });
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-hidden-empty]")).not.toBeNull(),
    );
    expect(host!.textContent).toContain("No data");
    expect(legend().map((i) => [i.text, i.dim])).toEqual([
      ["a", true],
      ["b", true],
    ]);
  });
  it("pre-hide series count — radial keeps series colours, 100% stack stays full with one series left", async () => {
    // radial 두 시리즈 중 b 를 숨기면 남은 a 의 고리는 시리즈 색 1 번 변수 (범주색 1 · 2 · 3 · 4 가 아니다).
    draw({ chartType: "radial", hiddenSeries: [B] });
    await vi.waitFor(() =>
      expect(
        host!.querySelectorAll(".recharts-radial-bar-sector").length,
      ).toBe(4),
    );
    const rings = new Set(
      [...host!.querySelectorAll(".recharts-radial-bar-sector")].map((el) => {
        const paint =
          el.querySelector("stop")?.getAttribute("style") ??
          el.getAttribute("fill") ??
          "";
        return paint.match(/--chart-series-\d+/)?.[0] ?? paint;
      }),
    );
    expect(rings).toEqual(new Set(["--chart-series-1"]));
    root!.unmount();
    root = undefined;
    // 100% 누적에서 b 를 숨기면 a 막대 넷이 모두 같은 (그림 영역 전체) 높이 — 원래 값 1 · 4 · 5 · 8 로 돌아가지 않는다.
    draw({ chartType: "bar", stackType: "expand", hiddenSeries: [B] });
    await vi.waitFor(() =>
      expect(host!.querySelectorAll(".recharts-bar-rectangle").length).toBe(4),
    );
    await vi.waitFor(() => {
      const heights = [
        ...host!.querySelectorAll<SVGGraphicsElement>(
          ".recharts-bar-rectangle path, .recharts-bar-rectangle rect",
        ),
      ]
        .map((el) => Math.round(el.getBBox().height))
        // (막대 안 높이 0 요소 — 막대 칠 층이 아니다.)
        .filter((h) => h > 0);
      expect(heights).toHaveLength(4);
      expect(new Set(heights).size).toBe(1);
    });
  });
});
