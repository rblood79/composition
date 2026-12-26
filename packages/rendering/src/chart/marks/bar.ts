/**
 * ADR-194 — bar 마크. dodged(나란히) / stacked(누적) / expand(100% 누적) × vertical / horizontal.
 *
 * 막대는 `RectMark` 다 — path 로 만들 수도 있지만, Skia 가 rect 를 직접 그리는
 * 경로(`RectShape`)가 이미 있고 DOM 도 `<rect>` 가 있어 양쪽 다 path 파싱을
 * 건너뛴다. 좌표는 같은 기하가 낸 같은 숫자다.
 *
 * 값 레이블은 **원래 값**을 쓴다 (expand 로 정규화한 길이가 아니라). 비중으로
 * 그린 막대에 비중을 또 적으면 사용자가 준 숫자가 화면에서 사라진다.
 */
import { roundRectPath, type Corners } from "../families/shapes";
import {
  approxTextWidth,
  clampLabelCenter,
  labelWidthUpper,
  r2,
} from "../scales";
import { markColorIndex } from "../budget";
import type { LinearScale, BandScale } from "../scales";
import { stackBands } from "../series";
import { areaFillGradient } from "./area";
import { uniformFillGradient } from "./gradientStops";
import type { PathFillGradient } from "../types";
import type { SeriesGrid, StackMode, StackRange } from "../series";
import type {
  ChartColorBy,
  ChartLabelFormatter,
  ChartMetrics,
  ChartOrientation,
  PathMark,
  Rect,
  RectMark,
  TextMark,
} from "../types";

export interface BarMarkInput {
  grid: SeriesGrid;
  band: BandScale;
  value: LinearScale;
  plot: Rect;
  orientation: ChartOrientation;
  stackMode: StackMode;
  colorBy: ChartColorBy;
  /** 팔레트 길이 — colorBy="category" 의 modulo 기준 */
  seriesCount: number;
  showValueLabels: boolean;
  /** 레이블 텍스트 생성기 — 값/범주명 판정은 호출부(`computeChartScene`)가 한다 */
  labelText: ChartLabelFormatter;
  fontSize: number;
  /** 값 라벨이 놓일 수 있는 영역 (`chartValueLabelBox`) — 밖으로 나가는 라벨은 막대 안으로. */
  labelBox?: Rect;
  /** 막대 모양 (reaviz `BarSeries` · `Bar` 프로퍼티 — `chartBarStyle`). 없으면 그전 그림. */
  style: ChartBarStyle;
}

/**
 * 막대 모양 — reaviz `Bar` `rx` · `ry` → `radius`, 묶음 안 막대 사이 (`BarSeries` 묶음 `padding` 자리) → `gap` (px),
 * `guide` (`GuideBar` — 값 축 전체 배경 막대) → `guide`, `rangeLines` (값 끝 선 — 누적은 3px, 아니면 1px) →
 * `rangeLines`, `BarLabel` `position` (top · center · bottom) → `labelPosition` (2026-12-01). 범주 사이 틈 (`padding`)
 * 은 band 가 받는다 (`chartBarPadding` → `resolveCategoryBand`).
 */
export interface ChartBarStyle {
  radius: number;
  gap: number;
  guide: boolean;
  rangeLines: boolean;
  /**
   * 값 끝 선 두께 px (reaviz `RangeLines` `strokeWidth` — 누적은 3, 그 밖 1 · 1 ~ 10, 3단계 D3a). 막대 길이보다
   * 두껍지 않다 (`barRangeLine`).
   */
  rangeLineWidth: number;
  /** 값 끝 선 자리 (reaviz `RangeLines` `position` — top = 값 쪽 끝 · bottom = 바닥선 쪽 끝, 기본 top). */
  rangeLinePosition: ChartRangeLinePosition;
  labelPosition: ChartBarLabelPosition;
  /** 막대 최소 길이 px (reaviz `Bar` `minHeight` = Recharts `minPointSize`, 0 = 없음). */
  minHeight: number;
  /**
   * 균일 채움 (ADR-352 Phase 1-B) — `shapeGradient: false` 일 때만. 미지정 · `true` 는 세로 명암 (지금 그림).
   * radialColumn 이 같은 키를 같은 뜻으로 읽는다 (`!== false`).
   */
  uniformFill: boolean;
  /**
   * 그리는 모서리 — 네 방향 값 (`barRadiusTopLeft` …) 이 하나라도 있으면 상자의 물리 모서리마다, 없으면
   * `radius` 그대로. `radius` 는 그 가운데 가장 큰 값 (둥근 막대인지의 판정).
   */
  corners: BarCorners;
}

/** 막대 모서리 — 모두 같은 px, 또는 네 방향. */
export type BarCorners = number | Corners;

export type ChartBarLabelPosition = "top" | "center" | "bottom";
export type ChartRangeLinePosition = "top" | "bottom";

const clampNumber = (v: unknown, fallback: number, max: number) =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(0, v))
    : fallback;

function barCorners(
  props: {
    barRadius?: unknown;
    barRadiusTopLeft?: unknown;
    barRadiusTopRight?: unknown;
    barRadiusBottomRight?: unknown;
    barRadiusBottomLeft?: unknown;
  },
  /** `barRadius` 가 없을 때의 모서리 — rule `chart.barRadius` (`ChartMetrics.barRadius`). */
  fallback: number,
): { radius: number; corners: BarCorners } {
  const base = clampNumber(props.barRadius, clampNumber(fallback, 0, 50), 50);
  const sides = [
    props.barRadiusTopLeft,
    props.barRadiusTopRight,
    props.barRadiusBottomRight,
    props.barRadiusBottomLeft,
  ];
  if (!sides.some((v) => typeof v === "number" && Number.isFinite(v)))
    return { radius: base, corners: base };
  const [tl, tr, br, bl] = sides.map((v) => clampNumber(v, base, 50));
  const radius = Math.max(tl!, tr!, br!, bl!);
  return { radius, corners: { tl, tr, br, bl } };
}

const cornersOf = (corners: BarCorners): Required<Corners> =>
  typeof corners === "number"
    ? { tl: corners, tr: corners, br: corners, bl: corners }
    : {
        tl: corners.tl ?? 0,
        tr: corners.tr ?? 0,
        br: corners.br ?? 0,
        bl: corners.bl ?? 0,
      };

/** 쌓은 묶음 하나의 값 축 화면 범위 (px) — 그 범주의 모든 칸의 양 끝 가운데 가장 작은 · 큰 자리. */
export function chartStackExtent(
  bands: readonly StackRange[],
  value: (v: number) => number,
): { lo: number; hi: number } | undefined {
  let lo = Infinity;
  let hi = -Infinity;
  for (const { from, to } of bands) {
    const a = value(from);
    const b = value(to);
    lo = Math.min(lo, a, b);
    hi = Math.max(hi, a, b);
  }
  return lo <= hi ? { lo, hi } : undefined;
}

/**
 * 쌓은 칸의 모서리 — 묶음의 바깥 끝에 닿은 변의 모서리만 남긴다 (ADR-352 Phase 1, 독립 확인 2026-12-25). 묶음 하나가
 * 막대 하나의 윤곽이다: 칸마다 네 모서리를 둥글리면 칸 사이에 홈이 생긴다. 판정은 화면 좌표 (값 축 방향 · 뒤집힌
 * 축과 무관) — 칸의 변이 묶음 범위의 끝과 같은 자리면 그 변의 두 모서리를 둔다. scene · DOM 공용.
 */
export function stackSegmentCorners(
  corners: BarCorners,
  box: { x: number; y: number; w: number; h: number },
  extent: { lo: number; hi: number } | undefined,
  orientation: ChartOrientation,
): BarCorners {
  if (!extent) return corners;
  const all = cornersOf(corners);
  if (!(Math.max(all.tl, all.tr, all.br, all.bl) > 0)) return corners;
  const horizontal = orientation === "horizontal";
  const start = horizontal
    ? Math.min(box.x, box.x + box.w)
    : Math.min(box.y, box.y + box.h);
  const end = horizontal
    ? Math.max(box.x, box.x + box.w)
    : Math.max(box.y, box.y + box.h);
  // 반 px 안 — scene 은 칸 상자를 소수 둘째 자리로 반올림하고 DOM 은 Recharts 가 계산한 상자를 준다.
  const atStart = Math.abs(start - extent.lo) <= 0.5;
  const atEnd = Math.abs(end - extent.hi) <= 0.5;
  const out = horizontal
    ? {
        tl: atStart ? all.tl : 0,
        bl: atStart ? all.bl : 0,
        tr: atEnd ? all.tr : 0,
        br: atEnd ? all.br : 0,
      }
    : {
        tl: atStart ? all.tl : 0,
        tr: atStart ? all.tr : 0,
        bl: atEnd ? all.bl : 0,
        br: atEnd ? all.br : 0,
      };
  return out.tl === out.tr && out.tr === out.br && out.br === out.bl
    ? out.tl
    : out;
}

/** 누적 칸 사이 틈 (px — 참조 bar-stacked). */
const STACK_SEGMENT_GAP = 2;

/**
 * 쌓은 칸의 그리는 상자 — 묶음의 바깥 끝이 아닌 칸은 0 에서 먼 변 (양수 위 · 오른쪽, 음수 아래 · 왼쪽) 을 틈만큼
 * 줄인다: 0 선에는 틈이 없고, 바깥의 얇은 칸 앞에도 틈이 생긴다. 틈보다 얇은 칸은 그대로 (작은 값이 사라지지 않게).
 * scene · DOM 공용.
 */
export function stackSegmentBox<
  B extends { x: number; y: number; w: number; h: number },
>(
  box: B,
  extent: { lo: number; hi: number } | undefined,
  orientation: ChartOrientation,
  zero: number,
): B {
  if (!extent) return box;
  const flat = orientation === "horizontal";
  const at = flat ? box.x : box.y;
  const size = flat ? box.w : box.h;
  if (size <= STACK_SEGMENT_GAP + 1) return box;
  const low = at + size / 2 < zero;
  if (low ? at <= extent.lo + 0.5 : at + size >= extent.hi - 0.5) return box;
  const start = low ? r2(at + STACK_SEGMENT_GAP) : at;
  const length = r2(size - STACK_SEGMENT_GAP);
  return flat
    ? { ...box, x: start, w: length }
    : { ...box, y: start, h: length };
}

interface ChartBarProps {
  barRadius?: unknown;
  barRadiusTopLeft?: unknown;
  barRadiusTopRight?: unknown;
  barRadiusBottomRight?: unknown;
  barRadiusBottomLeft?: unknown;
  barGap?: unknown;
  guideBar?: unknown;
  rangeLines?: unknown;
  rangeLineWidth?: unknown;
  rangeLinePosition?: unknown;
  valueLabelPosition?: unknown;
  stackType?: unknown;
  barMinHeight?: unknown;
  shapeGradient?: unknown;
}

export function chartBarStyle(
  props: ChartBarProps,
  /**
   * rule 이 가진 기본값 — 막대 모서리 (`ChartMetrics.barRadius`: 테마 radius 토큰을 푼 px, 사용자 결정 2026-12-25).
   * 필수 인자다 — 한 호출처가 빠뜨리면 그 그림만 직각으로 남는다 (Canvas · DOM · family 막대가 같은 값을 읽는다).
   */
  metrics: Pick<ChartMetrics, "barRadius">,
): ChartBarStyle {
  return { ...chartBarOptions(props), ...barCorners(props, metrics.barRadius) };
}

/** 막대 모양 가운데 모서리를 뺀 것 — prop 만으로 정해진다 (모서리를 그리지 않는 호출처: 대상 판정 · 값 글자 자리 · 묶음 틈). */
export function chartBarOptions(
  props: ChartBarProps,
): Omit<ChartBarStyle, "radius" | "corners"> {
  const stacked = props.stackType === "stacked" || props.stackType === "expand";
  return {
    gap: clampNumber(props.barGap, 0, 40),
    guide: props.guideBar === true,
    // 누적 막대 (reaviz `StackedBarSeries` · `StackedNormalizedBarSeries`) 는 값 끝 선이 기본 (3px) — 값이 없을
    //   때만. 패널 기준값은 같은 조건의 `defaultWhen` (2026-12-01 reaviz 기본 그리기 대조).
    rangeLines:
      props.rangeLines === undefined ? stacked : props.rangeLines === true,
    // 두께 — 값이 없으면 reaviz 누적 막대 (`StackedBarSeries` 의 `RangeLines strokeWidth={3}`) 3, 그 밖은
    //   `RangeLines` 기본 1. 0 은 받지 않는다 (끄기는 `rangeLines`).
    rangeLineWidth:
      typeof props.rangeLineWidth === "number" &&
      Number.isFinite(props.rangeLineWidth)
        ? Math.min(10, Math.max(1, props.rangeLineWidth))
        : stacked
          ? 3
          : 1,
    rangeLinePosition: props.rangeLinePosition === "bottom" ? "bottom" : "top",
    uniformFill: props.shapeGradient === false,
    labelPosition:
      props.valueLabelPosition === "center" ||
      props.valueLabelPosition === "bottom"
        ? props.valueLabelPosition
        : "top",
    minHeight: clampNumber(props.barMinHeight, 0, 100),
  };
}

/**
 * 막대 최소 길이 — Recharts `Bar` `minPointSize` (`cartesian/Bar.js` 의 막대 좌표 계산) 와 같은 규칙: 길이가 `min` 보다
 * 짧으면 `min` 으로, 양수 · 0 은 값 쪽 (세로 위 · 가로 오른쪽), 음수는 반대쪽으로 늘린다 — 바닥선 쪽 끝은 그대로.
 * 누적 칸에도 같다 (Recharts 는 칸마다 따로 늘려 옆 칸과 겹친다).
 */
export function applyBarMinLength(
  mark: { x: number; y: number; w: number; h: number },
  raw: number,
  orientation: ChartOrientation,
  min: number,
): void {
  if (!(min > 0)) return;
  if (orientation === "horizontal") {
    if (mark.w >= min) return;
    if (raw < 0) mark.x = r2(mark.x + mark.w - min);
    mark.w = r2(min);
    return;
  }
  if (mark.h >= min) return;
  if (raw >= 0) mark.y = r2(mark.y + mark.h - min);
  mark.h = r2(min);
}

/**
 * 범주 사이 틈 — 비율 (reaviz `BarSeries` `padding` — 막대 차트만, 기본 10 % · 0 ~ 90) 또는 px. 나란히 막대에 시리즈가
 * 둘 이상이고 `groupPadding` (px, 0 ~ 100) 이 있으면 묶음 사이를 그 px 로 둔다 — reaviz 다중 시리즈 (`getGroupScale`
 * 의 `groupPadding` — 칸 비율이 아니라 px, 3단계 D3a). 값이 없으면 비율 그대로라 저장된 차트는 달라지지 않는다.
 */
export function chartBarPadding(
  props: {
    chartType?: unknown;
    barPadding?: unknown;
    groupPadding?: unknown;
    stackType?: unknown;
  },
  /** 시리즈 수 (`grid.series.length`) — 묶음 간격은 둘 이상일 때만. */
  seriesCount = 1,
): ChartBandPadding {
  if (props.chartType !== "bar") return 0.1;
  if (
    seriesCount > 1 &&
    props.stackType !== "stacked" &&
    props.stackType !== "expand" &&
    typeof props.groupPadding === "number" &&
    Number.isFinite(props.groupPadding)
  )
    return { px: Math.min(100, Math.max(0, props.groupPadding)) };
  return clampNumber(props.barPadding, 10, 90) / 100;
}

/** 범주 사이 틈 — step 대비 비율, 또는 px (`bandScale` 이 비율로 바꾼다). */
export type ChartBandPadding = number | { px: number };

/** 묶음 안 막대 폭 · 간격 — 틈이 막대보다 넓어지면 (1px 미만) 틈을 버린다. scene · DOM (Recharts `barSize` · `barGap`) 공용. */
export function chartBarSlots(
  bandwidth: number,
  count: number,
  gap: number,
): { size: number; gap: number } {
  const n = Math.max(1, count);
  const size = (bandwidth - gap * (n - 1)) / n;
  return size >= 1 || gap === 0
    ? { size, gap }
    : { size: bandwidth / n, gap: 0 };
}

/**
 * 막대 칠 gradient — 나란히 막대는 면과 같은 값 (`areaFillGradient` — 바닥선 쪽 0.3 → 80 % 지점 1), 누적 칸은
 * reaviz `StackedBarSeries` · `MarimekkoBarSeries` 의 `Gradient` (칸마다 바닥선 쪽 끝 5 % 0.1 → 90 % 0.7 — 위 칸
 * 경계는 값 끝 선이 긋는다). scene (`buildBarMarks`) · DOM (Recharts 막대 shape) 공용.
 */
export function barFillGradient(
  box: Rect,
  orientation: ChartOrientation,
  zero: number,
  stackMode: StackMode,
  /** 균일 채움 (`ChartBarStyle.uniformFill` — `shapeGradient: false`) — 명암 없이 한 색. */
  uniform = false,
): PathFillGradient {
  const gradient =
    stackMode === "none"
      ? areaFillGradient(box, orientation, zero)
      : stackedBarGradient(box, orientation, zero);
  return uniform ? uniformFillGradient(gradient, 1) : gradient;
}

/** 누적 칸 gradient 의 stop (reaviz `STACKED_BAR_SERIES_DEFAULT_PROPS`). */
export const STACKED_BAR_GRADIENT_STOPS: PathFillGradient["stops"] = [
  { offset: 0.05, opacity: 0.1 },
  { offset: 0.9, opacity: 0.7 },
];

/**
 * 칸 하나의 gradient — 바닥선 (값 0) 에 가까운 끝이 옅다 (음수 칸은 위 · 오른쪽 끝). marimekko family 도 쓴다
 * (`zero` = 칸 바닥).
 */
export function stackedBarGradient(
  box: Rect,
  orientation: ChartOrientation,
  zero: number,
): PathFillGradient {
  const x0 = box.x;
  const x1 = r2(box.x + box.w);
  const y0 = box.y;
  const y1 = r2(box.y + box.h);
  const stops = STACKED_BAR_GRADIENT_STOPS;
  if (orientation === "horizontal") {
    const fromRight = Math.abs(x1 - zero) < Math.abs(x0 - zero);
    return fromRight
      ? { x1, y1: y0, x2: x0, y2: y0, stops }
      : { x1: x0, y1: y0, x2: x1, y2: y0, stops };
  }
  const fromTop = Math.abs(y0 - zero) < Math.abs(y1 - zero);
  return fromTop
    ? { x1: x0, y1: y0, x2: x0, y2: y1, stops }
    : { x1: x0, y1: y1, x2: x0, y2: y0, stops };
}

/**
 * gradient 를 실은 막대의 상자 path — Skia (`skiaPrimitives` 는 rect shape 에 gradient 가 없어 path 로 그린다) 와
 * DOM (`GradientRect` · Recharts 막대 shape) 이 같은 문자열을 쓴다.
 */
export function barRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  radius: BarCorners = 0,
): string {
  if (typeof radius !== "number") return roundRectPath(x, y, w, h, radius);
  const r = Math.min(radius, Math.abs(w) / 2, Math.abs(h) / 2);
  if (!(r > 0)) return `M ${x},${y} h ${w} v ${h} h ${-w} Z`;
  // 모서리 둥근 상자 (reaviz `Bar` `rx` · `ry`) — 음수 폭 · 높이 (Recharts 음수 막대) 도 양수 상자로.
  const x0 = r2(Math.min(x, x + w));
  const y0 = r2(Math.min(y, y + h));
  const aw = r2(Math.abs(w));
  const ah = r2(Math.abs(h));
  const k = r2(r);
  return (
    `M ${r2(x0 + k)},${y0} h ${r2(aw - 2 * k)} a ${k},${k} 0 0 1 ${k},${k} ` +
    `v ${r2(ah - 2 * k)} a ${k},${k} 0 0 1 ${-k},${k} h ${r2(2 * k - aw)} ` +
    `a ${k},${k} 0 0 1 ${-k},${-k} v ${r2(2 * k - ah)} a ${k},${k} 0 0 1 ${k},${-k} Z`
  );
}

export interface BarMarks {
  marks: RectMark[];
  labels: TextMark[];
  /** 배경 막대 (`style.guide`) — 막대 아래에 그린다. */
  guides: PathMark[];
  /** 값 끝 선 (`style.rangeLines`) — 막대 위에 그린다. */
  ranges: PathMark[];
  /** `ranges` 와 같은 순서 — 선마다 그 막대의 범주 index (가리킴 강조가 막대와 같이 흐린다 — ADR-352 Phase 1-C). */
  rangeCells: number[];
  /** ADR-327 Phase 2 — 막대마다 (범주 · 격자 시리즈 자리 · 그린 상자) — 선택 부분의 히트 모양. scene mark 가 아니다. */
  cells: { ci: number; si: number; rect: Rect }[];
}

/**
 * 막대 상자의 값 끝 선 — reaviz `RangeLines` 와 같이 막대 **안쪽** 띠 (두께 = `min(width, 막대 길이)`). `top` 은
 * 바닥선 (`base` — 값 축의 막대 시작 화면 좌표) 에서 먼 변, `bottom` 은 가까운 변. 선 하나 (stroke) 로 그려 띠 가운데에
 * 둔다. scene · DOM (Recharts 막대 shape) · marimekko 공용.
 *
 * reaviz 는 음수 막대에서 `bottom` 도 먼 변으로 바꾸지만 (`RangeLines` 의 `direction`) 여기서는 늘 바닥선 쪽이다 —
 * 「top = 값 끝 · bottom = 시작」 한 뜻으로 둔다 (3단계 D3a). 2026-12-01 그전에는 변 위 가운데 stroke 라 3px 선이
 * 막대 밖으로 1.5px 나갔다.
 */
export function barRangeLine(
  box: { x: number; y: number; w: number; h: number },
  orientation: ChartOrientation,
  base: number,
  width: number,
  position: ChartRangeLinePosition = "top",
  /**
   * 그 막대의 모서리 — 선이 놓이는 변의 둥근 모서리 구간은 긋지 않는다 (곧은 부분만). 변 끝까지 그으면 선의 양 끝이
   * 둥근 윤곽 밖으로 나온다 (독립 확인 2026-12-25). 곧은 부분이 없으면 (알약 모양) `d` 가 빈 문자열이다 — 긋지 않는다.
   */
  corners: BarCorners = 0,
): { d: string; width: number } {
  const x0 = Math.min(box.x, box.x + box.w);
  const x1 = Math.max(box.x, box.x + box.w);
  const y0 = Math.min(box.y, box.y + box.h);
  const y1 = Math.max(box.y, box.y + box.h);
  const far = position === "top";
  // (모서리 반지름은 path 와 같은 상한 — 짧은 변의 절반.)
  const c = cornersOf(corners);
  const limit = Math.min(x1 - x0, y1 - y0) / 2;
  const inset = (radius: number) => Math.max(0, Math.min(radius, limit));
  if (orientation === "horizontal") {
    const t = Math.min(width, x1 - x0);
    const leftFar = Math.abs(x0 - base) > Math.abs(x1 - base);
    const atLeft = leftFar === far;
    const x = atLeft ? x0 + t / 2 : x1 - t / 2;
    const a = inset(atLeft ? c.tl : c.tr);
    const b = inset(atLeft ? c.bl : c.br);
    const from = y0 + a;
    const to = y1 - b;
    if (a + b > 0 && !(to > from)) return { d: "", width: 0 };
    return { d: `M ${r2(x)} ${r2(from)} L ${r2(x)} ${r2(to)}`, width: r2(t) };
  }
  const t = Math.min(width, y1 - y0);
  const topFar = Math.abs(y0 - base) >= Math.abs(y1 - base);
  const atTop = topFar === far;
  const y = atTop ? y0 + t / 2 : y1 - t / 2;
  const a = inset(atTop ? c.tl : c.bl);
  const b = inset(atTop ? c.tr : c.br);
  const from = x0 + a;
  const to = x1 - b;
  if (a + b > 0 && !(to > from)) return { d: "", width: 0 };
  return { d: `M ${r2(from)} ${r2(y)} L ${r2(to)} ${r2(y)}`, width: r2(t) };
}

/**
 * 막대의 바닥선 값 — 0 이 값 축 안이면 0, 밖이면 가까운 끝 (Recharts `getBaseValueOfBar` 와 같다 — 값 축 범위
 * `valueMin` · `valueMax` 로 0 이 빠질 때, 3단계 D3a). scene · DOM 공용.
 */
export function chartBarBase(value: LinearScale): number {
  const [d0, d1] = value.domain;
  return value(Math.min(Math.max(0, Math.min(d0, d1)), Math.max(d0, d1)));
}

function rect(
  orientation: ChartOrientation,
  bandStart: number,
  bandSize: number,
  valueFrom: number,
  valueTo: number,
  seriesIndex: number,
): RectMark {
  const lo = Math.min(valueFrom, valueTo);
  const hi = Math.max(valueFrom, valueTo);
  if (orientation === "horizontal") {
    return {
      kind: "rect",
      x: r2(lo),
      y: r2(bandStart),
      w: r2(hi - lo),
      h: r2(bandSize),
      seriesIndex,
    };
  }
  return {
    kind: "rect",
    x: r2(bandStart),
    y: r2(lo),
    w: r2(bandSize),
    h: r2(hi - lo),
    seriesIndex,
  };
}

/**
 * 막대 하나의 값 레이블. 누적 막대는 위에 얹을 자리가 없어 **안쪽 중앙**에 놓고,
 * 칸이 글자보다 작으면 아예 만들지 않는다 (겹쳐 읽을 수 없는 글자를 그리느니
 * 없는 편이 낫다).
 *
 * 막대 끝 밖 라벨이 `box` (`chartValueLabelBox`) 밖으로 나가면 막대 끝 안쪽에 둔다 (2026-11-30 — 맨 위 막대 ·
 * 가장 긴 가로 막대 · 음수 막대의 라벨이 차트 상자 · 축 글자 쪽으로 나갔다). 안에도 안 들어가면 밖 그대로.
 * scene (`buildBarMarks`) 과 DOM (Recharts 막대 라벨) 이 같이 부른다.
 */
/** 막대 끝 밖 값 라벨과 막대 사이 (px) — reaviz `BarLabel` `padding` 5 (2026-12-01 기본값 맞추기, 그전 2 · 3). */
export const BAR_LABEL_PADDING = 5;

export function barValueLabel(
  mark: { x: number; y: number; w: number; h: number },
  text: string,
  /** 값 **부호** — 레이블을 막대 어느 쪽에 둘지 정한다 (내용은 `text` 가 갖는다) */
  raw: number,
  orientation: ChartOrientation,
  inside: boolean,
  fontSize: number,
  box?: Rect,
  /** 글자 자리 (reaviz `BarLabel` `position`) — center = 막대 가운데, bottom = 막대 바닥선 쪽 안. 기본 top = 끝 밖. */
  position: ChartBarLabelPosition = "top",
): TextMark | null {
  if (text === "") return null;
  const centerX = r2(mark.x + mark.w / 2);
  const centerY = r2(mark.y + mark.h / 2);
  const label = (
    x: number,
    y: number,
    anchor: TextMark["anchor"],
    baseline: TextMark["baseline"],
  ): TextMark => ({
    kind: "text",
    x: r2(x),
    y: r2(y),
    text,
    anchor,
    baseline,
    role: "value",
  });

  if (position === "bottom") {
    const positive = raw >= 0;
    if (orientation === "horizontal") {
      if (mark.w < labelWidthUpper(text, fontSize) + 6) return null;
      return positive
        ? label(mark.x + 3, centerY, "start", "middle")
        : label(mark.x + mark.w - 3, centerY, "end", "middle");
    }
    if (mark.h < fontSize + 4) return null;
    return positive
      ? label(centerX, mark.y + mark.h - 2, "middle", "bottom")
      : label(centerX, mark.y + 2, "middle", "top");
  }
  if (inside || position === "center") {
    const fits =
      orientation === "horizontal"
        ? mark.w >= approxTextWidth(text, fontSize)
        : mark.h >= fontSize;
    if (!fits) return null;
    return label(centerX, centerY, "middle", "middle");
  }

  const positive = raw >= 0;
  const width = labelWidthUpper(text, fontSize);
  // 라벨 영역보다 넓은 라벨은 어디에 둬도 넘친다 — 그리지 않는다 (겹쳐 잘린 글자보다 없는 편이 낫다).
  if (box && width > box.w) return null;
  if (orientation === "horizontal") {
    const fitsInside = mark.w >= width + 6;
    if (positive) {
      const outside =
        box && mark.x + mark.w + BAR_LABEL_PADDING + width > box.x + box.w;
      if (!outside)
        return label(
          mark.x + mark.w + BAR_LABEL_PADDING,
          centerY,
          "start",
          "middle",
        );
      if (fitsInside)
        return label(mark.x + mark.w - 3, centerY, "end", "middle");
      // 안 · 밖 어디에도 안 들어가면 상자 끝에 붙인다 (막대와 겹쳐도 상자 밖보다 낫다).
      return label(box!.x + box!.w, centerY, "end", "middle");
    }
    const outside = box && mark.x - BAR_LABEL_PADDING - width < box.x;
    if (!outside)
      return label(mark.x - BAR_LABEL_PADDING, centerY, "end", "middle");
    if (fitsInside) return label(mark.x + 3, centerY, "start", "middle");
    return label(box!.x, centerY, "start", "middle");
  }

  // 세로 막대 라벨은 막대 가운데 — 막대보다 넓은 라벨은 가로로 상자 안에 민다.
  const x = box
    ? clampLabelCenter(centerX, text, fontSize, box.x, box.x + box.w, width)
    : centerX;
  const fitsInside = mark.h >= fontSize + 4;
  if (positive) {
    const outside = box && mark.y - BAR_LABEL_PADDING - fontSize < box.y;
    if (!outside)
      return label(x, mark.y - BAR_LABEL_PADDING, "middle", "bottom");
    if (fitsInside) return label(x, mark.y + 2, "middle", "top");
    return label(x, box!.y, "middle", "top");
  }
  const outside =
    box && mark.y + mark.h + BAR_LABEL_PADDING + fontSize > box.y + box.h;
  if (!outside)
    return label(x, mark.y + mark.h + BAR_LABEL_PADDING, "middle", "top");
  if (fitsInside) return label(x, mark.y + mark.h - 2, "middle", "bottom");
  return label(x, box!.y + box!.h, "middle", "bottom");
}

export function buildBarMarks(input: BarMarkInput): BarMarks {
  const {
    grid,
    band,
    value,
    orientation,
    stackMode,
    colorBy,
    seriesCount,
    showValueLabels,
    labelText,
    fontSize,
  } = input;
  const marks: RectMark[] = [];
  const labels: TextMark[] = [];
  const guides: PathMark[] = [];
  const ranges: PathMark[] = [];
  const rangeCells: number[] = [];
  const cells: BarMarks["cells"] = [];
  const palette = Math.max(1, seriesCount);
  // 바닥선 — 값 축 범위가 0 을 빼면 가까운 끝 (`chartBarBase`, Recharts 와 같다).
  const zero = chartBarBase(value);
  const style = input.style;
  const { plot } = input;
  // 배경 막대 = 막대 자리의 값 축 전체 (reaviz `GuideBar` — 가리킨 범주만 · 불투명도 0.15, 색은 격자 색).
  const guideAt = (bandStart: number, bandSize: number) => {
    const box =
      orientation === "horizontal"
        ? { x: plot.x, y: bandStart, w: plot.w, h: bandSize }
        : { x: bandStart, y: plot.y, w: bandSize, h: plot.h };
    guides.push({
      kind: "path",
      d: barRectPath(r2(box.x), r2(box.y), r2(box.w), r2(box.h), style.corners),
      bbox: { x: r2(box.x), y: r2(box.y), w: r2(box.w), h: r2(box.h) },
      fillRole: "grid",
      fillOpacity: CHART_GUIDE_BAR_OPACITY,
    });
  };

  const push = (
    mark: RectMark,
    raw: number,
    inside: boolean,
    categoryIndex: number,
    /** 반올림 전 막대 길이 (px) — Recharts 가 그리는 높이와 같은 식 (값 끝 선 판정) */
    span: number,
    si: number,
    /** 쌓은 묶음의 범위 — 칸의 모서리 · 틈을 정한다. 쌓지 않는 막대는 없다. */
    extent?: { lo: number; hi: number },
  ): void => {
    applyBarMinLength(mark, raw, orientation, style.minHeight);
    const corners = stackSegmentCorners(
      style.corners,
      mark,
      extent,
      orientation,
    );
    cells.push({
      ci: categoryIndex,
      si,
      rect: { x: mark.x, y: mark.y, w: mark.w, h: mark.h },
    });
    // 틈은 최소 길이 뒤 — DOM 도 Recharts 가 늘린 상자에서 줄인다.
    Object.assign(mark, stackSegmentBox(mark, extent, orientation, zero));
    // 채우기 gradient — 면과 같은 값 (바닥선 쪽 0.3 → 80 % 지점 1, 사용자 결정 2026-11-29). 누적 칸도
    //   바닥선 (값 0) 기준이라 바닥선에 가까운 끝이 옅다.
    //   누적 칸은 reaviz 누적 막대의 칸 gradient (`barFillGradient`).
    mark.fillGradient = barFillGradient(
      { x: mark.x, y: mark.y, w: mark.w, h: mark.h },
      orientation,
      zero,
      stackMode,
      style.uniformFill,
    );
    const rounded = cornersOf(corners);
    if (Math.max(rounded.tl, rounded.tr, rounded.br, rounded.bl) > 0)
      mark.radius = corners;
    marks.push(mark);
    // 값 끝 선 (reaviz `RangeLines` — 누적 막대 3px, 그 밖 1px) — 막대와 같은 색. 길이 0 인 칸 (최소 길이도 없을 때) 은
    //   선도 없다 — DOM `plainBarShape` 가 높이 0 이면 그리지 않는 것과 같다. 판정은 반올림한 상자가 아니라 반올림 전
    //   길이로 (Recharts 와 같은 `value(to) − value(from)`): 0.0002 px 막대는 선이 있고, 부동소수 정밀도로 시작 = 끝이
    //   된 칸 (10¹⁶ 위의 1) 은 없다 (Codex 수리 검증 2026-12-01).
    if (style.rangeLines && (span !== 0 || (mark.w > 0 && mark.h > 0))) {
      const line = barRangeLine(
        mark,
        orientation,
        zero,
        style.rangeLineWidth,
        style.rangeLinePosition,
        corners,
      );
      if (line.d !== "") {
        rangeCells.push(categoryIndex);
        ranges.push({
          kind: "path",
          d: line.d,
          bbox: { x: mark.x, y: mark.y, w: mark.w, h: mark.h },
          strokeSeries: mark.seriesIndex,
          strokeWidth: line.width,
          strokeCap: "butt",
        });
      }
    }
    if (!showValueLabels) return;
    const label = barValueLabel(
      mark,
      labelText(categoryIndex, raw),
      raw,
      orientation,
      inside,
      fontSize,
      input.labelBox,
      style.labelPosition,
    );
    if (label) labels.push(label);
  };

  for (let ci = 0; ci < grid.categories.length; ci++) {
    // 범주별 색은 시리즈 인덱스 대신 범주 인덱스를 팔레트에 넣는다 (shadcn mixed).
    //   (ADR-327 Phase 2 — 선택 밖 칸은 neutral: 칸의 격자 시리즈 자리 `si`.)
    const colorOf = (seriesIndex: number, si: number): number =>
      markColorIndex(
        grid,
        ci,
        seriesIndex,
        colorBy === "category",
        palette,
        si,
      );

    if (stackMode !== "none") {
      if (style.guide) guideAt(band.at(ci), band.bandwidth);
      const bands = stackBands(grid, ci, stackMode);
      // 묶음의 바깥 끝만 둥글다 (`stackSegmentCorners`).
      const extent = chartStackExtent(bands, value);
      for (const { series, from, to } of bands) {
        const start = value(from);
        const end = value(to);
        const cell = rect(
          orientation,
          band.at(ci),
          band.bandwidth,
          start,
          end,
          colorOf(series.seriesIndex, grid.series.indexOf(series)),
        );
        push(
          cell,
          series.values.get(ci) ?? 0,
          true,
          ci,
          end - start,
          grid.series.indexOf(series),
          extent,
        );
      }
      continue;
    }

    // dodged — 밴드를 시리즈 수로 균등 분할. 값이 없는 시리즈도 자리는 차지한다
    //   (자리를 접으면 같은 범주가 시리즈 유무에 따라 다른 폭이 돼 축이 흔들린다).
    //   묶음 안 막대 사이 틈 (`style.gap`) 은 Recharts `barGap` 과 같은 분배 (`chartBarSlots`).
    const slots = chartBarSlots(band.bandwidth, grid.series.length, style.gap);
    const slot = slots.size;
    for (let si = 0; si < grid.series.length; si++) {
      const series = grid.series[si];
      const at = band.at(ci) + (slot + slots.gap) * si;
      if (style.guide) guideAt(at, slot);
      const v = series.values.get(ci);
      if (v === undefined) continue;
      const end = value(v);
      push(
        rect(orientation, at, slot, zero, end, colorOf(series.seriesIndex, si)),
        v,
        false,
        ci,
        end - zero,
        si,
      );
    }
  }

  return { marks, labels, guides, ranges, rangeCells, cells };
}

/** 배경 막대 (`guideBar`) 의 칠 불투명도 — reaviz `GuideBar` `opacity` 0.15 (2026-12-01 기본값 맞추기, 그전 0.35). */
export const CHART_GUIDE_BAR_OPACITY = 0.15;
