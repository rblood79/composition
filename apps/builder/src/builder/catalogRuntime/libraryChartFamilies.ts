import {
  CHART_FAMILY_OF,
  chartFamilyAvailable,
  getChartFamily,
  loadChartFamily,
  type ChartFamilyId,
} from "@composition/rendering";

// (`layers` — 종류가 아니라 레이어 조립: 레이어를 얹은 차트도 첫 그림에서 바로 선다.)
const families: ChartFamilyId[] = [
  ...new Set(Object.values(CHART_FAMILY_OF)),
  "layers",
];

export function pendingLibraryChartFamilies(): ChartFamilyId[] {
  return families.filter(
    (id) => chartFamilyAvailable(id) && !getChartFamily(id),
  );
}

/** The registry shares in-flight imports. A failed warmup leaves the normal open path able to retry. */
export function preloadLibraryChartFamilies() {
  const ids = pendingLibraryChartFamilies();
  return ids.length
    ? Promise.allSettled(ids.map((id) => loadChartFamily(id)))
    : undefined;
}
