import { ADAPTIVE_ACCENT_V1 } from "./accentPresets";

/** Theme Accent 프리셋의 선언 순서와 원색을 공유한다. 프리셋 추가는 팔레트와 개수에 함께 반영된다. */
export const CHART_CATEGORICAL_HEX = Object.values(ADAPTIVE_ACCENT_V1);

export const CHART_CATEGORICAL_COUNT = CHART_CATEGORICAL_HEX.length;

/** `{color.chart-categorical-N}` 토큰 키 (1-based) */
type ChartCategoricalToken = `chart-categorical-${number}`;

export const CHART_CATEGORICAL_TOKENS = CHART_CATEGORICAL_HEX.map(
  (_, i) => `chart-categorical-${i + 1}` as ChartCategoricalToken,
);

export function chartCategoricalCssVar(index: number): `--${string}` {
  return `--chart-categorical-${index + 1}`;
}

/**
 * accent 사다리 단 7 의 토큰 — 값은 alias 표 (`colorAliases.ts`). 1~4 = 1200 · 900 · 700 · 400 (ADR-302 사용자 결정 6),
 * 5~7 은 12 색으로 늘릴 때 (2026-12-10) 앞 색들과 두 모드 모두 OKLab 거리가 가장 먼 단을 차례로 골랐다.
 */
type ChartAccentToken = `chart-accent-${1 | 2 | 3 | 4 | 5 | 6 | 7}`;

export const CHART_ACCENT_TOKENS = ([1, 2, 3, 4, 5, 6, 7] as const).map(
  (n) => `chart-accent-${n}` as ChartAccentToken,
);
