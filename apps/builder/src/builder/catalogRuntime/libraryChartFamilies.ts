import {
  CHART_FAMILY_OF,
  chartFamilyAvailable,
  getChartFamily,
  loadChartFamily,
  type ChartFamilyId,
} from "@composition/rendering";

// (`layers` · `look` — 종류가 아니라 얹는 그림: 켠 차트도 첫 그림에서 바로 선다.)
const families: ChartFamilyId[] = [
  ...new Set(Object.values(CHART_FAMILY_OF)),
  "layers",
  "look",
  "art",
  "dial",
  "facets",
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
