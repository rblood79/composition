/**
 * ADR-352 Phase 6 — 값 → 색 단계 (hexbin · choropleth · vector field 공용). 색은 rule `chart.paint` 의 단계 역할
 * (`step-1` ~ `step-4`) 넷이고 보간하지 않는다. 경계는 작성한 값 (`colorEdges`) 이거나 값의 분위다. 경계값은 위 단계에 든다.
 */
import type { ChartPaintRole, ChartProps } from "../types";
import { chartColorStepsMax } from "../chartKinds";
import type { FamilyLegendItem } from "./category/common";
import { numberList, numberOption } from "./fields";

const MAX_STEPS = chartColorStepsMax("hexbin");

export interface StepScale {
  /** 단계 사이의 경계 (오름차순) — 단계 수는 하나 많다. */
  edges: readonly number[];
  stepOf: (value: number) => number;
  paint: (step: number) => ChartPaintRole;
  /** 범례 — 낮은 단계부터. `focusKey` 는 단계 번호 (표식의 `legendKey` 와 짝). */
  legend: (format: (value: number) => string) => FamilyLegendItem[];
}

/** 정렬한 값의 분위 — 처음 목표 비율에 닿는 값. */
const quantile = (sorted: readonly number[], share: number) =>
  sorted[
    Math.min(
      sorted.length - 1,
      Math.max(0, Math.ceil(share * sorted.length) - 1),
    )
  ]!;

export function stepScale(
  props: Pick<ChartProps, "colorSteps" | "colorEdges">,
  values: readonly number[],
  /** 정수를 센 값 — 범례를 「5–15」 로 적는다. */
  counted = false,
): StepScale {
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  const given = numberList(props.colorEdges).slice(0, MAX_STEPS - 1);
  const count = Math.round(
    numberOption(props.colorSteps, MAX_STEPS, 2, MAX_STEPS),
  );
  const low = sorted[0] ?? 0;
  const high = sorted.at(-1) ?? 0;
  const edges = [
    ...new Set(
      given.length
        ? given
        : Array.from({ length: count - 1 }, (_, i) => {
            const at = quantile(sorted, (i + 1) / count);
            // (분위의 값까지가 아래 단계 — 경계는 그다음 값이다.)
            return sorted.find((v) => v > at) ?? high;
          }).filter((edge) => sorted.length > 0 && edge > low),
    ),
  ].sort((a, b) => a - b);
  const last = edges.length;
  const paint = (step: number): ChartPaintRole =>
    `step-${(last === 0 ? 4 : Math.round(1 + (step * 3) / last)) as 1 | 2 | 3 | 4}`;
  return {
    edges,
    stepOf: (value) => {
      let step = 0;
      while (step < last && value >= edges[step]!) step++;
      return step;
    },
    paint,
    legend: (format) =>
      Array.from({ length: last + 1 }, (_, step) => {
        const from =
          step === 0 ? Math.min(low, edges[0] ?? low) : edges[step - 1]!;
        const to = counted ? edges[step]! - 1 : edges[step]!;
        return {
          label:
            step === last
              ? last === 0
                ? format(from)
                : `${format(from)}+`
              : from >= to
                ? format(from)
                : `${format(from)}–${format(to)}`,
          seriesIndex: 0,
          fillPaint: paint(step),
          focusKey: step,
        };
      }),
  };
}
