/**
 * ADR-327 Phase 4 — 범례 토글 · 시리즈 숨김 · 강조 Do (breakdown §10 Phase 4). The whole Preview path: the palette
 * Chart, its props, rules, the session. jsdom has no layout — a 480 × 320 box.
 *
 * 불변식:
 * 1. `legendToggle` 이 켜진 Chart 는 범례 항목마다 RAC ToggleButton 하나 (이름 = 범례 글자, 눌림 = 보임). 끄면 없다 (HC1).
 * 2. 토글을 누르면 그 항목이 숨고 (실행 값 `hiddenSeries`), When 「숨긴 시리즈가 바뀔 때」 가 `!event.keys` 로 실행된다.
 * 3. Do 시리즈 숨기기 · 보이기 · 모두 보이기가 같은 실행 값을 바꾼다 (토글의 눌림이 따라온다).
 * 4. Do 강조는 그림을 바꾸고, 강조 지우기는 처음 그림으로 돌린다.
 */
import { act, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { seriesIdentity } from "@composition/rendering";
import { openAdr280Preview } from "./support/adr280Harness";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function chartBox() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 480, height: 320 }),
  );
  if (typeof window.matchMedia !== "function")
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          matches: true,
          media: query,
          addEventListener() {},
          removeEventListener() {},
        }) as unknown as MediaQueryList,
    );
  if (typeof ResizeObserver === "undefined")
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    );
}

const ROWS = [
  { category: "Mon", series: "a", value: 1 },
  { category: "Mon", series: "b", value: 3 },
  { category: "Tue", series: "a", value: 5 },
  { category: "Tue", series: "b", value: 2 },
];
const A = seriesIdentity("group", "a");
const B = seriesIdentity("group", "b");

const BAR = {
  chartType: "bar",
  dimension: "category",
  metric: "value",
  color: "series",
  showLegend: true,
  isAnimationActive: false,
  data: ROWS,
};

/** 한 Chart 의 범례 토글 — 이름 · 눌림. */
function toggles(chart: HTMLElement | null) {
  return [
    ...(chart?.querySelectorAll<HTMLElement>("[data-chart-legend-toggle]") ??
      []),
  ].map((button) => [
    button.getAttribute("aria-label"),
    button.getAttribute("aria-pressed"),
  ]);
}

describe("ADR-327 Phase 4 — legend toggle", () => {
  it("1 · legendToggle off → no toggles (HC1); on → one ToggleButton per legend item", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    chartBox();
    const h = await openAdr280Preview(["Chart"]);
    const chart = h.ids[0] as NodeId;
    h.declare(chart, BAR as never);
    await waitFor(() =>
      expect(h.element(chart)?.querySelector("svg")).not.toBeNull(),
    );
    expect(toggles(h.element(chart))).toEqual([]);
    h.declare(chart, { legendToggle: true });
    await waitFor(() =>
      expect(toggles(h.element(chart))).toEqual([
        ["a", "true"],
        ["b", "true"],
      ]),
    );
    h.view.unmount();
  });

  it("2 · pressing a toggle hides the item and runs 「On hidden series change」 with !event.keys", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    chartBox();
    const h = await openAdr280Preview(["Chart", "Chart"]);
    const [left, right] = h.ids as [NodeId, NodeId];
    h.declare(left, { ...BAR, legendToggle: true } as never);
    h.declare(right, { ...BAR, legendToggle: true } as never);
    // (왼쪽 Chart 의 숨김을 오른쪽 Chart 에 그대로 — When 의 `keys` 인자가 Do 시리즈 숨기기의 값.)
    h.rule(left, "onHiddenSeriesChange", {
      opcode: "capability",
      target: { nodeId: right },
      capabilityId: "hideSeries",
      value: "!event.keys",
    } as never);
    const button = await waitFor(() => {
      const found = h
        .element(left)
        ?.querySelector<HTMLElement>(
          '[data-chart-legend-toggle][aria-label="b"]',
        );
      expect(found).toBeTruthy();
      return found!;
    });
    act(() => {
      fireEvent.click(button);
    });
    await waitFor(() =>
      expect(toggles(h.element(left))).toEqual([
        ["a", "true"],
        ["b", "false"],
      ]),
    );
    await waitFor(() =>
      expect(toggles(h.element(right))).toEqual([
        ["a", "true"],
        ["b", "false"],
      ]),
    );
    // 다시 누르면 보인다 — 오른쪽은 Do 「숨기기」 라 그대로 (보이기는 Do 「보이기」 의 몫).
    act(() => {
      fireEvent.click(button);
    });
    await waitFor(() =>
      expect(toggles(h.element(left))).toEqual([
        ["a", "true"],
        ["b", "true"],
      ]),
    );
    h.view.unmount();
  });

  it("3 · Do hide · show · show all write the same runtime value", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    chartBox();
    const h = await openAdr280Preview(["Chart", "Button", "Button", "Button"]);
    const [chart, hide, show, all] = h.ids as [NodeId, NodeId, NodeId, NodeId];
    h.declare(chart, { ...BAR, legendToggle: true } as never);
    h.rule(hide, "onPress", {
      opcode: "capability",
      target: { nodeId: chart },
      capabilityId: "hideSeries",
      value: B,
    } as never);
    h.rule(show, "onPress", {
      opcode: "capability",
      target: { nodeId: chart },
      capabilityId: "showSeries",
      value: B,
    } as never);
    h.rule(all, "onPress", {
      opcode: "capability",
      target: { nodeId: chart },
      capabilityId: "showAllSeries",
    } as never);
    const press = (id: NodeId) =>
      act(() => {
        fireEvent.click(h.element(id)!);
      });
    await waitFor(() => expect(toggles(h.element(chart))).toHaveLength(2));
    press(hide);
    await waitFor(() =>
      expect(toggles(h.element(chart))).toEqual([
        ["a", "true"],
        ["b", "false"],
      ]),
    );
    press(show);
    await waitFor(() =>
      expect(toggles(h.element(chart))).toEqual([
        ["a", "true"],
        ["b", "true"],
      ]),
    );
    // (토글로 a 를, Do 로 b 를 숨긴 뒤 모두 보이기.)
    act(() => {
      fireEvent.click(
        h
          .element(chart)!
          .querySelector<HTMLElement>(
            '[data-chart-legend-toggle][aria-label="a"]',
          )!,
      );
    });
    press(hide);
    await waitFor(() =>
      expect(toggles(h.element(chart))).toEqual([
        ["a", "false"],
        ["b", "false"],
      ]),
    );
    press(all);
    await waitFor(() =>
      expect(toggles(h.element(chart))).toEqual([
        ["a", "true"],
        ["b", "true"],
      ]),
    );
    void A;
    h.view.unmount();
  });

  it("4 · Do highlight changes the drawing; clear highlight restores it", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    chartBox();
    const h = await openAdr280Preview(["Chart", "Button", "Button"]);
    const [chart, mark, clear] = h.ids as [NodeId, NodeId, NodeId];
    h.declare(chart, { ...BAR, color: "", dimension: "category" } as never);
    h.rule(mark, "onPress", {
      opcode: "capability",
      target: { nodeId: chart },
      capabilityId: "highlightItem",
      value: "max",
    } as never);
    h.rule(clear, "onPress", {
      opcode: "capability",
      target: { nodeId: chart },
      capabilityId: "clearHighlight",
    } as never);
    // (React `useId` 의 id 는 다시 그릴 때마다 바뀐다 — 그림만 비교한다.)
    const drawing = () =>
      h
        .element(chart)
        ?.querySelector("svg")
        ?.innerHTML.replace(/_r_[0-9a-z]+_/g, "_r_");
    const before = await waitFor(() => {
      const svg = drawing();
      expect(svg).toBeTruthy();
      return svg!;
    });
    act(() => {
      fireEvent.click(h.element(mark)!);
    });
    await waitFor(() => expect(drawing()).not.toBe(before));
    act(() => {
      fireEvent.click(h.element(clear)!);
    });
    await waitFor(() => expect(drawing()).toBe(before));
    h.view.unmount();
  });
});
