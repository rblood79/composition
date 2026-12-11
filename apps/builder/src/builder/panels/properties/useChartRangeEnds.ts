/**
 * 값 축의 실제 두 끝 — Canvas 가 그리는 것과 같은 모델 (`resolveChartModel`) 의 눈금에서 읽는다. 「최소값 ·
 * 최대값」 칸이 빈 칸의 자리표시와 「적용되지 않음」 안내에 쓴다. 규칙 (데이터를 자르지 않음) 은 그리는 쪽
 * 한 곳 (`chartValueTicks`) 에만 있다.
 */
import { useDeferredValue, useMemo } from "react";
import {
  CHART_DEFAULT_PROPS,
  resolveChartMetrics,
  resolveChartModel,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import { resolveComponentRule } from "@composition/shared";
import { useLayoutValue } from "../styles/hooks/useLayoutValue";

const RANGE_TYPES: ReadonlySet<string> = new Set(["line", "area", "bar"]);

export function useChartRangeEnds(
  elementId: string,
  props: Record<string, unknown> | null,
  rows: readonly ChartRow[],
): readonly [number, number] | null {
  const width = useDeferredValue(useLayoutValue(elementId, "width"));
  const height = useDeferredValue(useLayoutValue(elementId, "height"));
  const propsKey = props
    ? JSON.stringify(
        Object.fromEntries(
          Object.entries(props).filter(
            ([key, value]) =>
              key !== "dataBinding" && key !== "data" && value !== undefined,
          ),
        ),
      )
    : null;
  return useMemo(() => {
    if (!propsKey || !width || !height || rows.length === 0) return null;
    const effective: ChartProps = {
      ...CHART_DEFAULT_PROPS,
      ...(JSON.parse(propsKey) as Partial<ChartProps>),
    };
    if (!RANGE_TYPES.has(effective.chartType)) return null;
    const model = resolveChartModel(rows, effective, {
      size: { width, height },
      metrics: resolveChartMetrics(resolveComponentRule("Chart")?.chart),
      windowStart: 0,
    });
    return model.presentation.ok ? model.ticks.domain : null;
  }, [propsKey, rows, width, height]);
}
