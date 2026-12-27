/**
 * ADR-352 Phase 7 — 프리셋 고르기: 지금 데이터로 그린 그림마다 이름이 있고, 필요한 필드가 없으면 못 고르고 이유가 보이며, 고른 것을 다시
 * 눌러도 적용된다. 그림의 색은 문서 테마의 값이다 (빌더 문서에는 차트 변수가 없다).
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  createChartInitialProps,
  getChartDescriptor,
  loadChartFamily,
  type ChartRow,
} from "@composition/rendering";
import { __setChartFamilyLoaderForTest } from "../../../../../../../packages/rendering/src/chart/families/registry";
import { I18nProvider } from "@/i18n";
import ChartPresetGrid from "../ChartPresetGrid";

afterEach(cleanup);
beforeAll(async () => {
  await loadChartFamily("layers");
  await loadChartFamily("look");
});

const bar = getChartDescriptor("bar");
/** Canvas 가 그리는 입력 — 역할까지 풀린 props. */
const props: Record<string, unknown> = {
  ...createChartInitialProps("bar"),
  dimension: "category",
  metric: "value",
  color: "series",
};
const rows: ChartRow[] = ["Mon", "Tue", "Wed"].flatMap((category, i) =>
  ["A", "B"].map((series, k) => ({ category, series, value: 10 + i * 4 + k })),
);

const open = (
  data: readonly ChartRow[] = rows,
  selected = "stacked",
  own: Record<string, unknown> = {},
) => {
  const onPick = vi.fn();
  render(
    <I18nProvider>
      <ChartPresetGrid
        label="Preset"
        presets={bar.presets}
        selected={selected}
        data={{ props: { ...props, ...own }, rows: data }}
        labelOf={(label) => label}
        needs={(fields) => `Needs ${fields}`}
        onPick={onPick}
      />
    </I18nProvider>,
  );
  return onPick;
};

describe("ChartPresetGrid", () => {
  it("프리셋마다 그림과 이름, 지금 것이 골라져 있다", () => {
    open();
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent)).toHaveLength(bar.presets.length);
    for (const option of options) {
      const svg = option.querySelector("svg")!;
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      expect(svg.querySelectorAll("path, rect").length).toBeGreaterThan(0);
    }
    expect(
      options.filter((o) => o.getAttribute("aria-selected") === "true"),
    ).toHaveLength(1);
    const colors = screen.getByRole("listbox").getAttribute("style") ?? "";
    expect(colors).toMatch(/--chart-series-1:\s*\S/);
    expect(colors).toMatch(/--chart-grid:\s*\S/);
    expect(colors).not.toContain("undefined");
  });
  it("다른 것을 누르면 그것을, 고른 것을 다시 누르면 그것을 다시 적용한다", () => {
    const onPick = open();
    fireEvent.click(screen.getByRole("option", { name: "Horizontal" }));
    fireEvent.click(screen.getByRole("option", { name: "Stacked" }));
    expect(onPick.mock.calls.map(([preset]) => preset.id)).toEqual([
      "horizontal",
      "stacked",
    ]);
  });
  it("값 필드가 없는 데이터 — 못 고르고 이유를 말한다", () => {
    const onPick = open([{ category: "A" }, { category: "B" }]);
    for (const option of screen.getAllByRole("option")) {
      expect(option.getAttribute("aria-disabled")).toBe("true");
      expect(option.textContent).toMatch(/Needs \S/);
      fireEvent.click(option);
    }
    expect(onPick).not.toHaveBeenCalled();
  });
  it("행이 없는 차트는 막지 않는다", () => {
    const onPick = open([]);
    fireEvent.click(screen.getByRole("option", { name: "Horizontal" }));
    expect(onPick).toHaveBeenCalledTimes(1);
  });
  it("그리는 묶음을 받지 못해도 한 번만 청한다", async () => {
    let asked = 0;
    const restore = __setChartFamilyLoaderForTest("layers", () => {
      asked += 1;
      return Promise.reject(new Error("offline"));
    });
    try {
      open(rows, "stacked", {
        layers: [{ id: "L1", type: "line", value: "value" }],
      });
      for (let i = 0; i < 10; i += 1)
        await act(() => new Promise((done) => setTimeout(done, 0)));
      expect(asked).toBe(1);
      expect(screen.getAllByRole("option")).toHaveLength(bar.presets.length);
    } finally {
      restore();
      await loadChartFamily("layers");
    }
  });
});
