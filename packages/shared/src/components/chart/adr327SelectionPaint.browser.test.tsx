/**
 * ADR-327 Phase 2-c — the DOM host (Recharts) paints the rest of a selection neutral as the scene does
 * (`applyChartSelection` — one grid transform both consumers read, HC2), and a selection change
 * repaints only (HC3 — the bars keep their shapes: no entry animation again —
 * the model and the Recharts data are not re-solved).
 *
 * Oracle = 손계산 on the fixture (4 categories × 2 series, one cell chosen → 1 coloured, 7 neutral),
 * not the scene's own output.
 */
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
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
const key = (category: string, series: string) =>
  JSON.stringify([category, series]);
const NEUTRAL = "var(--chart-others";
const OWN = "var(--chart-series-";

type Props = Record<string, unknown>;
function draw(props: Props, selectedKeys?: readonly string[]) {
  const element = (
    <Chart
      dimension="category"
      metric="value"
      color="series"
      selectionMode="multiple"
      showLegend={false}
      {...(props as object)}
      {...(selectedKeys ? { selectedKeys } : {})}
      data={ROWS}
      style={{ width: 480, height: 320 }}
    />
  );
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(element);
}

/**
 * 그림의 칠 — `fill` 속성, 막대는 채우기 gradient 의 색 (`stop-color`). 점 path (overlay · 산점도) 는 원 수만큼 센다.
 */
function fills(selector: string): { own: number; neutral: number } {
  let own = 0;
  let neutral = 0;
  for (const el of host!.querySelectorAll<SVGElement>(selector)) {
    const fill =
      el.querySelector("stop")?.getAttribute("style") ??
      el.getAttribute("fill") ??
      "";
    const n =
      el.tagName === "path" &&
      el.closest("[data-chart-selection-dots], [data-chart-scatter]")
        ? (el.getAttribute("d")!.match(/Z/g) ?? []).length
        : 1;
    if (fill.includes(NEUTRAL)) neutral += n;
    else if (fill.includes(OWN)) own += n;
  }
  return { own, neutral };
}
const strokes = (selector: string) =>
  [...host!.querySelectorAll<SVGElement>(selector)].map((el) =>
    (el.getAttribute("stroke") ?? "").startsWith(NEUTRAL) ? "neutral" : "own",
  );

async function settled(selector: string, count: number) {
  await vi.waitFor(
    () =>
      expect(
        host!.querySelectorAll(selector).length,
        selector,
      ).toBeGreaterThanOrEqual(count),
    { timeout: 5000 },
  );
}

describe("ADR-327 2-c — DOM host paints the rest neutral", () => {
  it("bar — the chosen cell only (series colour and by-category colour)", async () => {
    for (const colorBy of ["series", "category"]) {
      draw({ chartType: "bar", colorBy, isAnimationActive: false }, [
        key("Wed", "b"),
      ]);
      await settled(".recharts-bar-rectangle", 8);
      await vi.waitFor(() =>
        expect(fills(".recharts-bar-rectangle"), colorBy).toEqual({
          own: 1,
          neutral: 7,
        }),
      );
      root!.unmount();
      root = undefined;
    }
  });

  it("line — the series with a chosen part keeps its line; dots per part", async () => {
    draw({ chartType: "line", showDots: true, isAnimationActive: false }, [
      key("Tue", "a"),
    ]);
    await settled(".recharts-line-curve", 2);
    await vi.waitFor(() =>
      expect(strokes(".recharts-line-curve").sort()).toEqual([
        "neutral",
        "own",
      ]),
    );
    // (While selecting, the overlay draws every series' dots — neutral paths first, the chosen dot last, so a later
    //   series' neutral dot never covers it; Recharts draws no dots.)
    // (점마다 원 셋 — 점 · 고리의 바깥 · 안쪽.)
    expect(fills("[data-chart-selection-dots] path")).toEqual({
      own: 3,
      neutral: 21,
    });
    const order = [
      ...host!.querySelectorAll("[data-chart-selection-dots] path"),
    ].map((el) => (el.getAttribute("fill")!.includes(NEUTRAL) ? "n" : "o"));
    expect(order.at(-1)).toBe("o");
    expect(order.indexOf("o")).toBe(order.length - 1);
    expect(
      host!.querySelectorAll(".recharts-line-dots .recharts-dot"),
    ).toHaveLength(0);
  });

  it("scatter · pie · radial · radar — the chosen mark only", async () => {
    const scatterRows = ROWS.map((row, i) => ({ ...row, id: `p${i}` }));
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    root.render(
      <Chart
        chartType="scatter"
        dimension="value"
        metric="value"
        color=""
        idKey="id"
        selectionMode="single"
        selectedKeys={["p3"]}
        showLegend={false}
        data={scatterRows}
        style={{ width: 480, height: 320 }}
      />,
    );
    await settled("[data-chart-scatter] path", 2);
    // 점 8 개 가운데 고른 점 1 — 점마다 닫힌 subpath 셋 (점 + 바깥 고리의 두 원, ADR-352 rule `chart.pointRing`).
    expect(fills("[data-chart-scatter] path")).toEqual({
      own: 1 * 3,
      neutral: 7 * 3,
    });
    root.unmount();
    root = undefined;

    // (Sized scatter — the extras' dots: the chosen point only, not its whole series.)
    host.remove();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    root.render(
      <Chart
        chartType="scatter"
        dimension="value"
        metric="value"
        color=""
        idKey="id"
        sizeField="value"
        selectionMode="single"
        selectedKeys={["p3"]}
        showLegend={false}
        data={scatterRows}
        style={{ width: 480, height: 320 }}
      />,
    );
    await settled("[data-chart-scatter] path", 2);
    // 크기를 실은 점 (`sizeField`) 은 고리가 없다 — 점 하나에 subpath 하나.
    expect(fills("[data-chart-scatter] path")).toEqual({ own: 1, neutral: 7 });
    root.unmount();
    root = undefined;

    // (Stacked — a ring per series: the chosen ring piece only.)
    draw({ chartType: "pie", stackType: "stacked", isAnimationActive: false }, [
      key("Wed", "a"),
    ]);
    await settled(".recharts-pie-sector .recharts-sector", 8);
    await vi.waitFor(() =>
      expect(fills(".recharts-pie-sector .recharts-sector")).toEqual({
        own: 1,
        neutral: 7,
      }),
    );
    root!.unmount();
    root = undefined;

    draw({ chartType: "radial", isAnimationActive: false }, [key("Wed", "a")]);
    await settled(".recharts-radial-bar-sector", 8);
    await vi.waitFor(() =>
      expect(fills(".recharts-radial-bar-sector")).toEqual({
        own: 1,
        neutral: 7,
      }),
    );
    root!.unmount();
    root = undefined;

    // (Radar — oracle = where Recharts draws its own dots with no selection; while selecting, the overlay draws
    //   every vertex at those spots, neutral paths first.)
    draw({ chartType: "radar", showDots: true, isAnimationActive: false });
    // (An active dot is no dot of the series — as below.)
    const own = "circle.recharts-dot:not(.recharts-active-dot *)";
    await settled(own, 8);
    const spots = [...host!.querySelectorAll(own)]
      .map((el) => [
        Number(el.getAttribute("cx")),
        Number(el.getAttribute("cy")),
      ])
      .sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);
    draw({ chartType: "radar", showDots: true, isAnimationActive: false }, [
      key("Mon", "b"),
    ]);
    await vi.waitFor(() =>
      expect(fills("[data-chart-selection-dots] path")).toEqual({
        own: 1,
        neutral: 7,
      }),
    );
    // (Recharts drops its own dots a render after the overlay paints — wait for it, not assert at once.)
    await vi.waitFor(() =>
      // (An active dot is no dot of the series — the pointer an earlier test left may rest on the chart.)
      expect(
        host!.querySelectorAll(
          "circle.recharts-dot:not(.recharts-active-dot *)",
        ),
      ).toHaveLength(0),
    );
    const drawn = [
      ...host!.querySelectorAll("[data-chart-selection-dots] path"),
    ]
      .flatMap((el) =>
        [
          ...el
            .getAttribute("d")!
            .matchAll(/M (-?[\d.]+) (-?[\d.]+) A ([\d.]+) /g),
        ].map((m) => [Number(m[1]) + Number(m[3]), Number(m[2])]),
      )
      .sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);
    expect(drawn).toHaveLength(spots.length);
    drawn.forEach((at, i) => {
      expect(Math.abs(at[0]! - spots[i]![0]!), `x ${i}`).toBeLessThan(0.6);
      expect(Math.abs(at[1]! - spots[i]![1]!), `y ${i}`).toBeLessThan(0.6);
    });
    const order = [
      ...host!.querySelectorAll("[data-chart-selection-dots] path"),
    ].map((el) => (el.getAttribute("fill")!.includes(NEUTRAL) ? "n" : "o"));
    expect(order.indexOf("o")).toBe(order.length - 1);
  });

  it("HC3 — a selection change repaints the same shapes (no entry animation again)", async () => {
    const props = { chartType: "bar", showTooltip: true };
    draw(props, [key("Mon", "a")]);
    await settled(".recharts-bar-rectangle", 8);
    // (Wait for the entry animation to end — the shapes stop changing.)
    let last = "";
    await vi.waitFor(
      () => {
        const now = [...host!.querySelectorAll(".recharts-bar-rectangle path")]
          .map((el) => el.getAttribute("d"))
          .join("|");
        const same = now === last;
        last = now;
        expect(same).toBe(true);
      },
      { timeout: 5000, interval: 200 },
    );
    const shapes = [
      ...host!.querySelectorAll(".recharts-bar-rectangle path"),
    ].map((el) => el.getAttribute("d"));
    await act(async () => draw(props, [key("Mon", "a"), key("Thu", "b")]));
    // (Right after the change — an entry animation again would start the bars from the base line.)
    expect(
      [...host!.querySelectorAll(".recharts-bar-rectangle path")].map((el) =>
        el.getAttribute("d"),
      ),
    ).toEqual(shapes);
    expect(fills(".recharts-bar-rectangle")).toEqual({
      own: 2,
      neutral: 6,
    });
  });

  it("HC1 — no selection keeps the series colours", async () => {
    draw({ chartType: "bar", isAnimationActive: false });
    await settled(".recharts-bar-rectangle", 8);
    expect(fills(".recharts-bar-rectangle")).toEqual({
      own: 8,
      neutral: 0,
    });
  });
});
