/**
 * ADR-327 Phase 2-d — 숨긴 범례 항목 (`hiddenSeries` · `defaultHiddenSeries`, breakdown §5 「숨김」).
 *
 * 값은 범례 항목의 identity 다 — 범례가 시리즈를 나열하면 `seriesIdentity()` (`SeriesData.id`), 범주를 나열하면
 * (`legendColorsByCategory`) `["category", 범주 값]` 의 JSON. 숨긴 시리즈 · 범주는 layout 전에 격자에서 뺀다 — 축
 * 범위 · 비율이 남은 것에 맞는다. 남은 범주의 색 자리 (`categoryColors`) 와 범례 종류 (`seriesTotal`) 는 숨김 전
 * 그대로다. 범례는 숨김 전 격자로 만들고 숨긴 항목을 흐리게 그린다 (`chartLegendEntries` — layout).
 */
import { pickCategories } from "./budget";
import { buildLegend } from "./legend";
import { legendColorsByCategory } from "./layout";
import type { ChartLayout } from "./layout";
import { CHART_NO_DATA_TEXT, chartEmptyScene } from "./sceneStates";
import { chartCategoryIdentity } from "./presentation";
import { buildSeriesGrid, gridSeriesCount, readSeriesKey } from "./series";
import { chartSeriesItems, chartSeriesName } from "./seriesItems";
import { resolveChartRoleDefaults } from "./roles";
import { isFamilyChartType } from "./types";
import type { SeriesGrid } from "./series";
import type {
  ChartDiagnostic,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartType,
} from "./types";

/** 숨긴 항목 — 실행 값 (DOM host), 없으면 기본값 (`defaultHiddenSeries` — Canvas). 비면 `null` (격자 그대로). */
export function chartHiddenSet(
  props: Pick<ChartProps, "defaultHiddenSeries">,
  hiddenSeries?: readonly string[],
): ReadonlySet<string> | null {
  const keys = hiddenSeries ?? props.defaultHiddenSeries;
  return keys && keys.length > 0 ? new Set(keys) : null;
}

/**
 * 숨긴 항목을 뺀 격자. 맞는 항목이 없으면 같은 객체 (HC1 — 숨김이 없으면 scene 이 그대로).
 * - 범주 범례: 범주를 뺀다 (`pickCategories` — 값 · 보조 값 · 위치 · 행이 같이 옮긴다). 남은 범주의 색 자리는 원래 자리.
 * - 시리즈 범례: 시리즈를 뺀다 (팔레트 번호 `seriesIndex` 는 그대로). 범주의 행 (`rowsAt`) 에서 그 시리즈의 행도 뺀다
 *   — hover 대상이 숨긴 시리즈의 행을 싣지 않는다.
 */
export function applyChartHidden(
  grid: SeriesGrid,
  props: ChartProps,
  rows: readonly ChartRow[],
  hidden: ReadonlySet<string> | null,
): SeriesGrid {
  if (!hidden) return grid;
  if (legendColorsByCategory(props, gridSeriesCount(grid))) {
    const keep: number[] = [];
    grid.categories.forEach((category, ci) => {
      if (!hidden.has(chartCategoryIdentity(category))) keep.push(ci);
    });
    if (keep.length === grid.categories.length) return grid;
    return pickCategories(grid, keep);
  }
  const series = grid.series.filter((sd) => !hidden.has(sd.id));
  if (series.length === grid.series.length) return grid;
  const shown = new Set(series.map((sd) => sd.key));
  const rowsAt =
    grid.rowsAt && props.dataMode !== "columns"
      ? grid.rowsAt.map((at) =>
          at.filter((r) => {
            const row = rows[r];
            return row !== undefined && shown.has(readSeriesKey(row, props));
          }),
        )
      : grid.rowsAt;
  const kept: SeriesGrid = {
    ...grid,
    series,
    hasValues: series.some((sd) => sd.values.size > 0),
    seriesTotal: gridSeriesCount(grid),
    ...(rowsAt ? { rowsAt } : {}),
  };
  // 숫자 · 시간 축 (`positions` — 산점도 linear x · 시간 축) 은 범주 위치가 축 범위다: 숨긴 시리즈의 행만 있던 범주를
  //   빼야 축이 남은 점에 맞는다 (값 없는 행도 그 시리즈의 위치 — 남은 시리즈의 빈 행은 그대로라 선의 끊김이 남는다).
  //   범주 축은 띠를 그대로 둔다. 열 모드는 행 하나가 모든 시리즈라 (시리즈 = 열) 숨긴 열을 뺀 입력도 같은 행 ·
  //   같은 범주다 — 위에서 행을 거르지 않으니 (`rowsAt` 그대로) 아무것도 빠지지 않는다. 행을 모르면 그대로.
  if (!grid.positions || !grid.rowsAt || !rowsAt) return kept;
  const keep: number[] = [];
  grid.categories.forEach((_, ci) => {
    if ((grid.rowsAt![ci]?.length ?? 0) === 0 || (rowsAt[ci]?.length ?? 0) > 0)
      keep.push(ci);
  });
  // (`pickCategories` 는 숨김 전 시리즈 수를 옮기지 않는다 — 누적 방식 판정이 읽는다.)
  return keep.length === grid.categories.length
    ? kept
    : withSeriesTotal(pickCategories(kept, keep), kept);
}

/**
 * 예산 변환 (창 · 집계 · 극값 · 기타) 이 만든 격자의 범주색 자리를 숨김 전 모델의 같은 격자에서 가져온다 — 변환 뒤
 * 범주색은 변환 결과 안 자리라서, 숨김 전 격자의 자리를 옮기면 (창 시작 10 의 첫 막대가 10 번 색) 숨김과 무관한
 * 범주의 색이 바뀐다. 숨김 전에 같은 이름의 범주가 있으면 그 자리, 없으면 (숨겨서 새로 들어온 범주 · 경계가 바뀐 집계
 * bucket) 아직 쓰이지 않은 가장 작은 자리.
 */
export function withPreHideColors(
  grid: SeriesGrid,
  /** 색을 찾을 격자 — 앞 격자에 이름이 없으면 다음 격자에서 (창 · 집계: 전체 목록에 없는 집계 막대는 숨김 전 창). */
  ...sources: ReadonlyArray<Pick<SeriesGrid, "categories" | "categoryColors">>
): SeriesGrid {
  const slotOf = new Map<string, number>();
  for (const before of sources)
    before.categories.forEach((category, ci) => {
      if (!slotOf.has(category))
        slotOf.set(category, before.categoryColors?.[ci] ?? ci);
    });
  const used = new Set<number>();
  const slots = grid.categories.map((category) => {
    const slot = slotOf.get(category);
    if (slot !== undefined && !used.has(slot)) {
      used.add(slot);
      return slot;
    }
    return undefined;
  });
  let next = 0;
  const categoryColors = slots.map((slot) => {
    if (slot !== undefined) return slot;
    while (used.has(next)) next++;
    used.add(next);
    return next;
  });
  return { ...grid, categoryColors };
}

/** 예산 · 창이 새로 만든 격자에 숨김 전 시리즈 수를 다시 싣는다 (변환은 이 값을 옮기지 않는다). */
export function withSeriesTotal(
  grid: SeriesGrid,
  from: Pick<SeriesGrid, "seriesTotal">,
): SeriesGrid {
  return from.seriesTotal === undefined || grid.seriesTotal !== undefined
    ? grid
    : { ...grid, seriesTotal: from.seriesTotal };
}

/**
 * 범례 항목을 모두 숨겨 그릴 것이 없는 Chart — 「No data」 와 흐린 범례 (다시 보이게 할 자리 — 범례가 사라지면 숨김을 풀
 * 길이 없다). 숨긴 항목이 없으면 `null` (지금의 빈 화면 그대로). 두 consumer 가 이 scene 을 그린다.
 */
export function chartHiddenEmptyScene(
  layout: Pick<
    ChartLayout,
    | "normalizedSize"
    | "plot"
    | "legendBox"
    | "legendEntries"
    | "fontSize"
    | "legendFontSize"
  >,
  position: ChartProps["legendPosition"],
  diagnostics?: readonly ChartDiagnostic[],
): ChartScene | null {
  if (!layout.legendBox || !layout.legendEntries.some((entry) => entry.hidden))
    return null;
  return {
    ...chartEmptyScene(
      layout.normalizedSize,
      layout.plot,
      CHART_NO_DATA_TEXT,
      diagnostics,
    ),
    legend: buildLegend({
      entries: layout.legendEntries,
      box: layout.legendBox,
      position,
      fontSize: layout.fontSize,
      legendFontSize: layout.legendFontSize,
    }),
  };
}

/**
 * ADR-327 Phase 4 — family 중 범례 항목을 숨길 수 있는 종류 (시리즈 범례를 그리는 것 — `seriesLegend`). dumbbell 의 두 값
 * 열 범례 · 연속 색 범례 · 범례 없는 종류는 대상이 아니다.
 */
export const CHART_LEGEND_TOGGLE_FAMILY_TYPES: readonly ChartType[] = [
  "marimekko",
  "stream",
  "skyline",
  "radialArea",
  "radialScatter",
  "radialColumn",
];
const FAMILY_LEGEND_TOGGLE_TYPES: ReadonlySet<ChartType> = new Set(
  CHART_LEGEND_TOGGLE_FAMILY_TYPES,
);

/** 그 종류에 숨길 수 있는 범례 항목이 있는가 (패널 「Legend toggle」 칸 · Do 의 범례 항목 목록). */
export function chartHasToggleLegend(type: unknown): boolean {
  return isFamilyChartType(type)
    ? FAMILY_LEGEND_TOGGLE_TYPES.has(type)
    : typeof type === "string";
}

/**
 * ADR-327 Phase 4 — 숨길 수 있는 범례 항목 (identity · 표시 이름) — 패널 (숨김 기본값 · Do 「시리즈 숨기기」 의 값) 이
 * 고르는 목록. scene 의 범례와 같은 identity 다: 범주 범례 (`legendColorsByCategory`) 는 입력 격자의 범주, 시리즈 범례는
 * 시리즈 표시 표 (`chartSeriesItems` — family chunk 없이 같은 항목). 「기타」 묶음은 들지 않는다 (토글 대상 아님).
 */
export function chartLegendToggleItems(
  inputProps: ChartProps,
  rows: readonly ChartRow[],
  paletteLength: number,
): { id: string; label: string }[] {
  if (!chartHasToggleLegend(inputProps.chartType)) return [];
  const props = resolveChartRoleDefaults(inputProps, rows);
  const items = chartSeriesItems(props, rows, paletteLength);
  if (
    !isFamilyChartType(props.chartType) &&
    legendColorsByCategory(props, items.length)
  )
    return buildSeriesGrid(
      rows,
      props,
      Math.max(1, paletteLength),
    ).categories.map((category) => ({
      id: chartCategoryIdentity(category),
      label: category || "category",
    }));
  return items.map((item) => ({ id: item.id, label: chartSeriesName(item) }));
}
