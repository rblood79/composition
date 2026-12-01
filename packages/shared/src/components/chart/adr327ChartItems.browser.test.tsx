/**
 * ADR-327 Decision 5 (F8) — `!item` reads the Chart as drawn: a computed mark's item (a histogram bin)
 * comes from the targets the DOM host's scene gave for the rows it drew (`rememberChartTargets`),
 * looked up by the rows array the Chart was given (`data` — the record's). jsdom cannot size a Chart;
 * this runs in the browser. Oracle = the source's values (손계산 — 6 values, counts sum to 6).
 * Also: a zoom keeps the source's row keys parallel to the rows it keeps (`dataKeys`).
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { loadChartFamily, type ChartRow } from "@composition/rendering";
import { Chart } from "../Chart";
import { catalogChartItems } from "../../catalog/runtime/chartItems";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});
beforeAll(async () => {
  await loadChartFamily("distribution");
  await loadChartFamily("geo");
});

const VALUES = [1, 2, 3, 11, 12, 30];

describe("ADR-327 F8 — a drawn histogram's bins are its `!item`", () => {
  it("the items are the drawn bins (start · end · count), found by the rows array the Chart drew", async () => {
    const rows: ChartRow[] = VALUES.map((v, i) => ({ id: `r${i + 1}`, v }));
    const props = {
      chartType: "histogram",
      metric: "v",
      color: "",
      showTooltip: true,
      selectionMode: "single",
    } as const;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    root.render(
      <Chart {...props} data={rows} style={{ width: 480, height: 300 }} />,
    );
    await vi.waitFor(
      () => expect(host!.querySelector("[data-chart-family]")).not.toBeNull(),
      { timeout: 5000 },
    );
    await vi.waitFor(
      () =>
        expect(
          catalogChartItems({ ...props, data: rows }, "all")?.length,
        ).toBeGreaterThan(0),
      { timeout: 5000 },
    );
    const items = catalogChartItems({ ...props, data: rows }, "all")! as {
      binStart: number;
      binEnd: number;
      count: number;
    }[];
    expect(items.reduce((sum, item) => sum + item.count, 0)).toBe(
      VALUES.length,
    );
    // (A bin is [start, end) — the last one takes its end too.)
    const lastEnd = Math.max(...items.map((item) => item.binEnd));
    for (const item of items)
      expect(item.count).toBe(
        VALUES.filter(
          (v) =>
            v >= item.binStart &&
            (v < item.binEnd || (item.binEnd === lastEnd && v === lastEnd)),
        ).length,
      );
    // Another array of the same rows was not drawn — nothing is made up for it.
    expect(
      catalogChartItems({ ...props, data: rows.map((r) => ({ ...r })) }, "all"),
    ).toEqual([]);
  });

  it("수리 검증 2 M3 — a map that drew no mark (every point off the globe) has no items", async () => {
    const rows: ChartRow[] = [{ id: "bad", name: "bad", lon: 0, lat: 99 }];
    const props = {
      chartType: "map",
      dimension: "lon",
      metric: "lat",
      labelField: "name",
      showTooltip: true,
    } as const;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    root.render(
      <Chart {...props} data={rows} style={{ width: 480, height: 300 }} />,
    );
    await vi.waitFor(
      () => expect(host!.querySelector("[data-chart-family]")).not.toBeNull(),
      { timeout: 5000 },
    );
    await vi.waitFor(
      () =>
        expect(catalogChartItems({ ...props, data: rows }, "all")).toEqual([]),
      { timeout: 5000 },
    );
  });
});
