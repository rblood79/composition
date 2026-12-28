/**
 * ADR-306 Phase 6 — 주석 (`annotations`). **두 consumer 가 같이 부른다** (Canvas `computeChartScene` ·
 * DOM `RechartsChart`, candlestick 은 family scene). 뜻은 ztd-charts 0.5.0 (`3c4376c`, MIT —
 * `src/core/annotations.tsx` `AnnotationsUnder` · `AnnotationsOver` · `annotationYs` · `forecastX`) 을
 * 따른다. 가로 기준선 (`line`) 은 `referenceLines` (ADR-217) 가 맡는다.
 *
 * 편차: 이름표의 바탕 상자 (ztd `Tag` 의 panel 색) 는 그리지 않는다 (Phase 4 편차 3 과 같은 이유 — 글자만).
 * 구간 · 예측 · 주말 음영의 ztd `ink` 0.05 는 paint 역할 neutral 0.12 로 (역할 밖 색을 두지 않는다).
 */
import type { AxialPoint } from "../curves";
import { toFiniteNumber } from "../scales";
import type { BandScale, LinearScale } from "../scales";
import { referenceValues, timeLabelParser } from "../series";
import type { SeriesGrid, StackMode } from "../series";
import type { ResolvedChartPresentation } from "../presentation";
import type {
  ChartAnnotation,
  ChartOrientation,
  ChartProps,
  Mark,
  Rect,
} from "../types";
import { CHART_ANNOTATIONS_MAX, CHART_ANNOTATION_TYPES } from "../types";
import { chartArt, chartLook } from "../families/registry";

/** 읽을 수 있는 주석 칸인가 — 객체이고 아는 종류 (패널 편집기도 같은 판정). */
export function isChartAnnotation(item: unknown): item is ChartAnnotation {
  return (
    !!item &&
    typeof item === "object" &&
    CHART_ANNOTATION_TYPES.includes((item as ChartAnnotation).type)
  );
}

/** 저장된 칸을 읽을 수 있는 주석으로 — 종류가 없거나 모르는 칸은 버리고 최대 `CHART_ANNOTATIONS_MAX`. */
export function resolveAnnotations(raw: unknown): ChartAnnotation[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isChartAnnotation).slice(0, CHART_ANNOTATIONS_MAX);
}
export const str = (v: unknown): string | undefined =>
  typeof v === "string" && v !== ""
    ? v
    : typeof v === "number"
      ? String(v)
      : undefined;

/** 값 축 범위에 넣을 값 — 값 구간 (`band` 의 y · yEnd). 데이터 밖이어도 그림 안에 들어오게 (ztd 와 같음). */
export function annotationValues(list: readonly ChartAnnotation[]): number[] {
  const out: number[] = [];
  for (const a of list)
    if (a.type === "band" && str(a.x) === undefined) {
      const lo = toFiniteNumber(a.y);
      const hi = toFiniteNumber(a.yEnd);
      if (lo !== null && hi !== null) out.push(lo, hi);
    }
  return out;
}

/** 주석을 그리는 시리즈 종류인가 (candlestick 은 family 가 따로 읽는다). */
export function isAnnotatedType(chartType: string): boolean {
  return chartType === "line" || chartType === "area" || chartType === "bar";
}

/** 손익 색이 켜졌는가 — line · area 의 겹치기 (누적은 나누지 않는다 — `styleSeriesMarks`). */
export function signColorsOn(
  props: Pick<ChartProps, "chartType" | "signColors">,
  stackMode: StackMode,
): boolean {
  return (
    props.signColors === true &&
    stackMode === "none" &&
    (props.chartType === "line" || props.chartType === "area")
  );
}

/**
 * 값 축 범위에 넣을 값 전부 — 기준선 (ADR-217) + 값 구간 주석 + 손익 색 기준값 (누적이 아닐 때). layout ·
 * model · runtime 이 같이 부른다 (Canvas 와 DOM 의 축이 갈리지 않게).
 */
export function valueIncludes(
  presentation: Pick<ResolvedChartPresentation, "referenceLines"> &
    Partial<Pick<ResolvedChartPresentation, "layers" | "budget">>,
  props: Pick<
    ChartProps,
    "chartType" | "annotations" | "signColors" | "baseline"
  >,
  stackMode: StackMode,
  /** ADR-328 — 눈금을 내는 격자: 첫째 값 축의 레이어 값이 그 격자의 범주마다 축에 든다. */
  grid?: SeriesGrid,
): readonly number[] {
  const { layers } = presentation;
  const base =
    layers && grid
      ? [
          ...referenceValues(presentation, props.chartType),
          ...layers.include(grid, presentation.budget?.aggregate ?? "sum"),
        ]
      : referenceValues(presentation, props.chartType);
  if (!isAnnotatedType(props.chartType)) return base;
  const extra = annotationValues(resolveAnnotations(props.annotations));
  if (grid) extra.push(...(chartArt()?.projectionValues(props, grid) ?? []));
  if (signColorsOn(props, stackMode)) extra.push(signBaseline(props));
  return extra.length === 0 ? base : [...base, ...extra];
}

/** 손익 범례 항목의 번호 — [기준값 위, 아래]. 팔레트 색 번호와 겹치지 않는다. */
export const SIGN_LEGEND_KEYS = [900, 901] as const;

/** 손익 범례를 내는가 (ADR-352 Phase 2 — 손익 색이 켜졌고 이름을 하나라도 적었다). */
export const signLegendOn = (
  props: Pick<
    ChartProps,
    "chartType" | "signColors" | "gainLabel" | "lossLabel"
  >,
  stackMode: StackMode,
): boolean =>
  !!(props.gainLabel || props.lossLabel) && signColorsOn(props, stackMode);

/** 손익 색 기준값 (비면 0). */
export function signBaseline(props: Pick<ChartProps, "baseline">): number {
  return toFiniteNumber(props.baseline) ?? 0;
}

/** 예측이 시작하는 x (첫 `forecast` 주석의 `x`). */
export function forecastFrom(
  list: readonly ChartAnnotation[],
): string | undefined {
  return str(list.find((a) => a.type === "forecast")?.x);
}

/** 범주 축 위치 — 주석의 x 값을 그림 좌표로. */
export interface AnnotationAxis {
  /** x 값 → 범주 축 좌표 (범주 이름이 같으면 그 칸 중앙, 시간 축이면 날짜로). 못 찾으면 null. */
  at(v: string): number | null;
  /** 칸 폭의 절반 — x 구간을 양 끝 칸 가장자리까지 넓힌다 (범주). 시간 · 숫자 축은 0. */
  half: number;
  /** 시간 축 — epoch 범위 · 점 수 · epoch → 좌표 (주말 음영). */
  time?: { t0: number; t1: number; n: number; at: (t: number) => number };
  /** 범주 축 위의 그림 범위 [작은 쪽, 큰 쪽]. */
  lo: number;
  hi: number;
}

/**
 * 범주 축 위치 helper — scene 과 DOM 이 같은 band · 시간 스케일로 만든다. `positions` 가 있고
 * `timeScale` 이 있으면 시간 축 (범주 이름이 안 맞으면 날짜로 읽는다).
 */
export function annotationAxis(input: {
  categories: readonly string[];
  band: BandScale;
  range: readonly [number, number];
  positions?: readonly number[];
  timeScale?: LinearScale | null;
  props: Pick<ChartProps, "dimensionFormat" | "valueLocale">;
}): AnnotationAxis {
  const { categories, band, positions, timeScale } = input;
  const center = (i: number) => band.at(i) + band.bandwidth / 2;
  const isTime = !!(timeScale && positions && positions.length > 0);
  const parseTimeLabel = timeLabelParser(input.props);
  const half = isTime || !(band.step > 0) ? 0 : band.step / 2;
  const at = (v: string): number | null => {
    const i = categories.indexOf(v);
    if (i >= 0) return center(i);
    if (isTime) {
      const t = parseTimeLabel(v);
      return t === null ? null : timeScale!(t);
    }
    return null;
  };
  const lo = Math.min(input.range[0], input.range[1]);
  const hi = Math.max(input.range[0], input.range[1]);
  const last = (positions?.length ?? 0) - 1;
  return {
    at,
    half,
    lo,
    hi,
    ...(isTime && last > 0
      ? {
          time: {
            t0: positions![0],
            t1: positions![last],
            n: last + 1,
            at: (t: number) => timeScale!(t),
          },
        }
      : {}),
  };
}

export interface AnnotationInput {
  list: readonly ChartAnnotation[];
  axis: AnnotationAxis;
  value: LinearScale;
  plot: Rect;
  orientation: ChartOrientation;
  fontSize: number;
  /** 추세선이 맞출 강조 시리즈의 점 (범주 축 · 값 축 좌표). */
  trendPoints?: readonly AxialPoint[];
  /** 막대 · 봉 — 예측 구간을 칸 왼쪽 끝부터 (ztd `edge`). */
  edge?: boolean;
  /** 같은 자리의 사건을 한 이름표로 (`groupEvents`). */
  groupEvents?: boolean;
  /** 그리는 격자 — 이어 그은 선 (`projection`) 과 막대의 주말이 읽는다 (ADR-352 Phase 7-B). */
  grid?: SeriesGrid;
}

export interface AnnotationMarks {
  /** 데이터 마크 아래 — 구간 · 예측 · 주말 음영. */
  under: Mark[];
  /** 데이터 마크 위 — 사건 · 예측 경계 · 추세선 · 이름. */
  over: Mark[];
}

const EMPTY: AnnotationMarks = { under: [], over: [] };

/** 예측이 시작하는 범주 축 좌표 (그림 안으로 당긴다). 없거나 그림 끝 밖이면 null — 선의 파선 나누기도 이걸 쓴다. */
export function forecastAt(
  axis: AnnotationAxis,
  from: string | undefined,
  edge = false,
): number | null {
  const x = from === undefined ? null : axis.at(from);
  if (x === null || x > axis.hi) return null;
  return Math.max(axis.lo, x - (edge ? axis.half : 0));
}

/** 주석의 그림 — 주석을 단 차트만 받는 chunk (`annotationMarks.ts`) 가 그린다. */
export const buildAnnotationMarks = (input: AnnotationInput): AnnotationMarks =>
  (input.list.length > 0 && chartLook()?.drawAnnotations(input)) || EMPTY;
