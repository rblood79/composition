import {
  CHART_FAMILY_OF,
  chartFamilyAvailable,
  getChartFamily,
  loadChartFamily,
  type ChartFamilyId,
} from "@composition/rendering";

const families = [...new Set(Object.values(CHART_FAMILY_OF))];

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
