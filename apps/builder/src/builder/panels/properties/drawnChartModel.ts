/**
 * Canvas 와 같은 차트 모델 (`resolveChartModel`, 창 0) — 패널의 예산 상태 (ADR-211) 와 값 축의 두 끝이 읽는다.
 * 같은 입력을 읽는 칸 (최소값 · 최대값) 은 한 번만 푼다.
 */
import {
  CHART_DEFAULT_PROPS,
  resolveChartMetrics,
  resolveChartModel,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import { resolveComponentRule } from "@composition/shared";

/** 모델이 읽는 props 의 직렬화 — 행 원천 · 빈 값은 뺀다 (계약은 편집마다 새 객체라 memo 키로 쓴다). */
export function chartModelKey(props: Record<string, unknown>): string {
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(props).filter(
        ([key, value]) =>
          key !== "dataBinding" && key !== "data" && value !== undefined,
      ),
    ),
  );
}

export const chartMetrics = () =>
  resolveChartMetrics(resolveComponentRule("Chart")?.chart);

const LAST = new WeakMap<
  readonly ChartRow[],
  { key: string; model: ReturnType<typeof resolveChartModel> }
>();

export function drawnChartModel(
  rows: readonly ChartRow[],
  propsKey: string,
  width: number,
  height: number,
) {
  const key = `${width}x${height}|${propsKey}`;
  const last = LAST.get(rows);
  if (last?.key === key) return last.model;
  const effective: ChartProps = {
    ...CHART_DEFAULT_PROPS,
    ...(JSON.parse(propsKey) as Partial<ChartProps>),
  };
  const model = resolveChartModel(rows, effective, {
    size: { width, height },
    metrics: chartMetrics(),
    windowStart: 0,
  });
  LAST.set(rows, { key, model });
  return model;
}
