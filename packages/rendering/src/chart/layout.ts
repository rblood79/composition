/**
 * ADR-194 — 공유 레이아웃 (여백 · 범례 자리 · 축 여백 · 값 축 눈금 · 표시 정책).
 *
 * `computeChartScene.ts` 에서 순수 이동 (ADR-211 P1) — 모델 층 (`model.ts`) 이 예산 `fit` 을
 * 재기 전에 `plot` 을 알아야 하는데, scene 진입점을 import 하면 순환이다. 마크 path 는
 * 각 렌더러가 생성한다.
 */
import { valueIncludes } from "./marks/annotations";
import { chartDotRing } from "./marks/dots";
import { chartLook } from "./families/registry";
import { seriesHighlight } from "./highlightGrid";
import { SIGN_LEGEND_KEYS, signLegendOn } from "./marks/annotations";
import { reserveLegend, withLegendValues } from "./legend";
import { categoryColorIndex } from "./budget";
import type { LegendEntry } from "./legend";
import { ellipsizeTick, resolveAxisOptions } from "./axes";
import type { AxisOptions } from "./axes";
import {
  approxTextWidth,
  formatTick,
  niceTicks,
  r2,
  tickFractionDigits,
} from "./scales";
import {
  chartCategoryIdentity,
  formatChartNumber,
  chartValueFormatter,
} from "./presentation";
import type { ResolvedChartPresentation } from "./presentation";
import { timeAxisTwoTier } from "./timeAxis";
import {
  chartStackMode,
  gridSeriesCount,
  seriesLabel,
  stackedAreaExtent,
  valueExtent,
} from "./series";
import { fittedSizeRange } from "./marks/sizeRange";
import { CHART_ZERO_BY_DEFAULT_TYPES } from "./types";
import type { SeriesGrid, StackMode } from "./series";
import type {
  ChartLabelFormatter,
  ChartMetrics,
  ChartProps,
  ChartSize,
  Rect,
} from "./types";

export const CHART_TICK_COUNT = 5;

/** `tickDensity: few` 의 눈금 상한 — 눈금 간격을 적은 차트 · 다른 값은 상한 없음 (`undefined`). */
export function chartTickLimit(
  props: Partial<Pick<ChartProps, "tickDensity" | "tickSpacing">>,
  metrics: Pick<ChartMetrics, "valueTickLimit">,
): number | undefined {
  const spacing = props.tickSpacing;
  return props.tickDensity === "few" &&
    !(typeof spacing === "number" && spacing > 0)
    ? metrics.valueTickLimit
    : undefined;
}

/**
 * 목표 수 `count` 로 낸 눈금이 `limit` 개를 넘으면 목표를 줄여 다시 낸다 — 눈금은 1 · 2 · 5 단계라 목표보다 많이
 * 나올 수 있다.
 */
export function limitTicks<T extends { ticks: readonly number[] }>(
  count: number,
  limit: number | undefined,
  make: (count: number) => T,
): T {
  if (limit === undefined) return make(count);
  let n = Math.max(1, Math.min(count, limit));
  let result = make(n);
  while (n > 1 && result.ticks.length > limit) result = make(--n);
  return result;
}

/**
 * 직교 축 (bar · line · area · scatter) 의 값 눈금 수 — 축 길이 ÷ 눈금 간격 (reaviz `getMaxTicks`:
 * `LinearYAxis` `tickSize` 30 · `LinearXAxis` 75, 사용자 결정 2026-12-01). 큰 차트는 눈금이 늘고 작은 차트는 준다.
 * 수는 `niceTicks` 의 목표값이다 — 실제 눈금은 1 · 2 · 5 단계로 맞춘 결과라 한두 개 다를 수 있다.
 */
export const CHART_TICK_SPACING = { vertical: 30, horizontal: 75 } as const;
export function chartTickCount(
  axisLength: number,
  horizontal: boolean,
  /** 작성한 눈금 간격 px (`tickSpacing` — 0 · 없음 = 위 기본). */
  spacing0?: number,
): number {
  const spacing =
    typeof spacing0 === "number" && Number.isFinite(spacing0) && spacing0 > 0
      ? spacing0
      : horizontal
        ? CHART_TICK_SPACING.horizontal
        : CHART_TICK_SPACING.vertical;
  return Number.isFinite(axisLength)
    ? Math.max(1, Math.floor(axisLength / spacing))
    : CHART_TICK_COUNT;
}

/**
 * 범례가 범주를 나열하는가 (아니면 시리즈) — 색을 가르는 축. pie 는 조각, bar 범주색은 막대, radial 은 링이
 * 범주라 단일 시리즈면 호마다 색이 갈린다 (radar 는 다각형이 시리즈라 그대로). 범례 항목 (`layout` · `model`)
 * 과 DOM 의 범례 hover 흐리기 (`RechartsChart` — 어느 층에 색 표시를 다는가) 가 같은 판정을 쓴다.
 */
export function legendColorsByCategory(
  props: Pick<ChartProps, "chartType" | "colorBy">,
  seriesLength: number,
): boolean {
  return (
    props.chartType === "pie" ||
    (props.chartType === "radial" && seriesLength <= 1) ||
    (props.chartType === "bar" && props.colorBy === "category")
  );
}

export interface ChartLayout {
  normalizedSize: ChartSize;
  outer: Rect;
  plot: Rect;
  legendBox: Rect | null;
  legendEntries: readonly LegendEntry[];
  labelText: ChartLabelFormatter;
  fontSize: number;
  /** 범례 글자 크기 (`metrics.legendFontSize`) — 범례 상자 · 항목 폭의 기준 */
  legendFontSize: number;
  stackMode: StackMode;
  ticks: ReturnType<typeof niceTicks>;
  /** `ticks` 를 낸 눈금 목표 수 (`chartTickCount`) — 변환된 격자의 눈금을 같은 수로 다시 잰다 (`model`). */
  tickCount: number;
  /** 눈금 개수 상한 (`chartTickLimit`) — 있으면 다시 재는 쪽도 지킨다. */
  tickLimit?: number;
  horizontal: boolean;
  /** ADR-210 — 정규화된 표시 설정 (두 consumer 가 같은 것을 본다). */
  presentation: ResolvedChartPresentation;
  /** 값 축 눈금 문자열 — expand 면 정규화 퍼센트 context, 아니면 raw. */
  tickText: (tick: number, digits?: number) => string;
  /** raw 값 문자열 — 값 라벨·tooltip·합계. */
  formatValue: (raw: number) => string;
  /**
   * ADR-211 창 트랙 자리 (플롯 아래, 축 레이블과 하단 범례 사이) — 창 모드에서 `n > fitEff`
   * 일 때만. 두 leg 가 같은 높이 (`metrics.windowTrackHeight`) 를 예약해야 `plot` 이 같다:
   * DOM 은 여기에 뷰 상태 Slider 를 얹고 Canvas 는 비활성 트랙을 그린다.
   */
  windowTrack: Rect | null;
  /**
   * 직교 축이 그림 영역 네 변에서 잡은 여백 (2단계 D2a — 축 자리 `xAxisPosition` · `yAxisPosition`). 선 끝 이름표
   * (`endLabels`) 는 오른쪽 축 글자 바깥 (`plot` 오른쪽 + `right`) 에 놓인다.
   */
  axisGutters: { left: number; right: number; top: number; bottom: number };
  /**
   * 위 · 오른쪽 변에 직교 축이 놓이는가 (`xAxisPosition` start · `yAxisPosition` end — 여백을 잡지 못한 좁은 차트도
   * 축은 그 변에 그려진다). 값 라벨 영역 (`chartValueLabelBox`) 이 읽는다.
   */
  axisSides: { top: boolean; right: boolean };
  /**
   * 범주 X 축 글자 회전 각도의 크기 (도, 0 = 수평 — 2단계 D2b `chartTickAngle`). 아래 여백 · 옆 넘침을 이 각도로
   * 잡았으므로 축 (`buildAxes` `tickAngle`) 은 이 값을 그대로 읽는다.
   */
  tickAngle: number;
  /**
   * 축 옵션 (`resolveAxisOptions`) — 보조 축은 여백을 잡은 판 (좁아서 뺐으면 false). 두 축 입력 (scene · DOM) 이
   * 이 값을 넘긴다 — props 로 다시 풀면 여백 없는 보조 축을 그린다.
   */
  axisOptions: AxisOptions;
  /** ADR-328 §5.3 — 둘째 값 축의 여백을 잡았다 (레이어 조립부가 그 변에 축을 그린다). 없으면 속성이 없다. */
  secondAxis?: boolean;
}

export interface ChartLayoutOptions {
  /** 창 트랙 예약 (모델이 창 판정 뒤 두 번째 호출에서 켠다) */
  windowTrack?: boolean;
  /**
   * 값 축 글자 폭의 하한 (세로 값 축의 왼쪽 여백) — 모델이 변환 (집계 · others) 뒤 눈금을 다시 내서 글자가
   * 길어지면 그 폭으로 한 번 더 푼다 (여기서는 input 눈금의 글자 폭만 안다).
   */
  valueTickWidth?: number;
  /**
   * ADR-327 Phase 2-d — 범례를 만드는 격자 (숨김 전 — 숨긴 항목도 범례에 남는다) 와 숨긴 항목. 없으면 `grid` 로, 숨김
   * 없이. 범례 상자 크기도 이 목록으로 잡아 항목을 숨겨도 그림 영역이 움직이지 않는다.
   */
  legendGrid?: SeriesGrid;
  hidden?: ReadonlySet<string> | null;
}

/**
 * 범례 항목 — 색을 가르는 축을 따라간다 (범주 범례 = 범주, 아니면 시리즈). 숨긴 항목 (`hidden` — 범례 항목 identity,
 * ADR-327 Phase 2-d) 은 `hidden` 표시로 남는다. 범례 종류는 숨김 전 시리즈 수로 가른다 (`gridSeriesCount`).
 */
export function chartLegendEntries(
  props: Pick<ChartProps, "chartType" | "colorBy"> & Partial<ChartProps>,
  grid: SeriesGrid,
  palette: number,
  hidden: ReadonlySet<string> | null = null,
  format: (value: number) => string = formatTick,
): LegendEntry[] {
  const entries: LegendEntry[] = legendColorsByCategory(
    props,
    gridSeriesCount(grid),
  )
    ? grid.categories.map((label, ci) => ({
        label: label || "category",
        // input 격자는 `othersIndex` 가 없다 — others 범례는 model 이 transformed 로 다시 만든다.
        colorIndex: categoryColorIndex(ci, palette, grid),
        // (identity 는 표시 글자가 아니라 범주 값 — 빈 범주의 글자는 "category" 다.)
        id: chartCategoryIdentity(label),
        ...(hidden?.has(chartCategoryIdentity(label)) ? { hidden: true } : {}),
      }))
    : grid.series.map((series) => ({
        label: seriesLabel(series),
        colorIndex: series.seriesIndex,
        id: series.id,
        ...(hidden?.has(series.id) ? { hidden: true } : {}),
      }));
  // (면을 쌓으면 손익으로 나누지 않는다 — `signColorsOn` 과 같은 판정.)
  const stacks =
    props.chartType === "area" &&
    grid.series.length > 1 &&
    (props.stackType ?? "dodged") !== "dodged";
  if (signLegendOn(props, stacks ? "stacked" : "none")) {
    // 손익 범례 (ADR-352 Phase 2) — 강조 계열의 자리에 두 항목.
    const [at = -1] = seriesHighlight(props.highlight, grid, "first");
    if (entries[at] && !entries[at].hidden) {
      const [up, down] = SIGN_LEGEND_KEYS;
      const colorIndex = entries[at].colorIndex;
      entries.splice(
        at,
        1,
        { label: props.gainLabel || "Gain", colorIndex, focusKey: up },
        {
          label: props.lossLabel || "Loss",
          colorIndex,
          fillPaint: "neutral",
          focusKey: down,
        },
      );
      return entries;
    }
  }
  return withLegendValues(
    entries,
    legendAmountsOf(props, grid),
    props,
    format,
    legendWhole(props, grid),
  );
}

/** 진행 막대 · 비율의 분모 — radial 은 고리마다의 목표, 없으면 값 축 끝 (`valueMax`). */
export const legendWhole = (
  props: Pick<ChartProps, "chartType" | "valueMax">,
  grid: Pick<SeriesGrid, "categories" | "goalOf" | "series">,
): number | readonly (number | undefined)[] | undefined =>
  grid.goalOf && gridSeriesCount(grid as SeriesGrid) <= 1
    ? grid.categories.map((name) => grid.goalOf!.get(name) ?? props.valueMax)
    : props.chartType === "radial" && typeof props.valueMax === "number"
      ? props.valueMax
      : undefined;

/** `chartLegendAmounts` — 값도 막대도 켜지 않았으면 세지 않는다. */
export const legendAmountsOf = (
  props: Pick<
    ChartProps,
    "chartType" | "colorBy" | "legendValues" | "legendBar"
  >,
  grid: SeriesGrid,
): (number | undefined)[] =>
  props.legendValues || props.legendBar ? chartLegendAmounts(props, grid) : [];

/** 범례 항목의 값 (항목 순서) — 범주 범례 = 그 범주의 합, 시리즈 범례 = 그 시리즈의 합 (radar 는 평균). */
export function chartLegendAmounts(
  props: Pick<ChartProps, "chartType" | "colorBy">,
  grid: SeriesGrid,
): (number | undefined)[] {
  const sum = (values: Iterable<number>) => {
    let total: number | undefined;
    for (const v of values) total = (total ?? 0) + v;
    return total;
  };
  return legendColorsByCategory(props, gridSeriesCount(grid))
    ? grid.categories.map((_, ci) =>
        sum(
          grid.series.flatMap((s) => {
            const v = s.values.get(ci);
            return v === undefined ? [] : [v];
          }),
        ),
      )
    : grid.series.map((s) => {
        const total = sum(s.values.values());
        return total !== undefined && props.chartType === "radar"
          ? total / s.values.size
          : total;
      });
}

/** 공유하는 것은 여백·축 단위·표시 정책이며, 마크 path는 각 렌더러가 생성한다. */
export function resolveChartLayout(
  props: ChartProps,
  grid: SeriesGrid,
  size: ChartSize,
  metrics: ChartMetrics,
  // 필수 인자다 (ADR-210 P3) — grid 를 만든 그 presentation 을 넘겨야 두 consumer 가
  //   같은 정규화 결과를 본다. 기본 인자로 다시 풀면 렌더당 최대 3회 계산이고, 호출자가
  //   grid 와 다른 props 로 부르는 실수를 타입이 못 잡는다.
  presentation: ResolvedChartPresentation,
  options: ChartLayoutOptions = {},
): ChartLayout {
  const width = Number.isFinite(size.width) ? Math.max(0, size.width) : 0;
  const height = Number.isFinite(size.height) ? Math.max(0, size.height) : 0;
  const normalizedSize: ChartSize = { width: r2(width), height: r2(height) };
  const basePad =
    typeof metrics.padding === "number"
      ? {
          top: metrics.padding,
          right: metrics.padding,
          bottom: metrics.padding,
          left: metrics.padding,
        }
      : metrics.padding;
  // 산점도 · 선 · 면 점의 바깥 고리 (`chartDotRing`) 가 여백을 넘으면 그만큼 여백을 넓힌다 — 그림 영역 끝에 놓인 점의 고리도
  //   요소 상자 안에 그려진다. DOM 은 상자 밖을 자르고 Canvas 는 그대로 그려 두 화면이 갈렸다 (Dot Radius 6 이상 —
  //   독립 확인 2026-12-25). 크기를 실은 점 (`sizeField`) 은 고리가 없다.
  const ring =
    (props.chartType === "scatter" && !props.sizeField) ||
    ((props.chartType === "line" || props.chartType === "area") &&
      props.showDots)
      ? chartDotRing(metrics)
      : undefined;
  const reach = ring ? ring.radius + ring.width / 2 : 0;
  const fontSize = metrics.fontSize;
  // 맨 위 값 눈금 글자는 눈금 자리에 가운데를 둔다 — 위 여백이 글자 반 줄보다 작으면 (카드 안에서 여백 0) 그만큼
  //   둔다. DOM 은 상자 밖 글자를 잘라 Canvas 와 갈렸다. 기본 여백에서는 달라지는 것이 없다.
  const tickReach =
    props.showAxis &&
    props.tickLabels !== false &&
    props.orientation !== "horizontal" &&
    ["bar", "line", "area", "scatter"].includes(props.chartType)
      ? r2(fontSize * 0.6)
      : 0;
  const pad =
    reach > 0 || tickReach > basePad.top
      ? {
          top: Math.max(basePad.top, reach, tickReach),
          right: Math.max(basePad.right, reach),
          bottom: Math.max(basePad.bottom, reach),
          left: Math.max(basePad.left, reach),
        }
      : basePad;

  const outer: Rect = {
    x: r2(pad.left),
    y: r2(pad.top),
    w: r2(Math.max(0, width - pad.left - pad.right)),
    h: r2(Math.max(0, height - pad.top - pad.bottom)),
  };

  // ── 범례 항목 — 색을 가르는 축을 따라간다 ────────────────────────────────
  //   pie 는 조각(범주)이, bar mixed 는 막대(범주)가 색을 가른다. 여기를 시리즈로
  //   고정해 두면 범례가 화면의 색과 무관한 이름을 나열한다 (파이에서 실제로 그랬다).
  const palette = Math.max(1, metrics.seriesCount);
  const legendEntries = chartLegendEntries(
    props,
    options.legendGrid ?? grid,
    palette,
    options.hidden ?? null,
    chartValueFormatter(presentation.numberFormat),
  );

  // 값 문자열은 **raw** 하나뿐이다 (값 라벨·tooltip·합계 — expand 에서도 정규화하지
  //   않는다, breakdown §3.1). `auto` 면 기존 `formatTick` 과 같은 문자열이다.
  const numberFormat = presentation.numberFormat;
  // 숫자 글자 — 눈금을 낸 뒤 그 눈금의 자리로 정한다 (`chartNumberText`). 그 전에 부르는 곳은 없다 (아래 라벨
  //   규칙은 그릴 때 부른다).
  let numberText = chartNumberText(numberFormat, "none", []);
  const formatValue = (raw: number): string => numberText.formatValue(raw);

  // 레이블 내용 규칙은 **여기 한 곳**이다 — 마크 빌더 6개는 자리만 정하고 무엇을
  //   적을지는 모른다 (빌더마다 분기를 두면 타입별로 규칙이 갈린다).
  const labelText: ChartLabelFormatter =
    props.labelKey === "category"
      ? (categoryIndex) => grid.categories[categoryIndex] ?? ""
      : (_categoryIndex, raw) => formatValue(raw);

  // ── 범례 자리 확보 ───────────────────────────────────────────────────────
  //   ADR-328 — 레이어 항목 (base 뒤) 까지 넣어 상자를 잡는다. `legendEntries` 는 base 것 그대로 (모델이 잇는다).
  const layers = presentation.layers;
  const sizedEntries =
    layers && layers.legend.length > 0
      ? [...legendEntries, ...layers.legend]
      : legendEntries;
  const wantsLegend = props.showLegend && sizedEntries.length > 0;
  let legendBox: Rect | null = null;
  let plot: Rect = outer;

  if (wantsLegend) {
    const carved = reserveLegend(
      outer,
      sizedEntries,
      props.legendPosition,
      metrics.legendFontSize,
      0.4,
    );
    if (carved.box.w > 0 && carved.box.h > 0) {
      legendBox = carved.box;
      plot = carved.plot;
    }
  }

  // ── 창 트랙 자리 확보 (ADR-211) ──────────────────────────────────────────
  //   범례 다음, 축 여백 전 — 축 레이블은 줄어든 플롯 아래에 붙고 트랙은 그 아래다. 폭은
  //   최종 플롯 폭에 맞춘다 (thumb 위치 = 창 위치가 같은 축 위에 놓인다).
  let trackY: number | null = null;
  const trackH = metrics.windowTrackHeight;
  if (options.windowTrack && trackH > 0 && plot.h > trackH) {
    plot = { ...plot, h: r2(plot.h - trackH) };
    trackY = r2(plot.y + plot.h);
  }

  // ── 축 자리 확보 ─────────────────────────────────────────────────────────
  // 누적은 시리즈가 2개 이상일 때만 의미가 있다 (1개면 expand 가 전부 100% 가 된다).
  //   line 은 `stackType` 을 읽지 않는다 — 선은 쌓지 않아 (Recharts `Line` 에 stackId 없음) 축만 누적
  //   범위가 되면 선 · 값 라벨이 plot 밖에 놓인다 (expand: 원래 값이 0~100 축 위). 사용자 결정 2026-11-29.
  //   radar 도 읽지 않는다 (ADR-207 R8 — scene `computePolarScene` 과 같다). 누적 막대에서 radar 로 바꾸면
  //   stackType 이 남아 DOM 만 누적 범위로 다각형 · 기준선 원을 작게 그렸다 (Codex 판독 2026-11-30).
  //   산점도도 점을 쌓지 않는다 — 막대에서 바꾸면 남은 stackType 이 값 축만 누적 범위로 늘렸다 (2026-12-01 감사).
  // (숨김 전 시리즈 수 — ADR-327 Phase 2-d: 둘 중 하나를 숨겨도 100% 누적이 그대로다.)
  const stackMode = chartStackMode(props, gridSeriesCount(grid));
  const horizontal = props.orientation === "horizontal";
  const cartesian = ["bar", "line", "area", "scatter"].includes(
    props.chartType,
  );
  const axes = props.showAxis && cartesian;

  // 축 옵션 (2단계 D2a — 말줄임 · 축 부품 · 자리) — scene 의 축 (`buildAxes`) 과 같은 해석.
  const axisOptions = resolveAxisOptions(props, metrics.gridFade);
  // 축 여백 가운데 값 눈금과 무관한 것 (가로 축 · 가로 막대의 범주 칸) 을 먼저 잰다 — 값 축 길이가 눈금 수를
  //   정하고 (`chartTickCount`), 눈금 글자 폭이 세로 막대의 세로 축 여백을 정한다 (길이 → 수 → 폭 한 방향).
  //   범주 글자는 줄인 글자 (`ellipsisLength`) 로 잰다 — 축이 그리는 것이 줄인 글자다.
  let widestCategory = 0;
  for (const label of grid.categories) {
    const w = approxTextWidth(
      ellipsizeTick(label, axisOptions.ellipsisLength),
      fontSize,
    );
    if (w > widestCategory) widestCategory = w;
  }
  // ADR-216 시간축 — 라벨은 범주 문자열이 아니라 눈금 (plot 을 알아야 정해진다) 이라 여백을 눈금
  //   전에 상수로 둔다 (plot → count → 눈금 → 여백의 순환 차단): 세로는 2단이면 두 줄, 가로는
  //   라벨 8 글자 폭. `dimensionLabelFormat` 이면 1단 (현행과 같은 한 줄).
  const timeScale = presentation.dimension.scale === "time";
  const twoTier = timeAxisTwoTier(presentation);
  const legendSide = wantsLegend ? props.legendPosition : null;
  // 세로 축 (세로 막대 = 값 · 가로 막대 = 범주) 과 가로 축의 자리 · 여백. 축 글자는 축선에서 눈금 + 0.4 자 바깥
  //   (axes.ts `tickGap`) 에 놓이고, 그 바깥 0.4 자 여유는 범례가 그 변에 있으면 뺀다 — 범례 간격 (`LEGEND_CHART_GAP`)
  //   에 더해지지 않게. 글자를 끄면 눈금 길이만, 눈금선도 끄면 0. center 는 그림 안이라 여백이 없다.
  const tickLen = axisOptions.tickLines ? metrics.tickSize : 0;
  const tickLimit = cartesian ? chartTickLimit(props, metrics) : undefined;
  const xPos = axisOptions.xPosition;
  const yPos = axisOptions.yPosition;
  const valueLabelsVertical = !horizontal && axisOptions.labels.y;
  // 축 여백 한 벌 — 보조 축 (2단계 D2c — `secondaryAxis`) 은 반대쪽 변에 같은 축을 하나 더 그리므로 그 변에도 같은
  //   여백을 잡는다. 켠 판이 그림 영역을 남기지 못하면 (좁은 차트 · 긴 범주 — 두 변 여백이 폭을 넘는다) 보조 축을 빼고
  //   다시 잡는다 — 둘 다 못 잡으면 축이 하나도 여백을 얻지 못해 모든 글자가 상자 밖으로 나갔다 (크기 훑기 240 폭).
  // ADR-328 §5.3 — 둘째 값 축: 값 축 복제를 그리지 않고 값 축 반대 변 (center 면 끝 변) 을 둘째 축이 쓴다.
  const layerSecond = layers?.second;
  const valueDim = horizontal ? "x" : "y";
  const carveAxes = (
    mirrorIn: { x: boolean; y: boolean },
    second: typeof layerSecond | null = layerSecond,
  ) => {
    const mirror = second ? { ...mirrorIn, [valueDim]: false } : mirrorIn;
    const xSides = {
      top: xPos === "start" || (mirror.x && xPos === "end"),
      bottom: xPos === "end" || (mirror.x && xPos === "start"),
    };
    const ySides = {
      left: yPos === "start" || (mirror.y && yPos === "end"),
      right: yPos === "end" || (mirror.y && yPos === "start"),
    };
    if (second) {
      if (horizontal) xSides[xPos === "end" ? "top" : "bottom"] = true;
      else ySides[yPos === "end" ? "left" : "right"] = true;
    }
    const verticalGutterOn = (side: "left" | "right", labelWidth: number) =>
      !ySides[side]
        ? 0
        : axisOptions.labels.y
          ? labelWidth + fontSize * (legendSide === side ? 0.4 : 0.8) + tickLen
          : tickLen;
    const verticalGutters = (labelWidth: number) => ({
      left: verticalGutterOn("left", labelWidth),
      right: verticalGutterOn("right", labelWidth),
    });
    // 가로 축 글자 높이 — 한 줄 (두 단 시간축이면 두 줄) + 0.4 자 간격 + 0.2 자 여유 (범례가 붙으면 0.1 자 덜).
    const horizontalGutterOn = (side: "top" | "bottom"): number =>
      !xSides[side]
        ? 0
        : axisOptions.labels.x
          ? fontSize *
              (twoTier && !horizontal
                ? legendSide === side
                  ? 2.7
                  : 2.8
                : legendSide === side
                  ? 1.4
                  : 1.6) +
            tickLen
          : tickLen;
    // 세로 값 축의 끝 눈금 글자는 그림 위 · 아래 끝에 가운데 맞춰 글자 반 높이만큼 나온다 — 그쪽에 범례가 있고 가로
    //   축 여백이 없으면 그만큼 비워 범례와의 간격 (`LEGEND_CHART_GAP`) 이 글자에서도 지켜진다 (2026-11-16 사용자 결정 16px).
    const topGutter =
      valueLabelsVertical && legendSide === "top" && !xSides.top
        ? fontSize / 2
        : 0;
    const bottomOverhang =
      valueLabelsVertical && legendSide === "bottom" && !xSides.bottom
        ? fontSize / 2
        : 0;
    // 가로 막대의 세로 축 = 범주 칸 (눈금과 무관).
    const categoryGutters = verticalGutters(
      timeScale ? fontSize * 0.55 * 8 : widestCategory,
    );
    // 값 축 눈금 — 가로 축 여백이 세로 막대의 값 축 길이를 정한다 (글자를 돌리면 여백이 바뀌어 한 번 더 낸다).
    const valueTicksFor = (xg: { top: number; bottom: number }) => {
      const valueAxisLength = horizontal
        ? plot.w - (axes ? categoryGutters.left + categoryGutters.right : 0)
        : plot.h - (axes ? xg.top + xg.bottom + topGutter + bottomOverhang : 0);
      // 원형 (pie · radar · radial) 은 축 길이가 없다 — 그전 고정 수 그대로.
      const tickCount = cartesian
        ? chartTickCount(valueAxisLength, horizontal, props.tickSpacing)
        : CHART_TICK_COUNT;
      const ticks = limitTicks(tickCount, tickLimit, (count) =>
        chartValueTicks(
          props,
          grid,
          stackMode,
          valueIncludes(presentation, props, stackMode, grid),
          count,
        ),
      );
      // expand 축만 정규화 단위다 — opt-in 형식이면 항상 퍼센트, auto 면 기존 문자열.
      const text = chartNumberText(numberFormat, stackMode, ticks.ticks);
      // 값 축 레이블이 차지하는 폭 — tick 문자열 길이로 정한다.
      let widestTick = options.valueTickWidth ?? 0;
      for (const tick of ticks.ticks) {
        const w = approxTextWidth(text.tickText(tick), fontSize);
        if (w > widestTick) widestTick = w;
      }
      return { tickCount, ticks, text, widestTick };
    };
    // 세로 막대: 세로 축 = 값 레이블, 가로 축 = 범주 레이블. 가로 막대: 세로 축 = 범주 레이블, 가로 축 = 값 레이블.
    const yGuttersOf = (widestTick: number) => {
      if (horizontal) return categoryGutters;
      const gutters = verticalGutters(widestTick);
      if (second) {
        // 둘째 값 축의 변은 자기 눈금 글자 폭으로.
        const side = yPos === "end" ? "left" : "right";
        gutters[side] = verticalGutterOn(
          side,
          second(grid, presentation.budget.aggregate, values.tickCount),
        );
      }
      return gutters;
    };
    let xGutters = {
      top: horizontalGutterOn("top"),
      bottom: horizontalGutterOn("bottom"),
    };
    let values = valueTicksFor(xGutters);
    // 범주 X 축 글자 회전 (2단계 D2b) — 각도는 회전 전 여백으로 잡은 범주 축 길이로 한 번 정하고, 돌린 글자의 높이로
    //   아래 (위) 여백을 다시 잡은 뒤 값 눈금을 한 번 더 낸다. 거기서 멈춘다 (축 길이 → 각도 → 여백 → 눈금 한 방향).
    //   시간 · 산점도 x (숫자) 축은 눈금 수가 축 길이로 정해져 돌리지 않는다 — 가로 막대의 X 는 값 축이다.
    let tickAngle = 0;
    if (
      axes &&
      !horizontal &&
      !timeScale &&
      props.chartType !== "scatter" &&
      axisOptions.labels.x &&
      grid.categories.length > 0
    ) {
      const yg = yGuttersOf(values.widestTick);
      tickAngle = chartTickAngle(
        axisOptions.tickRotation,
        widestCategory,
        plot.w - yg.left - yg.right,
        grid.categories.length,
      );
      if (tickAngle > 0) {
        const rad = (tickAngle * Math.PI) / 180;
        const rotatedOn = (side: "top" | "bottom"): number =>
          !xSides[side]
            ? 0
            : tickLen +
              fontSize * (legendSide === side ? 0.4 : 0.6) +
              fontSize * Math.cos(rad) +
              widestCategory * Math.sin(rad);
        xGutters = { top: rotatedOn("top"), bottom: rotatedOn("bottom") };
        values = valueTicksFor(xGutters);
      }
    }
    // ADR-217 — scatter 도 직교 축 (linear x 라벨은 숫자 — 폭은 범주 문자열 (= x 값) 로 근사한다).
    const yGutters = yGuttersOf(values.widestTick);
    let left = yGutters.left;
    let right = yGutters.right;
    // 돌린 글자는 눈금 자리에서 왼쪽으로 뻗는다 — 그만큼 옆 여백을 더 잡는다 (2단계 D2b).
    if (tickAngle > 0) {
      // 창 (ADR-211 — 트랙을 예약한 차트) 은 Preview · Publish 에서 창을 옮기면 어느 범주든 첫 자리에 온다 — 모든
      //   자리를 가장 넓은 글자로 잡는다 (입력 자리로 잡으면 뒤쪽 긴 이름이 첫 자리로 와 왼쪽 밖으로 14 px 나갔다).
      const over = rotatedLabelOverhang(
        grid.categories.map((c) =>
          options.windowTrack
            ? widestCategory
            : approxTextWidth(
                ellipsizeTick(c, axisOptions.ellipsisLength),
                fontSize,
              ),
        ),
        // 선 · 면은 끝에서 끝 (`chartEdgeToEdge` — computeChartScene 이 이 파일을 읽어 여기선 같은 판정을 적는다).
        //   막대 레이어가 있으면 칸 배치다 (ADR-328 §5.2).
        (props.chartType === "line" || props.chartType === "area") &&
          !layers?.band,
        plot.w - left - right,
        left,
        right,
        fontSize,
        tickAngle,
      );
      left += over.left;
      right += over.right;
    }
    const gutters = {
      left,
      right,
      top: xGutters.top + topGutter,
      bottom: xGutters.bottom + bottomOverhang,
    };
    return {
      values,
      tickAngle,
      xSides,
      ySides,
      gutters,
      fits:
        plot.w - gutters.left - gutters.right > 0 &&
        plot.h - gutters.top - gutters.bottom > 0,
    };
  };
  let secondary = axisOptions.secondary;
  let carved = carveAxes(secondary);
  let secondAxis = axes && layerSecond !== undefined;
  // (둘째 값 축이 안 들어가면 그 축의 눈금 · 여백만 뺀다 — 범주 축 복제는 그대로, breakdown §5.3 · 판독 L4.)
  if (!carved.fits && secondAxis) {
    carved = carveAxes(secondary, null);
    secondAxis = false;
  }
  if (axes && !carved.fits && (secondary.x || secondary.y)) {
    secondary = { x: false, y: false };
    carved = carveAxes(secondary, null);
  }
  const { values, tickAngle, xSides, ySides } = carved;
  const { tickCount, ticks } = values;
  numberText = values.text;
  const tickText = numberText.tickText;

  // 축 여백 네 변 (선 끝 이름표가 오른쪽 축 바깥에 놓이도록 — `axisGutters.right`).
  const axisGutters = { left: 0, right: 0, top: 0, bottom: 0 };
  if (axes && carved.fits) {
    const { left, right, top, bottom } = carved.gutters;
    plot = {
      x: r2(plot.x + left),
      y: r2(plot.y + top),
      w: r2(plot.w - left - right),
      h: r2(plot.h - top - bottom),
    };
    Object.assign(axisGutters, carved.gutters);
  }

  // ADR-306 Phase 5 — 크기 점 (scatter `sizeField`) 은 가장 큰 반지름만큼 그림을 안으로 — 축 끝의 점이
  //   상자 밖으로 나가지 않는다 (ztd 의 바깥 여백과 같은 뜻, 두 consumer 가 같은 plot 을 읽는다).
  const bubblePad = bubblePlotPad(props, plot.w, plot.h);
  if (bubblePad > 0)
    plot = {
      x: r2(plot.x + bubblePad),
      y: r2(plot.y + bubblePad),
      w: r2(plot.w - bubblePad * 2),
      h: r2(plot.h - bubblePad * 2),
    };

  // ADR-306 Phase 5 — 선 끝 시리즈 이름 (line · area 세로, breakdown §2.1 `endLabels`) 자리 — 그림 오른쪽.
  //   폭은 가장 긴 시리즈 이름 (그림 폭의 28 % 까지 — ztd 와 같은 상한).
  const endLabelWidth = endLabelsWidth(
    props,
    grid,
    plot.w,
    fontSize,
    formatValue,
    metrics.pointRadius,
  );
  if (endLabelWidth > 0) plot = { ...plot, w: r2(plot.w - endLabelWidth) };

  // 원형 (pie · radar · radial) 은 왼쪽 · 오른쪽 범례가 있어도 가로 가운데 그대로다 (사용자 결정 2026-11-16 「범례로
  //   차트가 좌우로 이동되면 안 된다 — 차트 가로는 center」 · 「범례는 차트 부모 상자의 left · right 에」). 범례는
  //   떼어 낸 자리 (상자 가장자리) 그대로 두고, 그림 영역을 반대쪽에서도 같은 폭만큼 줄여 가운데를 지킨다 — 원은 그
  //   안에 들어가므로 범례와의 간격은 `LEGEND_CHART_GAP` 이상이다.
  const side = props.legendPosition;
  if (
    legendBox &&
    POLAR_TYPES.has(props.chartType) &&
    (side === "left" || side === "right")
  ) {
    const e = legendBox.w;
    plot = {
      ...plot,
      x: r2(outer.x + e),
      w: r2(Math.max(0, outer.w - 2 * e)),
    };
  }

  return {
    normalizedSize,
    outer,
    plot,
    legendBox,
    legendEntries,
    labelText,
    fontSize,
    legendFontSize: metrics.legendFontSize,
    stackMode,
    ticks,
    tickCount,
    ...(tickLimit !== undefined ? { tickLimit } : {}),
    horizontal,
    presentation,
    tickText,
    formatValue,
    axisGutters,
    axisSides: {
      top: axes && xSides.top,
      right: axes && ySides.right,
    },
    axisOptions: {
      ...axisOptions,
      secondary: secondAxis ? { ...secondary, [valueDim]: false } : secondary,
    },
    ...(secondAxis ? { secondAxis } : {}),
    tickAngle,
    windowTrack:
      trackY === null
        ? null
        : { x: plot.x, y: trackY, w: plot.w, h: r2(trackH) },
  };
}

/**
 * 범주 X 축 글자 회전 각도의 크기 (도) — reaviz `LinearAxisTickSeries` 의 `angle` (rotation true): X 눈금 수를
 * `tickSize` 75 px 당 하나로 줄이고 (`getMaxTicks` · `reduceTicks` — 나머지 = `floor(수 / 최대)` 걸러 하나), 칸 =
 * `floor(축 길이 / 줄인 수)`. 가장 넓은 글자 × cos(각도) 가 칸을 넘는 동안 30° 씩 돌린다 (90° 까지). 고른 각도는 그대로,
 * 0 = 돌리지 않음.
 */
export function chartTickAngle(
  rotation: "auto" | number,
  widest: number,
  axisLength: number,
  count: number,
): number {
  if (rotation !== "auto") return rotation;
  if (count <= 0 || !(axisLength > 0)) return 0;
  const maxTicks = Math.max(
    1,
    Math.floor(axisLength / CHART_TICK_SPACING.horizontal),
  );
  const shown =
    count > maxTicks ? Math.ceil(count / Math.floor(count / maxTicks)) : count;
  const slot = Math.floor(axisLength / shown);
  let angle = 0;
  let base = widest;
  while (base > slot && angle < 90) {
    angle += 30;
    base = Math.cos((angle * Math.PI) / 180) * widest;
  }
  return angle;
}

/**
 * 돌린 범주 글자가 축 양 끝 너머로 뻗는 만큼의 옆 여백 (2단계 D2b). 글자 i 는 눈금 자리에서 왼쪽으로 `폭 × cos +
 * 반 줄 × sin`, 오른쪽으로 `반 줄 × sin` 뻗는다. 눈금 자리는 축 길이의 비율 (막대 칸 가운데 `(i + ½) / n` · 선 · 면
 * 끝에서 끝 `i / (n - 1)`) 이라, 왼쪽 여백 e 를 더하면 축이 e 만큼 줄어 자리도 옮겨 간다 — 그 식을 풀어 잡는다.
 * 솎인 글자도 센다 (솎기 간격은 축이 최종 칸 폭으로 정한다). 축의 반을 넘게 잡지 않는다.
 */
function rotatedLabelOverhang(
  widths: readonly number[],
  edge: boolean,
  axisLength: number,
  leftRoom: number,
  rightRoom: number,
  fontSize: number,
  angle: number,
): { left: number; right: number } {
  const n = widths.length;
  if (n === 0 || !(axisLength > 0)) return { left: 0, right: 0 };
  const rad = (angle * Math.PI) / 180;
  const half = (fontSize / 2) * Math.sin(rad);
  const at = (i: number): number =>
    edge ? (n === 1 ? 0.5 : i / (n - 1)) : (i + 0.5) / n;
  let left = 0;
  for (let i = 0; i < n; i++) {
    const f = at(i);
    if (f >= 1) continue;
    const need =
      (widths[i] * Math.cos(rad) + half - leftRoom - f * axisLength) / (1 - f);
    if (need > left) left = need;
  }
  left = Math.min(left, axisLength / 2);
  const right = Math.max(
    0,
    half - rightRoom - (1 - at(n - 1)) * (axisLength - left),
  );
  return { left: r2(left), right: r2(right) };
}

/**
 * 값 라벨이 놓일 수 있는 영역 (2026-11-30) — 이 밖으로 나가는 라벨은 놓는 쪽을 뒤집는다 (막대 → 막대 안, 점 위 →
 * 점 아래 · 점 오른쪽 → 왼쪽: `barValueLabel` · `pointValueLabel`). 위 = 차트 상자 (위 범례면 그 아래, 위 축이면
 * 그림 영역), 오른쪽 = 차트 상자 (오른쪽 범례 · 끝 이름표면 그 앞, 오른쪽 축이면 그림 영역), 왼쪽 · 아래 = 그림 영역
 * (축 글자와 겹치지 않게).
 * scene 과 DOM (Recharts 라벨) 이 같이 부른다.
 */
export function chartValueLabelBox(
  size: { width: number },
  plot: Rect,
  legendBox: Rect | null,
  props: Pick<
    ChartProps,
    | "legendPosition"
    | "endLabels"
    | "currentValue"
    | "chartType"
    | "orientation"
  >,
  /**
   * 위 · 오른쪽 변의 축 (`ChartLayout.axisSides`) — 축이 있으면 그 변은 그림 영역까지 (축 글자와 겹치지 않게 —
   * 2단계 D2a, Codex 판독: 오른쪽 Y 축의 「Sales」 와 가로 막대 값 「100」 이 같은 자리). 여백 크기가 아니라 축이
   * 있는지로 본다 — 좁아서 여백을 잡지 못해도 축은 그 변에 그려진다 (수리 검증 판독). 필수다 — scene 과 DOM 이
   * 따로 부른다.
   */
  sides: { top: boolean; right: boolean },
): Rect {
  const top = sides.top
    ? plot.y
    : legendBox && props.legendPosition === "top"
      ? legendBox.y + legendBox.h
      : 0;
  const right =
    props.endLabels === true ||
    chartLook()?.chartCurrentOn(props) ||
    sides.right
      ? plot.x + plot.w
      : legendBox && props.legendPosition === "right"
        ? legendBox.x
        : size.width;
  return {
    x: plot.x,
    y: top,
    w: Math.max(0, right - plot.x),
    h: Math.max(0, plot.y + plot.h - top),
  };
}

/** ADR-306 Phase 5 — 값 범위 옵션을 읽는 종류 (breakdown §2.1 — descriptor 옵션 표와 같다). */
//   bar (3단계 D3a — reaviz `LinearAxis` `domain`): 하한은 나란히 막대만 (누적은 칸이 0 에서 쌓인다), 상한은 100 %
//   누적이 아닐 때만 (비율 축).
const RANGE_MIN_TYPES: ReadonlySet<string> = new Set(["line", "area", "bar"]);
const RANGE_MAX_TYPES: ReadonlySet<string> = new Set([
  "line",
  "area",
  "bar",
  "radar",
  "radial",
]);
/** 원형 차트 — 왼쪽 · 오른쪽 범례가 있어도 가로 가운데를 지킨다 (`layoutChart` 끝). */
const POLAR_TYPES: ReadonlySet<string> = new Set(["pie", "radar", "radial"]);

const ZERO_TYPES: ReadonlySet<string> = new Set(CHART_ZERO_BY_DEFAULT_TYPES);

/**
 * 값 축 눈금 — 시리즈 경로의 domain 한 곳 (layout · model · 극좌표 scene 이 같이 부른다 — 두 consumer
 * 가 같은 축을 읽는다). ADR-306 Phase 5:
 * - `includeZero: false` (line · area · scatter) — 0 을 넣지 않는다 (누적은 무시). 비면 지금처럼 0 포함.
 * - `valueMin` (line · area · 나란히 bar) · `valueMax` (line · area · bar (100 % 누적 제외) · radar · radial) — 축 끝을 그 값으로. 데이터를
 *   자르지 않는다: 값이 그 밖이면 데이터 쪽 끝을 쓴다 (마크가 plot 밖으로 나가지 않게 — Recharts 의
 *   `allowDataOverflow` 잘라내기와 Canvas 가 갈리지 않는다). 끝 눈금은 그 값, 안쪽 눈금은 nice 그대로.
 */
export function chartValueTicks(
  props: Pick<
    ChartProps,
    "chartType" | "includeZero" | "valueMin" | "valueMax"
  > &
    Partial<Pick<ChartProps, "curve" | "valueDomain">>,
  grid: SeriesGrid,
  stackMode: StackMode,
  includeIn: readonly number[] = [],
  count = CHART_TICK_COUNT,
): ReturnType<typeof niceTicks> {
  // 누적 면은 범주 점 사이에도 쌓은 값을 그린다 (0 지점 · 곡선 표본) — 그 범위도 축에 넣는다.
  const area =
    props.chartType === "area"
      ? stackedAreaExtent(grid, stackMode, props.curve ?? "linear")
      : [];
  // 막대 목표 (3단계 D3b) — 나란히 막대는 목표 자리도 축 안에 (그리는 곳이 나란히뿐이다 — `barTargetMarks`).
  const goals =
    props.chartType === "bar" && stackMode === "none"
      ? grid.series.flatMap((s) => [...(s.extras?.goal?.values() ?? [])])
      : [];
  const include =
    area.length > 0 || goals.length > 0
      ? [...includeIn, ...area, ...goals]
      : includeIn;
  const extent = valueExtent(
    grid,
    stackMode,
    include,
    !(ZERO_TYPES.has(props.chartType) && props.includeZero === false),
  );
  const fixed = (v: unknown): v is number =>
    typeof v === "number" && Number.isFinite(v);
  // 고정 끝은 0 을 넣기 전 데이터 범위와 비교한다 — 값이 모두 양수일 때 하한 5 가 0 포함에 밀려
  // 버려지지 않게 (판독 2026-11-16). 고정 끝이 0 포함보다 앞선다.
  const data =
    fixed(props.valueMin) || fixed(props.valueMax)
      ? valueExtent(grid, stackMode, include, false)
      : extent;
  const barMin = props.chartType !== "bar" || stackMode === "none";
  const barMax =
    props.chartType !== "bar" ||
    (stackMode !== "expand" && stackMode !== "centered");
  const given = props.valueDomain;
  const lo = given
    ? given[0]
    : RANGE_MIN_TYPES.has(props.chartType) &&
        barMin &&
        fixed(props.valueMin) &&
        props.valueMin <= data.min
      ? props.valueMin
      : null;
  const hi = given
    ? given[1]
    : RANGE_MAX_TYPES.has(props.chartType) &&
        barMax &&
        fixed(props.valueMax) &&
        props.valueMax >= data.max
      ? props.valueMax
      : null;
  if ((lo === null && hi === null) || (lo ?? extent.min) >= (hi ?? extent.max))
    return niceTicks(extent.min, extent.max, count);
  const min = lo ?? extent.min;
  const max = hi ?? extent.max;
  const nice = niceTicks(min, max, count);
  const d0 = lo ?? nice.domain[0];
  const d1 = hi ?? nice.domain[1];
  // 고정 끝과 반 칸보다 가까운 안쪽 눈금은 뺀다 (글자 겹침 — 37 과 40).
  const step =
    nice.ticks.length > 1 ? nice.ticks[1] - nice.ticks[0] : max - min;
  const inner = nice.ticks.filter(
    (t) => t > d0 + step / 2 - 1e-9 && t < d1 - step / 2 + 1e-9,
  );
  return { domain: [r2(d0), r2(d1)], ticks: [r2(d0), ...inner, r2(d1)] };
}

/**
 * 숫자 글자 둘 — 값 (값 라벨 · tooltip · 합계, raw) 과 값 축 눈금. `auto` 형식의 소수 자리는 그 눈금 목록의 자리다
 * (`tickFractionDigits` — 2 이상): 단계가 0.01 보다 잔 축에서 눈금 글자가 겹치거나 값이 「0」 으로 적히지 않는다.
 * 눈금을 다시 내면 (모델의 집계 · others) 이 함수도 그 눈금으로 다시 부른다 — 원본 축의 자리로 적으면 집계 뒤
 * 작은 값이 전부 「0」 이 된다 (Codex 판독 2026-12-01).
 */
export function chartNumberText(
  numberFormat: ResolvedChartPresentation["numberFormat"],
  stackMode: StackMode,
  ticks: readonly number[],
): Pick<ChartLayout, "formatValue" | "tickText"> {
  const autoDigits = tickFractionDigits(ticks);
  return {
    formatValue: (raw) =>
      numberFormat.format === "auto" && !numberFormat.fieldFormat
        ? formatTick(raw, autoDigits)
        : formatChartNumber(raw, numberFormat, "raw"),
    // expand 축만 정규화 단위다 — opt-in 형식이면 항상 퍼센트, auto 면 기존 문자열. `digits` — 값 축이 아닌
    //   숫자 축 (산점도 linear x) 이 자기 눈금의 자리를 넘긴다.
    tickText: (tick, digits = autoDigits) =>
      // (가운데 맞춤 축은 양쪽이 모두 비중이다 — 왼쪽도 부호 없이 적는다.)
      stackMode === "centered"
        ? `${formatTick(Math.abs(tick), digits)}%`
        : numberFormat.format === "auto" && !numberFormat.fieldFormat
          ? formatTick(tick, digits)
          : formatChartNumber(
              tick,
              numberFormat,
              stackMode === "expand" ? "normalizedPercent" : "raw",
            ),
  };
}

/** ADR-306 Phase 5 — 끝 이름표가 차지하는 폭 (없으면 0 — 그림이 그 폭을 못 받을 만큼 좁아도 0). */
export function endLabelsWidth(
  props: Pick<
    ChartProps,
    "chartType" | "endLabels" | "orientation" | "currentValue"
  >,
  grid: SeriesGrid,
  plotW: number,
  fontSize: number,
  /** 마지막 값 (`currentValue`) 의 글자. */
  formatValue: (raw: number) => string,
  dotRadius: number,
): number {
  const look = chartLook();
  const current = look?.chartCurrentOn(props) ? look : null;
  if (
    (props.endLabels !== true && !current) ||
    (props.chartType !== "line" && props.chartType !== "area") ||
    props.orientation === "horizontal" ||
    grid.series.length === 0
  )
    return 0;
  let widest = 0;
  for (const series of grid.series) {
    let text = props.endLabels === true ? seriesLabel(series) : "";
    if (current)
      text += ` ${current.widestValueText(series.values.values(), formatValue)}`;
    widest = Math.max(widest, approxTextWidth(text, fontSize));
  }
  const gap = current ? current.currentValueGap(dotRadius) + 4 : 10;
  const w = Math.min(plotW * 0.28, widest + gap);
  return plotW - w > fontSize * 4 ? w : 0;
}

/** ADR-306 Phase 5 — 크기 점의 가장 큰 반지름 (scatter + `sizeField` 일 때만, 아니면 0). */
export function bubblePlotPad(
  props: Pick<ChartProps, "chartType" | "sizeField" | "sizeRange">,
  plotW: number,
  plotH: number,
): number {
  if (props.chartType !== "scatter" || !props.sizeField) return 0;
  return fittedSizeRange(props.sizeRange, plotW, plotH)[1];
}
