/**
 * ADR-194 — 기하 SSOT 진입점.
 *
 * `computeChartScene(props, rows, size, metrics)` 은 순수 함수다. Builder(Skia) 와
 * Preview/Publish(SVG) 가 이 하나를 호출하고, 좌표를 복사만 한다 — "CSS 가 기준"
 * 도 "Skia 가 기준" 도 아니고 이 함수가 기준이다 (ssot-hierarchy §1 D3 대칭).
 */
import { chartRowKeyDiagnostics, withChartSelectKeys } from "./selection";
import { CHART_CATEGORICAL_COUNT } from "../primitives/chartPaletteMap";
import { resolveChartPalette } from "./presentation";
import {
  applyChartSelection,
  applySceneSelection,
  chartPaintSelection,
  withoutChartHighlight,
} from "./selectionPaint";
import type { ChartSceneCell } from "./selection";
import { buildSeriesDecor } from "./marks/seriesDecor";
import type { SeriesPaths } from "./marks/seriesDecor";
import { buildAxes } from "./axes";
import type { AxesInput } from "./axes";
import { parsePadding4Way } from "../primitives/cssValueParser";
import { resolveToken } from "../tokens/tokenResolver";
import type { TokenRef } from "../types/token.types";
import { buildPolarAxes } from "./polarAxes";
import { angleScale, radiusScale } from "./polar";
import { toScreen } from "./curves";
import { buildLegend } from "./legend";
import { chartHiddenEmptyScene } from "./hiddenSeries";
import type { LegendEntry } from "./legend";
import {
  CHART_BUDGET_DEFAULTS,
  markColorIndex,
  mergeBudgetMetrics,
  polarCenterY,
  polarGeometry,
} from "./budget";
import { chartPropsWantTargets } from "./brushKinds";
import type { ChartBudgetMetrics } from "./budget";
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
import { chartFamilyAvailable, getChartFamily } from "./families/registry";
import { buildAreaMarks } from "./marks/area";
import { buildBarMarks, chartBarPadding, chartBarStyle } from "./marks/bar";
import { buildWindowTrackMarks } from "./marks/windowTrack";
import {
  buildSelectionDotMarks,
  chartDotPosition,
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
import { buildSeriesExtraMarks } from "./marks/seriesExtras";
import {
  buildLineMarks,
  pointValueLabel,
  seriesAxialPoints,
} from "./marks/line";
import { withChartEffects } from "./marks/effects";
import { buildPieMarks, chartPieShape } from "./marks/pie";
import { buildRadarMarks } from "./marks/radar";
import { buildRadialMarks } from "./marks/radial";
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
  gridSeriesCount,
  referenceValues,
  referenceXAt,
  seriesCellRows,
  seriesLabel,
} from "./series";
import type { SeriesGrid } from "./series";
import { positionBand, timeScaleFor } from "./timeAxis";
import type { ChartTimeAxisModel } from "./timeAxis";
import { CHART_LAYER_OPEN_BASES, chartHasLayers } from "./layerModel";
import type {
  CartesianLayerPlan,
  ChartLayerDrawn,
  PolarLayerDraw,
} from "./layerModel";
import type { TickResult } from "./scales";
import {
  buildBandTooltip,
  buildPolarBandTooltip,
  buildRingTooltip,
  buildRadialTooltip,
  chartTooltipTargets,
} from "./tooltip";
import type { TooltipScene } from "./types";
import type { StackMode } from "./series";
import type {
  ChartDiagnostic,
  ChartLabelFormatter,
  ChartMetrics,
  ChartProps,
  ChartRow,
  ChartPaintRole,
  ChartScene,
  ChartSize,
  ChartTarget,
  ChartType,
  Mark,
  Rect,
} from "./types";
import { chartFamilyOf, isFamilyChartType } from "./types";
import { chartFrame } from "./frame";
import { withChartArcHole } from "./arcWidth";
import { resolveChartRoleDefaults, validateChartRoles } from "./roles";

/** 팔레트 소진 시 순환 기준 — rule 의 series 배열 길이가 없을 때의 기본값. */
export const CHART_DEFAULT_SERIES_COUNT = CHART_CATEGORICAL_COUNT;

export const CHART_DEFAULT_METRICS: ChartMetrics = {
  padding: 12,
  fontSize: 11,
  legendFontSize: 12,
  strokeWidth: 2,
  lineWidth: 3,
  gridDash: [2, 5],
  tickSize: 5,
  axisOpacity: 0.5,
  pointRadius: 4,
  seriesCount: CHART_DEFAULT_SERIES_COUNT,
  ...CHART_BUDGET_DEFAULTS,
};

// `resolveChartLayout` 은 `layout.ts` 로 옮겼다 (ADR-211 P1) — 기존 import 경로 유지.
export { CHART_TICK_COUNT, resolveChartLayout };
export type { ChartLayout };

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
    (props.chartType === "bar" && chartBarStyle(props).guide)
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
  const stackMode: StackMode =
    props.chartType === "radial" &&
    gridSeriesCount(grid) > 1 &&
    props.stackType !== "dodged"
      ? props.stackType
      : "none";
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
  // radar 반지름 = 넓이 비례 (reaviz `getRadialYScale`, 2026-12-01 기본값 맞추기 — 그전 선형).
  const value = radiusScale(
    ticks.domain,
    [center.inner, center.outer],
    props.chartType === "radar" ? "area" : "linear",
  );

  const marks: Mark[] = [];
  const labels: Mark[] = [];

  if (props.chartType === "radar") {
    const radar = buildRadarMarks({
      grid,
      angle,
      value,
      center,
      strokeWidth: metrics.strokeWidth,
      fillArea: props.fillArea,
      // 곡선 = Curve 「Monotone」 (radar 는 닫힌 cardinal — `radarPath`), 그 밖은 다각형.
      smooth: props.curve === "monotone",
      showValueLabels: props.showValueLabels,
      labelText,
      fontSize,
    });
    marks.push(...radar.marks);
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
        ),
      );
  }

  let radialRings: readonly RadialRing[] = [];
  if (props.chartType === "radial") {
    const radial = buildRadialMarks({
      grid,
      center,
      domain: ticks.domain,
      seriesCount: metrics.seriesCount,
      stackMode,
      startAngle: props.startAngle,
      endAngle: props.endAngle,
      showValueLabels: props.showValueLabels,
      labelText,
      showTotal: props.showTotal,
      totalCaption: props.metric ?? "",
      totalText: input.formatValue,
      fontSize,
    });
    marks.push(...radial.marks);
    labels.push(...radial.labels);
    radialRings = radial.rings;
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

  return {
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
  };

  function polarHover(): Pick<ChartScene, "tooltip" | "targets"> {
    if (!chartWantsTargets(props)) return { tooltip: null };
    const hover =
      radialRings.length > 0
        ? buildRingTooltip({
            rings: radialRings,
            seriesKeys: grid.series.map((series) =>
              seriesLabel(series, "series"),
            ),
            center,
            formatValue: input.formatValue,
          })
        : buildPolarBandTooltip({
            grid: over?.tipGrid ?? grid,
            angle,
            center,
            seriesCount: metrics.seriesCount,
            formatValue: input.formatValue,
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
  props: Pick<ChartProps, "chartType" | "lineWidth" | "dotRadius">,
): ChartMetrics {
  const num = (v: unknown, lo: number, hi: number) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.min(hi, Math.max(lo, v))
      : null;
  const line = num(props.lineWidth, 0.5, 12);
  // 산점도 점 반지름 (reaviz `ScatterPoint` `size` → `dotRadius` — beeswarm 과 같은 키, 2026-12-01).
  const dot =
    props.chartType === "scatter" ? num(props.dotRadius, 1, 20) : null;
  if (
    (line === null || line === metrics.lineWidth) &&
    (dot === null || dot === metrics.pointRadius)
  )
    return metrics;
  return {
    ...metrics,
    ...(line !== null ? { lineWidth: line } : {}),
    ...(dot !== null ? { pointRadius: dot } : {}),
  };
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
  },
): ChartScene {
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
  rows: readonly ChartRow[],
  size: ChartSize,
  inputMetrics: ChartMetrics,
  view?: {
    windowStart?: number;
    windowEnd?: number;
    selectedKeys?: readonly string[];
    hiddenSeries?: readonly string[];
    windowControl?: boolean;
  },
  cells?: ChartSceneCell[],
): ChartScene {
  const metrics = withChartPropMetrics(inputMetrics, inputProps);
  // ADR-312 Decision 8 — 값이 없는 역할은 기본 열 이름으로 읽는다 (역할 표 한 곳 — 두 consumer 공통).
  //   pie · radial 의 구멍은 호 두께 (`arcWidth`) 에서 낸다 — 같은 함수를 Recharts leg 도 지난다.
  const props = withChartArcHole(resolveChartRoleDefaults(inputProps, rows));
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
    const familyProps =
      view?.hiddenSeries !== undefined
        ? { ...props, defaultHiddenSeries: view.hiddenSeries }
        : props;
    if (family)
      return withRoleWarnings(
        family.buildScene(familyProps, rows, size, metrics),
        roleDiagnostics,
      );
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
  // ADR-328 Phase 2 — 직교 레이어: 조립은 category family chunk (로드 전이면 상자만 — family 종류와 같다).
  let layers: CartesianLayerPlan | undefined;
  if (
    chartHasLayers(props) &&
    props.chartType !== "pie" &&
    props.chartType !== "radial"
  ) {
    const plan = getChartFamily("category")?.cartesianLayers;
    if (!plan) {
      const frame = chartFrame(size, metrics);
      return chartPendingScene(frame.size, frame.outer);
    }
    layers = plan(props, rows, metrics, view?.hiddenSeries);
  }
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
      grid,
      plot: pieY === 0 ? plot : { ...plot, y: r2(plot.y + pieY) },
      seriesCount: metrics.seriesCount,
      showValueLabels: props.showValueLabels,
      labelText,
      innerRadius: props.innerRadius,
      showTotal: props.showTotal,
      // ADR-306 Phase 5 — donut 가운데 설명 (비면 값 필드 이름 — 지금까지와 같다).
      totalCaption: props.centerLabel || props.metric || "",
      centerCaption: props.centerLabel,
      totalText: formatValue,
      shape: chartPieShape(props),
      // 파이의 링 분할은 값 축이 없어 여기서 따로 판정한다 (bar/area 의 stackMode
      //   는 축 계산 뒤에 나온다 — 파이 분기는 그보다 앞이다).
      stackMode:
        grid.series.length > 1 && props.stackType !== "dodged"
          ? props.stackType
          : "none",
      fontSize,
    });
    if (pie.marks.length === 0) return emptyScene(normalizedSize, outer);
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
    return {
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
    };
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
  const { band, timeAxis, linearAxis } = resolveCategoryBand(
    model.time,
    grid,
    layers ? layers.range(model, categoryRange) : categoryRange,
    model.linear,
    // (ADR-328 §5.2 — 막대 레이어가 있으면 선 · 면 base 도 칸 배치.)
    chartEdgeToEdge(props.chartType) && !presentation.layers?.band,
    chartBarPadding(props, grid.series.length),
  );
  const value = linearScale(
    ticks.domain,
    horizontal ? [plot.x, r2(plot.x + plot.w)] : [r2(plot.y + plot.h), plot.y],
  );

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
    // reaviz `PointSeries` — 반지름 4 + 흰 0.5 고리 (2026-12-01 기본값 맞추기).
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
    ))
      pendingDots.push(withDotHalo(dot));
  };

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
      labelText,
      labelBox,
      fontSize,
      style: chartBarStyle(props),
    });
    // 값 끝 선은 막대 위 (효과는 막대에만). 배경 막대 (`bar.guides`) 는 가리킨 범주에만 보인다 (reaviz `GuideBar`
    //   `active` — 2026-12-01 기본값 맞추기) — hover 가 없는 Canvas 는 그리지 않고, DOM 은 Recharts `background` 의
    //   `isActive` 로 그 범주만 그린다.
    marks = [...withChartEffects(bar.marks, props), ...bar.ranges];
    labels = bar.labels;
    if (cell)
      for (const c of bar.cells)
        cell(`band-${c.ci}`, c.ci, c.si, { rect: c.rect });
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
    });
    marks = withChartEffects(area.marks, props);
    seriesPaths = area;
    labels = area.labels;
    if (cell)
      for (const c of area.cells)
        cell(`band-${c.ci}`, c.ci, c.si, {
          x: c.x,
          y: c.y,
          r: metrics.pointRadius,
        });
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
    });
    marks = withChartEffects(line.marks, props);
    seriesPaths = line;
    labels = line.labels;
    if (cell)
      for (let si = 0; si < grid.series.length; si++)
        for (const point of seriesAxialPoints(grid, si, band, value)) {
          const at = toScreen(props.orientation, point);
          cell(`band-${point.categoryIndex}`, point.categoryIndex, si, {
            x: at.x,
            y: at.y,
            r: metrics.pointRadius,
          });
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
    band,
    value,
    plot,
    stackMode,
    timeScale: timeAxis?.scale ?? null,
    fontSize,
    strokeWidth: metrics.lineWidth,
    paths: seriesPaths,
  });
  // 나눠 칠한 시리즈도 효과 (빗금 · 번짐) 를 싣는다 — 시리즈 path 를 대신하므로 위의 `withChartEffects` 가 닿지 않는다.
  if (decor.series)
    marks.splice(
      0,
      seriesPaths?.marks.length ?? 0,
      ...withChartEffects(decor.series, props),
    );

  // ADR-306 Phase 5 — 보강 마크 (범위 띠 · 끝 이름표 · 산점도 크기 · 이름 · 추세선 · 사분면). DOM 도 같은
  //   builder 를 부른다 (`RechartsChart`). 크기 점이 있으면 산점도 기본 점을 대신한다.
  const extras = buildSeriesExtraMarks({
    props,
    grid,
    band,
    value,
    plot,
    axisRight: axisGutters.right,
    stackMode,
    fontSize,
    seriesCount: metrics.seriesCount,
    dotRadius: metrics.pointRadius,
    referenceY: firstReferenceValue(presentation, "y"),
    ...referenceXAt(presentation, linearAxis?.scale),
  });
  if (extras.dots)
    marks =
      props.glow === true
        ? extras.dots.map((dot) => ({ ...dot, glow: true }))
        : [...extras.dots];
  if (extras.back.length > 0 || extras.front.length > 0)
    marks = [...extras.back, ...marks, ...extras.front];

  const axesInput: AxesInput = {
    categories: grid.categories,
    band,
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
    band,
    value,
    plot,
    labelBox,
    axes: axesInput,
    selected: picked,
  });
  if (layered) marks = [...marks, ...layered.marks];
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

  // ADR-217 — 산점도의 툴팁은 점 하나 (scene tooltip 은 없다) — 대상이 점이다 (ADR-327 Phase 2).
  const hoverOf = (): Pick<ChartScene, "tooltip" | "targets"> => {
    if (props.chartType === "scatter")
      return {
        tooltip: null,
        targets: scatterTargets(
          grid,
          band,
          value,
          props,
          metrics.pointRadius,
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
    return {
      tooltip: props.showTooltip ? hover : null,
      ...bandTargets(hover, grid, plot),
    };
  };

  return {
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
  };
}

/**
 * ADR-327 Phase 2 — 산점도의 대상 = 점 하나 (행 하나 — ADR-217). 판정은 DOM 의 지금 점 hover 그대로: 그린 반지름
 * + 4 px 안의 가장 가까운 점 (`reach`). 줄 = 그 시리즈 이름 · 값.
 */
function scatterTargets(
  grid: SeriesGrid,
  band: Parameters<typeof seriesAxialPoints>[2],
  value: Parameters<typeof seriesAxialPoints>[3],
  props: ChartProps,
  pointRadius: number,
  formatValue: (raw: number) => string,
  cell?: CellSink,
): ChartTarget[] {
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
        rows: grid.rowsAt?.[ci] ?? [],
        title: grid.categories[ci] ?? "",
        entries: [
          {
            label: seriesLabel(series, "series"),
            text: formatValue(point.raw),
            series: series.seriesIndex,
          },
        ],
      });
    }
  });
  return targets;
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
): {
  band: ReturnType<typeof bandScale>;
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
    return {
      band: positionBand(grid.positions, scale),
      timeAxis: { scale, labels: time.labels },
      linearAxis: null,
    };
  }
  if (linear && grid.positions) {
    const scale = linearScale(linear.domain, range);
    return {
      band: positionBand(grid.positions, scale),
      timeAxis: null,
      linearAxis: { scale, ticks: linear },
    };
  }
  return {
    band: edge
      ? edgeBand(grid.categories.length, range)
      : bandScale(grid.categories.length, range, paddingInner),
    timeAxis: null,
    linearAxis: null,
  };
}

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
  /** ADR-306 — 기하 px 한 벌 (공개 size 축 삭제 — S/M/L 별 값 없음). */
  metrics?: Readonly<{
    padding: number;
    fontSize: number | string;
    /** 범례 글자 크기 (`ChartMetrics.legendFontSize`) — 없으면 기본값. */
    legendFontSize?: number | string;
  }>;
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
    seriesCount:
      resolveChartPalette(channel, palette).length ||
      CHART_DEFAULT_METRICS.seriesCount,
    ...mergeBudgetMetrics(channel?.budget),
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
  if (mark.angle && mark.anchor === "end") {
    const width = r2(approxTextWidth(mark.text, fontSize) * 2 + fontSize * 2);
    return { x: r2(mark.x - width), align: "right", maxWidth: width };
  }
  if (mark.anchor === "start") return { x: r2(mark.x), align: "left" };
  if (mark.anchor === "end") return { x: r2(mark.x), align: "right" };
  const needed = approxTextWidth(mark.text, fontSize) + fontSize;
  // 왼쪽을 **먼저** 반올림하고 폭을 거기서 파생한다. 순서를 바꾸면 왕복
  //   (`skiaTextAnchorX`) 이 0.01 씩 어긋나 좌표 동일성 게이트가 흔들린다.
  const left = r2(Math.max(0, mark.x - needed / 2));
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
