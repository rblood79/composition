/**
 * ADR-194 · ADR-211 · ADR-215 · ADR-306 — rule 의 chart 채널 → 기하 metric, 그리고 그 기본값.
 *
 * **첫 화면이 읽는 자리다** (`Chart.tsx` 의 metric 해석 · binding 과 등록의 기본 prop). 계산 코드
 * (`computeChartScene.ts` · `budget.ts` · `presentation.ts` · 마크 모듈) 를 import 하지 않는다 — 모듈은
 * 통째로 한 청크에 들어가므로, 이 값들이 계산 코드와 같은 파일에 있으면 lazy 청크의 계산 코드가 방문자
 * 첫 로드에 같이 실린다 (2026-12-25 실측 — Publish 첫 로드의 차트 코드 335 kB 중 첫 화면이 쓰는 것은 57 kB).
 * 게이트: `apps/builder/src/publish/__tests__/publishFirstLoad.build.test.ts`.
 */
import { CHART_CATEGORICAL_COUNT } from "../primitives/chartPaletteMap";
import { parsePadding4Way } from "../primitives/cssValueParser";
import { resolveToken } from "../tokens/tokenResolver";
import type { TokenRef } from "../types/token.types";
import type { ChartMetrics, ChartPaintRole, ChartProps } from "./types";

/** `ChartMetrics` 의 예산 부분 — rule chart 채널 `budget` 이 덮는다. */
export type ChartBudgetMetrics = Pick<
  ChartMetrics,
  | "minSlot"
  | "minPointGap"
  | "minArc"
  | "minAxisGap"
  | "minRing"
  | "markBudget"
  | "pointBudget"
  | "rowCap"
  | "windowTrackHeight"
>;

/**
 * P0 확정값 (`docs/adr/evidence/211-p0-spike.md`, 2026-09-10). light/dark 실측이 같아
 * 테마 채널이 아니라 상수다.
 * - `minSlot 8`: S1 막대 5.98px + 틈 1.5px (step 7) 부터 개수가 정확 — 여유 1.
 * - `minPointGap 3`: 2px 는 zigzag 진폭이 1/3 로 접힌다.
 * - `minArc 5`: 4.3px 에서 200/200 — 바닥 4.3.
 * - `minAxisGap 12`: 스포크는 4px 부터 갈리나 라벨 가독성 축으로 설계값 유지.
 * - `minRing 5`: `RING_GAP 3` + 두께 2 에서 27/27, 4 는 32/33.
 * - `markBudget 800` = ADR-210 W800 (800 rect → 75ms) 과 같은 작업량 → G4 ≤100ms.
 * - `pointBudget 5,000`: line 5,000 점 ≈ 30ms 대.
 * - `rowCap 20,000`: 20k행 × S4 모델 12–15ms p50 + 극값 8ms; 50k 는 line path 120ms.
 * - `windowTrackHeight 24`: Preview `.react-aria-Slider` 상자 12 · md thumb 18 이 밖으로 넘친다.
 */
export const CHART_BUDGET_DEFAULTS: ChartBudgetMetrics = {
  minSlot: 8,
  minPointGap: 3,
  minArc: 5,
  minAxisGap: 12,
  minRing: 5,
  markBudget: 800,
  pointBudget: 5000,
  rowCap: 20000,
  windowTrackHeight: 24,
};

/**
 * rule 채널 `budget` (부분) 을 기본값 위에 얹는다 — 키별 검사라 명시 `undefined` 가 기본값을
 * 지우지 못한다 (스프레드는 `{ minSlot: undefined }` 를 그대로 덮어 `fit` 이 NaN → 0 이 된다).
 */
export function mergeBudgetMetrics(
  override: Partial<ChartBudgetMetrics> | undefined,
  defaults: ChartBudgetMetrics = CHART_BUDGET_DEFAULTS,
): ChartBudgetMetrics {
  const out = { ...defaults };
  if (!override) return out;
  for (const key of Object.keys(defaults) as Array<keyof ChartBudgetMetrics>) {
    const v = override[key];
    if (typeof v === "number" && Number.isFinite(v)) out[key] = v;
  }
  return out;
}

/**
 * ADR-215 — rule chart 채널에서 팔레트 id 의 토큰 배열을 고른다.
 * **세 consumer 가 같이 부른다** — Skia `seriesToken` · generate-css `[data-palette]` 블록 ·
 * Properties 패널 (팔레트 길이). 미지 id 또는 미설정은 기본 팔레트 (`series`).
 */
export function resolveChartPalette(
  channel:
    | {
        series: readonly string[];
        palettes?: Readonly<Record<string, readonly string[]>>;
      }
    | undefined,
  palette: string | undefined,
): readonly string[] {
  if (!channel) return [];
  if (palette && palette !== "categorical") {
    const alt = channel.palettes?.[palette];
    if (alt && alt.length > 0) return alt;
  }
  return channel.series;
}

/** 팔레트 소진 시 순환 기준 — rule 의 series 배열 길이가 없을 때의 기본값. */
export const CHART_DEFAULT_SERIES_COUNT = CHART_CATEGORICAL_COUNT;

export const CHART_DEFAULT_METRICS: ChartMetrics = {
  padding: 12,
  fontSize: 12,
  legendFontSize: 12,
  strokeWidth: 2,
  lineWidth: 3,
  gridDash: [4, 4],
  tickSize: 5,
  axisOpacity: 0.5,
  pointRadius: 4,
  // rule 채널이 없으면 고리 · 모서리를 그리지 않는다 — 고리 배율은 rule `chart.pointRing`, 모서리는 테마 radius 토큰
  //   (`chart.barRadius`) 이 정본이라 여기 사본을 두지 않는다.
  pointRing: 0,
  barRadius: 0,
  edgeFade: 0.15,
  gridFade: 0.1,
  valueTickLimit: 6,
  areaFill: { peak: 0.3, base: 0 },
  // 가리킴 강조 (`hoverStyle: spotlight`) — rule `chart.spotlight` 와 같은 값 (참조 실측: 선 0.3 · 면 0.6 · 막대 0.3 ·
  //   조각 0.4, 가리킨 점 반지름 5 + 둘레 13 · 0.3, 전환 120ms, 산점도의 나머지 점 0.5 · 흐림 2px · 가리킨 표식 1.35 배).
  spotlight: {
    restMark: 0.3,
    restCell: 0.4,
    restPin: 0.35,
    restRank: 0.18,
    restTrail: 0.25,
    restSpark: 0.5,
    restFlow: 0.2,
    restRoute: 0.25,
    restContour: 0.5,
    restRegion: 0.47,
    line: 0.3,
    area: 0.6,
    bar: 0.3,
    arc: 0.4,
    arcShift: 8,
    pointRadius: 5,
    haloRadius: 13,
    haloOpacity: 0.3,
    duration: 120,
    guideFade: 0.1,
    barRing: 2,
    pillGap: 4,
    pillWeight: 500,
    point: 0.5,
    pointBlur: 2,
    pointScale: 1.35,
    shapeScale: 1.05,
    shapeStroke: 3,
    shapeGlow: 12,
    shapeFill: 0.35,
    ringScale: 1.03,
    cellScale: 1.3,
  },
  seriesCount: CHART_DEFAULT_SERIES_COUNT,
  ...CHART_BUDGET_DEFAULTS,
};

export const CHART_DEFAULT_PROPS: ChartProps = {
  chartType: "bar",
  dimension: "category",
  metric: "value",
  orientation: "vertical",
  stackType: "dodged",
  curve: "linear",
  showDots: false,
  showValueLabels: false,
  colorBy: "series",
  innerRadius: 0,
  gridType: "polygon",
  showSpokes: true,
  gridRings: 0,
  fillGrid: false,
  fillArea: true,
  startAngle: 0,
  endAngle: 360,
  labelKey: "value",
  showTotal: false,
  showTooltip: false,
  showAxis: true,
  gridLine: "none",
  showLegend: false,
  legendPosition: "bottom",
};

/** rule 의 `chart` 채널 모양 (shared `ComponentRuleChart` 미러 — specs 는 shared 를 import 하지 않는다). */
export interface ChartRuleChannel {
  series: readonly string[];
  /** ADR-215 — 대안 팔레트 (id → 토큰 배열). `resolveChartPalette` 가 고른다. */
  palettes?: Readonly<Record<string, readonly string[]>>;
  axis: string;
  grid: string;
  strokeWidth?: number;
  /** 선 · 면 차트의 시리즈 선 두께 (`ChartMetrics.lineWidth`). */
  lineWidth?: number;
  /** 격자선 점선 (`ChartMetrics.gridDash`). */
  gridDash?: readonly number[];
  /** 직교 축 눈금 표시 길이 (`ChartMetrics.tickSize`). */
  tickSize?: number;
  /** 직교 축 축선 · 눈금 표시 투명도 (`ChartMetrics.axisOpacity`). */
  axisOpacity?: number;
  /** 산점도 점 반지름 (`ChartMetrics.pointRadius`). */
  pointRadius?: number;
  /** 산점도 점의 바깥 고리 배율 (`ChartMetrics.pointRing`). */
  pointRing?: number;
  /** 막대 모서리 기본값 — px 또는 radius 토큰 (`ChartMetrics.barRadius`). */
  barRadius?: number | string;
  /** 선 · 면 끝 흐림의 한쪽 구간 비율 (`ChartMetrics.edgeFade`). */
  edgeFade?: number;
  /** 격자 끝 흐림의 한쪽 구간 비율 (`ChartMetrics.gridFade`). */
  gridFade?: number;
  /** `tickDensity: few` 의 값 눈금 상한 (`ChartMetrics.valueTickLimit`). */
  valueTickLimit?: number;
  /** 면 차트 채움 명암의 두 끝 (`ChartMetrics.areaFill`). */
  areaFill?: Readonly<{ peak: number; base: number }>;
  /** 가리킴 강조의 수치 (`ChartMetrics.spotlight`). */
  spotlight?: Readonly<Partial<ChartMetrics["spotlight"]>>;
  /** ADR-306 — 기하 px 한 벌 (공개 size 축 삭제 — S/M/L 별 값 없음). */
  metrics?: Readonly<{
    padding: number;
    fontSize: number | string;
    /** 범례 글자 크기 (`ChartMetrics.legendFontSize`) — 없으면 기본값. */
    legendFontSize?: number | string;
  }>;
  /**
   * 범주 배지 (가리킴 강조 — 가리킨 범주의 이름을 축 자리에 띄운다) 의 표면. CSS 변수 `--chart-pill-*` 로 나간다
   * (Canvas 에는 가리킴이 없다).
   */
  pillBackground?: string;
  pillText?: string;
  pillRadius?: string;
  pillHeight?: string;
  pillPaddingX?: string;
  pillPaddingY?: string;
  pillFontSize?: string;
  pillLineHeight?: string;
  pillShadow?: string;
  /** 가리킴 강조의 막대 값 끝 점 테두리 색 — 차트 바탕 (CSS 변수 `--chart-spotlight-ring`). */
  spotlightRing?: string;
  tooltipBackground?: string;
  tooltipBorder?: string;
  tooltipText?: string;
  /** S2 §4.1 — 툴팁 모양 (S2 Tooltip 값 — `--chart-tooltip-radius` · `-padding` · `-font-size` · `-line-height`) */
  tooltipRadius?: string;
  tooltipPaddingX?: string;
  tooltipPaddingY?: string;
  tooltipFontSize?: string;
  tooltipLineHeight?: string;
  tooltipTitleFontSize?: string;
  tooltipTitleLineHeight?: string;
  /** ADR-211 — others 범주 토큰 */
  others?: string;
  /** ADR-217 — 기준선 토큰 (`--chart-reference`) */
  reference?: string;
  /** ADR-306 — paint 역할 토큰 (`--chart-paint-<role>`). 없는 키는 `CHART_PAINT_FALLBACK_TOKENS`. */
  paint?: Readonly<Partial<Record<ChartPaintRole, string>>>;
  /** ADR-211 — 표시 예산 (최소 단위 5종 · `M` · `P` · `R` · 창 트랙 높이). 없는 키는 P0 확정값. */
  budget?: Partial<ChartBudgetMetrics>;
}

/**
 * S2 §4.1 (2026-11-22) — 축 글자는 글자 토큰 (`{typography.text-2xs}` — S2 `ui-xs`). 장면 기하는 숫자 하나를
 * 쓰므로 설치된 글자 맵 (테마 · 기기 벌) 에서 px 로 푼다 — 두 consumer 가 이 함수 하나를 지난다.
 */
export function chartMetricFontSize(
  value: number | string | undefined,
  fallback: number = CHART_DEFAULT_METRICS.fontSize,
): number {
  return chartMetricPx(value, fallback);
}

/**
 * rule 채널의 길이 값 (px 숫자 또는 토큰) → px. 토큰은 설치된 맵 (테마 · 기기 벌) 에서 푼다 — 막대 모서리
 * (`chart.barRadius` — radius 토큰) 가 테마의 모서리 단계를 따르는 길이다. 두 consumer 가 이 함수 하나를 지난다.
 */
export function chartMetricPx(
  value: number | string | undefined,
  fallback: number,
): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const px = resolveToken(value as TokenRef);
    if (typeof px === "number" && Number.isFinite(px)) return px;
  }
  return fallback;
}

/**
 * rule 의 chart 채널 → 기하 metric (ADR-306 — size 축 없음, 한 벌).
 *
 * **두 consumer 가 같이 부른다** (DOM `Chart.tsx` / Skia `chart_scene` primitive).
 * 각자 rule 을 해석하면 padding/fontSize 가 갈려 좌표가 어긋나는데, 그 어긋남은
 * 스냅샷 테스트가 아니라 live 화면에서만 보인다 — 그래서 해석을 한 곳에 둔다.
 */
export function resolveChartMetrics(
  channel: ChartRuleChannel | undefined,
  style?: Parameters<typeof parsePadding4Way>[0],
  palette?: string,
): ChartMetrics {
  const entry = channel?.metrics;
  const padding = entry?.padding ?? CHART_DEFAULT_METRICS.padding;
  return {
    // 사용자 longhand > shorthand > catalog 기본값. 미지정 방향은 기본값 유지.
    padding: style
      ? parsePadding4Way({ ...style, padding: style.padding ?? padding })
      : padding,
    fontSize: chartMetricFontSize(entry?.fontSize),
    legendFontSize: chartMetricFontSize(
      entry?.legendFontSize,
      CHART_DEFAULT_METRICS.legendFontSize,
    ),
    strokeWidth: channel?.strokeWidth ?? CHART_DEFAULT_METRICS.strokeWidth,
    lineWidth: channel?.lineWidth ?? CHART_DEFAULT_METRICS.lineWidth,
    gridDash: channel?.gridDash ?? CHART_DEFAULT_METRICS.gridDash,
    tickSize: channel?.tickSize ?? CHART_DEFAULT_METRICS.tickSize,
    axisOpacity: channel?.axisOpacity ?? CHART_DEFAULT_METRICS.axisOpacity,
    pointRadius: channel?.pointRadius ?? CHART_DEFAULT_METRICS.pointRadius,
    pointRing: channel?.pointRing ?? CHART_DEFAULT_METRICS.pointRing,
    barRadius: chartMetricPx(
      channel?.barRadius,
      CHART_DEFAULT_METRICS.barRadius,
    ),
    edgeFade: channel?.edgeFade ?? CHART_DEFAULT_METRICS.edgeFade,
    gridFade: channel?.gridFade ?? CHART_DEFAULT_METRICS.gridFade,
    valueTickLimit:
      channel?.valueTickLimit ?? CHART_DEFAULT_METRICS.valueTickLimit,
    areaFill: channel?.areaFill ?? CHART_DEFAULT_METRICS.areaFill,
    spotlight: channel?.spotlight
      ? { ...CHART_DEFAULT_METRICS.spotlight, ...channel.spotlight }
      : CHART_DEFAULT_METRICS.spotlight,
    seriesCount:
      resolveChartPalette(channel, palette).length ||
      CHART_DEFAULT_METRICS.seriesCount,
    ...mergeBudgetMetrics(channel?.budget),
  };
}
