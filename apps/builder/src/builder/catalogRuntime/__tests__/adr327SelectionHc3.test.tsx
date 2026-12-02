/**
 * ADR-327 Phase 2-c HC3 — a selection change in the Recharts host repaints only: the model
 * (`resolveChartData`) and the hover scene (`computeChartScene`) are not solved again. The browser
 * test cannot count these calls (no `vi.mock` there), so this unit (jsdom) counts them.
 * Phase 2-e — the same for a family kind (FamilySceneHost): the scene is solved once and only the
 * scene paint (`applySceneSelection`) runs again.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as rendering from "@composition/rendering";
import type { ChartProps, ChartRow } from "@composition/rendering";
import { RechartsChart } from "@composition/shared/components/chart/RechartsChart";

// (jsdom has no matchMedia — the host reads the reduced-motion query. Hoisted: before the imports.)
vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

vi.mock("@composition/rendering", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@composition/rendering")>();
  return {
    ...actual,
    resolveChartData: vi.fn(actual.resolveChartData),
    computeChartScene: vi.fn(actual.computeChartScene),
    applyChartSelection: vi.fn(actual.applyChartSelection),
    applySceneSelection: vi.fn(actual.applySceneSelection),
  };
});

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const ROWS: ChartRow[] = [
  { category: "Mon", series: "a", value: 1 },
  { category: "Mon", series: "b", value: 3 },
  { category: "Tue", series: "a", value: 5 },
  { category: "Tue", series: "b", value: 2 },
];
const PROPS = {
  ...rendering.CHART_DEFAULT_PROPS,
  chartType: "bar",
  dimension: "category",
  metric: "value",
  color: "series",
  selectionMode: "multiple",
  showTooltip: true,
} as ChartProps;
// (Same object across renders — `Chart` keeps its measured size stable the same way.)
const SIZE = { width: 480, height: 320 };
const key = (category: string, series: string) =>
  JSON.stringify([category, series]);

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
});

function draw(
  selectedKeys: readonly string[],
  props: ChartProps = PROPS,
  rows: readonly ChartRow[] = ROWS,
) {
  root!.render(
    <RechartsChart
      props={props}
      rows={rows}
      size={SIZE}
      metrics={rendering.CHART_DEFAULT_METRICS}
      label="chart"
      renderWindowTrack={() => null}
      selectedKeys={selectedKeys}
    />,
  );
}

describe("ADR-327 2-c HC3 — selection change = paint only", () => {
  it("model and scene are not solved again; the paint transform runs", () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => draw([key("Mon", "a")]));
    const model = vi.mocked(rendering.resolveChartData).mock.calls.length;
    const scene = vi.mocked(rendering.computeChartScene).mock.calls.length;
    const paint = vi.mocked(rendering.applyChartSelection).mock.calls.length;
    expect(model).toBeGreaterThan(0);
    expect(scene).toBeGreaterThan(0);
    expect(paint).toBeGreaterThan(0);

    act(() => draw([key("Mon", "a"), key("Tue", "b")]));
    expect(vi.mocked(rendering.resolveChartData).mock.calls.length).toBe(model);
    expect(vi.mocked(rendering.computeChartScene).mock.calls.length).toBe(
      scene,
    );
    // (The paint did run again — the change is not lost.)
    expect(
      vi.mocked(rendering.applyChartSelection).mock.calls.length,
    ).toBeGreaterThan(paint);
  });
});

describe("ADR-327 2-e HC3 — family selection change = scene paint only", () => {
  it("the family scene is not solved again; the scene paint runs", async () => {
    const family = await rendering.loadChartFamily("category");
    const props = {
      ...rendering.CHART_DEFAULT_PROPS,
      chartType: "barList",
      ...family.sampleProps("barList"),
      selectionMode: "multiple",
      showTooltip: true,
    } as ChartProps;
    const rows = family.sample("barList");
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const first = JSON.stringify([rows[0]![props.dimension as string]]);
    const second = JSON.stringify([rows[1]![props.dimension as string]]);
    // (선택이 비었다 → 생겼다: 강조가 없는 Chart 는 칠만 — scene 을 다시 풀지 않는다.)
    act(() => draw([], props, rows));
    const empty = vi.mocked(rendering.computeChartScene).mock.calls.length;
    act(() => draw([first], props, rows));
    const scene = vi.mocked(rendering.computeChartScene).mock.calls.length;
    expect(scene).toBe(empty);
    const paint = vi.mocked(rendering.applySceneSelection).mock.calls.length;
    expect(scene).toBeGreaterThan(0);
    expect(paint).toBeGreaterThan(0);

    act(() => draw([first, second], props, rows));
    expect(vi.mocked(rendering.computeChartScene).mock.calls.length).toBe(
      scene,
    );
    expect(
      vi.mocked(rendering.applySceneSelection).mock.calls.length,
    ).toBeGreaterThan(paint);
  });
});
