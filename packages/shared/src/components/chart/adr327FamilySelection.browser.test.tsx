/**
 * ADR-327 Phase 2-e — the DOM family host (FamilySceneHost) paints the rest of a selection neutral as the
 * Canvas scene does (`applySceneSelection` — one scene paint both consumers draw, HC2), from the run
 * value (`selectedKeys`) or the authored default (`defaultSelectedKeys`).
 *
 * Oracle = 하드코딩 on the fixtures: Bar List 4 items, one chosen → 1 coloured bar, 3 neutral. Sonar 4
 * categories × 2 series, one cell chosen → 1 coloured bar, 7 neutral.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChartRow } from "@composition/rendering";
import { Chart } from "../Chart";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

const ITEMS: ChartRow[] = [
  { category: "Mon", value: 4 },
  { category: "Tue", value: 3 },
  { category: "Wed", value: 2 },
  { category: "Thu", value: 1 },
];
const CELLS: ChartRow[] = [
  { category: "Mon", series: "up", value: 1 },
  { category: "Mon", series: "down", value: 3 },
  { category: "Tue", series: "up", value: 5 },
  { category: "Tue", series: "down", value: 2 },
  { category: "Wed", series: "up", value: 4 },
  { category: "Wed", series: "down", value: 6 },
  { category: "Thu", series: "up", value: 8 },
  { category: "Thu", series: "down", value: 9 },
];
const NEUTRAL = "var(--chart-others";
const OWN = "var(--chart-series-";

function draw(props: Record<string, unknown>, data: ChartRow[]) {
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(
    <Chart
      dimension="category"
      metric="value"
      selectionMode="multiple"
      showLegend={false}
      isAnimationActive={false}
      {...(props as object)}
      data={data}
      style={{ width: 480, height: 320 }}
    />,
  );
}

/** 그림 표식의 칠 — `fill` 속성, gradient 칠이면 첫 `stop` 의 색. */
function fills(): { own: number; neutral: number } {
  let own = 0;
  let neutral = 0;
  for (const el of host!.querySelectorAll<SVGElement>(
    "[data-chart-mark-count] rect, [data-chart-mark-count] path",
  )) {
    const fill = el.getAttribute("fill") ?? "";
    const paint = fill.startsWith("url(#")
      ? (host!
          .querySelector(`[id="${fill.slice(5, -1)}"] stop`)
          ?.getAttribute("style") ?? "")
      : fill;
    if (paint.includes(NEUTRAL)) neutral++;
    else if (paint.includes(OWN)) own++;
  }
  return { own, neutral };
}

describe("ADR-327 2-e — DOM family host paints the selection", () => {
  it("Bar List — one item chosen (run value and default): 1 coloured, 3 neutral", async () => {
    for (const props of [
      { selectedKeys: [JSON.stringify(["Tue"])] },
      { defaultSelectedKeys: [JSON.stringify(["Tue"])] },
    ]) {
      draw({ chartType: "barList", ...props }, ITEMS);
      await vi.waitFor(() => expect(fills()).toEqual({ own: 1, neutral: 3 }));
      root!.unmount();
      root = undefined;
    }
    // (선택 없음 — 모두 제 색.)
    draw({ chartType: "barList" }, ITEMS);
    await vi.waitFor(() => expect(fills()).toEqual({ own: 4, neutral: 0 }));
  });

  it("Sonar — one cell chosen (part key): 1 coloured, 7 neutral; a change repaints", async () => {
    draw(
      {
        chartType: "sonar",
        color: "series",
        selectedKeys: [JSON.stringify(["Wed", "down"])],
      },
      CELLS,
    );
    await vi.waitFor(() => expect(fills()).toEqual({ own: 1, neutral: 7 }));
    draw(
      {
        chartType: "sonar",
        color: "series",
        selectedKeys: [
          JSON.stringify(["Wed", "down"]),
          JSON.stringify(["Mon", "up"]),
        ],
      },
      CELLS,
    );
    await vi.waitFor(() => expect(fills()).toEqual({ own: 2, neutral: 6 }));
  });
});
