/** kpi family 의 새 차트 표본 — Builder 만 읽는다 (Publish 빌드는 `noSamples.ts`). 출처: ztd-charts 0.5.0 (`3c4376c`, MIT). */
import type { ChartProps, ChartRow, FamilyChartType } from "../types";
import { familySamples } from "./samples";

/** 새 차트의 기본 행 — ztd `spec/samples.ts` 의 gauge · bullet · dumbbell 표본. */
const ROWS: Partial<Record<FamilyChartType, () => ChartRow[]>> = {
  gauge: () => [{ label: "Goal reached", value: 73, target: 85 }],
  // 저장 공간 사용률 (reaviz `Meter` story — 값 하나).
  meter: () => [{ label: "Storage used", value: 64 }],
  bullet: () => [
    { kpi: "Revenue", actual: 27.4, target: 30, poor: 18, ok: 25, good: 34 },
    { kpi: "Profit", actual: 4.1, target: 3.6, poor: 2, ok: 3, good: 5 },
    {
      kpi: "New customers",
      actual: 12.8,
      target: 15,
      poor: 8,
      ok: 12,
      good: 18,
    },
    {
      kpi: "Satisfaction",
      actual: 4.3,
      target: 4.5,
      poor: 3.5,
      ok: 4,
      good: 5,
    },
  ],
  dumbbell: () => [
    { region: "Seoul", before: 3.2, after: 4.6 },
    { region: "Gyeonggi", before: 2.8, after: 3.9 },
    { region: "Busan", before: 2.1, after: 2.6 },
    { region: "Daegu", before: 1.9, after: 2.2 },
    { region: "Incheon", before: 2.3, after: 3.1 },
    { region: "Gwangju", before: 1.6, after: 1.8 },
    { region: "Daejeon", before: 1.7, after: 2.4 },
  ],
};

const PROPS: Partial<Record<FamilyChartType, Partial<ChartProps>>> = {
  gauge: {
    dimension: "label",
    metric: "value",
    goalField: "target",
    centerLabel: "Goal reached",
    valueMin: 0,
    valueMax: 100,
    // 새 gauge = 한 바퀴 (reaviz `RadialGauge`, 2026-12-01 기본값 맞추기 — 그전 arc).
    shape: "ring",
  },
  bullet: {
    dimension: "kpi",
    metric: "actual",
    goalField: "target",
    rangeFields: ["poor", "ok", "good"],
  },
  dumbbell: {
    dimension: "region",
    startField: "before",
    endField: "after",
    showValueLabels: true,
  },
  meter: {
    dimension: "label",
    metric: "value",
    valueMin: 0,
    valueMax: 100,
  },
};

export const SAMPLES = familySamples(ROWS, PROPS);
