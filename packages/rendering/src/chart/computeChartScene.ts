/**
 * ADR-194 — 기하 SSOT 진입점.
 *
 * `computeChartScene(props, rows, size, metrics)` 은 순수 함수다. Builder(Skia) 와
 * Preview/Publish(SVG) 가 이 하나를 호출하고, 좌표를 복사만 한다 — "CSS 가 기준"
 * 도 "Skia 가 기준" 도 아니고 이 함수가 기준이다 (ssot-hierarchy §1 D3 대칭).
 */
import { readLabel } from "./fieldRef";
import { chartRowKeyDiagnostics, withChartSelectKeys } from "./selection";
import {
  applyChartSelection,
  applySceneSelection,
  chartPaintSelection,
  withoutChartHighlight,
} from "./selectionPaint";
import type { ChartSceneCell } from "./selection";
import { buildSeriesDecor, primarySeries } from "./marks/seriesDecor";
import type { SeriesPaths } from "./marks/seriesDecor";
import { CHART_GRID_FADE_FAMILY } from "./gridFadeKinds";
import { buildAxes, fadeGridRows } from "./axes";
import type { AxesInput } from "./axes";
import { RADAR_RINGS, buildPolarAxes } from "./polarAxes";
import { angleScale, radiusScale } from "./polar";
import { toScreen } from "./curves";
import { buildLegend } from "./legend";
import { chartHiddenEmptyScene } from "./hiddenSeries";
import type { LegendEntry } from "./legend";
import {
  CHART_OTHERS_COLOR_INDEX,
  markColorIndex,
  polarCenterY,
  polarGeometry,
} from "./budget";
import {
  chartPropsWantTargets,
  chartToolsOn,
  CHART_RANGE_TOOLS_ROW,
  type ChartToolProps,
} from "./brushKinds";
import {
  chartJitter,
  chartAxisBadgeOf,
  chartDetailOn,
  chartPointGroupsOn,
  chartPointsWanted,
  chartSpotlightOn,
} from "./hoverKinds";
import { chartBandTargetIndex } from "./hoverGeometry";
import { hoverStrokeMark } from "./marks/seriesStyle";
import {
  CHART_TICK_COUNT,
  chartValueLabelBox,
  chartValueTicks,
  resolveChartLayout,
} from "./layout";
import type { ChartLayout } from "./layout";
import { resolveChartModel } from "./model";
import {
  CHART_INVALID_SETTINGS_TEXT,
  chartEmptyScene,
  chartPendingScene,
} from "./sceneStates";
import {
  chartFamilyAvailable,
  chartLook,
  getChartFamily,
  chartArt,
} from "./families/registry";
import { buildAreaMarks } from "./marks/area";
import {
  buildBarMarks,
  chartBarBase,
  chartBarOptions,
  chartBarPadding,
  chartBarStyle,
} from "./marks/bar";
import { buildWindowTrackMarks } from "./marks/windowTrack";
import { chartEdgeFade } from "./marks/gradientStops";
import {
  buildSelectionDotMarks,
  chartDotPosition,
  chartDotRing,
  dotRadius,
  dotsAt,
  neutralDotsFirst,
  withDotHalo,
} from "./marks/dots";
import type { ResolvedReferenceLine } from "./presentation";
import {
  buildPolarReferenceLineMarks,
  buildReferenceLineMarks,
} from "./marks/referenceLine";
import {
  bandStartIndex,
  buildSeriesExtraMarks,
  scatterSizeRadius,
} from "./marks/seriesExtras";
import {
  buildLineMarks,
  pointValueLabel,
  seriesAxialPoints,
} from "./marks/line";
import { withChartEffects } from "./marks/effects";
import {
  chartCenterLive,
  buildPieMarks,
  chartPieShape,
  pieSpanPlot,
  chartTotalCaption,
} from "./marks/pie";
import { buildRadarMarks, withRadarDotRing } from "./marks/radar";
import {
  buildRadialMarks,
  radialGoals,
  radialCenterY,
  radialHalfLabels,
} from "./marks/radial";
import type { RadialMarkInput } from "./marks/radial";
import type { RadialRing } from "./marks/radial";
import {
  approxTextWidth,
  bandScale,
  edgeBand,
  linearScale,
  r2,
} from "./scales";
import {
  firstReferenceValue,
  chartStackMode,
  gridSeriesCount,
  referenceValues,
  referenceXAt,
  seriesCellRows,
  seriesLabel,
} from "./series";
import type { SeriesGrid } from "./series";
import {
  jitterBand,
  positionBand,
  resolveTimePointLabel,
  timeScaleFor,
} from "./timeAxis";
import type { ChartTimeAxisModel } from "./timeAxis";
import {
  CHART_LAYER_OPEN_BASES,
  chartArtNeeded,
  chartHasLayers,
  chartFaceted,
  chartPartsMissing,
} from "./layerModel";
import type { ChartPlaceOf } from "./layerModel";
import type { ChartLayerDrawn, PolarLayerDraw } from "./layerModel";
import type { TickResult } from "./scales";
import {
  buildBandTooltip,
  buildPolarBandTooltip,
  buildRingTooltip,
  buildRadialTooltip,
  chartTooltipTargets,
} from "./tooltip";
import type { TooltipScene } from "./types";
import type {
  ChartDiagnostic,
  ChartLabelFormatter,
  ChartMetrics,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartSize,
  ChartActivePoint,
  ChartHoverDim,
  ChartHoverLine,
  ChartTarget,
  ChartType,
  Mark,
  Rect,
} from "./types";
import { chartFamilyOf, isFamilyChartType } from "./types";
import { chartFrame } from "./frame";
import { withChartArcHole } from "./arcWidth";
import { resolveChartRoleDefaults, validateChartRoles } from "./roles";
import { CHART_DEFAULT_METRICS } from "./metrics";

// 기본값 · rule 채널 해석은 `metrics.ts` 로 옮겼다 (첫 화면이 읽는 자리 — 이 파일의 계산 코드와 갈랐다) — 기존 import 경로 유지.
export {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  CHART_DEFAULT_SERIES_COUNT,
  chartMetricFontSize,
  resolveChartMetrics,
} from "./metrics";
export type { ChartRuleChannel } from "./metrics";

// `resolveChartLayout` 은 `layout.ts` 로 옮겼다 (ADR-211 P1) — 기존 import 경로 유지.
export { CHART_TICK_COUNT, resolveChartLayout };
export type { ChartLayout };

const emptyScene = chartEmptyScene;
export { CHART_INVALID_SETTINGS_TEXT };

/**
 * R7 — 신규 `chartType` 이 분기 없이 통과하는 자리를 컴파일 오류로 바꾼다.
 * 유니온 확장 자체는 컴파일 신호를 남기지 않으므로 (breakdown F15) 이 함수가
 * `ChartType` 확장에 대한 유일한 기계 방어선이다.
 */
function assertNever(value: never): never {
  throw new Error(`unhandled chartType: ${String(value)}`);
}

/** 극좌표 계열 (radar/radial) 의 중심·반지름 — plot 사각형에 내접시킨다. */
interface PolarSceneInput {
  size: ChartSize;
  outer: Rect;
  plot: Rect;
  legendBox: Rect | null;
  legendEntries: readonly LegendEntry[];
  metrics: ChartMetrics;
  fontSize: number;
  labelText: ChartLabelFormatter;
  formatValue: (raw: number) => string;
  /** 기준선 (radar = 원 · radial = 방사선) — 값 범위에도 들어간다. */
  referenceLines: readonly ResolvedReferenceLine[];
  /** radial — 고리마다의 목표 (`goalField`). */
  goals?: RadialMarkInput["goals"];
  cell?: CellSink;
  /** ADR-328 Phase 4 — radar base 의 레이어: 값 범위에 넣을 값 · 조립 (category family chunk). */
  layers?: {
    include: readonly number[];
    draw(
      at: Pick<PolarLayerDraw, "grid" | "angle" | "value" | "center">,
    ): ChartLayerDrawn;
  };
}

/**
 * ADR-327 Phase 2 — 표식 칸 하나 (범주 × 격자 시리즈 자리) 를 모은다 — 선택을 켠 Chart 만 (`computeChartScene` 이
 * 주지 않으면 모으지 않는다 — HC1). `whole` = 칸이 곧 대상 (산점도의 점).
 */
type CellSink = (
  target: string,
  ci: number,
  si: number,
  shape: ChartSceneCell["shape"],
  whole?: boolean,
) => void;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * ADR-207 — 극좌표 scene.
 *
 * radar 는 **범주가 각도 · 값이 반지름**, radial 은 **범주가 링 · 값이 각도**다.
 * 둘의 축 구성이 갈리므로 (radar 만 스포크·동심 격자를 갖는다) 여기서 나뉜다.
 */
/**
 * ADR-327 Phase 2 — 기존 7 종류가 hover · 키보드 대상 (`ChartScene.targets`) 을 내는가. family
 * (`families/category/common.ts`) 와 같은 조건 (툴팁 · 범위 선택 · 동기화) + 선택 · 규칙 (Decision 13 — `interactive`,
 * 선택을 켠 Chart). Canvas 는 대상을 읽지 않는다.
 */
export function chartWantsTargets(props: ChartProps): boolean {
  return (
    chartPropsWantTargets(props) ||
    // 배경 막대 (reaviz `GuideBar` — 가리킨 범주에만) 는 툴팁 없이도 보인다.
    (props.chartType === "bar" && chartBarOptions(props).guide)
  );
}

/**
 * 툴팁 띠 → 대상 (범주의 원본 행 = 격자의 `rowsAt`). 띠가 없으면 대상 없음. 직교 띠는 그림 영역 안으로 자른다 — 선 · 면의
 * 끝 띠는 축 끝에서 반 칸 밖까지 가는데, 지금 hover (Recharts) 는 그림 밖에서 아무것도 가리키지 않는다.
 */
function bandTargets(
  hover: TooltipScene | null,
  grid: SeriesGrid,
  plot?: Rect,
): Pick<ChartScene, "targets"> {
  if (!hover) return {};
  const targets = chartTooltipTargets(hover, (ci) => grid.rowsAt?.[ci] ?? []);
  if (plot)
    for (const target of targets) {
      const r = target.rect;
      if (!r) continue;
      const x0 = Math.max(r.x, plot.x);
      const y0 = Math.max(r.y, plot.y);
      const x1 = Math.min(r.x + r.w, plot.x + plot.w);
      const y1 = Math.min(r.y + r.h, plot.y + plot.h);
      target.rect = {
        x: x0,
        y: y0,
        w: r2(Math.max(0, x1 - x0)),
        h: r2(Math.max(0, y1 - y0)),
      };
    }
  return { targets };
}

function computePolarScene(
  props: ChartProps,
  grid: SeriesGrid,
  input: PolarSceneInput,
  diagnostics: readonly ChartDiagnostic[] = [],
): ChartScene {
  const {
    size,
    outer,
    plot,
    legendBox,
    legendEntries,
    metrics,
    fontSize,
    labelText,
  } = input;

  // 각도 레이블이 바깥으로 나가므로 그만큼 반지름을 줄인다 (radar 만). 식은 예산
  //   `fit` 이 읽는 `polarGeometry` 와 같은 것이다 (ADR-211 — 한 곳).
  const radius = polarGeometry(props.chartType, plot, fontSize, props);
  // (비율 눈금은 호 바깥에 서므로 그만큼 줄인다 — ADR-352 Phase 7-B.)
  if (props.chartType === "radial" && props.angleTicks === true) {
    const room = Math.max(0.5, 1 - (fontSize * 1.8) / radius.outer);
    radius.outer *= room;
    radius.inner *= room;
  }
  if (radius.outer <= 0) return emptyScene(size, outer);

  const center = {
    x: r2(plot.x + plot.w / 2),
    y: r2(
      polarCenterY(props.chartType, plot, fontSize, props, legendBox !== null),
    ),
    outer: r2(radius.outer),
    inner: r2(radius.inner),
  };

  // R8 — radar 는 `stackType` 을 **무시한다**. 다각형은 시리즈끼리 겹쳐 보이는 것이
  //   표현이라 누적할 축이 없다 (Recharts `Radar` 도 stackId 를 받지 않는다).
  //   radial 은 호가 쌓이므로 누적이 뜻을 갖는다 (shadcn `chart-radial-stacked`).
  const stackMode = chartStackMode(props, gridSeriesCount(grid));
  const references = referenceValues(
    { referenceLines: input.referenceLines },
    props.chartType,
  );
  const ticks = chartValueTicks(
    props,
    grid,
    stackMode,
    input.layers ? [...references, ...input.layers.include] : references,
  );
  const angle = angleScale(grid.categories.length);
  // 반지름은 값에 비례한다 — 넓이 비례 (2026-12-01 ~ ADR-352) 는 100 가운데 45 를 67 % 자리에 그렸다.
  const value = radiusScale(ticks.domain, [center.inner, center.outer]);

  const marks: Mark[] = [];
  const art = chartArtNeeded(props) ? chartArt() : undefined;
  const toned = (scene: ChartScene): ChartScene =>
    art?.artTones({ props, grid, metrics, stacked: false }, scene) ?? scene;
  const labels: Mark[] =
    art?.artRingLabels(
      props,
      center,
      ticks.domain,
      Math.floor(props.gridRings) > 0
        ? Math.floor(props.gridRings)
        : RADAR_RINGS,
      input.formatValue,
    ) ?? [];

  if (props.chartType === "radar") {
    const radar = buildRadarMarks({
      grid,
      angle,
      value,
      center,
      strokeWidth: metrics.strokeWidth,
      fillArea: props.fillArea,
      uniformFill: props.shapeGradient === false,
      // 곡선 = Curve 「Monotone」 (radar 는 닫힌 cardinal — `radarPath`), 그 밖은 다각형.
      smooth: props.curve === "monotone",
      showValueLabels: props.showValueLabels,
      labelText,
      fontSize,
    });
    marks.push(
      ...(art?.artPolar({ props, grid, metrics }, radar.marks, center) ??
        radar.marks),
    );
    labels.push(...radar.labels);
    if (input.cell)
      radar.vertices.forEach((points, si) =>
        points.forEach((point, ci) => {
          if (grid.series[si]?.values.has(ci))
            input.cell!(`band-${ci}`, ci, si, {
              x: point.x,
              y: point.y,
              r: metrics.pointRadius,
            });
        }),
      );
    if (props.showDots)
      marks.push(
        ...neutralDotsFirst(
          radar.vertices.flatMap((points, si) =>
            buildSelectionDotMarks(
              points,
              points.map((_, ci) => ci),
              grid.series[si].seriesIndex,
              grid.unselected?.[si],
              dotRadius(metrics.strokeWidth),
            ),
          ),
        ).map(withRadarDotRing),
      );
  }

  let radialRings: readonly RadialRing[] = [];
  if (props.chartType === "radial") {
    const radial = buildRadialMarks({
      centerLive: chartCenterLive(props),
      grid,
      center,
      domain: ticks.domain,
      seriesCount: metrics.seriesCount,
      stackMode,
      goals: input.goals,
      corner: props.cornerRadius,
      centerY: radialCenterY(props, center.y, center.inner),
      centerCaption: props.centerLabel,
      startAngle: props.startAngle,
      endAngle: props.endAngle,
      showValueLabels: props.showValueLabels,
      labelText,
      showTotal: props.showTotal,
      totalCaption: chartTotalCaption(props),
      totalText: input.formatValue,
      fontSize,
    });
    marks.push(
      ...(art?.artPolar({ props, grid, metrics }, radial.marks, center) ??
        radial.marks),
    );
    labels.push(
      ...radial.labels,
      ...(art?.artAngleTicks(props, grid, radial.rings, center, fontSize) ??
        []),
    );
    radialRings = radial.rings;
    labels.push(
      ...radialHalfLabels(
        props,
        center,
        ticks.domain,
        fontSize,
        input.formatValue,
        grid,
      ),
    );
    if (input.cell)
      for (const ring of radial.rings)
        for (const slice of ring.slices)
          input.cell(
            `band-${ring.categoryIndex}`,
            ring.categoryIndex,
            slice.series,
            {
              arc: {
                cx: center.x,
                cy: center.y,
                r0: ring.inner,
                r1: ring.outer,
                a0: radians(slice.start),
                a1: radians(slice.start + slice.sweep),
              },
            },
          );
  }

  const axes =
    props.chartType === "radar"
      ? buildPolarAxes({
          categories: grid.categories,
          angle,
          center,
          box: outer,
          ticks,
          gridType: props.gridType,
          fontSize,
          showAxis: props.showAxis,
          gridLine: props.gridLine,
          gridDash: metrics.gridDash,
          showSpokes: props.showSpokes,
          gridRings: props.gridRings,
          fillGrid: props.fillGrid,
        })
      : // radial 은 트랙 호가 격자 노릇을 한다 — 축을 따로 그리면 이중선이 된다
        //   (shadcn `chart-radial-*` 도 PolarGrid 를 쓰지 않는다).
        [];

  // 기준선 — `back` 은 데이터 마크 앞, `front` 는 값 라벨 뒤 (직교 차트와 같은 순서).
  const reference = buildPolarReferenceLineMarks({
    chartType: props.chartType === "radar" ? "radar" : "radial",
    lines: input.referenceLines,
    center,
    domain: ticks.domain,
    startAngle: props.startAngle,
    endAngle: props.endAngle,
    fontSize,
  });

  // ADR-328 — 레이어 표식은 base 표식 위 · 값 레이블 아래.
  const over = input.layers?.draw({ grid, angle, value, center });
  if (over) marks.push(...over.marks);
  const noted = over ? [...diagnostics, ...over.diagnostics] : diagnostics;

  return toned({
    size,
    plot,
    marks: [...reference.back, ...marks, ...labels, ...reference.front],
    axes,
    legend: legendBox
      ? buildLegend({
          entries: legendEntries,
          box: legendBox,
          position: props.legendPosition,
          fontSize,
          legendFontSize: metrics.legendFontSize,
        })
      : null,
    ...(over && chartWantsTargets(props)
      ? over.hover(polarHover())
      : polarHover()),
    empty: false,
    ...(noted.length > 0 ? { diagnostics: noted } : {}),
  });

  function polarHover(): Pick<ChartScene, "tooltip" | "targets"> {
    if (!chartWantsTargets(props)) return { tooltip: null };
    const hover =
      radialRings.length > 0
        ? buildRingTooltip({
            rings: radialRings,
            seriesKeys: grid.series.map((series) => seriesLabel(series)),
            center,
            formatValue: input.formatValue,
            withRaw: chartDetailOn(props),
          })
        : buildPolarBandTooltip({
            grid: over?.tipGrid ?? grid,
            angle,
            center,
            seriesCount: metrics.seriesCount,
            formatValue: input.formatValue,
            withRaw: chartDetailOn(props),
          });
    return {
      tooltip: props.showTooltip ? hover : null,
      ...bandTargets(hover, grid),
    };
  }
}

/** 역할 경고를 scene 진단 뒤에 붙인다 (없으면 그대로 — 같은 입력의 scene 무변경). */
function withRoleWarnings(
  scene: ChartScene,
  warnings: readonly ChartDiagnostic[],
): ChartScene {
  if (warnings.length === 0) return scene;
  return {
    ...scene,
    diagnostics: [...(scene.diagnostics ?? []), ...warnings],
  };
}

/**
 * 선 · 면 차트의 시리즈 선 두께 (reaviz `Line` `strokeWidth` → `lineWidth`, 2026-12-01) — 값이 있으면 rule 의
 * `chart.lineWidth` 를 대신한다 (0.5 ~ 12). 없으면 같은 metrics 객체 그대로 (DOM memo 가 바뀌지 않는다).
 */
export function withChartPropMetrics(
  metrics: ChartMetrics,
  props: Pick<
    ChartProps,
    "lineWidth" | "dotRadius" | "dotRing" | "ringGap" | "ringWidth"
  > &
    ChartToolProps,
): ChartMetrics {
  const num = (v: unknown, lo: number, hi: number) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.min(hi, Math.max(lo, v))
      : null;
  const line = num(props.lineWidth, 0.5, 12);
  // 산점도 점 반지름 (reaviz `ScatterPoint` `size` → `dotRadius` — beeswarm 과 같은 키, 2026-12-01).
  const dot =
    props.chartType === "scatter" ? num(props.dotRadius, 1, 20) : null;
  // 고리 없는 단색 점 (ADR-352 Phase 7 — 참조 `scatter-solid`).
  const solid =
    props.chartType === "scatter" &&
    props.dotRing === false &&
    metrics.pointRing !== 0;
  // 고리의 간격 · 두께 (ADR-352 Phase 7-B) — rule 의 비율 대신 px.
  const ringed = props.chartType === "scatter" && !solid;
  const gap = ringed ? num(props.ringGap, 0, 20) : null;
  const ringWidth = ringed ? num(props.ringWidth, 0.5, 8) : null;
  // ADR-352 Phase 3 — 구간 도구 줄의 자리 (그림 위 한 줄).
  const tools = chartToolsOn(props);
  if (
    !tools &&
    !solid &&
    gap === null &&
    ringWidth === null &&
    (line === null || line === metrics.lineWidth) &&
    (dot === null || dot === metrics.pointRadius)
  )
    return metrics;
  return {
    ...metrics,
    ...(line !== null ? { lineWidth: line } : {}),
    ...(dot !== null ? { pointRadius: dot } : {}),
    ...(solid ? { pointRing: 0 } : {}),
    ...(ringWidth !== null ? { ringWidth } : {}),
    ...(gap !== null
      ? {
          pointRing:
            1 +
            (gap + (ringWidth ?? metrics.strokeWidth) / 2) /
              (dot ?? metrics.pointRadius),
        }
      : {}),
    ...(tools ? { padding: withToolsRow(metrics.padding) } : {}),
  };
}

function withToolsRow(p: ChartMetrics["padding"]): ChartMetrics["padding"] {
  return typeof p === "number"
    ? { top: p + CHART_RANGE_TOOLS_ROW, right: p, bottom: p, left: p }
    : { ...p, top: p.top + CHART_RANGE_TOOLS_ROW };
}

export function computeChartScene(
  inputProps: ChartProps,
  rows: readonly ChartRow[],
  size: ChartSize,
  inputMetrics: ChartMetrics = CHART_DEFAULT_METRICS,
  /**
   * ADR-327 Phase 2 — DOM host 의 창 (뷰 상태 — ADR-211 · 216). Canvas 는 주지 않는다 (창 시작 0). 대상의 자리가 DOM 이
   * 그린 창과 같아야 한다.
   */
  view?: {
    windowStart?: number;
    windowEnd?: number;
    /**
     * ADR-327 Phase 2 — 지금 고른 표식 key (DOM host 의 실행 값). 없으면 `defaultSelectedKeys` (Canvas). 선택 밖
     * 칸은 neutral (`applyChartSelection`).
     */
    selectedKeys?: readonly string[];
    /**
     * ADR-327 Phase 2-d — 지금 숨긴 범례 항목 (DOM host 의 실행 값). 없으면 `defaultHiddenSeries` (Canvas). 숨긴 것은
     * layout 전에 격자에서 빠진다.
     */
    hiddenSeries?: readonly string[];
    /**
     * ADR-328 Phase 3 — 창 Slider 를 얹는 host (DOM scene host): 비활성 트랙 표식을 그리지 않고 창 (`windowRange`) 을
     * scene 에 싣는다. Canvas 는 주지 않는다 (지금 그대로).
     */
    windowControl?: boolean;
    /** ADR-352 Phase 4 — 축의 식을 scene 에 싣는다 (`ChartScene.place` — 대량 파일만 준다). */
    place?: ChartPlaceOf;
  },
): ChartScene {
  // ADR-352 Phase 7 — 필드로 나눈 차트: 패널마다 이 함수를 다시 부른다 (나누는 필드를 뺀 props 로).
  if (chartFaceted(inputProps)) {
    const draw = getChartFamily("facets")?.facets;
    if (draw)
      return draw(
        (props, own, area, metrics) =>
          computeChartScene(props, own, area, metrics, view),
        inputProps,
        rows,
        size,
        inputMetrics,
      );
    const frame = chartFrame(size, inputMetrics);
    return chartPendingScene(frame.size, frame.outer);
  }
  const selecting =
    inputProps.selectionMode === "single" ||
    inputProps.selectionMode === "multiple";
  // (ADR-327 Phase 2 — 선택을 켠 Chart 만 표식 칸을 모은다: 대상 안 부분의 key · 히트 모양.)
  const cells: ChartSceneCell[] | undefined = selecting ? [] : undefined;
  // ADR-327 Phase 2-e — family 의 선택 칠은 scene 단계 (`applySceneSelection`). 선택이 있으면 강조를 끄고 그린다 (칠 규칙 3 —
  //   family 의 강조는 색만이 아니라 흐림 · 그리는 차례까지 바꿔 칠 뒤에 되돌릴 수 없다).
  const familySelection = isFamilyChartType(inputProps.chartType)
    ? chartPaintSelection(inputProps, view?.selectedKeys)
    : null;
  const sceneProps = familySelection
    ? withoutChartHighlight(inputProps)
    : inputProps;
  const computed = computeSceneOf(
    sceneProps,
    rows,
    size,
    inputMetrics,
    view,
    cells,
  );
  // ADR-328 — 레이어를 받지 않는 종류에 `layers` 가 있으면 알린다 (그림은 그 종류 그대로).
  const scene =
    chartHasLayers(inputProps) &&
    !CHART_LAYER_OPEN_BASES.has(inputProps.chartType)
      ? withRoleWarnings(computed, [
          {
            code: "layers.unsupportedBase",
            severity: "warning",
            message: `chartType "${String(inputProps.chartType)}" does not take layers`,
            value: String(inputProps.chartType),
          },
        ])
      : computed;
  // ADR-327 Decision 3 · 4 — key 열 (`idKey`) 을 고르거나 선택을 켠 Chart 만: 행 key 중복 진단 · 대상의 선택 key.
  //   둘 다 없으면 scene 그대로 (HC1).
  if (!inputProps.idKey && !selecting) return scene;
  const props = resolveChartRoleDefaults(sceneProps, rows);
  return applySceneSelection(
    withChartSelectKeys(
      props,
      rows,
      withRoleWarnings(scene, chartRowKeyDiagnostics(props, rows)),
      cells,
    ),
    familySelection,
  );
}

function computeSceneOf(
  inputProps: ChartProps,
  given: readonly ChartRow[],
  size: ChartSize,
  inputMetrics: ChartMetrics,
  view?: {
    windowStart?: number;
    windowEnd?: number;
    selectedKeys?: readonly string[];
    hiddenSeries?: readonly string[];
    windowControl?: boolean;
    place?: ChartPlaceOf;
  },
  cells?: ChartSceneCell[],
): ChartScene {
  const metrics = withChartPropMetrics(inputMetrics, inputProps);
  // ADR-312 Decision 8 — 값이 없는 역할은 기본 열 이름으로 읽는다 (역할 표 한 곳 — 두 consumer 공통).
  //   pie · radial 의 구멍은 호 두께 (`arcWidth`) 에서 낸다 — 같은 함수를 Recharts leg 도 지난다.
  const props = withChartArcHole(resolveChartRoleDefaults(inputProps, given));
  // ADR-352 Phase 7-B — 기본 종류에 얹는 모양 (켠 차트만 — 아직 받지 못했으면 아래에서 상자만 그린다).
  const art = chartArtNeeded(props) ? chartArt() : undefined;
  const rows = art?.artRows(props, given) ?? given;
  // ADR-306 — family 종류는 시리즈 격자를 지나지 않는다 (breakdown §4.3). 로드되지 않았으면 상자만
  //   (pending), 이 build 에 chunk 가 없으면 설정 오류. 기존 7 종의 경로는 아래 그대로다.
  if (isFamilyChartType(props.chartType)) {
    // ADR-312 — 역할 검증은 36 종 공통 (`validateChartRoles` — 본문 Decision 7). 시리즈 경로는 모델
    //   (`resolveChartModel`) 이 같은 함수를 읽어 DOM leg 와 같이 받는다. 필수 역할이 행에 없으면 설정
    //   오류, 숫자 역할에 숫자가 없으면 경고 (그림은 그 종류의 「No data」 그대로).
    const roleDiagnostics = validateChartRoles(props, rows);
    const roleInvalid = roleDiagnostics.some((d) => d.severity === "error");
    const familyId = chartFamilyOf(props.chartType)!;
    const family = getChartFamily(familyId);
    if (family && roleInvalid) {
      const frame = chartFrame(size, metrics);
      return chartEmptyScene(
        frame.size,
        frame.outer,
        CHART_INVALID_SETTINGS_TEXT,
        roleDiagnostics,
      );
    }
    // ADR-327 Phase 4 — 숨긴 범례 항목: DOM host 의 실행 값이 기본값을 대신한다 (family 는 `defaultHiddenSeries` 를
    //   읽는다 — `familyHiddenSet`, 시리즈 경로의 `chartHiddenSet` 과 같은 순서). Canvas 는 기본값 그대로.
    const hiddenProps =
      view?.hiddenSeries !== undefined
        ? { ...props, defaultHiddenSeries: view.hiddenSeries }
        : props;
    // (ADR-352 Phase 3 — 칸 폭을 고정한 heatmap 의 첫 열: DOM host 의 뷰 상태, Canvas 는 0.)
    const familyProps = view?.windowStart
      ? { ...hiddenProps, firstColumn: view.windowStart }
      : hiddenProps;
    if (family && chartPartsMissing(props).length === 0) {
      const drawn = family.buildScene(familyProps, rows, size, metrics);
      // 격자 끝 흐림 (ADR-352 `gridFade`) — family 의 가로 격자선 (`axes[].grid`) 에도 직교 차트와 같은 stop.
      const faded =
        familyProps.gridFade === true &&
        CHART_GRID_FADE_FAMILY.has(familyProps.chartType)
          ? { ...drawn, axes: fadeGridRows(drawn.axes, metrics.gridFade) }
          : drawn;
      const { windowTrack, windowRange } = faded;
      return withRoleWarnings(
        windowTrack && windowRange && !view?.windowControl
          ? {
              ...faded,
              marks: [
                ...faded.marks,
                ...buildWindowTrackMarks(windowTrack, windowRange),
              ],
            }
          : faded,
        roleDiagnostics,
      );
    }
    const frame = chartFrame(size, metrics);
    if (!chartFamilyAvailable(familyId))
      return chartEmptyScene(
        frame.size,
        frame.outer,
        CHART_INVALID_SETTINGS_TEXT,
        [
          {
            code: "chartFamily.unavailable",
            severity: "error",
            message: `chartType "${props.chartType}" is not available in this build`,
            value: props.chartType,
          },
        ],
      );
    return chartPendingScene(frame.size, frame.outer);
  }
  // ADR-328 Phase 2 · 352 Phase 4 — 직교 레이어의 조립과 마지막 값 · 증감 색 · 바탕 무늬는 켠 차트만 받는 chunk 다. 자리를
  //   바꾸는 그림이라 받기 전에는 상자만 (family 종류와 같다).
  if (chartPartsMissing(props).length > 0) {
    const frame = chartFrame(size, metrics);
    return chartPendingScene(frame.size, frame.outer);
  }
  const layers =
    chartHasLayers(props) && CHART_LAYER_OPEN_BASES.has(props.chartType)
      ? getChartFamily("layers")?.cartesianLayers?.(
          props,
          // (앞으로 이으려고 붙인 빈 행은 레이어의 것이 아니다 — 계산 선이 없는 범주에 값을 내지 않게.)
          given,
          metrics,
          view?.hiddenSeries,
          rows.length > given.length
            ? new Set(
                rows
                  .slice(given.length)
                  .map((row) => readLabel(row, props.dimension ?? null)),
              )
            : undefined,
        )
      : undefined;
  // ADR-211 — 모델 층 (행 상한 · 예산 · 창) 은 DOM leg 와 같은 `resolveChartModel` 이다.
  //   Canvas 는 창 `start = 0` 을 정적으로 그린다 (빌더는 상호작용 표면이 아니다).
  const model = resolveChartModel(rows, props, {
    size,
    metrics,
    windowStart: view?.windowStart ?? 0,
    ...(view?.windowEnd !== undefined ? { windowEnd: view.windowEnd } : {}),
    ...(view?.hiddenSeries ? { hiddenSeries: view.hiddenSeries } : {}),
    ...(layers ? { layers: layers.model } : {}),
  });
  const { presentation, input } = model;
  const diagnostics = layers
    ? [...model.diagnostics, ...layers.diagnostics]
    : model.diagnostics;
  const layerValues = presentation.layers?.hasValues === true;
  // 마크 · 축 · tooltip 은 **visible** 격자에서, domain (`ticks`) 은 transformed 에서 (layout).
  //   ADR-327 Phase 2 — 선택 밖 칸은 neutral (layout 뒤 격자 변환 — DOM host 도 같은 함수).
  const picked = chartPaintSelection(props, view?.selectedKeys);
  const grid = applyChartSelection(
    model.visible,
    props,
    rows,
    layers && picked ? layers.selection(picked, model.visible) : picked,
  );
  const {
    normalizedSize,
    outer,
    plot,
    legendBox,
    legendEntries,
    labelText,
    fontSize,
    stackMode,
    horizontal,
    tickText,
    formatValue,
    windowTrack,
    axisGutters,
  } = model.layout;
  const toned = (scene: ChartScene): ChartScene =>
    art?.artTones(
      { props, grid, metrics, stacked: stackMode !== "none" },
      scene,
    ) ?? scene;
  const { ticks } = model;
  const withDiagnostics = diagnostics.length > 0 ? { diagnostics } : {};
  const cell: CellSink | undefined =
    cells &&
    ((target, ci, si, shape, whole) =>
      cells.push({
        target,
        series: si,
        rows: seriesCellRows(grid, rows, props, ci, si),
        column: grid.series[si]?.key ?? "",
        shape,
        ...(whole ? { whole: true as const } : {}),
      }));
  // 설정 오류 (ADR-210) 는 데이터 유무보다 먼저다 — 잘못된 설정으로 그린 그림은
  //   "다른 뜻" 이라 아예 그리지 않는다. 진단은 scene 에 실어 UI 가 읽는다.
  if (!presentation.ok) {
    return emptyScene(
      normalizedSize,
      outer,
      CHART_INVALID_SETTINGS_TEXT,
      diagnostics,
    );
  }
  if (
    outer.w <= 0 ||
    outer.h <= 0 ||
    input.categories.length === 0 ||
    !(input.hasValues || layerValues) ||
    plot.w <= 0 ||
    plot.h <= 0
  ) {
    // ADR-327 Phase 2-d — 모두 숨겨 비었으면 흐린 범례를 남긴다 (다시 보이게 할 자리).
    return (
      (input.categories.length === 0 || !(input.hasValues || layerValues)
        ? chartHiddenEmptyScene(model.layout, props.legendPosition, diagnostics)
        : null) ?? emptyScene(normalizedSize, outer, "No data", diagnostics)
    );
  }
  // `fitEff = 0` (플롯이 최소 슬롯보다 좁다) — 마크 0 + 진단 `plot-too-small`. 데이터는
  //   보존되고 empty 경로 ("No data") 가 아니다 (breakdown §2.1).
  if (grid.categories.length === 0) {
    return {
      size: normalizedSize,
      plot,
      marks: [],
      axes: [],
      legend: null,
      tooltip: null,
      empty: false,
      ...withDiagnostics,
    };
  }

  // ── 파이는 축이 없다 ─────────────────────────────────────────────────────
  if (props.chartType === "pie") {
    // 위 · 아래 범례 쪽으로 원을 옮긴 plot (`polarCenterY` — 크기는 그대로).
    const pieY =
      polarCenterY("pie", plot, fontSize, props, legendBox !== null) -
      (plot.y + plot.h / 2);
    const pie = buildPieMarks({
      centerLive: chartCenterLive(props),
      grid,
      plot: pieSpanPlot(
        pieY === 0 ? plot : { ...plot, y: r2(plot.y + pieY) },
        props.pieSpan === "half",
      ),
      seriesCount: metrics.seriesCount,
      showValueLabels: props.showValueLabels,
      labelText,
      innerRadius: props.innerRadius,
      showTotal: props.showTotal,
      // ADR-306 Phase 5 — donut 가운데 설명 (비면 값 필드 이름 — 지금까지와 같다).
      totalCaption: chartTotalCaption(props),
      centerCaption: props.centerLabel,
      totalText: formatValue,
      shape: chartPieShape(props),
      // 파이의 링 분할은 값 축이 없어 여기서 따로 판정한다 (bar/area 의 stackMode
      //   는 축 계산 뒤에 나온다 — 파이 분기는 그보다 앞이다).
      stackMode:
        grid.series.length > 1 &&
        props.stackType !== "dodged" &&
        props.stackType !== "centered"
          ? props.stackType
          : "none",
      fontSize,
    });
    if (pie.marks.length === 0) return emptyScene(normalizedSize, outer);
    if (art && pie.hit)
      pie.marks = art.artPolar(
        { props, grid, metrics },
        pie.marks,
        pie.hit.center,
        pie.cells,
      ) as typeof pie.marks;
    if (cell && pie.hit)
      for (const slice of pie.cells)
        cell(`band-${slice.ci}`, slice.ci, slice.si, {
          arc: {
            cx: pie.hit.center.x,
            cy: pie.hit.center.y,
            r0: slice.r0,
            r1: slice.r1,
            a0: radians(slice.start),
            a1: radians(slice.start + slice.sweep),
          },
        });
    return toned({
      size: normalizedSize,
      plot,
      marks: [
        ...pie.marks,
        ...pie.leaders,
        ...pie.outsideLabels,
        ...pie.labels,
      ],
      axes: [],
      legend: legendBox
        ? buildLegend({
            entries: legendEntries,
            box: legendBox,
            position: props.legendPosition,
            fontSize,
            legendFontSize: metrics.legendFontSize,
          })
        : null,
      ...(() => {
        const hover =
          chartWantsTargets(props) && pie.hit
            ? buildRadialTooltip({
                grid,
                slices: pie.hit.slices,
                seriesCount: metrics.seriesCount,
                center: pie.hit.center,
                formatValue,
                withRaw: chartDetailOn(props),
              })
            : null;
        const { targets } = bandTargets(hover, grid);
        // (누적 pie — 범주 대상의 히트에 그 범주를 그린 다른 고리 조각도: 어느 고리를 가리켜도 그 범주.)
        for (const target of targets ?? []) {
          const own = target.arc;
          if (!own || !pie.hit) continue;
          const ci = Number(target.id.slice("band-".length));
          const arcs = pie.cells
            .filter((c) => c.ci === ci && c.r0 !== own.r0)
            .map((c) => ({
              cx: own.cx,
              cy: own.cy,
              r0: c.r0,
              r1: c.r1,
              a0: radians(c.start),
              a1: radians(c.start + c.sweep),
            }));
          if (arcs.length > 0) target.arcs = arcs;
        }
        return {
          tooltip: props.showTooltip ? hover : null,
          ...(targets ? { targets } : {}),
        };
      })(),
      empty: false,
      ...withDiagnostics,
    });
  }

  // ── 극좌표 (radar/radial) 는 직교 축이 없다 ──────────────────────────────
  if (props.chartType === "radar" || props.chartType === "radial") {
    return computePolarScene(
      props,
      grid,
      {
        size: normalizedSize,
        outer,
        plot,
        legendBox,
        legendEntries,
        metrics,
        fontSize,
        labelText,
        formatValue,
        referenceLines: presentation.referenceLines,
        goals: radialGoals(grid),
        ...(cell ? { cell } : {}),
        ...(layers && presentation.layers
          ? {
              layers: {
                include: presentation.layers.include(
                  grid,
                  presentation.budget.aggregate,
                ),
                draw: (at) => layers.polar({ ...at, model, selected: picked }),
              },
            }
          : {}),
      },
      diagnostics,
    );
  }

  // ADR-216 — 시간 스케일이면 epoch 위 linearScale 을 BandScale 어댑터로 (마크 빌더 무변경).
  const categoryRange: readonly [number, number] = horizontal
    ? [plot.y, r2(plot.y + plot.h)]
    : [plot.x, r2(plot.x + plot.w)];
  // (`axisBand` = 점 분산 전의 자리 — 축 · 주석 · 레이어 · 추세선은 벌리지 않는다.)
  const { band, axisBand, timeAxis, linearAxis } = resolveCategoryBand(
    model.time,
    grid,
    layers ? layers.range(model, categoryRange) : categoryRange,
    model.linear,
    // (ADR-328 §5.2 — 막대 레이어가 있으면 선 · 면 base 도 칸 배치.)
    chartEdgeToEdge(props.chartType) &&
      !presentation.layers?.band &&
      props.bandShape !== "whiskers",
    chartBarPadding(props, grid.series.length),
    chartJitter(props),
  );
  const value = linearScale(
    ticks.domain,
    horizontal ? [plot.x, r2(plot.x + plot.w)] : [r2(plot.y + plot.h), plot.y],
  );

  const place = {
    props,
    grid,
    band,
    value,
    plot,
    metrics,
    stacked: stackMode !== "none",
  };

  // 값 라벨이 놓일 수 있는 영역 — 밖으로 나가는 라벨은 막대 안 · 점 반대쪽으로 (두 consumer 같은 함수).
  const labelBox = chartValueLabelBox(
    normalizedSize,
    plot,
    legendBox,
    props,
    model.layout.axisSides,
  );

  // 점은 선/띠 **뒤에** 밀어 넣는다 — 두 consumer 가 같은 순서로 그리므로 겹치는
  //   자리에서 점이 항상 위에 온다 (순서가 갈리면 그 자리에서만 화면이 다르다).
  //   선택 밖 점은 모든 시리즈의 제 색 점 아래 (`neutralDotsFirst` — 모은 뒤 `flushDots`).
  const pendingDots: Mark[] = [];
  const flushDots = (): void => {
    marks.push(...neutralDotsFirst(pendingDots));
  };
  const pushDots = (
    points: readonly { x: number; y: number }[],
    si: number,
    /** `points[i]` 의 범주 index — 선택 밖 점은 neutral (ADR-327 Phase 2). */
    categories: readonly number[],
  ): void => {
    // 점 + 바깥 고리 (산점도와 같은 `chartDotRing` — ADR-352, 참조 `line-points`). 고리가 점에 닿는 크기면 흰 테두리만.
    const ring = chartDotRing(metrics);
    const at = dotsAt(
      points.map((_, i) => i),
      chartDotPosition(props),
    );
    for (const dot of buildSelectionDotMarks(
      at.map((i) => points[i]!),
      at.map((i) => categories[i]!),
      grid.series[si].seriesIndex,
      grid.unselected?.[si],
      metrics.pointRadius,
      undefined,
      ring,
    ))
      pendingDots.push(ring ? dot : withDotHalo(dot));
  };

  // ADR-352 Phase 0R — 범주마다 그 범주에 값이 있는 선 · 면 계열의 자리 (`ChartTarget.points` — 가리킨 대상의 활성점).
  //   대상을 내는 scene 만 모은다 (Canvas 는 대상을 읽지 않는다).
  const activePoints = chartWantsTargets(props)
    ? new Map<number, ChartActivePoint[]>()
    : null;
  const activePoint = (
    ci: number,
    si: number,
    at: { x: number; y: number },
    /** 팔레트 색 자리 — 표식이 계열색과 다르게 칠해질 때 (막대의 범주색 · 강조 밖 · 선택 밖). */
    series: number = grid.series[si].seriesIndex,
  ): void => {
    const point = { x: at.x, y: at.y, series, si };
    const own = activePoints!.get(ci);
    if (own) own.push(point);
    else activePoints!.set(ci, [point]);
  };

  // ADR-352 Phase 1-C — 가리킴 강조 (`hoverKinds.ts` — 읽는 종류 · 툴팁 켬). 흐릴 base 계열 표식은 만드는 자리에서
  //   표시해 두고 (`dim`) 표식 목록이 다 선 뒤 자리 (index) 로 싣는다 (`ChartScene.hoverDim`). DOM 전용.
  const spotlightOn = chartSpotlightOn(props);
  const dim = spotlightOn
    ? new Map<Mark, Pick<ChartHoverDim, "kind" | "ci">>()
    : null;

  // 선 · 면의 끝 흐림 (ADR-352 Phase 1-C) — 그림 영역 기준 한 벌. DOM host 도 같은 함수 · 같은 입력으로 만든다.
  const edgeFade = chartEdgeFade({
    edgeFade: props.edgeFade,
    plot,
    orientation: props.orientation,
    points: grid.categories.length,
    span: metrics.edgeFade,
    minZone: metrics.minPointGap,
  });

  let marks: Mark[];
  let labels: Mark[] = [];
  // ADR-306 Phase 6 — line · area 의 시리즈 path (`marks` 의 앞자리 — 나눠 칠할 때 바꾼다).
  let seriesPaths: SeriesPaths | undefined;
  // R7 — 분기를 `else` 로 닫으면 신규 chartType 이 조용히 line 으로 그려진다.
  //   `assertNever` 가 그 자리를 컴파일 오류로 바꾼다 (유니온 확장 자체는 컴파일
  //   신호를 안 남기므로 — breakdown F15 — 방어선은 여기 하나뿐이다).
  const cartesianType: "bar" | "area" | "line" | "scatter" = props.chartType;
  if (cartesianType === "scatter") {
    // ADR-217 — 산점도: 시리즈당 점 path 1개 (subpath = 관측점), 선 없음, **불투명** (round 1 m3 —
    //   DOM 점별 요소와 Skia union path 는 반투명에서만 합성이 갈린다). 값 라벨은 line 과 같은 자리.
    marks = [];
    for (let si = 0; si < grid.series.length; si++) {
      const axial = seriesAxialPoints(grid, si, band, value);
      // 점 번짐 (reaviz `ScatterPoint` `glow`, 2026-12-01). 선택 밖 점은 neutral (ADR-327 Phase 2).
      for (const dot of buildSelectionDotMarks(
        axial.map((point) => toScreen(props.orientation, point)),
        axial.map((point) => point.categoryIndex),
        grid.series[si].seriesIndex,
        grid.unselected?.[si],
        metrics.pointRadius,
        1,
        // 점 + 바깥 고리 한 쌍 (rule `chart.pointRing` — 사용자 결정 2026-12-25). DOM 도 같은 함수 · 같은 고리.
        chartDotRing(metrics),
      ))
        marks.push(props.glow === true ? { ...dot, glow: true } : dot);
      if (props.showValueLabels) {
        seriesAxialPoints(grid, si, band, value).forEach((point) => {
          const label = pointValueLabel(
            toScreen(props.orientation, point),
            labelText(point.categoryIndex, point.raw),
            props.orientation,
            { plot, box: labelBox, fontSize },
          );
          if (label) labels.push(label);
        });
      }
    }
    // (ADR-327 Phase 2 — 선택 밖 점은 모든 시리즈의 제 색 점 아래.)
    marks = neutralDotsFirst(marks);
    // 가리킴 강조 — 가리킨 대상이 있으면 점 전체가 옅게 흐려진다 (가리킨 점은 DOM 이 위에 다시 그린다).
    if (dim) for (const mark of marks) dim.set(mark, { kind: "point" });
    if (art) {
      marks = [...art.artDotBorder(place), ...marks];
      labels = art.artLabels(place, labels);
    }
  } else if (cartesianType === "bar") {
    const bar = buildBarMarks({
      grid,
      band,
      value,
      plot,
      orientation: props.orientation,
      stackMode,
      colorBy: props.colorBy,
      seriesCount: metrics.seriesCount,
      showValueLabels: props.showValueLabels,
      // (가운데 맞춤은 길이가 비중이다 — 글자도 비중.)
      labelText:
        stackMode === "centered"
          ? (ci, raw) => {
              const whole = grid.series.reduce(
                (sum, own) => sum + Math.abs(own.values.get(ci) ?? 0),
                0,
              );
              return `${Math.round((Math.abs(raw) / (whole || 1)) * 100)}%`;
            }
          : labelText,
      labelBox,
      fontSize,
      style: chartBarStyle(props, metrics),
    });
    // 값 끝 선은 막대 위 (효과는 막대에만). 배경 막대 (`bar.guides`) 는 가리킨 범주에만 보인다 (reaviz `GuideBar`
    //   `active` — 2026-12-01 기본값 맞추기) — hover 가 없는 Canvas 는 그리지 않고, DOM 은 Recharts `background` 의
    //   `isActive` 로 그 범주만 그린다.
    const drawn = art?.artBars(place, bar.marks, bar.cells);
    const bars = withChartEffects(drawn?.bars ?? bar.marks, props);
    marks = [...(drawn?.tracks ?? []), ...bars, ...bar.ranges];
    if (dim) {
      // (막대 표식과 칸은 같은 순서로 쌓인다 — `buildBarMarks` 의 `push`.)
      bars.forEach((mark, i) =>
        dim.set(mark, { kind: "bar", ci: bar.cells[i]!.ci }),
      );
      bar.ranges.forEach((mark, i) =>
        dim.set(mark, { kind: "bar", ci: bar.rangeCells[i]! }),
      );
    }
    labels = art?.artLabels(place, bar.labels, bars) ?? bar.labels;
    if (cell)
      for (const c of bar.cells)
        cell(`band-${c.ci}`, c.ci, c.si, { rect: c.rect });
    // ADR-352 Phase 1-C — 가리킴 강조: 가리킨 막대의 값 끝 (바닥선에서 먼 변의 가운데) 에 점 (`ChartTarget.points` —
    //   선 · 면의 활성점과 같은 층). `spotlight` 일 때만 싣는다.
    if (activePoints && chartPointsWanted(props, spotlightOn)) {
      const zero = chartBarBase(value);
      // 점의 색 = 그린 막대의 색 (범주색 · 강조 밖 · 선택 밖 neutral — 툴팁 줄 `colorIndexOf` 와 같은 식).
      const colorOf = (ci: number, si: number) =>
        markColorIndex(
          grid,
          ci,
          grid.series[si].seriesIndex,
          props.colorBy === "category",
          metrics.seriesCount,
          si,
        );
      for (const { ci, si, rect } of bar.cells) {
        if (!(rect.w > 0 && rect.h > 0)) continue;
        if (props.orientation === "horizontal") {
          const far =
            Math.abs(rect.x - zero) > Math.abs(rect.x + rect.w - zero)
              ? rect.x
              : rect.x + rect.w;
          activePoint(
            ci,
            si,
            { x: far, y: rect.y + rect.h / 2 },
            colorOf(ci, si),
          );
        } else {
          const far =
            Math.abs(rect.y - zero) >= Math.abs(rect.y + rect.h - zero)
              ? rect.y
              : rect.y + rect.h;
          activePoint(
            ci,
            si,
            { x: rect.x + rect.w / 2, y: far },
            colorOf(ci, si),
          );
        }
      }
    }
  } else if (cartesianType === "area") {
    const area = buildAreaMarks({
      grid,
      band,
      value,
      plot,
      orientation: props.orientation,
      strokeWidth: metrics.lineWidth,
      stackMode,
      curve: props.curve,
      showValueLabels: props.showValueLabels,
      labelText,
      labelBox,
      fontSize,
      connectNulls: props.connectNulls === true,
      showZeroStroke: props.showZeroStroke !== false,
      lineGradient: props.lineGradient === true,
      uniformFill: props.shapeGradient === false,
      fill: metrics.areaFill,
      ...(edgeFade ? { fade: edgeFade } : {}),
    });
    if (art) {
      area.marks = art.artSeries(
        place,
        area.marks,
        area.seriesOf,
      ) as typeof area.marks;
      area.labels = art.artLabels(place, area.labels) as typeof area.labels;
    }
    marks = withChartEffects(area.marks, props);
    if (dim) for (const mark of marks) dim.set(mark, { kind: "area" });
    seriesPaths = area;
    labels = area.labels;
    if (cell)
      for (const c of area.cells)
        cell(`band-${c.ci}`, c.ci, c.si, {
          x: c.x,
          y: c.y,
          r: metrics.pointRadius,
        });
    if (activePoints) for (const c of area.cells) activePoint(c.ci, c.si, c);
    if (props.showDots) {
      area.upper.forEach((points, si) =>
        pushDots(
          points,
          si,
          area.cells.filter((c) => c.si === si).map((c) => c.ci),
        ),
      );
      flushDots();
    }
  } else if (cartesianType === "line") {
    const line = buildLineMarks({
      grid,
      band,
      value,
      plot,
      orientation: props.orientation,
      strokeWidth: metrics.lineWidth,
      curve: props.curve,
      showValueLabels: props.showValueLabels,
      labelText,
      labelBox,
      fontSize,
      connectNulls: props.connectNulls === true,
      showZeroStroke: props.showZeroStroke !== false,
      lineGradient: props.lineGradient === true,
      ...(edgeFade ? { fade: edgeFade } : {}),
    });
    if (art) {
      line.marks = art.artSeries(
        place,
        line.marks,
        line.seriesOf,
      ) as typeof line.marks;
      line.labels = art.artLabels(place, line.labels) as typeof line.labels;
    }
    marks = withChartEffects(line.marks, props);
    if (dim) for (const mark of marks) dim.set(mark, { kind: "line" });
    seriesPaths = line;
    labels = line.labels;
    if (cell || activePoints)
      for (let si = 0; si < grid.series.length; si++)
        for (const point of seriesAxialPoints(grid, si, band, value)) {
          const at = toScreen(props.orientation, point);
          cell?.(`band-${point.categoryIndex}`, point.categoryIndex, si, {
            x: at.x,
            y: at.y,
            r: metrics.pointRadius,
          });
          if (activePoints) activePoint(point.categoryIndex, si, at);
        }
    if (props.showDots) {
      for (let si = 0; si < grid.series.length; si++) {
        const points = seriesAxialPoints(grid, si, band, value);
        pushDots(
          points.map((point) => toScreen(props.orientation, point)),
          si,
          points.map((point) => point.categoryIndex),
        );
      }
      flushDots();
    }
  } else {
    return assertNever(cartesianType);
  }

  // ADR-306 Phase 6 — 주석 · 손익 색 · 예측 파선 (line · area · bar). DOM 도 같은 builder 를 부른다.
  //   나눠 칠한 선 · 면이 있으면 시리즈 path 를 그것으로 바꾼다 (점 · 값 레이블은 그대로).
  const decor = buildSeriesDecor({
    props,
    grid,
    band: axisBand,
    value,
    plot,
    stackMode,
    timeScale: timeAxis?.scale ?? null,
    fontSize,
    strokeWidth: metrics.lineWidth,
    areaFill: metrics.areaFill,
    paths: seriesPaths,
    ...(edgeFade ? { fade: edgeFade } : {}),
  });
  // 나눠 칠한 시리즈도 효과 (빗금 · 번짐) 를 싣는다 — 시리즈 path 를 대신하므로 위의 `withChartEffects` 가 닿지 않는다.
  const split =
    decor.series &&
    (art?.artSigned(place, decor.series, decor.seriesOf ?? []) ?? decor.series);
  if (split) {
    const pieces = withChartEffects(split, props);
    marks.splice(0, seriesPaths?.marks.length ?? 0, ...pieces);
    if (dim && seriesPaths)
      for (const mark of pieces)
        dim.set(mark, { kind: cartesianType === "area" ? "area" : "line" });
  }
  // ADR-352 Phase 1-C — 가리킴 강조가 다시 긋는 계열 선: 그린 선 표식 (나눠 칠했으면 그 조각 — 예측 파선 · 기준값 아래
  //   neutral 이 다시 그어도 남는다) 에서 채움 · 끝 흐림을 뺀 것. 강조할 때만 싣는다 (그 밖의 scene 은 그대로다). DOM 전용.
  const hoverSource =
    !spotlightOn || !seriesPaths
      ? null
      : split && decor.seriesOf
        ? { marks: split, seriesOf: decor.seriesOf }
        : seriesPaths;
  const hoverLines: ChartHoverLine[] | undefined = hoverSource
    ? hoverSource.marks.flatMap((mark, i) => {
        const si = hoverSource.seriesOf[i];
        const stroke = mark.kind === "path" ? hoverStrokeMark(mark) : null;
        return stroke && si !== undefined ? [{ si, mark: stroke }] : [];
      })
    : undefined;

  // ADR-306 Phase 5 — 보강 마크 (범위 띠 · 끝 이름표 · 산점도 크기 · 이름 · 추세선 · 사분면). DOM 도 같은
  //   builder 를 부른다 (`RechartsChart`). 크기 점이 있으면 산점도 기본 점을 대신한다.
  const extras = buildSeriesExtraMarks({
    props,
    grid,
    band,
    axisBand,
    value,
    plot,
    axisRight: axisGutters.right,
    stackMode,
    fontSize,
    seriesCount: metrics.seriesCount,
    dotRadius: metrics.pointRadius,
    formatValue,
    referenceY: firstReferenceValue(presentation, "y"),
    ...referenceXAt(presentation, linearAxis?.scale),
  });
  if (extras.dots) {
    marks =
      props.glow === true
        ? extras.dots.map((dot) => ({ ...dot, glow: true }))
        : [...extras.dots];
    // (크기 점이 기본 점을 대신했다 — 가리킴 강조가 흐릴 표식도 새 점으로 다시 표시한다.)
    if (dim) for (const mark of marks) dim.set(mark, { kind: "point" });
  }
  if (art && (cartesianType === "line" || cartesianType === "area"))
    marks = [
      ...art.artAbove(place),
      ...art.artBands(place, bandStartIndex(props, grid)),
      ...marks,
    ];
  if (extras.back.length > 0 || extras.front.length > 0)
    marks = [...extras.back, ...marks, ...extras.front];

  const axesInput: AxesInput = {
    categories: grid.categories,
    band: axisBand,
    box: outer,
    value,
    ticks,
    plot,
    orientation: props.orientation,
    fontSize,
    showAxis: props.showAxis,
    gridLine: props.gridLine,
    gridDash: metrics.gridDash,
    tickSize: metrics.tickSize,
    axisOpacity: metrics.axisOpacity,
    options: model.layout.axisOptions,
    tickAngle: model.layout.tickAngle,
    tickText,
    ...(timeAxis ? { time: timeAxis } : {}),
    ...(linearAxis ? { linear: linearAxis } : {}),
  };
  // ADR-328 §5.6 — 레이어 표식은 base 표식 위 · 값 레이블 아래 (배열 순서).
  const layered = layers?.draw({
    model,
    grid,
    band: axisBand,
    value,
    plot,
    labelBox,
    axes: axesInput,
    selected: picked,
  });
  if (layered) marks = [...(layered.under ?? []), ...marks, ...layered.marks];
  const tipGrid = layered?.tipGrid ?? grid;

  // 값 레이블은 마크 뒤에 — 겹치는 자리에서 글자가 위에 온다.
  if (labels.length > 0) marks = [...marks, ...labels];
  // ADR-306 Phase 6 — 주석: 아래는 시리즈 · 띠 앞 (격자 다음), 위는 값 레이블 다음.
  if (decor.under.length > 0 || decor.over.length > 0)
    marks = [...decor.under, ...marks, ...decor.over];
  // ADR-217 기준선 — `back` 은 데이터 마크 앞 (격자 뒤), `front` 는 값 라벨 뒤 · 축선 앞.
  //   미설정이면 두 묶음이 비어 marks 는 그대로다 (HC1 byte 동일).
  const reference = buildReferenceLineMarks({
    lines: presentation.referenceLines,
    value,
    ...(linearAxis ? { position: linearAxis.scale } : {}),
    plot,
    orientation: props.orientation,
    fontSize,
  });
  if (reference.back.length > 0 || reference.front.length > 0) {
    marks = [...reference.back, ...marks, ...reference.front];
  }
  // ADR-211 창 트랙 — DOM 은 같은 자리에 Slider 를 얹고 Canvas 는 비활성 트랙을 그린다.
  //   ADR-216: thumb 2 — Canvas 는 초기 창 `[0, min(fitEff, n)]` (Preview 초기 상태와 같은 자리).
  if (windowTrack && !view?.windowControl) {
    const win = model.budget.window ?? { start: 0, end: 0 };
    marks = [
      ...marks,
      ...buildWindowTrackMarks(windowTrack, {
        start: win.start,
        end: win.end,
        n: model.budget.n,
      }),
    ];
  }

  // ADR-352 — 가리킴 강조를 켠 시간축 Chart 의 날짜 배지 글자 (`ChartTarget.axisLabel`). 그 밖에는 싣지 않는다 (HC1).
  //   집계된 구간 (`positionRanges` — 범주 이름이 구간이다) 은 구간의 시작 시각만 적으면 뜻이 줄어 이름 그대로 둔다.
  const pointLabel =
    chartAxisBadgeOf(props, spotlightOn).category &&
    model.time &&
    grid.positions &&
    !grid.positionRanges
      ? resolveTimePointLabel(grid.positions, presentation)
      : null;
  // 산점도 대상이 같이 읽는 것 — 크기 점의 그린 반지름 (`sizeField`) 과 선택 밖 점의 neutral 칠.
  const scatterLook: ScatterTargetLook = {
    pointRadius: metrics.pointRadius,
    sizeOf: scatterSizeRadius(props, grid, plot),
    spotlight: spotlightOn,
  };
  // ADR-217 — 산점도의 툴팁은 점 하나 (scene tooltip 은 없다) — 대상이 점이다 (ADR-327 Phase 2). 가리킴 강조를 켠
  //   시간축 산점도는 같은 시각의 점들이 한 대상이다 (ADR-352 — `chartPointGroupsOn`).
  const hoverOf = (): Pick<ChartScene, "tooltip" | "targets"> => {
    if (props.chartType === "scatter")
      return {
        tooltip: null,
        targets:
          chartPointGroupsOn(props) && grid.positions
            ? scatterGroupTargets(
                grid,
                band,
                value,
                props,
                plot,
                scatterLook,
                formatValue,
                pointLabel,
                cell,
              )
            : scatterTargets(
                grid,
                band,
                value,
                props,
                scatterLook,
                formatValue,
                cell,
              ),
      };
    const hover = buildBandTooltip({
      // (ADR-328 — 범주 레이어는 base 시리즈 뒤의 줄이다.)
      grid: tipGrid,
      stackMode,
      band,
      plot,
      orientation: props.orientation,
      seriesCount: metrics.seriesCount,
      formatValue,
      withRaw: chartDetailOn(props),
      // 막대 줄의 색 = 그린 막대의 색 (범주색 · 강조 밖 neutral — DOM 막대 `Cell` 과 같은 식).
      ...(props.chartType === "bar"
        ? {
            colorIndexOf: (si: number, ci: number) =>
              si < grid.series.length
                ? markColorIndex(
                    grid,
                    ci,
                    grid.series[si].seriesIndex,
                    props.colorBy === "category",
                    metrics.seriesCount,
                    si,
                  )
                : tipGrid.series[si].seriesIndex,
          }
        : {}),
    });
    const banded = bandTargets(hover, grid, plot);
    if (grid.positions && chartDetailOn(props))
      for (const target of banded.targets ?? []) {
        const t = grid.positions[chartBandTargetIndex(target.id) ?? -1];
        if (t !== undefined) target.time = t;
      }
    if (pointLabel)
      for (const target of banded.targets ?? []) {
        const t = grid.positions?.[chartBandTargetIndex(target.id) ?? -1];
        if (t !== undefined) target.axisLabel = pointLabel(t);
      }
    if (activePoints)
      for (const target of banded.targets ?? []) {
        const points = activePoints.get(
          Number(target.id.slice("band-".length)),
        );
        if (points) target.points = points;
      }
    // ADR-352 Phase 4 — 증감 색: 가리킨 점 · 툴팁 줄도 그린 선과 같은 색.
    const own = [...primarySeries(props, grid)][0];
    if (props.trendColor === true && own !== undefined)
      chartLook()?.paintTrendTargets(
        props,
        grid,
        own,
        stackMode,
        banded.targets,
        seriesLabel(grid.series[own]!),
      );
    return { tooltip: props.showTooltip ? hover : null, ...banded };
  };

  const hoverDim: ChartHoverDim[] | undefined = dim
    ? marks.flatMap((mark, index) => {
        const own = dim.get(mark);
        return own ? [{ mark: index, ...own }] : [];
      })
    : undefined;

  return toned({
    size: normalizedSize,
    plot,
    marks,
    axes: layered
      ? [...buildAxes(axesInput), ...layered.axes]
      : buildAxes(axesInput),
    legend: legendBox
      ? buildLegend({
          entries: legendEntries,
          box: legendBox,
          position: props.legendPosition,
          fontSize,
          legendFontSize: metrics.legendFontSize,
        })
      : null,
    // ADR-217 — 산점도의 툴팁은 점 하나 (scene tooltip 은 없다) — 대상이 점이다 (ADR-327 Phase 2).
    ...(!chartWantsTargets(props)
      ? { tooltip: null }
      : layered
        ? layered.hover(hoverOf())
        : hoverOf()),
    empty: false,
    ...(view?.place
      ? {
          place: view.place({
            props,
            grid,
            along: timeAxis?.scale ?? linearAxis?.scale ?? null,
            across: value,
            formatValue,
            ...(model.time && grid.positions
              ? {
                  pointLabel: resolveTimePointLabel(
                    grid.positions,
                    presentation,
                  ),
                }
              : {}),
          }),
        }
      : {}),
    ...(hoverLines && hoverLines.length > 0 ? { hoverLines } : {}),
    ...(hoverDim && hoverDim.length > 0 ? { hoverDim } : {}),
    ...(windowTrack ? { windowTrack } : {}),
    ...(windowTrack && view?.windowControl
      ? {
          windowRange: {
            ...(model.budget.window ?? { start: 0, end: 0 }),
            n: model.budget.n,
          },
        }
      : {}),
    ...(layered && layered.diagnostics.length > 0
      ? { diagnostics: [...diagnostics, ...layered.diagnostics] }
      : withDiagnostics),
  });
}

/**
 * ADR-327 Phase 2 — 산점도의 대상 = 점 하나 (행 하나 — ADR-217). 판정은 DOM 의 지금 점 hover 그대로: 그린 반지름
 * + 4 px 안의 가장 가까운 점 (`reach`). 줄 = 그 시리즈 이름 · 값.
 */
/** 산점도 대상이 읽는 점의 모양 — 기본 반지름 · 크기 점의 반지름 (`scatterSizeRadius`) · 가리킴 강조 여부. */
interface ScatterTargetLook {
  pointRadius: number;
  sizeOf: ((si: number, ci: number) => number) | null;
  /** ADR-352 — 가리킴 강조: 가리킨 점의 활성 표식 자리 (`ChartTarget.points`). 꺼져 있으면 싣지 않는다 (HC1). */
  spotlight: boolean;
}

/**
 * 가리킨 산점도 점 하나 (`ChartTarget.points`) — 자리 · 칠 · 범주 index, 크기 점이면 그린 반지름. 칠은 그린 점과 같다:
 * 선택 밖 점 (`grid.unselected` — 행 = 점이라 점 단위) 은 neutral.
 */
function scatterActivePoint(
  grid: SeriesGrid,
  si: number,
  ci: number,
  at: { x: number; y: number },
  look: ScatterTargetLook,
): ChartActivePoint {
  const size = look.sizeOf?.(si, ci);
  return {
    x: at.x,
    y: at.y,
    series: grid.unselected?.[si]?.has(ci)
      ? CHART_OTHERS_COLOR_INDEX
      : grid.series[si]!.seriesIndex,
    si,
    ci,
    ...(size !== undefined ? { r: size } : {}),
  };
}

function scatterTargets(
  grid: SeriesGrid,
  band: Parameters<typeof seriesAxialPoints>[2],
  value: Parameters<typeof seriesAxialPoints>[3],
  props: ChartProps,
  look: ScatterTargetLook,
  formatValue: (raw: number) => string,
  cell?: CellSink,
): ChartTarget[] {
  const { pointRadius } = look;
  const targets: ChartTarget[] = [];
  grid.series.forEach((series, si) => {
    for (const point of seriesAxialPoints(grid, si, band, value)) {
      const at = toScreen(props.orientation, point);
      const ci = point.categoryIndex;
      const id = `point-${si}-${ci}`;
      cell?.(id, ci, si, { x: at.x, y: at.y }, true);
      targets.push({
        id,
        x: at.x,
        y: at.y,
        reach: pointRadius + 4,
        ...(chartPointsWanted(props, look.spotlight)
          ? { points: [scatterActivePoint(grid, si, ci, at, look)] }
          : {}),
        rows: grid.rowsAt?.[ci] ?? [],
        title: grid.categories[ci] ?? "",
        entries: [
          {
            label: seriesLabel(series),
            text: formatValue(point.raw),
            series: series.seriesIndex,
            ...(chartDetailOn(props) ? { raw: point.raw, si } : {}),
          },
        ],
      });
    }
  });
  return targets;
}

/**
 * ADR-352 — 날짜 묶음 산점도 (`chartPointGroupsOn`) 의 대상 = 같은 시각의 점들 (참조 scatter 의 가리킴: 안내선 · 날짜 배지 ·
 * 그 날짜의 계열 값). 대상 id 는 범주 대상과 같은 `band-<그 시각의 첫 범주 index>` — DOM 의 안내선 · 배지 · 위쪽 툴팁이
 * 선 · 면과 같은 길로 읽는다.
 *
 * - 묶는 기준은 원본 시각이 같은 것뿐이다 — 그 시각에 값이 없는 계열을 이웃 시각의 값으로 채우지 않는다 (줄이 없다).
 * - 히트는 이웃 시각과의 가운데까지의 기둥 (교차축은 그림 영역 전체) — 그림 영역 어디서나 가장 가까운 시각이 잡힌다.
 * - 대상 하나가 여러 행을 가리킨다 — 고르는 것은 대상이 아니라 안의 점이다 (`cell` → `ChartTarget.parts`, 선 · 면의 범주
 *   대상과 같다). 시각의 행이 하나뿐이면 대상의 key 가 그 행의 것이다 (`chartTargetSelectKey`).
 */
function scatterGroupTargets(
  grid: SeriesGrid,
  band: Parameters<typeof seriesAxialPoints>[2],
  value: Parameters<typeof seriesAxialPoints>[3],
  props: ChartProps,
  plot: Rect,
  look: ScatterTargetLook,
  formatValue: (raw: number) => string,
  pointLabel: ((t: number) => string) | null,
  cell?: CellSink,
): ChartTarget[] {
  const horizontal = props.orientation === "horizontal";
  interface Group {
    ci: number;
    position: number;
    /** 진행축 자리 px. */
    at: number;
    categories: Set<number>;
    points: ChartActivePoint[];
    entries: ChartTarget["entries"][number][];
    cells: { ci: number; si: number; x: number; y: number }[];
  }
  const byPosition = new Map<number, Group>();
  grid.series.forEach((series, si) => {
    for (const point of seriesAxialPoints(grid, si, band, value)) {
      const ci = point.categoryIndex;
      const position = grid.positions?.[ci] ?? ci;
      const at = toScreen(props.orientation, point);
      let group = byPosition.get(position);
      if (!group) {
        group = {
          ci,
          position,
          at: horizontal ? at.y : at.x,
          categories: new Set(),
          points: [],
          entries: [],
          cells: [],
        };
        byPosition.set(position, group);
      }
      group.ci = Math.min(group.ci, ci);
      group.categories.add(ci);
      group.points.push(scatterActivePoint(grid, si, ci, at, look));
      group.entries.push({
        label: seriesLabel(series),
        text: formatValue(point.raw),
        series: series.seriesIndex,
        ...(chartDetailOn(props) ? { raw: point.raw, si } : {}),
      });
      group.cells.push({ ci, si, x: at.x, y: at.y });
    }
  });
  const groups = [...byPosition.values()].sort(
    (a, b) => a.at - b.at || a.ci - b.ci,
  );
  const start = horizontal ? plot.y : plot.x;
  const end = horizontal ? plot.y + plot.h : plot.x + plot.w;
  return groups.map((group, gi) => {
    const before = groups[gi - 1];
    const after = groups[gi + 1];
    const from = before ? (before.at + group.at) / 2 : start;
    const to = after ? (group.at + after.at) / 2 : end;
    const id = `band-${group.ci}`;
    // (부분 · 줄 · 점은 같은 순서로 쌓였다 — 부분이 제 줄의 자리를 싣는다: 낭독 이름이 key 가 아니라 줄로 읽는다.)
    if (cell)
      group.cells.forEach((own, entry) =>
        cell(id, own.ci, own.si, {
          x: own.x,
          y: own.y,
          r: look.sizeOf?.(own.si, own.ci) ?? look.pointRadius,
          entry,
        }),
      );
    const rows = [...group.categories]
      .sort((a, b) => a - b)
      .flatMap((ci) => grid.rowsAt?.[ci] ?? []);
    const title = grid.categories[group.ci] ?? "";
    return {
      id,
      // (선 · 면의 범주 대상과 같은 뜻 — 데이터가 바뀌어 같은 자리에 다른 날짜가 오면 가리킴을 버린다, `useChartTargets`.)
      key: title,
      ...(horizontal
        ? { x: r2(plot.x + plot.w / 2), y: group.at }
        : { x: group.at, y: r2(plot.y) }),
      rect: horizontal
        ? { x: plot.x, y: r2(from), w: plot.w, h: r2(Math.max(0, to - from)) }
        : { x: r2(from), y: plot.y, w: r2(Math.max(0, to - from)), h: plot.h },
      points: group.points,
      rows,
      ...(pointLabel ? { axisLabel: pointLabel(group.position) } : {}),
      title,
      entries: group.entries,
    };
  });
}

/** 선 · 면은 범주 축 끝에서 끝까지 그린다 (`edgeBand`) — 막대 · 산점도는 칸 가운데 그대로. */
export function chartEdgeToEdge(chartType: ChartType): boolean {
  return chartType === "line" || chartType === "area";
}

/**
 * ADR-216 — 범주 축 band. **두 leg 가 같이 부른다** (scene · `RechartsChart`): 시간 모델이 있으면
 * epoch 위치 band (`positionBand`) + 축 입력 (`buildAxes.time`), 없으면 등간격 — 선 · 면 (`edge`) 은
 * 끝에서 끝까지 (`edgeBand`), 그 밖은 칸 가운데 (`bandScale`). 각자 고르면 한쪽만 달라진다.
 */
export function resolveCategoryBand(
  time: ChartTimeAxisModel | undefined,
  grid: Pick<SeriesGrid, "categories" | "positions">,
  range: readonly [number, number],
  /** ADR-217 — 산점도 linear x 축 (`model.linear`). time 이 없을 때만 읽는다. */
  linear?: TickResult,
  /** 선 · 면 (`chartEdgeToEdge`) — 시간 · linear 축이 아닐 때만 읽는다. */
  edge = false,
  /** 범주 사이 틈 (`chartBarPadding` — 막대의 reaviz `padding` · `groupPadding`). 등간격 band 만 읽는다. */
  paddingInner: number | { px: number } = 0.1,
  /** 점 분산 px (`ChartProps.jitter` — 산점도의 시간 · linear 축). */
  jitter?: number,
): {
  band: ReturnType<typeof bandScale>;
  /** 점 분산 전의 자리 — 분산이 없으면 `band` 와 같다. */
  axisBand: ReturnType<typeof bandScale>;
  timeAxis: {
    scale: ReturnType<typeof linearScale>;
    labels: ChartTimeAxisModel["labels"];
  } | null;
  linearAxis: {
    scale: ReturnType<typeof linearScale>;
    ticks: TickResult;
  } | null;
} {
  if (time && grid.positions) {
    const scale = timeScaleFor(time, range);
    const axisBand = positionBand(grid.positions, scale);
    return {
      band: jitterBand(axisBand, range, jitter),
      axisBand,
      timeAxis: { scale, labels: time.labels },
      linearAxis: null,
    };
  }
  if (linear && grid.positions) {
    const scale = linearScale(linear.domain, range);
    const axisBand = positionBand(grid.positions, scale);
    return {
      band: jitterBand(axisBand, range, jitter),
      axisBand,
      timeAxis: null,
      linearAxis: { scale, ticks: linear },
    };
  }
  const band = edge
    ? edgeBand(grid.categories.length, range)
    : bandScale(grid.categories.length, range, paddingInner);
  return {
    band,
    axisBand: band,
    timeAxis: null,
    linearAxis: null,
  };
}

/**
 * scene 의 `TextMark`(점 기준 앵커) → Skia `TextShape` 의 박스 기하.
 *
 * **두 렌더러의 텍스트 앵커 의미가 다르다.** DOM `<text textAnchor>` 는 `x` 를 **점**으로
 * 두고 그 점을 기준으로 정렬한다. Skia 쪽 converter 는 문단 박스로 옮기는데, `align:"center"`
 * 는 `[x, containerWidth - x]` 안에서 가운데 정렬이라 **결과가 항상 컨테이너 중앙** 이고 `x`
 * 는 사실상 무시된다 (`specShapeConverter` text case). 그래서 좌표를 그대로 넘기면 축 레이블이
 * 전부 상자 한가운데로 몰린다 — 2026-09-08 live 에서 실제로 그렇게 나왔고, 좌표 숫자만 비교하는
 * 단위 parity 는 두 값이 같아서 통과했다.
 *
 * 해소: 중앙 정렬은 **중심이 `px` 가 되는 박스** `[x, x + 2(px - x)]` 로 옮긴다. 좌/우 정렬은
 * converter 의 의미가 점 기준과 일치하므로 그대로 둔다. 매핑을 여기 한 곳에 두어 primitive 와
 * parity 테스트가 같은 규칙을 본다.
 */
export interface SkiaTextGeometry {
  x: number;
  align: "left" | "center" | "right";
  maxWidth?: number;
}

export function toSkiaTextGeometry(
  mark: {
    x: number;
    anchor: "start" | "middle" | "end";
    text: string;
    angle?: number;
  },
  fontSize: number,
): SkiaTextGeometry {
  // 돌린 글자 (2단계 D2b — 범주 X 축) — 오른쪽 끝이 앵커. 상자 왼쪽이 앵커인 기본 「end」 (`maxWidth` = x) 는
  //   앵커가 상자 왼쪽에 가까우면 글자를 줄바꿈한다 (돌린 첫 글자는 축 왼쪽 끝 근처) — 글자보다 넉넉한 폭을 앵커
  //   왼쪽에 둔다 (상자 밖 음수 x 도 된다 — 문단은 돌려 그린 뒤 상자 안에 든다).
  // 돌리지 않은 글자도 앵커 왼쪽이 글자보다 좁으면 같은 상자를 준다 (작은 차트의 값 눈금 — 상자보다 넓은 줄은 왼쪽
  //   끝에 붙어, 왼쪽으로 넘쳐 잘리는 DOM 과 달리 축 위에 놓인다).
  const room = approxTextWidth(mark.text, fontSize) * 2 + fontSize * 2;
  if (mark.anchor === "end" && (mark.angle || mark.x < room)) {
    const width = r2(room);
    return { x: r2(mark.x - width), align: "right", maxWidth: width };
  }
  if (mark.anchor === "start") return { x: r2(mark.x), align: "left" };
  if (mark.anchor === "end") return { x: r2(mark.x), align: "right" };
  // 한글 · CJK 는 1em 으로 잰다 — 0.55em 상자는 한글 글자를 Canvas 에서만 두 줄로 꺾는다.
  //   폭은 넉넉히 둔다 — 「Gamma」 처럼 m 이 이어지면 근사보다 넓어 꺾인다 (가운데 정렬이라 자리는 같다).
  const needed = approxTextWidth(mark.text, fontSize) * 1.4 + fontSize;
  // 왼쪽을 **먼저** 반올림하고 폭을 거기서 파생한다. 순서를 바꾸면 왕복
  //   (`skiaTextAnchorX`) 이 0.01 씩 어긋나 좌표 동일성 게이트가 흔들린다.
  // 상자 끝에서도 좁히지 않는다 — 왼쪽을 0 에 붙이며 폭을 줄이면 Canvas 만 줄바꿈한다 (DOM 은 한 줄).
  const left = r2(mark.x - needed / 2);
  return {
    x: left,
    align: "center",
    maxWidth: r2((mark.x - left) * 2),
  };
}

/** `toSkiaTextGeometry` 의 역 — 박스에서 앵커 점을 되돌린다 (parity 검증용). */
export function skiaTextAnchorX(geometry: SkiaTextGeometry): number {
  if (geometry.align === "center") {
    return r2(geometry.x + (geometry.maxWidth ?? 0) / 2);
  }
  if (geometry.align === "right" && geometry.maxWidth !== undefined)
    return r2(geometry.x + geometry.maxWidth);
  return geometry.x;
}
