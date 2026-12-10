/**
 * 범주색 Chart (`legendColorsByCategory` — pie · 시리즈 하나인 radial · `colorBy: "category"` 막대) 의 범주별 색.
 *
 * 저장은 시리즈 표와 같은 `seriesConfig` 이고 key 만 범주 identity (`chartCategoryIdentity` — 범례 숨김과 같은 값) 다.
 * 색은 자리가 아니라 **이름**을 따른다: 정렬 · 숨김 · 창 · 「기타」 묶음이 범주 index 를 다시 매기므로 모델이 그리는
 * 격자마다 이름으로 다시 싣는다 (`SeriesGrid.categoryOverrides`). 숨김 전 색 자리 (`categoryColors`) 와 따로 둔다 —
 * 그 자리는 겹치지 않게 배정하는데 (`withPreHideColors`) 지정 색은 두 범주가 같을 수 있다.
 */
import { legendColorsByCategory } from "./layout";
import {
  assignColorSlots,
  defaultColorSlots,
  layerColorClaims,
} from "./colorSlots";
import {
  chartCategoryIdentity,
  isChartCategoryIdentity,
  resolveSeriesConfig,
} from "./presentation";
import type { ResolvedSeriesConfig } from "./presentation";
import { resolveChartRoleDefaults } from "./roles";
import { buildSeriesGrid, gridSeriesCount, sortCategories } from "./series";
import type { SeriesGrid } from "./series";
import { isFamilyChartType } from "./types";
import type { ChartProps, ChartRow } from "./types";

/** bar · pie 의 `sort` 를 적용한 격자 (범주 축이 시간 · 숫자면 그 순서가 뜻이라 정렬하지 않는다). */
export function sortChartGrid(
  grid: SeriesGrid,
  props: Pick<ChartProps, "chartType" | "sort">,
  scale: ChartProps["dimensionScale"] | "linear",
): SeriesGrid {
  return (props.chartType === "bar" || props.chartType === "pie") &&
    (props.sort === "ascending" || props.sort === "descending") &&
    scale !== "time" &&
    scale !== "linear"
    ? sortCategories(grid, props.sort, props.chartType === "pie")
    : grid;
}

/**
 * 그리는 격자마다 범주 색을 싣는 함수 — 정한 색과, 그 색에서 비켜난 기본색 (`assignColorSlots`). 범주색 Chart 가
 * 아니거나 정한 색이 없으면 `null` (모델이 격자 identity 로 변환 여부를 가른다 — 격자를 그대로 둔다).
 */
export function categoryColorizer(
  props: Pick<ChartProps, "chartType" | "colorBy" | "layers">,
  grid: SeriesGrid,
  config: readonly ResolvedSeriesConfig[],
  palette: number,
):
  | ((
      grid: SeriesGrid,
      /** 숨김 전에 그린 격자 — 비켜난 색도 숨김 전 그대로 (앞 격자가 먼저) */
      before?: readonly SeriesGrid[],
    ) => SeriesGrid)
  | null {
  if (!legendColorsByCategory(props, gridSeriesCount(grid))) return null;
  const claimed = layerColorClaims(props, palette);
  const colors = new Map<string, number>();
  for (const { key, paletteIndex } of config)
    if (paletteIndex !== undefined && isChartCategoryIdentity(key))
      colors.set(key, paletteIndex);
  if (colors.size === 0 && claimed.size === 0) return null;
  return (target, before = []) => {
    const known = new Map(colors);
    for (const earlier of before)
      earlier.categoryOverrides?.forEach((slot, ci) => {
        const id = chartCategoryIdentity(earlier.categories[ci]!);
        if (!known.has(id)) known.set(id, slot);
      });
    // 「기타」 묶음은 neutral 이라 번호를 쓰지 않는다.
    const at = target.categories
      .map((_, ci) => ci)
      .filter((ci) => ci !== target.othersIndex);
    const defaults = at.map(
      (ci) => (target.categoryColors?.[ci] ?? ci) % palette,
    );
    const fixed = at.map((ci) =>
      known.get(chartCategoryIdentity(target.categories[ci]!)),
    );
    const overrides = new Map<number, number>();
    assignColorSlots(defaults, fixed, palette, claimed).forEach((slot, i) => {
      if (slot !== defaults[i] || fixed[i] !== undefined)
        overrides.set(at[i]!, slot);
    });
    return overrides.size > 0
      ? { ...target, categoryOverrides: overrides }
      : target;
  };
}

export interface ChartCategoryColorItem {
  /** identity (`chartCategoryIdentity`) — `seriesConfig.key` */
  id: string;
  label: string;
  /** 지금 색의 팔레트 번호 (정렬한 순서 — 창 · 「기타」 묶음은 크기를 알아야 정해져 보지 않는다) */
  seriesIndex: number;
  /** 「기본」 을 고르면 될 번호 */
  defaultIndex: number;
}

/** 패널 Series 섹션의 범주 목록 — 범주색 Chart 가 아니면 `null` (시리즈 표를 낸다). */
export function chartCategoryColorItems(
  inputProps: ChartProps,
  rows: readonly ChartRow[],
  paletteLength: number,
): ChartCategoryColorItem[] | null {
  const type = inputProps.chartType;
  // 격자를 만들기 전에 거른다 — 다른 종류는 행을 읽지 않는다.
  if (isFamilyChartType(type) || !legendColorsByCategory(inputProps, 1))
    return null;
  const props = resolveChartRoleDefaults(inputProps, rows);
  const palette = Math.max(1, paletteLength);
  const grid = buildSeriesGrid(rows, props, palette);
  if (!legendColorsByCategory(props, gridSeriesCount(grid))) return null;
  const { categories } = sortChartGrid(grid, props, props.dimensionScale);
  const config = new Map(
    resolveSeriesConfig(props.seriesConfig, palette).map((entry) => [
      entry.key,
      entry.paletteIndex,
    ]),
  );
  const ids = categories.map(chartCategoryIdentity);
  const natural = categories.map((_, ci) => ci % palette);
  const fixed = ids.map((id) => config.get(id));
  const claimed = layerColorClaims(props, palette);
  const colors = assignColorSlots(natural, fixed, palette, claimed);
  const defaults = defaultColorSlots(natural, fixed, palette, claimed);
  return categories.map((category, ci) => ({
    id: ids[ci]!,
    label: category || "category",
    seriesIndex: colors[ci]!,
    defaultIndex: defaults[ci]!,
  }));
}
