/**
 * Chart 색 편집 — Series 표의 색 견본과 범주별 색 (`ChartCategoryColorControls`).
 *
 * 1. 색 선택지마다 고른 팔레트의 색 견본 (문서 테마 값 — CSS 변수가 아니다), 「기본」 은 그 항목의 기본색.
 * 2. 범주별 색은 정한 범주만 저장하고 다른 항목 (시리즈 설정) 을 남긴다. 「기본」 은 항목을 지운다.
 * 3. 범주가 많으면 나눠 연다 — 색을 정한 범주는 늘 보인다.
 * 4. 시리즈 표를 고쳐도 범주 항목이 남는다.
 * 5. 다른 항목이 쓰는 색은 목록에서 비활성 — 시리즈 표 · 범주 색. 빈 색이 없으면 열어 두고 고르면 맞바뀐다.
 */
import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  chartCategoryIdentity,
  CHART_CATEGORICAL_COUNT,
  seriesIdentity,
  type ChartCategoryColorItem,
} from "@composition/rendering";
import type { ResolvedField } from "@composition/shared";
import { I18nProvider } from "@/i18n";
import { ChartCategoryColorControls } from "../ChartCategoryColorControls";
import { ChartSeriesControls } from "../ChartSeriesControls";
import { useChartPaletteChoices } from "../useChartPaletteChoices";

afterEach(cleanup);

const wrapper = ({ children }: { children: ReactNode }) => (
  <I18nProvider initialLocale="en-US">{children}</I18nProvider>
);
const choicesOf = (palette?: string) =>
  renderHook(() => useChartPaletteChoices(palette, 8), { wrapper }).result
    .current;
const field = (key: string, currentValue: unknown) =>
  ({ key, currentValue, isOverridden: true }) as unknown as ResolvedField;
const cat = chartCategoryIdentity;
const itemsOf = (names: string[]): ChartCategoryColorItem[] =>
  names.map((name, i) => ({
    id: cat(name),
    label: name,
    seriesIndex: i % 8,
    defaultIndex: i % 8,
  }));
const triggerOf = (label: string) =>
  [...document.querySelectorAll("fieldset")]
    .find((el) => el.querySelector("legend")?.textContent === label)!
    .querySelector("button") as HTMLElement;
const swatchOf = (label: string) =>
  triggerOf(label).querySelector<HTMLElement>(".property-swatch")?.style
    .background;
const pick = (label: string, option: string) => {
  fireEvent.click(triggerOf(label));
  fireEvent.click(screen.getByRole("option", { name: option }));
};

function mountCategories(names: string[], seriesConfig?: unknown) {
  const onPatch = vi.fn();
  render(
    <ChartCategoryColorControls
      elementId="c"
      fields={[field("seriesConfig", seriesConfig)]}
      items={itemsOf(names)}
      choices={choicesOf()}
      lookKeys={[]}
      onPatch={onPatch}
    />,
    { wrapper },
  );
  return onPatch;
}

describe("palette choices", () => {
  it("offers every current accent slot", () => {
    const { result } = renderHook(
      () => useChartPaletteChoices(undefined, CHART_CATEGORICAL_COUNT),
      { wrapper },
    );
    // 팔레트 + 뜻 있는 색 셋 (중립 · 증가 · 감소 — ADR-352 Phase 7-B).
    expect(Object.keys(result.current.swatches)).toHaveLength(
      CHART_CATEGORICAL_COUNT + 3,
    );
    expect(result.current.options.at(-4)?.value).toBe(
      `--chart-series-${CHART_CATEGORICAL_COUNT}`,
    );
  });
  it("1 · every choice has the palette's own color, resolved (no CSS variable)", () => {
    const categorical = choicesOf();
    const mono = choicesOf("mono");
    expect(Object.keys(categorical.swatches)).toHaveLength(8 + 3);
    expect(Object.keys(mono.swatches)).toHaveLength(8 + 3);
    for (const color of [
      ...Object.values(categorical.swatches),
      ...Object.values(mono.swatches),
    ])
      expect(color).toMatch(/^#[0-9a-f]{6,8}$/i);
    expect(categorical.swatches["--chart-series-1"]!.toLowerCase()).toContain(
      "#cb333b",
    );
    expect(mono.swatches["--chart-series-1"]).not.toBe(
      categorical.swatches["--chart-series-1"],
    );
    expect(categorical.swatchesWithDefault[2]!.reset).toBe(
      categorical.swatches["--chart-series-3"],
    );
  });
});

describe("category colors", () => {
  it("2 · saves only the category picked and keeps the series settings", () => {
    const series = { key: seriesIdentity("group", "x"), label: "X" };
    const onPatch = mountCategories(["A", "B"], [series]);
    expect(swatchOf("B")).toBe("rgb(232, 119, 34)");
    pick("B", "Color 6");
    expect(onPatch).toHaveBeenLastCalledWith({
      seriesConfig: [series, { key: cat("B"), colorToken: "--chart-series-6" }],
    });
  });

  it("2 · Default removes the entry", () => {
    const onPatch = mountCategories(
      ["A", "B"],
      [{ key: cat("B"), colorToken: "--chart-series-6" }],
    );
    expect(swatchOf("B")).toBe("rgb(0, 146, 188)");
    pick("B", "Default");
    expect(onPatch).toHaveBeenLastCalledWith({ seriesConfig: [] });
  });

  const disabled = () =>
    screen
      .getAllByRole("option")
      .filter((option) => option.getAttribute("aria-disabled") === "true")
      .map((option) => option.getAttribute("aria-label"));

  it("5 · a color another category uses is disabled", () => {
    mountCategories(["A", "B", "C"]);
    fireEvent.click(triggerOf("B"));
    expect(disabled()).toEqual(["Color 1", "Color 3"]);
  });

  it("5 · all 8 in use — nothing is disabled, a pick releases the one that set it", () => {
    const names = Array.from({ length: 8 }, (_, i) => `N${i}`);
    const onPatch = mountCategories(names, [
      { key: cat("N0"), colorToken: "--chart-series-1" },
    ]);
    fireEvent.click(triggerOf("N3"));
    expect(disabled()).toEqual([]);
    fireEvent.click(screen.getByRole("option", { name: "Color 1" }));
    expect(onPatch).toHaveBeenLastCalledWith({
      seriesConfig: [{ key: cat("N3"), colorToken: "--chart-series-1" }],
    });
  });

  it("3 · opens many categories in steps — a set one always shows, defaults have no swatch", () => {
    const names = Array.from({ length: 50 }, (_, i) => `N${i}`);
    mountCategories(names, [
      { key: cat("N40"), colorToken: "--chart-series-2" },
    ]);
    const count = () => document.querySelectorAll("fieldset").length;
    expect(count()).toBe(21);
    expect(swatchOf("N0")).toBeUndefined();
    expect(swatchOf("N40")).toBe("rgb(232, 119, 34)");
    fireEvent.click(screen.getByRole("button", { name: /More categories/ }));
    expect(count()).toBe(41);
  });
});

describe("series table", () => {
  it("1 · 4 · shows each default color and keeps category entries on edit", () => {
    const onPatch = vi.fn();
    const entry = { key: cat("A"), colorToken: "--chart-series-6" };
    render(
      <ChartSeriesControls
        elementId="c"
        fields={[
          field("chartType", "bar"),
          field("dimension", "m"),
          field("metric", "v"),
          field("color", "s"),
          field("seriesConfig", [entry]),
        ]}
        rows={[
          { m: "A", s: "x", v: 1 },
          { m: "A", s: "y", v: 2 },
        ]}
        paletteLength={8}
        choices={choicesOf()}
        onPatch={onPatch}
      />,
      { wrapper },
    );
    const colors = [
      ...document.querySelectorAll<HTMLElement>(
        ".chart-series-color .property-swatch",
      ),
    ].map((el) => el.style.background);
    expect(colors).toEqual(["rgb(203, 51, 59)", "rgb(232, 119, 34)"]);
    expect(screen.queryByText(/Hidden series settings/)).toBeNull();
    fireEvent.click(
      document.querySelector(".chart-series-color button") as HTMLElement,
    );
    expect(
      screen
        .getByRole("option", { name: "Color 2" })
        .getAttribute("aria-disabled"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("option", { name: "Color 4" }));
    expect(onPatch).toHaveBeenLastCalledWith({
      seriesConfig: [
        { key: seriesIdentity("group", "x"), colorToken: "--chart-series-4" },
        entry,
      ],
    });
  });
});
