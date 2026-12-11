/**
 * 값 축의 실제 두 끝 — Canvas 가 그리는 것과 같은 모델 (`resolveChartModel`) 의 눈금에서 읽는다. 「최소값 ·
 * 최대값」 칸이 빈 칸의 자리표시와 「적용되지 않음」 안내에 쓴다. 규칙 (데이터를 자르지 않음) 은 그리는 쪽
 * 한 곳 (`chartValueTicks`) 에만 있다.
 */
import { useDeferredValue, useMemo } from "react";
import { CHART_DEFAULT_PROPS, type ChartRow } from "@composition/rendering";
import { useLayoutValue } from "../styles/hooks/useLayoutValue";
import { chartModelKey, drawnChartModel } from "./drawnChartModel";

const RANGE_TYPES: ReadonlySet<string> = new Set(["line", "area", "bar"]);

export function useChartRangeEnds(
  elementId: string,
  props: Record<string, unknown> | null,
  rows: readonly ChartRow[],
): readonly [number, number] | null {
  const width = useDeferredValue(useLayoutValue(elementId, "width"));
  const height = useDeferredValue(useLayoutValue(elementId, "height"));
  const propsKey = props ? chartModelKey(props) : null;
  return useMemo(() => {
    if (!propsKey || !width || !height || rows.length === 0) return null;
    const type = (JSON.parse(propsKey) as { chartType?: string }).chartType;
    // (값 축이 있는 종류만 — 그 밖은 모델을 풀지 않는다.)
    if (!RANGE_TYPES.has(type ?? CHART_DEFAULT_PROPS.chartType)) return null;
    const model = drawnChartModel(rows, propsKey, width, height);
    return model.presentation.ok ? model.ticks.domain : null;
  }, [propsKey, rows, width, height]);
}
