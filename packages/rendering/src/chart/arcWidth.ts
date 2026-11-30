/**
 * 호 두께 (`ChartProps.arcWidth` · `arcWidthValue`) — 호를 그리는 종류 (gauge · pie · radial · sunburst ·
 * chord) 가 같은 선택 하나를 읽는다 (사용자 결정 2026-11-30).
 *
 * - 프리셋 `thin` · `medium` · `thick` 의 실제 두께는 종류가 정한다 (gauge 5px · 10px · 반지름 17 %, 원형
 *   계열은 아래 표, chord 는 고리 기본 두께의 ½ · 1 · 2 배).
 * - `full` · `custom` (`arcWidthValue`) = **호가 쓸 수 있는 자리 (`CHART_ARC_ROOM`) 의 %** — pie · radial ·
 *   sunburst 는 반지름 전부 (Full = 구멍 없음), gauge · chord 는 바깥 절반 (안 절반은 가운데 숫자 · 연결 띠
 *   자리 — Full 이어도 지워지지 않는다). 다섯 종류 모두 다섯 값을 고를 수 있다 (종류를 바꿔도 값은 남으므로
 *   고를 수 없는 값이 남지 않게). 패널 범위 10 ~ 100 이 그대로 그려진다 — 원형 계열의 구멍 상한 90 % 가 아래
 *   끝이다.
 * - pie · radial · sunburst 의 가운데 구멍은 이 값에서만 나온다 — 저장된 `innerRadius` 는 읽지 않는다
 *   (`innerRadius` 는 radar 의 격자 안쪽 경계로만 남는다).
 */
import type { ChartArcWidth, ChartProps, ChartType } from "./types";

/** `arcWidth` 를 읽는 종류. */
export const CHART_ARC_WIDTH_TYPES = [
  "gauge",
  "pie",
  "radial",
  "sunburst",
  "chord",
] as const satisfies readonly ChartType[];
export type ChartArcWidthType = (typeof CHART_ARC_WIDTH_TYPES)[number];

export const CHART_ARC_WIDTHS: readonly ChartArcWidth[] = [
  "full",
  "thin",
  "medium",
  "thick",
  "custom",
];

/** 값이 없을 때 그 종류가 그리는 두께 — 패널 기준값 (binding `defaultWhen`) 도 이 표를 읽는다. */
export const CHART_ARC_WIDTH_DEFAULT: Record<ChartArcWidthType, ChartArcWidth> =
  {
    gauge: "thin",
    pie: "full",
    radial: "medium",
    sunburst: "thick",
    chord: "medium",
  };

/**
 * 원형 계열 (pie · radial · sunburst) 프리셋 = 반지름의 % — thin 25 (reaviz `PieArcSeries` 도넛
 * `arcWidth` 0.25) · medium 40 (2026-11-30 전 도넛 프리셋 · radial 새 차트의 구멍 60 %) · thick 60.
 */
export const CHART_ARC_WIDTH_PERCENT: Record<
  Exclude<ChartArcWidth, "custom">,
  number
> = { thin: 25, medium: 40, thick: 60, full: 100 };

/** `full` · `custom` 의 100 % = 반지름 × 이 값 (gauge · chord 는 안 절반을 가운데 내용에 남긴다). */
export const CHART_ARC_ROOM: Record<ChartArcWidthType, number> = {
  gauge: 0.5,
  pie: 1,
  radial: 1,
  sunburst: 1,
  chord: 0.5,
};

/** `custom` 인데 값이 없을 때 (패널 숫자 칸의 기준값과 같다). */
export const CHART_ARC_WIDTH_CUSTOM_DEFAULT = 40;
/** `custom` 의 범위 (반지름의 %) — 패널 칸 (min · max) 과 그리는 쪽이 같은 값을 읽는다. */
export const CHART_ARC_WIDTH_CUSTOM_MIN = 10;
export const CHART_ARC_WIDTH_CUSTOM_MAX = 100;

export type ResolvedChartArcWidth =
  | { kind: "preset"; preset: "thin" | "medium" | "thick" }
  | { kind: "percent"; percent: number };

export const isChartArcWidthType = (type: unknown): type is ChartArcWidthType =>
  (CHART_ARC_WIDTH_TYPES as readonly unknown[]).includes(type);

/** 프리셋 이름 또는 반지름의 % (`full` = 100, `custom` = `arcWidthValue` 10 ~ 100). 모르는 값은 종류 기본. */
export function resolveChartArcWidth(
  chartType: ChartArcWidthType,
  props: Pick<ChartProps, "arcWidth" | "arcWidthValue">,
): ResolvedChartArcWidth {
  const picked = CHART_ARC_WIDTHS.includes(props.arcWidth as ChartArcWidth)
    ? (props.arcWidth as ChartArcWidth)
    : CHART_ARC_WIDTH_DEFAULT[chartType];
  if (picked === "full") return { kind: "percent", percent: 100 };
  if (picked === "custom") {
    const value = props.arcWidthValue;
    const percent =
      typeof value === "number" && Number.isFinite(value)
        ? value
        : CHART_ARC_WIDTH_CUSTOM_DEFAULT;
    return {
      kind: "percent",
      percent: Math.min(
        CHART_ARC_WIDTH_CUSTOM_MAX,
        Math.max(CHART_ARC_WIDTH_CUSTOM_MIN, percent),
      ),
    };
  }
  return { kind: "preset", preset: picked };
}

/**
 * 원형 계열의 가운데 구멍 (반지름의 %, 0 ~ 90) = 100 − 호 두께 %. 두께 하한 10 % (`CHART_ARC_WIDTH_CUSTOM_MIN`)
 * 이 구멍 상한 90 과 맞물려 패널 범위의 모든 값이 그대로 그려진다.
 */
export function chartArcHolePercent(
  chartType: "pie" | "radial" | "sunburst",
  props: Pick<ChartProps, "arcWidth" | "arcWidthValue">,
): number {
  const width = resolveChartArcWidth(chartType, props);
  const percent =
    width.kind === "percent"
      ? width.percent
      : CHART_ARC_WIDTH_PERCENT[width.preset];
  return Math.min(90, Math.max(0, 100 - percent));
}

/**
 * 시리즈 경로 (pie · radial) 의 scene 입력 — `innerRadius` 를 호 두께에서 낸 구멍으로 바꾼다. scene
 * (`computeChartScene`) 과 Recharts leg (`SeriesRechartsChart`) 가 같은 함수를 지나, 아래 층 (극좌표 중심 ·
 * 조각 path · 예산) 은 `innerRadius` 하나만 읽는다. 다른 종류는 그대로 돌려준다.
 */
export function withChartArcHole<P extends ChartProps>(props: P): P {
  if (props.chartType !== "pie" && props.chartType !== "radial") return props;
  const innerRadius = chartArcHolePercent(props.chartType, props);
  return props.innerRadius === innerRadius ? props : { ...props, innerRadius };
}
