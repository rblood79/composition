import {
  angleScale,
  buildRadarMarks,
  resolveChartRoleDefaults,
  withChartArcHole,
  buildAxes,
  applyChartSelection,
  CHART_OTHERS_COLOR_INDEX,
  dotsAt,
  buildSelectionDotMarks,
  neutralDotsFirst,
  chartPaintSelection,
  buildSeriesExtraMarks,
  bandCenter,
  buildSeriesDecor,
  primarySeries,
  chartBrushMode,
  chartRangeToolsOn,
  chartToolsOn,
  chartRowsRange,
  chartSyncGroup,
  chartSelecting,
  chartWantsTargets,
  computeChartScene,
  buildLegend,
  buildPolarAxes,
  buildPolarReferenceLineMarks,
  buildReferenceLineMarks,
  chartGlow,
  firstReferenceValue,
  referenceXAt,
  categoryColorIndex,
  chartHiddenEmptyScene,
  gridSeriesCount,
  legendColorsByCategory,
  legendItemKey,
  chartGroupFocusOn,
  chartHint,
  markColorIndex,
  CHART_TOOLTIP_PLACEMENT_TYPES,
  chartBandTargetIndex,
  chartPillCenter,
  chartSpotlightClip,
  chartAxisBadgeOf,
  chartJitter,
  plotLine,
  CHART_EMPHASIS,
  chartHoverGuide,
  chartHoverPointOf,
  chartSpotlightOn,
  chartTooltipOnTop,
  centerLabels,
  buildPieMarks,
  withChartPropMetrics,
  barRangeLine,
  chartBarBase,
  barRectPath,
  type BarCorners,
  CHART_GUIDE_BAR_OPACITY,
  chartBarPadding,
  chartBarSlots,
  chartBarOptions,
  chartBarStyle,
  chartStackExtent,
  stackBands,
  stackSegmentCorners,
  stackSegmentBox,
  barFillGradient,
  chartDotPosition,
  chartDotRing,
  type ChartDotRing,
  chartTotalCaption,
  radialCap,
  radialCenterY,
  radialValueLabel,
  chartEdgeFade,
  chartPieShape,
  radarFillGradient,
  radarPath,
  withRadarDotRing,
  radialGoals,
  radialGoalScale,
  radialRingThickness,
  pieOuterRadius,
  pieSpanPlot,
  pieCenterTextY,
  pieSliceOuter,
  roundedSlicePath,
  paddedSlicePath,
  barValueLabel,
  buildAreaMarks,
  pointValueLabel,
  resolveAreaStack,
  type AreaOutline,
  type ChartRangeLinePosition,
  type StackMode,
  CHART_INVALID_SETTINGS_TEXT,
  CHART_NO_DATA_TEXT,
  chartEdgeToEdge,
  chartValueLabelBox,
  clampWindowRange,
  dotRadius,
  CHART_DOT_HALO,
  chartPaintVar,
  chartFamilyNeeded,
  linearScale,
  polarCenterY,
  polarGeometry,
  radialHalfLabels,
  r2,
  radiusScale,
  polarLabelAnchor,
  resolveCategoryBand,
  resolveChartAnimation,
  resolveChartData,
  seriesAxialPoints,
  seriesLabel,
  stackRangeEdges,
  toScreen,
  type AxisScene,
  type ChartMetrics,
  type ChartOrientation,
  type ChartProps,
  type ChartRow,
  type ChartSize,
  type Mark,
  type PathMark,
  type TextMark,
  withChartEffects,
} from "@composition/rendering";
import {
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  DefaultZIndexes,
  ZIndexLayer,
  Area,
  AreaChart,
  AreaRevealShape,
  type AreaRevealShapeProps,
  Bar,
  BarChart,
  Cell,
  Customized,
  Dot,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  Rectangle,
  ScatterChart,
  Sector,
  XAxis,
  YAxis,
  type LabelProps,
  type SectorProps,
} from "recharts";
import {
  legacyLinear,
  legacyMonotoneHorizontal,
  legacyMonotoneVertical,
  legacyStepHorizontal,
  legacyStepVertical,
} from "./legacyMonotone";
import { FamilySceneHost } from "./FamilySceneHost";
import { ChartLegendToggles, type ChartLegendToggle } from "./legendToggles";
import {
  chartPartPoint,
  useChartInCell,
  useChartTargets,
  type ChartTargetSelection,
} from "./chartTargets";
import { rememberChartTargets } from "./drawnTargets";
import {
  AreaGradient,
  ChartActivePoints,
  chartActivePointLook,
  ChartLegendEcho,
  ChartHintContext,
  ChartHintLine,
  ChartFadeDefs,
  ChartGlowContext,
  ChartGlowDefs,
  ChartLegendFocusStyle,
  ChartStripesDefs,
  chartKeyClass,
  keyedNode,
  GradientRect,
  legendFocusKeys,
  markColorKey,
  renderLegendItem,
  renderChartScene,
  renderMark,
  ChartStateText,
  renderText,
  seriesVar,
} from "./svgDecorations";
import {
  chartRadarGuide,
  chartBarMark,
  ChartActiveArcs,
  ChartActiveBars,
  ChartActiveCategory,
  chartActiveSector,
  chartPointBlurId,
  chartGuideDash,
  useChartBrush,
  useChartZoom,
  chartRangeIndexes,
  chartScenePoint,
  zoomCategoryRows,
  type BrushRange,
  type ChartReports,
} from "./chartInteraction";
import {
  ChartSpotlightGuide,
  ChartSpotlightLines,
  ChartSpotlightPill,
  ChartSpotlightRules,
  ChartPointBlurFilter,
  ChartShapeFocus,
  RingFocus,
  useChartHoverParts,
} from "./chartHoverLazy";
import { ChartHoverTooltip, ChartPinButton } from "./chartDetailLazy";
import {
  ChartBand,
  ChartLinked,
  ChartRangeControls,
  CHART_EXPORT_KIT,
} from "./chartRangeLazy";
import type { ChartSourceView } from "./source/chartSource";
import type { ChartSyncScope } from "./chartSync";
import { chartWindowResetKey, useChartWindow } from "./chartWindow";
import type { RenderChartWindowTrack } from "./windowTrack";

/**
 * 면의 shape — Recharts 기본 shape (`AreaRevealShape`) 에서 아래 경계 곡선만 뺀다. 기본 shape 는 누적
 * (range) 면에 위 · 아래 두 곡선을 긋는데, scene 은 위 경계에만 긋는다 (`PathMark.strokeD`). `isRange`
 * 는 그 아래 곡선을 켜는 값일 뿐이라 (면 path 는 `baseLine` 배열로 그린다) 끄고 넘긴다 — 진입 animation
 * 은 기본 shape 그대로다.
 */
function AreaTopLineShape(props: AreaRevealShapeProps) {
  return <AreaRevealShape {...props} isRange={false} />;
}

/**
 * 부호가 바뀌는 누적 면 — scene 은 0 을 지나는 자리에 점을 끼우고 부호별로 쌓는다 (`stackedAreaRuns`).
 * Recharts 는 범주 점만 이어 그 구간에서 다른 시리즈 띠와 겹치므로, 그럴 때 (`AreaOutline`) 만 scene 의
 * 윤곽을 면 shape 의 `points` · `baseLine` 으로 넘긴다 (같은 index 끼리 짝, null 이면 끊긴다 — 같은 곡선
 * factory 라 같은 path). 점 · 값 글자 · 툴팁은 Recharts 의 범주 점 그대로다. 데이터가 바뀔 때의 점 보간
 * animation 은 이 경우에만 없다 (진입 animation 은 clip 이라 그대로).
 */
function outlineAreaShape(outline: AreaOutline) {
  const points = outline.upper.map((p) => p ?? { x: null, y: null });
  const baseLine = outline.lower.map((p) => p ?? { x: null, y: null });
  return function OutlineAreaShape(props: AreaRevealShapeProps) {
    return (
      <AreaRevealShape
        {...props}
        points={points as AreaRevealShapeProps["points"]}
        baseLine={baseLine as AreaRevealShapeProps["baseLine"]}
        // 촘촘한 표본 (monotone 부호 바뀜) 은 꺾은선으로 잇는다 — scene 과 같은 path.
        {...(outline.linear ? { type: "linear" as const } : {})}
        isRange={false}
      />
    );
  };
}

/**
 * 막대 하나 = `<path>` 하나 (ADR-210 P4). Recharts 기본 `Rectangle` 은 막대마다 ref 5개 · state ·
 * mount effect 의 `getTotalLength()` (강제 layout) · animationId 를 든다 — W800 에서 800번이라
 * static p95 가 100ms 를 넘겼다. 기하는 `getRectanglePath` 의 radius 0 분기와 같다.
 */
interface BarShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  radius?: number | readonly number[];
  fill?: string;
  fillOpacity?: number | string;
  stroke?: string;
  strokeWidth?: number | string;
  /** Cell 의 class — 범주색 막대의 범례 hover 흐리기 표시 (`chartKeyClass`). */
  className?: string;
  /** Recharts 가 넘기는 그 막대의 data 행 — `categoryIndex` 가 hover 밝히기의 자리다. */
  payload?: { categoryIndex?: unknown };
}

/**
 * 배경 막대 (reaviz `GuideBar`, 2026-12-01) — Recharts `Bar` `background` 가 막대 자리의 그림 영역 전체 상자를 준다.
 * scene `buildBarMarks` 의 `guides` 와 같은 칠 (격자 색 `CHART_GUIDE_BAR_OPACITY`) · 같은 모서리 path. 가리킨 범주만
 * (reaviz `GuideBar` `active` — Recharts 가 그 상자에 `isActive` 를 준다).
 */
function GuideBarShape(props: {
  radius: BarCorners;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  index?: number;
}) {
  // ADR-327 Phase 2 — 가리킨 범주는 공용 대상 hook 이 정한다 (`ChartActiveCategory` — Recharts `isActive` 는 그 툴팁의 것).
  const active = useContext(ChartActiveCategory);
  const { x, y, width, height } = props;
  if (
    active === null ||
    props.index !== active ||
    typeof x !== "number" ||
    typeof y !== "number" ||
    typeof width !== "number" ||
    typeof height !== "number"
  )
    return <g />;
  return (
    <path
      className="recharts-bar-background-rectangle"
      d={barRectPath(r2(x), r2(y), r2(width), r2(height), props.radius)}
      fill="var(--chart-grid, currentColor)"
      fillOpacity={CHART_GUIDE_BAR_OPACITY}
    />
  );
}

interface PieSliceShapeProps {
  cx?: number;
  cy?: number;
  startAngle?: number;
  endAngle?: number;
  fill?: string;
  fillOpacity?: number | string;
  className?: string;
  payload?: { magnitude?: unknown };
}

/**
 * pie 조각 shape (reaviz `cornerRadius` · `explode`, 2026-12-01) — Recharts 가 낸 조각 각도 (3 시 = 0°, 반시계) 를
 * 우리 규약 (12 시 = 0°, 시계) 으로 바꿔 scene `buildPieMarks` 와 같은 `roundedSlicePath` 로 그린다. 반지름은 링의
 * 바깥 · 안쪽 (explode 면 값 비례 — `pieSliceOuter`).
 */
function pieSliceShape(
  outer: number,
  inner: number,
  maxMagnitude: number,
  shape: {
    cornerRadius: number;
    explode: boolean;
    padAngle: number;
    padRadius: number;
  },
  /** 틈 반지름 식 (조각 둘 이상 · `padRadius` > 0) — 각도는 틈 없이 받고 변을 path 가 민다 (scene 과 같은 함수). */
  radial: boolean,
) {
  return function PieSliceShape(props: PieSliceShapeProps) {
    const { cx, cy, startAngle, endAngle } = props;
    if (
      typeof cx !== "number" ||
      typeof cy !== "number" ||
      typeof startAngle !== "number" ||
      typeof endAngle !== "number"
    )
      return null;
    const magnitude =
      typeof props.payload?.magnitude === "number"
        ? props.payload.magnitude
        : 0;
    const ro = pieSliceOuter(
      outer,
      inner,
      magnitude,
      maxMagnitude,
      shape.explode,
    );
    const d = radial
      ? paddedSlicePath(
          cx,
          cy,
          ro,
          inner,
          90 - startAngle,
          startAngle - endAngle,
          shape.padAngle,
          shape.padRadius,
          shape.cornerRadius,
        )
      : roundedSlicePath(
          cx,
          cy,
          ro,
          inner,
          90 - startAngle,
          startAngle - endAngle,
          shape.cornerRadius,
        );
    if (!d) return null;
    return (
      <path
        className={
          props.className
            ? `recharts-sector ${props.className}`
            : "recharts-sector"
        }
        d={d}
        fill={props.fill}
        fillOpacity={props.fillOpacity}
        fillRule={inner > 0 ? "evenodd" : undefined}
        stroke="none"
      />
    );
  };
}

/** 선 · 면 점 고리 — scene `withDotHalo` 와 같은 값 (reaviz `PointSeries`, 2026-12-01). */
const DOT_HALO_ATTRS = {
  stroke: chartPaintVar("halo"),
  strokeWidth: CHART_DOT_HALO.width,
  strokeOpacity: CHART_DOT_HALO.opacity,
} as const;

/** radar 꼭짓점 점의 테두리 — scene `withRadarDotRing` 과 같은 값. */
const RADAR_RING = withRadarDotRing({} as PathMark);
const RADAR_DOT_ATTRS = {
  stroke: chartPaintVar("surface"),
  strokeWidth: RADAR_RING.strokeWidth,
  // (Recharts 가 점에 선 모양 규칙을 물려주지 않게 style 로도 적는다.)
  style: { stroke: chartPaintVar("surface") },
  fillOpacity: RADAR_RING.fillOpacity,
} as const;

/** 점 자리 first · last 의 점 class — 같은 점 층 (`recharts-line-dots` · `recharts-area-dots`) 의 다른 점을 숨긴다. */
const CHART_DOT_ONLY_CLASS = {
  first: "chart-dot-only-first",
  last: "chart-dot-only-last",
  ends: "chart-dot-only-ends",
} as const;

/**
 * 점 층에는 값 있는 점만 요소가 된다 (Recharts `Dot` 은 좌표가 없으면 그리지 않는다) — 첫 · 끝 요소 = scene `dotsAt`
 * 의 첫 · 끝 점.
 */
function ChartDotPositionStyle() {
  return (
    <style>{`.${CHART_DOT_ONLY_CLASS.first}:not(:first-child),.${CHART_DOT_ONLY_CLASS.last}:not(:last-child),.${CHART_DOT_ONLY_CLASS.ends}:not(:first-child):not(:last-child){display:none}`}</style>
  );
}

/**
 * 막대 shape — 상자 path 하나를 scene `bar.ts` 와 같은 gradient (`barFillGradient` — 바닥선 쪽 0.3 → 80 %
 * 지점 1, 2026-11-29) 로 채운다. 바닥선 (값 0 의 화면 좌표) 과 방향은 차트마다 달라 shape 를 만들어 쓴다.
 */
function plainBarShape(
  orientation: ChartOrientation,
  zero: number,
  /**
   * 막대 효과 (2026-11-30) — 빗금 mask id (`ChartStripesDefs`) · 번짐. scene `withChartEffects` 와 같은 prop.
   * `scope` = 이 차트의 고유 id (hover 밝히기 표시 — `chartBarMark`).
   */
  fx: {
    stripesMask?: string;
    glow?: boolean;
    scope?: string;
    /** 모서리 (`barRadius` · 네 방향) · 값 끝 선 (`rangeLines` — 없으면 안 그림). scene `chartBarStyle` 과 같은 값. */
    radius?: BarCorners;
    rangeLine?: { width: number; position: ChartRangeLinePosition };
    /** 누적 칸 gradient (`barFillGradient`) — scene 과 같은 쌓기 모드. */
    stackMode?: StackMode;
    /** 균일 채움 (`ChartBarStyle.uniformFill` — `shapeGradient: false`). scene 과 같은 값. */
    uniformFill?: boolean;
    /**
     * 쌓은 묶음의 값 축 화면 범위 (범주 index → `chartStackExtent`) — 칸의 모서리는 묶음의 바깥 끝에 닿은 변만
     * 둥글다 (scene `stackSegmentCorners` 와 같은 판정). 쌓지 않는 막대는 주지 않는다.
     */
    stackExtent?: (
      categoryIndex: number,
    ) => { lo: number; hi: number } | undefined;
  } = {},
) {
  return function PlainBarShape(props: BarShapeProps) {
    const { x, y, width, height, radius, fill, stroke, strokeWidth } = props;
    // 모서리 radius 채널이 열리면 (catalog 미도입) 기하는 Recharts 기본에 맡긴다 — 여기서 조용히
    //   버리면 DOM leg 만 각진 막대가 돼 Skia 와 갈린다.
    if (
      radius &&
      (typeof radius === "number" ? radius > 0 : radius.some((r) => r > 0))
    )
      return <Rectangle {...(props as object)} />;
    if (
      typeof x !== "number" ||
      typeof y !== "number" ||
      typeof width !== "number" ||
      typeof height !== "number" ||
      !Number.isFinite(x + y + width + height) ||
      width === 0 ||
      height === 0 ||
      !fill ||
      fill === "none"
    )
      return null;
    // Recharts 는 음수 막대를 음수 높이로 준다 — gradient 상자는 scene 처럼 양수 폭 · 높이.
    const box = {
      x: Math.min(x, x + width),
      y: Math.min(y, y + height),
      w: Math.abs(width),
      h: Math.abs(height),
    };
    const categoryIndex = props.payload?.categoryIndex;
    const extent =
      fx.stackExtent && typeof categoryIndex === "number"
        ? fx.stackExtent(categoryIndex)
        : undefined;
    const corners =
      fx.radius !== undefined
        ? stackSegmentCorners(fx.radius, box, extent, orientation)
        : fx.radius;
    // 누적 칸 사이 틈 — scene 과 같은 상자.
    const drawn = stackSegmentBox(box, extent, orientation, zero);
    const rect = (
      <GradientRect
        radius={corners}
        className={
          props.className
            ? `recharts-rectangle ${props.className}`
            : "recharts-rectangle"
        }
        x={extent ? drawn.x : x}
        y={extent ? drawn.y : y}
        width={extent ? drawn.w : width}
        height={extent ? drawn.h : height}
        fill={fill}
        gradient={barFillGradient(
          drawn,
          orientation,
          zero,
          fx.stackMode ?? "none",
          fx.uniformFill === true,
        )}
        stroke={stroke}
        strokeWidth={strokeWidth}
        stripesMask={fx.stripesMask}
        glow={fx.glow}
        {...(fx.scope !== undefined &&
        typeof props.payload?.categoryIndex === "number"
          ? { barMark: chartBarMark(fx.scope, props.payload.categoryIndex) }
          : {})}
      />
    );
    if (!fx.rangeLine) return rect;
    // 값 끝 선 (reaviz `RangeLines`) — scene `buildBarMarks` 의 `ranges` 와 같은 path · 두께.
    const line = barRangeLine(
      drawn,
      orientation,
      zero,
      fx.rangeLine.width,
      fx.rangeLine.position,
      corners,
    );
    // (둥근 모서리가 변을 다 차지하면 곧은 부분이 없다 — scene 도 긋지 않는다.)
    if (line.d === "") return rect;
    return (
      <>
        {rect}
        <path d={line.d} fill="none" stroke={fill} strokeWidth={line.width} />
      </>
    );
  };
}

/** 원형 바깥 이름표가 나타나는 시간 — 조각 진입 animation 이 끝난 뒤 (reaviz `PieArcLabel` 의 opacity 진입). */
const PIE_LABEL_FADE_MS = 200;

/**
 * 원형 바깥 이름표 (선 + 글자 — scene 과 같은 `pieOutsideLabels`). 진입 animation 이 켜졌으면 조각이 다 그려진
 * 뒤 (`delay`) 한 번 나타난다 — Recharts 의 값 라벨이 animation 끝에 나타나는 것과 같은 순서. 같은 차트가 다시
 * 그려질 때는 되풀이하지 않는다 (요소로 넘겨 Customized 가 같은 컴포넌트로 다시 그린다).
 */
function PieOutsideLabels({
  leaders,
  labels,
  fadeDelay,
  keyed,
}: {
  leaders: readonly PathMark[];
  labels: readonly TextMark[];
  /** 범례 흐리기 대상 — 선 · 글자를 조각 색 번호 (`colorKey`) 로 감싼다. */
  keyed: boolean;
  /** 진입 animation 이 켜졌을 때 나타나기까지 ms (`animationBegin + animationDuration`) — 꺼졌으면 null */
  fadeDelay: number | null;
}) {
  const ref = useRef<SVGGElement | null>(null);
  const shown = useRef(false);
  useEffect(() => {
    const node = ref.current;
    if (fadeDelay === null || shown.current) return;
    shown.current = true;
    if (!node || typeof node.animate !== "function") return;
    node.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: PIE_LABEL_FADE_MS,
      delay: fadeDelay,
      fill: "backwards",
    });
  });
  return (
    <g ref={ref} data-chart-pie-labels="">
      {leaders.map((mark, i) =>
        keyed
          ? keyedNode(
              mark.colorKey,
              renderMark(mark, `pie-leader-${i}`),
              `pie-leader-${i}`,
            )
          : renderMark(mark, `pie-leader-${i}`),
      )}
      {labels.map((mark, i) =>
        keyed
          ? keyedNode(
              mark.colorKey,
              renderText(mark, `pie-label-${i}`),
              `pie-label-${i}`,
            )
          : renderText(mark, `pie-label-${i}`),
      )}
    </g>
  );
}

/** 점 + 바깥 고리를 원 하나로 칠하는 gradient — scene `buildDotMarks(…, ring)` 과 같은 자리 (경계는 끊어 칠한다). */
function DotRingGradient({
  id,
  color,
  radius,
  ring,
}: {
  id: string;
  color: string;
  radius: number;
  ring: ChartDotRing;
}) {
  const end = ring.radius + ring.width / 2;
  const at = (r: number) => r / end;
  const edge = ring.radius - ring.width / 2;
  return (
    <radialGradient id={id}>
      {(
        [
          [0, 1],
          [at(radius), 1],
          [at(radius), 0],
          [at(edge), 0],
          [at(edge), 1],
          [1, 1],
        ] as const
      ).map(([offset, opacity], i) => (
        <stop
          key={i}
          offset={offset}
          style={{ stopColor: color }}
          stopOpacity={opacity}
        />
      ))}
    </radialGradient>
  );
}

function NonEmptyRadialSector(props: SectorProps) {
  if (Math.abs(Number(props.endAngle) - Number(props.startAngle)) < 0.000001)
    return null;
  return <Sector {...props} />;
}

/** radial 의 바탕 고리. */
const ringTrack = ({
  index,
  className,
  ...props
}: SectorProps & { index?: number }) => (
  <Sector
    {...props}
    className={`${className} chart-ring-track chart-ring-${index}`}
    fill="var(--chart-grid, currentColor)"
    fillOpacity={0.35}
  />
);

const motionQuery = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (onChange: () => void) => {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const readMotion = () => window.matchMedia(motionQuery).matches;

/** 마크는 native Recharts가 계산한다. 공통 rows/domain/layout/장식 계약만 재사용한다. */
/**
 * ADR-306 — 분기 하나: family 종류는 scene host (`FamilySceneHost`), 기존 7 종은 아래 그대로.
 * 두 경로의 hook 이 섞이지 않게 컴포넌트를 나눈다 (`Chart.tsx` 가 family 마다 key 를 준다).
 */
export function RechartsChart(
  given: Parameters<typeof SeriesRechartsChart>[0] & { familyEpoch?: number },
) {
  // ADR-352 Phase 2 — 안내문 줄 (`hintText`): 그림은 남은 높이에 그리고, 글자는 Canvas 와 같은 mark 다.
  const { props: asked, size: whole, metrics: measured } = given;
  const hint = useMemo(
    () => chartHint(asked, whole, measured),
    [asked, whole, measured],
  );
  const input = hint ? { ...given, size: hint.size } : given;
  const reducedMotion = useSyncExternalStore(
    subscribeMotion,
    readMotion,
    () => true,
  );
  // 번짐 한 벌 (5단계 D5b) — 두 경로의 `ChartGlowDefs` 가 읽는다 (Skia `chartScene` 과 같은 `chartGlow`).
  const { glowBlur, glowX, glowY, glowOpacity } = input.props;
  const glow = useMemo(
    () => chartGlow({ glowBlur, glowX, glowY, glowOpacity }),
    [glowBlur, glowX, glowY, glowOpacity],
  );
  const chart = (
    <ChartGlowContext.Provider value={glow}>
      {/* ADR-328 Phase 3 — 레이어가 있는 직교 Chart 도 scene host 가 그린다 (Canvas 와 같은 scene). */}
      {chartFamilyNeeded(input.props) !== null || input.source?.large ? (
        <FamilySceneHost
          renderWindowTrack={input.renderWindowTrack}
          props={input.props}
          rows={input.rows}
          size={input.size}
          metrics={input.metrics}
          label={input.label}
          familyEpoch={input.familyEpoch ?? 0}
          reducedMotion={reducedMotion}
          {...(input.selectedKeys ? { selectedKeys: input.selectedKeys } : {})}
          {...(input.hiddenSeries ? { hiddenSeries: input.hiddenSeries } : {})}
          {...(input.selection ? { selection: input.selection } : {})}
          {...(input.legendToggle ? { legendToggle: input.legendToggle } : {})}
          {...(input.syncScope ? { syncScope: input.syncScope } : {})}
          {...(input.reports ? { reports: input.reports } : {})}
          {...(input.source ? { source: input.source } : {})}
        />
      ) : (
        <SeriesRechartsChart {...input} />
      )}
    </ChartGlowContext.Provider>
  );
  return hint ? (
    <div
      data-chart-hinted=""
      // (글자 크기는 두 글자 — 쉬는 글자 · 가리킨 값 — 가 여기서 물려받는다.)
      style={{
        position: "relative",
        height: whole.height,
        fontSize: measured.fontSize,
      }}
    >
      <style>{`[data-chart-hinted]:has([data-chart-hint="active"])>[data-chart-hint="idle"]{visibility:hidden}`}</style>
      <ChartHintContext.Provider value={hint}>
        {chart}
      </ChartHintContext.Provider>
      <ChartHintLine state="idle" mark={hint.mark} size={whole} />
    </div>
  ) : (
    chart
  );
}

/** 가운데 글자 (합계 · 설명) — 활성 값을 켠 차트 (`centerValue`) 는 가리키는 동안 숨는다 (그 자리에 상세 chunk 의 값이 선다). */
function CenterTotal({
  live,
  children,
}: {
  live: boolean;
  children: ReactNode;
}) {
  const active = useContext(ChartActiveCategory);
  return live && active !== null ? null : <g>{children}</g>;
}

function SeriesRechartsChart({
  props: inputProps,
  rows,
  size,
  metrics: inputMetrics,
  label,
  renderWindowTrack,
  selectedKeys,
  hiddenSeries,
  selection,
  legendToggle,
  syncScope,
  reports,
  source,
}: {
  props: ChartProps;
  rows: readonly ChartRow[];
  size: ChartSize;
  metrics: ChartMetrics;
  label: string;
  /**
   * ADR-327 Phase 2 — 지금 고른 표식 key (실행 값 — `props` 밖이라 바뀌어도 모델 · Recharts 데이터를 다시 풀지 않는다,
   * HC3). 선택 밖 칸은 neutral.
   */
  selectedKeys?: readonly string[];
  /**
   * ADR-327 Phase 2-d — 지금 숨긴 범례 항목 (실행 값). 숨긴 것은 격자에서 빠져 모델 (축 · 비율) 부터 다시 푼다. 없으면
   * `props.defaultHiddenSeries`.
   */
  hiddenSeries?: readonly string[];
  /**
   * ADR-327 Phase 3 — 선택 · 실행을 켠 Chart 의 상태와 알림 (`Chart.tsx` 가 가진다). 있으면 그림 영역이 listbox 이고
   * 누르기 · Space · Enter · Esc 가 선택 · 실행이 된다 (사용자 결정 4). 없으면 지금 그대로 (HC1).
   */
  selection?: ChartTargetSelection;
  /** ADR-327 Phase 4 — 범례 토글 (`legendToggle` 을 켠 Chart — 숨긴 항목과 바꾸는 함수). 없으면 범례는 그림뿐 (HC1). */
  legendToggle?: ChartLegendToggle;
  /**
   * ADR-211 창 트랙 — `Chart.tsx` 가 shared Slider 를 initial 번들에서 넘긴다 (`windowTrack.tsx`).
   * 필수: 이 청크가 Slider 를 직접 import 하면 청크 분리 (P4 번들 +2.5 KiB) 가 되돌아온다.
   */
  renderWindowTrack: RenderChartWindowTrack;
  /** ADR-352 Phase 3 — 동기화 묶음의 범위 · 원천 (`Chart` 의 `syncScope`). */
  syncScope?: ChartSyncScope;
  /** ADR-352 Phase 3 — 이름 붙인 상태가 읽는 가리킨 값 · 구간. */
  reports?: ChartReports;
  /** ADR-352 Phase 4 — 앞에서 고른 판본의 행이다 (실시간). */
  source?: ChartSourceView;
}) {
  // postMessage가 같은 배열 내용을 재전송해도 Recharts의 animation identity를 유지한다.
  const given = source?.rowsKey;
  const rowsKey = useMemo(() => given ?? JSON.stringify(rows), [given, rows]);
  // ADR-312 Decision 8 — 값이 없는 역할은 기본 열 이름 (scene · 모델과 같은 함수 — 이 leg 가 props 를 직접 읽는
  //   자리도 같은 값을 본다). 행은 내용 (`rowsKey`) 으로 본다 — 같은 내용의 새 배열에 새 props 를 내면 모델 ·
  //   animation 이 다시 돈다 (채울 역할이 있을 때만 드러난다 — 원본 template 이 역할 값을 들지 않는다).
  const props = useMemo(
    //   pie · radial 의 구멍 (`innerRadius`) 은 호 두께 (`arcWidth`) 에서 낸다 — scene 과 같은 함수.
    () => withChartArcHole(resolveChartRoleDefaults(inputProps, rows)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inputProps, rowsKey],
  );
  // 선 두께 (`lineWidth` — reaviz `Line` `strokeWidth`) 는 scene 과 같은 함수로 metrics 에 싣는다.
  const metrics = useMemo(
    () => withChartPropMetrics(inputMetrics, inputProps),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      inputMetrics,
      inputProps.chartType,
      inputProps.lineWidth,
      inputProps.dotRadius,
      chartToolsOn(inputProps),
    ],
  );
  const reducedMotion = useSyncExternalStore(
    subscribeMotion,
    readMotion,
    () => true,
  );
  // ADR-210 — 배열 props 는 직렬화 키로 (Chart.tsx 가 이미 안정화하지만 이 경계도 같은 규칙).
  const valueFieldsKey = JSON.stringify(props.valueFields ?? null);
  const seriesConfigKey = JSON.stringify(props.seriesConfig ?? null);
  // ADR-211 — 창 시작 `start` 는 **저장하지 않는 뷰 상태** (canonical write 0, breakdown §2.5).
  //   데이터 identity · 차트 종류 · dataMode · overflow 가 바뀌면 0 으로 reset — 결정적 문자열 키로
  //   판정한다 (memo 참조 동일성은 성능 힌트지 의미 보증이 아니다). `size` 만 바뀌면 모델의 clamp
  //   (`clampWindowStart`) 가 자리를 맞춘다.
  const resetKey = chartWindowResetKey(props, source?.viewKey ?? rowsKey);
  //   ADR-216: `[start, end]` — end 는 뷰 상태 (미지정 = start + fitEff, 211 과 같은 창); 최소 창·
  //   resize 는 모델의 `clampWindowRange` 가 맞춘다. (ADR-328 Phase 3 — scene host 와 같은 hook.)
  const { windowStart, windowEnd, setWindow } = useChartWindow(
    resetKey,
    source?.window,
  );
  // ADR-306 Phase 6 — 범위 선택 확대: 고른 범주의 행만 남긴다 (뷰 상태 — 저장하지 않고, 데이터 · 종류가
  //   바뀌면 `resetKey` 로 풀린다).
  const zoom = useChartZoom(rows, rowsKey, resetKey, props);
  const [surfaceEl, setSurfaceEl] = useState<HTMLElement | null>(null);
  useChartInCell(surfaceEl);
  const { viewRows, zoomKey } = zoom;
  // ADR-211 — Canvas 와 같은 `resolveChartModel` 경로: 행 상한 `R` · 슬롯 예산 `fit` · 창을
  //   같은 입력 (`size` · metrics) 으로 푼다. 창 `start` 만 두 leg 가 갈린다 (Canvas 0).
  //   `props` 는 Chart.tsx 가 memo 로 안정화한 객체라 값이 같으면 identity 도 같다.
  // ADR-327 Phase 2-d — 숨긴 항목은 모델 입력 (선택과 달리 축 · 비율을 다시 푼다). 내용으로 안정화한다.
  const hiddenKey = JSON.stringify(hiddenSeries ?? null);
  const model = useMemo(
    () =>
      resolveChartData(viewRows, props, metrics.seriesCount, {
        size,
        metrics,
        windowStart,
        windowEnd,
        ...(hiddenSeries ? { hiddenSeries } : {}),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      rowsKey,
      zoomKey,
      props,
      valueFieldsKey,
      seriesConfigKey,
      size,
      metrics,
      windowStart,
      windowEnd,
      hiddenKey,
    ],
  );
  const { grid, keys, bands, ticks, stackMode, presentation } = model;
  // ADR-327 Phase 2 — 선택 밖 칸은 neutral: scene 과 같은 격자 변환 (`applyChartSelection` — 같은 행 key · 같은 칸 행).
  //   모델 · `data` 는 선택을 읽지 않는다 (HC3 — 선택이 바뀌면 색 자리만). 범례 흐리기 class 는 `grid` 그대로.
  const selectedKey = JSON.stringify(selectedKeys ?? null);
  const painted = useMemo(
    () =>
      applyChartSelection(
        grid,
        viewRows === rows || !props.dataKeys
          ? props
          : {
              ...props,
              dataKeys: viewRows.map(
                (_, i) => props.dataKeys![zoom.rowIndexOf(i)]!,
              ),
            },
        viewRows,
        chartPaintSelection(props, selectedKeys),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [grid, props, rowsKey, zoomKey, selectedKey],
  );
  // ADR-210/211 — layout 은 모델이 input 격자로 이미 풀었다 (Canvas 와 같은 입력). 다시 풀면
  //   visible 격자의 가장 긴 라벨로 축 여백이 달라져 두 leg 의 `plot` 이 갈린다.
  const layout = model.layout;
  const {
    plot,
    fontSize,
    horizontal,
    legendBox,
    legendEntries,
    labelText,
    tickText,
    formatValue,
  } = layout;
  // 값이 같으면 같은 객체다 — 아래 차트 트리 memo 의 의존 값이다. 렌더마다 새 객체면 가리킨 대상이 바뀔 때마다 (host 가
  //   다시 그려질 때마다) Recharts 트리를 새로 만들고, Recharts Pie 는 props 가 바뀌면 조각 묶음을 다시 만들어
  //   (`AnimatedItems` 의 key) 눌러서 초점을 받은 조각이 사라지고 (초점이 body 로 빠져 방향키 · Escape 가 닿지 않는다)
  //   가리킴 강조의 전환도 끊긴다.
  const {
    isAnimationActive,
    animationBegin,
    animationDuration,
    animationEasing,
  } = resolveChartAnimation(props);
  const still = source?.still === true;
  const animation = useMemo(
    () => ({
      isAnimationActive: isAnimationActive && !reducedMotion && !still,
      animationBegin,
      animationDuration,
      animationEasing,
    }),
    [
      isAnimationActive,
      animationBegin,
      animationDuration,
      animationEasing,
      reducedMotion,
      still,
    ],
  );
  // ADR-217 — 기준선 마크 (scene 과 같은 `buildReferenceLineMarks` · 같은 값 스케일). `back` 은
  //   backdrop Customized 에, `front` 는 Recharts svg 위 overlay svg 에 — pinned 3.10.1 은 Customized
  //   를 자식 순서와 무관하게 그래픽 항목보다 먼저 렌더한다 (P0 spike).
  const reference = useMemo(() => {
    if (presentation.referenceLines.length === 0) return null;
    // radar · radial — 원 · 방사선 (scene `computePolarScene` 과 같은 중심 · 반지름 · 값 범위, 7차 2번).
    if (props.chartType === "radar" || props.chartType === "radial") {
      const radius = polarGeometry(props.chartType, plot, fontSize, props);
      if (radius.outer <= 0) return null;
      return buildPolarReferenceLineMarks({
        chartType: props.chartType,
        lines: presentation.referenceLines,
        center: {
          x: r2(plot.x + plot.w / 2),
          y: r2(
            polarCenterY(
              props.chartType,
              plot,
              fontSize,
              props,
              legendBox !== null,
            ),
          ),
          outer: r2(radius.outer),
          inner: r2(radius.inner),
        },
        domain: ticks.domain,
        startAngle: props.startAngle,
        endAngle: props.endAngle,
        fontSize,
      });
    }
    if (!["bar", "line", "area", "scatter"].includes(props.chartType))
      return null;
    const value = linearScale(
      ticks.domain,
      horizontal ? [plot.x, plot.x + plot.w] : [plot.y + plot.h, plot.y],
    );
    // scatter 의 x 선 (5단계 D5a) — scene 과 같은 숫자 x 축 스케일 (`resolveCategoryBand` 의 linear).
    const { linearAxis } = resolveCategoryBand(
      model.time,
      grid,
      horizontal ? [plot.y, plot.y + plot.h] : [plot.x, plot.x + plot.w],
      model.linear,
    );
    return buildReferenceLineMarks({
      lines: presentation.referenceLines,
      value,
      ...(linearAxis ? { position: linearAxis.scale } : {}),
      plot,
      orientation: props.orientation,
      fontSize,
    });
  }, [
    presentation.referenceLines,
    props,
    ticks.domain,
    horizontal,
    plot,
    fontSize,
    legendBox,
    model.time,
    model.linear,
    grid,
  ]);
  // ADR-306 Phase 6 — 주석 · 손익 색 · 예측 파선: scene 과 같은 builder · 같은 band · value. 나눠 칠한
  //   선 · 면이 있으면 Recharts 선 · 면은 숨기고 (툴팁 · 점은 그대로) 격자 층 끝에 그린다 (점 아래 — scene
  //   순서). 위 층 (사건 · 추세선 · 이름) 은 기준선 front 와 같은 overlay — Customized 는 늘 시리즈 아래다.
  const geometry = useMemo(() => {
    const { band, axisBand, timeAxis } = resolveCategoryBand(
      model.time,
      grid,
      horizontal ? [plot.y, plot.y + plot.h] : [plot.x, plot.x + plot.w],
      model.linear,
      chartEdgeToEdge(props.chartType),
      chartBarPadding(props, grid.series.length),
      chartJitter(props),
    );
    const value = linearScale(
      ticks.domain,
      horizontal ? [plot.x, plot.x + plot.w] : [plot.y + plot.h, plot.y],
    );
    return { band, axisBand, timeScale: timeAxis?.scale ?? null, value };
  }, [
    model.time,
    model.linear,
    grid,
    horizontal,
    plot,
    ticks.domain,
    props.chartType,
    props.jitter,
  ]);
  // 선 · 면의 끝 흐림 (ADR-352 Phase 1-C) — scene 과 같은 함수 · 같은 입력 (그림 영역 기준 한 벌). Recharts 가 그리는
  //   선 · 면에는 아래 scoped style 의 mask 로, 나눠 칠한 시리즈 (scene path) 에는 표식의 `fade` 로 닿는다.
  const edgeFade = useMemo(
    () =>
      props.chartType === "line" || props.chartType === "area"
        ? chartEdgeFade({
            edgeFade: props.edgeFade,
            plot,
            orientation: props.orientation,
            points: grid.categories.length,
            span: metrics.edgeFade,
            minZone: metrics.minPointGap,
          })
        : undefined,
    [
      props.chartType,
      props.edgeFade,
      props.orientation,
      plot,
      grid.categories.length,
      metrics.edgeFade,
      metrics.minPointGap,
    ],
  );
  const decor = useMemo(() => {
    const built = buildSeriesDecor({
      props,
      grid: painted,
      band: geometry.axisBand,
      value: geometry.value,
      plot,
      stackMode,
      timeScale: geometry.timeScale,
      fontSize,
      strokeWidth: metrics.lineWidth,
      areaFill: metrics.areaFill,
      ...(edgeFade ? { fade: edgeFade } : {}),
    });
    // 나눠 칠한 시리즈 (예측 · 손익 색) 는 Recharts 선 · 면 대신 그려지므로 효과 (빗금 · 번짐) 를 마크에 싣는다 —
    //   scene 과 같은 `withChartEffects` (`renderMark` 가 읽는다).
    return built.series
      ? { ...built, series: withChartEffects(built.series, props) }
      : built;
  }, [
    geometry,
    props,
    painted,
    plot,
    stackMode,
    fontSize,
    metrics.lineWidth,
    metrics.areaFill,
    edgeFade,
  ]);
  // 면의 채우기 gradient — scene 과 같은 builder 가 낸 두 점 · stop (`PathMark.fillGradient`) 을 시리즈
  //   자리로 찾는다. Recharts 면은 `<defs>` 의 gradient 를 `fill="url(#…)"` 로 읽는다 (id 는 차트마다 다르다).
  const gradientId = `chart-area-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // 막대 · 면 · 선 효과 (빗금 · 번짐 — 2026-11-30). 빗금 mask 는 차트마다 하나, 면 채우기 · 선의 번짐은 시리즈
  //   class 를 가리키는 scoped style (Recharts 면 · 선은 채우기 · 곡선 요소를 따로 그린다 — 곡선 shape 를 바꾸면
  //   진입 animation 이 빠진다). 막대는 shape 가 직접 받는다.
  const fxId = `chart-fx-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // ADR-352 Phase 1-C — 가리킴 강조 (`hoverStyle: spotlight`) 의 수치 (rule `chart.spotlight`). 아니면 지금 표시.
  //   읽는 종류 · 툴팁 켬은 `chartSpotlightOn` 한 곳 — 종류를 바꿔도 키는 문서에 남는다.
  const spotlight = useMemo(
    () =>
      !chartSpotlightOn(props)
        ? null
        : props.hoverStyle === "grow"
          ? { ...metrics.spotlight, arcGrow: true }
          : metrics.spotlight,
    [props, metrics.spotlight],
  );
  const grouped = chartGroupFocusOn(props);
  useChartHoverParts(props);
  const fxStripes =
    props.fillPattern === "stripes" &&
    (props.chartType === "bar" || props.chartType === "area");
  const fxGlow =
    props.glow === true && ["bar", "line", "area"].includes(props.chartType);
  const areaGradients = useMemo(() => {
    if (props.chartType !== "area" || !presentation.ok) return null;
    const area = buildAreaMarks({
      grid,
      band: geometry.band,
      value: geometry.value,
      plot,
      orientation: props.orientation,
      strokeWidth: metrics.lineWidth,
      stackMode,
      curve: props.curve,
      showValueLabels: false,
      labelText: () => "",
      connectNulls: props.connectNulls === true,
      // 균일 채움 (`shapeGradient: false`) — scene 과 같은 값 (ADR-352 Phase 1-B).
      uniformFill: props.shapeGradient === false,
      // 채움 명암의 두 끝 (rule `chart.areaFill`) — scene 과 같은 값.
      fill: metrics.areaFill,
    });
    return {
      gradients: new Map(
        area.marks.flatMap((mark, i) =>
          mark.fillGradient
            ? [[area.seriesOf[i], mark.fillGradient] as const]
            : [],
        ),
      ),
      // 부호가 바뀌는 누적 면의 윤곽 → 시리즈별 면 shape (scene 과 같은 윤곽 — `outlineAreaShape`).
      shapes: new Map(
        area.outlines.flatMap((outline, i) =>
          outline
            ? [[area.seriesOf[i], outlineAreaShape(outline)] as const]
            : [],
        ),
      ),
    };
  }, [
    props.chartType,
    props.orientation,
    props.curve,
    props.connectNulls,
    props.shapeGradient,
    presentation.ok,
    grid,
    geometry,
    plot,
    stackMode,
    metrics.lineWidth,
    metrics.areaFill,
  ]);
  // radar · radial 반지름 — scene 과 같은 식 (`polarGeometry`).
  const { outer: radarOuter, inner: radarHole } = polarGeometry(
    props.chartType,
    plot,
    fontSize,
    props,
  );
  // ADR-327 Phase 2 — 선택 중인 선 · 면의 점: Recharts 점은 시리즈마다 한 색 (객체 점) 이거나 그림 영역에서 잘리고
  //   (함수 점), 시리즈 층마다 그려 뒤 시리즈의 neutral 점이 앞 시리즈의 고른 점을 덮는다. 그래서 모든 시리즈의 점을
  //   scene 과 같은 점 (`buildSelectionDotMarks` · `dotsAt` · 고리) · 같은 순서 (`neutralDotsFirst`) 로 위 overlay 에
  //   그린다. 선택이 없으면 null — Recharts 점 그대로 (HC1).
  const selectionDots = useMemo(() => {
    const out = painted.unselected;
    if (!out || !props.showDots || !presentation.ok) return null;
    if (props.chartType === "radar") {
      // (radar — scene `computePolarScene` 의 꼭짓점: 같은 각 · 반지름 · 중심, Recharts 점 대신 고리 없는 점.)
      const vertices = buildRadarMarks({
        grid: painted,
        angle: angleScale(painted.categories.length),
        value: radiusScale(ticks.domain, [radarHole, radarOuter]),
        center: {
          x: r2(plot.x + plot.w / 2),
          y: r2(
            polarCenterY(
              props.chartType,
              plot,
              fontSize,
              props,
              legendBox !== null,
            ),
          ),
          outer: r2(radarOuter),
          inner: r2(radarHole),
        },
        strokeWidth: metrics.strokeWidth,
        fillArea: false,
        showValueLabels: false,
        labelText: () => "",
        fontSize,
      }).vertices;
      const radarDots = vertices.flatMap((points, si) =>
        buildSelectionDotMarks(
          points,
          points.map((_, ci) => ci),
          painted.series[si].seriesIndex,
          out[si],
          dotRadius(metrics.strokeWidth),
        ).map((mark) => ({ si, mark: withRadarDotRing(mark), halo: false })),
      );
      return radarDots.length > 0
        ? [
            ...radarDots.filter(
              (dot) => dot.mark.fillSeries === CHART_OTHERS_COLOR_INDEX,
            ),
            ...radarDots.filter(
              (dot) => dot.mark.fillSeries !== CHART_OTHERS_COLOR_INDEX,
            ),
          ]
        : null;
    }
    if (props.chartType !== "line" && props.chartType !== "area") return null;
    const area =
      props.chartType === "area"
        ? buildAreaMarks({
            grid: painted,
            band: geometry.band,
            value: geometry.value,
            plot,
            orientation: props.orientation,
            strokeWidth: metrics.lineWidth,
            stackMode,
            curve: props.curve,
            showValueLabels: false,
            labelText: () => "",
            connectNulls: props.connectNulls === true,
            // (여기서는 위 경계 점 자리만 읽는다 — 채움은 그리지 않지만 입력은 scene 과 같게.)
            fill: metrics.areaFill,
          })
        : null;
    const dots: { si: number; mark: PathMark; halo: boolean }[] = [];
    painted.series.forEach((series, si) => {
      const outside = out[si];
      let points: readonly { x: number; y: number }[];
      let categories: readonly number[];
      if (area) {
        points = area.upper[si] ?? [];
        categories = area.cells.filter((c) => c.si === si).map((c) => c.ci);
      } else {
        const axial = seriesAxialPoints(
          painted,
          si,
          geometry.band,
          geometry.value,
        );
        points = axial.map((point) => toScreen(props.orientation, point));
        categories = axial.map((point) => point.categoryIndex);
      }
      const at = dotsAt(
        points.map((_, i) => i),
        chartDotPosition(props),
      );
      for (const mark of buildSelectionDotMarks(
        at.map((i) => points[i]!),
        at.map((i) => categories[i]!),
        series.seriesIndex,
        outside,
        metrics.pointRadius,
        undefined,
        chartDotRing(metrics),
      ))
        dots.push({ si, mark, halo: chartDotRing(metrics) === undefined });
    });
    const neutral = dots.filter(
      (dot) => dot.mark.fillSeries === CHART_OTHERS_COLOR_INDEX,
    );
    const own = dots.filter(
      (dot) => dot.mark.fillSeries !== CHART_OTHERS_COLOR_INDEX,
    );
    return dots.length > 0 ? [...neutral, ...own] : null;
  }, [
    painted,
    props,
    presentation.ok,
    geometry,
    plot,
    stackMode,
    metrics.lineWidth,
    metrics.pointRadius,
    metrics.strokeWidth,
    ticks.domain,
    radarHole,
    radarOuter,
    fontSize,
    legendBox,
  ]);
  // ADR-306 Phase 6 — 범위 선택 · 동기화 (line · area · bar — 실행 상태). 쓰지 않으면 범주 좌표 · 값을
  //   만들지 않는다.
  const brushMode = presentation.ok ? chartBrushMode(props) : null;
  const syncGroup = presentation.ok ? chartSyncGroup(props) : "";
  const overview = presentation.ok && zoom.role === "overview";
  const interacts = brushMode !== null || syncGroup !== "";
  const centers = useMemo(
    () =>
      interacts
        ? grid.categories.map((_, ci) => bandCenter(geometry.band, ci))
        : [],
    [interacts, grid, geometry],
  );
  const primaryValues = useMemo(() => {
    if (!interacts) return [];
    const p = [...primarySeries(props, grid)][0] ?? 0;
    return grid.categories.map((_, ci) => grid.series[p]?.values.get(ci));
  }, [interacts, props, grid]);
  // 집계 · others 범주는 원본 행의 범주 이름이 아니라 확대 (행 걸러내기) 를 할 수 없다 — 고르기만.
  //   보이는 범주를 원본 자리로 바꿔 그 사이 행을 전부 남긴다 (`zoomCategoryRows` — extrema 도 된다).
  const canZoom =
    (brushMode === "zoom" || overview) &&
    model.budget.applied !== "aggregate" &&
    model.budget.windowReduced !== "aggregate" &&
    grid.othersIndex === undefined;
  const brush = useChartBrush({
    enabled: (brushMode !== null || overview) && !zoom.panning,
    taken: () => zoom.taken.current,
    centers,
    plot,
    horizontal,
    keep: !canZoom,
    onCommit: (range) => {
      if (canZoom && range) zoomToBands(range);
    },
  });
  const { rowIndexOf } = zoom;
  const zoomToBands = (range: BrushRange) => {
    const own = zoomCategoryRows(model.input, grid, range);
    if (own && zoom.axis)
      zoom.set(chartRowsRange(zoom.axis, own.map(rowIndexOf)));
  };
  // 개요 — 전체를 그린 채 구간을 음영과 손잡이로.
  const overviewRange = overview
    ? chartRangeIndexes(zoom, grid.rowsAt ?? [])
    : null;
  const bandRange = brush.range ?? overviewRange;
  const [syncedId, setSyncedId] = useState<string | null>(null);
  // ADR-327 Phase 2 — hover · 키보드 대상 (두 host 공용 — `useChartTargets`). 대상은 scene 이 낸다: 이 host 가 그린
  //   확대 행 · 창과 같은 입력이라 대상의 자리가 그린 그림과 같다 (Decision 2 · breakdown §3.1 — 지금 hover 단위).
  const wantsTargets = presentation.ok && chartWantsTargets(props);
  // 선택을 끈 차트도 숨긴 값 열을 !item에서 제외할 때는 그린 표식의 key가 필요하다.
  const hiddenColumns =
    inputProps.dataMode === "columns" && !!hiddenSeries?.length;
  // (ADR-327 Decision 4 — the source's row keys follow the rows a zoom keeps: they are parallel.)
  const viewProps = useMemo(() => {
    const keys = inputProps.dataKeys;
    return viewRows === rows || !keys
      ? inputProps
      : {
          ...inputProps,
          dataKeys: viewRows.map((_, i) => keys[rowIndexOf(i)]!),
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputProps, rowsKey, zoomKey]);
  const hoverScene = useMemo(() => {
    if (!wantsTargets && !hiddenColumns) return null;
    const targetProps =
      hiddenColumns && !chartSelecting(viewProps)
        ? { ...viewProps, selectionMode: "single" as const }
        : viewProps;
    return computeChartScene(targetProps, viewRows, size, inputMetrics, {
      windowStart,
      windowEnd,
      ...(hiddenSeries ? { hiddenSeries } : {}),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    wantsTargets,
    hiddenColumns,
    viewProps,
    rowsKey,
    zoomKey,
    size,
    inputMetrics,
    windowStart,
    windowEnd,
    hiddenKey,
  ]);
  const targets = useMemo(
    () => (wantsTargets ? (hoverScene?.targets ?? []) : []),
    [hoverScene, wantsTargets],
  );
  // ADR-352 Phase 1-C — 범주 배지: 칸에 쌓을 범주 이름 전부와 눈금 글자 줄의 가운데 (배지가 그 글자를 대신한다).
  const bandTitles = useMemo(
    () =>
      targets.flatMap((own) =>
        chartBandTargetIndex(own.id) === null
          ? []
          : [own.axisLabel ?? own.title],
      ),
    [targets],
  );
  const pillCenter = useMemo(
    () =>
      hoverScene ? chartPillCenter(hoverScene.axes, metrics.fontSize) : null,
    [hoverScene, metrics],
  );
  // (ADR-327 Decision 5 — the drawn targets for `!item`: the rows a band stands for, in the rows given.)
  useEffect(
    () =>
      rememberChartTargets(
        rows,
        hoverScene
          ? hoverScene.empty
            ? []
            : (hoverScene.targets ?? [])
          : undefined,
        viewRows,
      ),
    [rows, viewRows, hoverScene],
  );
  // 위쪽 고정 툴팁 (`tooltipPlacement: top` — ADR-352 Phase 1-C): 범주가 가로로 놓인 차트만 (가로 방향 차트는 범주가
  //   세로로 놓여 위쪽 한 줄에 둘 수 없다 — 포인터를 따른다).
  const tooltipOnTop = chartTooltipOnTop(props);
  // Shift + 화살표 · Enter · Esc 는 범위 선택이 먼저 (확대 중 Esc 는 전체 보기 — ADR-306 Phase 6).
  const pointing = useChartTargets(
    targets,
    (event) => {
      if (brush.swallow(event)) return true;
      if (event.key === "Escape" && zoom.zoomed && !brush.range) {
        event.preventDefault();
        event.stopPropagation();
        zoom.reset();
        return true;
      }
      if (!brushMode && !overview) return false;
      if (
        event.shiftKey ||
        ((event.key === "Enter" || event.key === "Escape") && brush.range)
      ) {
        brush.handlers.onKeyDown?.(event);
        return true;
      }
      return false;
    },
    true,
    // 위쪽 고정 툴팁 (`tooltipPlacement: top`) 은 포인터의 자리를 따르지 않는다 — 대상의 기준점 옆, 그림 영역 위.
    !tooltipOnTop,
    selection,
    () => brush.range !== null && brush.range !== undefined,
    props.tooltipPin === true && props.showTooltip,
    source?.refind,
  );
  const target = pointing.target;
  const detail = { props, rows: viewRows, targets };
  // 가리킨 범주 — 배경 막대 · (툴팁을 켠 Chart 의) 막대 밝기 · 호 밝기가 읽는다 (밝기 층은 툴팁을 켰을 때만 그린다).
  const activeCategory = target?.id.startsWith("band-")
    ? Number(target.id.slice(5))
    : null;
  const isBar = props.chartType === "bar";
  // ADR-352 Phase 2 — 가리킨 동안 가운데 합계를 활성 값이 대신한다 (`centerValue`).
  const centerLive =
    props.showTooltip === true &&
    props.centerValue !== undefined &&
    props.centerValue !== "total";
  const radarFlatDomain = Math.max(0, ticks.domain[1]) === 0;
  const n = grid.categories.length;
  const isRange =
    (props.chartType === "area" || isBar || props.chartType === "radial") &&
    stackMode !== "none";
  // ADR-216 — 시간 스케일이면 `position` 은 epoch (scene 의 x 와 같은 domain 위), 아니면 슬롯 중앙.
  const positions = model.time ? grid.positions : undefined;
  // scene `edgeBand` 와 같은 조건 — 점이 하나면 가운데라 칸 가운데 식 (0.5 / [0, 1]) 그대로다.
  const edge = chartEdgeToEdge(props.chartType) && grid.categories.length > 1;
  // 면의 범주 점 자리 — scene 과 같은 쌓기 (값 0 인 범주는 이웃 부호로 쌓인 자리, `resolveAreaStack`). 그래야
  //   Recharts 의 점 · 값 글자가 면 위에 놓인다.
  const areaPointRanges = useMemo(
    () =>
      props.chartType === "area"
        ? (resolveAreaStack(grid, stackMode, props.curve)?.pointRanges ?? null)
        : null,
    [props.chartType, props.curve, grid, stackMode],
  );
  const data = useMemo(
    () =>
      model.rows.map((row, ci) => ({
        ...row,
        // 선 · 면은 끝에서 끝까지 (`edgeBand` — 점 i 는 자리 i, domain [0, n − 1]), 막대는 칸 가운데.
        position: positions ? positions[ci] : edge ? ci : ci + 0.5,
        ...Object.fromEntries(
          keys.flatMap((key, si) => {
            const range = (areaPointRanges ?? bands)[si].get(ci);
            const raw = grid.series[si].values.get(ci);
            return [
              [
                key,
                props.chartType === "radar"
                  ? raw === undefined
                    ? 0
                    : radarFlatDomain
                      ? 1
                      : // 값 범위 밖은 끝에 (scene `radiusScale`).
                        Math.min(
                          ticks.domain[1],
                          Math.max(0, ticks.domain[0], raw),
                        )
                  : raw === undefined
                    ? null
                    : isRange && range
                      ? // [0 쪽, 0 에서 먼 쪽] — 면은 Recharts 가 둘째 값에 곡선 · 점 · 값 글자를 두고 (scene 의
                        //   위 경계 = 먼 쪽, `stackRangeEdges`), 막대는 `minPointSize` 가 이 순서로 늘릴 방향을 정한다
                        //   (음수 칸을 오름차순으로 주면 0 선을 넘어 양수 쪽으로 늘었다 — Codex 판독 2026-12-01).
                        props.chartType === "radial"
                        ? [range.from, range.to]
                        : (({ near, far }) => [near, far])(
                            stackRangeEdges(range),
                          )
                      : raw,
              ],
              [`label${si}`, raw === undefined ? "" : labelText(ci, raw)],
            ];
          }),
        ),
      })),
    [
      model,
      keys,
      bands,
      areaPointRanges,
      grid,
      isRange,
      edge,
      props.chartType,
      labelText,
      radarFlatDomain,
      positions,
      ticks.domain,
      radarHole,
      radarOuter,
    ],
  );
  // 범례 — 그림 (SVG) 과 범례 토글 (ADR-327 Phase 4 — 같은 항목 자리) 이 같이 읽는다. 모두 숨긴 그림
  //   (`chartHiddenEmptyScene`) 도 같은 상자 · 항목이다.
  const legend = useMemo(
    () =>
      legendBox
        ? buildLegend({
            entries: legendEntries,
            box: legendBox,
            position: props.legendPosition,
            fontSize,
            legendFontSize: layout.legendFontSize,
          })
        : null,
    [
      legendBox,
      legendEntries,
      props.legendPosition,
      fontSize,
      layout.legendFontSize,
    ],
  );
  const sizeRangeKey = JSON.stringify(props.sizeRange ?? null);
  const quadrantsKey = JSON.stringify(props.quadrants ?? null);
  const chart = useMemo(() => {
    // 설정 오류 (ADR-210) 는 데이터 유무보다 먼저다 — Canvas 의 `CHART_INVALID_SETTINGS_TEXT`
    //   scene 과 같은 뜻. rows 는 그대로라 데이터는 보존된다.
    if (!presentation.ok)
      return (
        <div
          role="status"
          data-chart-diagnostics={presentation.diagnostics
            .map((diagnostic) => diagnostic.code)
            .join(" ")}
          style={{
            height: "100%",
            display: "grid",
            placeItems: "center",
            fontSize,
          }}
        >
          <ChartStateText text={CHART_INVALID_SETTINGS_TEXT} />
        </div>
      );
    // ADR-216 — scene 과 같은 helper: 시간 모델이 있으면 epoch band + 시간 축 입력.
    const { band, axisBand, timeAxis, linearAxis } = resolveCategoryBand(
      model.time,
      grid,
      horizontal ? [plot.y, plot.y + plot.h] : [plot.x, plot.x + plot.w],
      model.linear,
      chartEdgeToEdge(props.chartType),
      chartBarPadding(props, grid.series.length),
      chartJitter(props),
    );
    const value = linearScale(
      ticks.domain,
      horizontal ? [plot.x, plot.x + plot.w] : [plot.y + plot.h, plot.y],
    );
    // 막대 shape — scene `bar.ts` 와 같은 바닥선 (값 0) · 방향의 gradient.
    // 막대 모양 (reaviz `Bar` · `BarSeries` 프로퍼티 — scene `chartBarStyle` 과 같은 값, 2026-12-01).
    const barStyle = chartBarStyle(props, metrics);
    // 점 자리 (scene `dotsAt` 과 같은 뜻 — 값 있는 점 중 첫 · 끝).
    const dotPosition = chartDotPosition(props);
    const dotRing =
      props.showDots &&
      (props.chartType === "line" || props.chartType === "area")
        ? chartDotRing(metrics)
        : undefined;
    // 쌓은 묶음의 화면 범위 — scene `buildBarMarks` 와 같은 쌓기 (`stackBands`) · 같은 값 축.
    const stackExtents =
      stackMode === "none"
        ? undefined
        : painted.categories.map((_, ci) =>
            chartStackExtent(stackBands(painted, ci, stackMode), value),
          );
    const barShape = plainBarShape(props.orientation, chartBarBase(value), {
      ...(fxStripes ? { stripesMask: `${fxId}-mask` } : {}),
      glow: fxGlow,
      scope: fxId,
      radius: barStyle.corners,
      ...(stackExtents
        ? { stackExtent: (ci: number) => stackExtents[ci] }
        : {}),
      uniformFill: barStyle.uniformFill,
      ...(barStyle.rangeLines
        ? {
            rangeLine: {
              width: barStyle.rangeLineWidth,
              position: barStyle.rangeLinePosition,
            },
          }
        : {}),
      stackMode,
    });
    const barSlots = chartBarSlots(band.bandwidth, keys.length, barStyle.gap);
    // ADR-306 Phase 5 — 보강 마크: scene 과 같은 builder · 같은 band · value (범위 띠 · 끝 이름표 · 산점도
    //   크기 · 이름 · 추세선 · 사분면). back 은 격자 다음, front 는 line · area 는 장식 층 · 산점도는 점 위.
    const extras = buildSeriesExtraMarks({
      props,
      grid: painted,
      band,
      axisBand,
      value,
      plot,
      axisRight: layout.axisGutters.right,
      stackMode,
      fontSize,
      seriesCount: metrics.seriesCount,
      dotRadius: metrics.pointRadius,
      formatValue,
      referenceY: firstReferenceValue(presentation, "y"),
      ...referenceXAt(presentation, linearAxis?.scale),
    });
    const cx = plot.x + plot.w / 2,
      cy = polarCenterY(
        props.chartType,
        plot,
        fontSize,
        props,
        legendBox !== null,
      );
    const polarRadius = radarOuter;
    const hole = radarHole;
    const axes: AxisScene[] =
      props.chartType === "radar"
        ? buildPolarAxes({
            categories: grid.categories,
            angle: angleScale(n),
            center: { x: cx, y: cy, outer: polarRadius, inner: hole },
            box: layout.outer,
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
        : ["bar", "area", "line", "scatter"].includes(props.chartType)
          ? buildAxes({
              categories: grid.categories,
              band: axisBand,
              box: layout.outer,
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
              options: layout.axisOptions,
              tickAngle: layout.tickAngle,
              tickText,
              ...(timeAxis ? { time: timeAxis } : {}),
              ...(linearAxis ? { linear: linearAxis } : {}),
            })
          : [];
    // 범례 hover 흐리기 (reaviz 대조 6차 9번) — 범례가 시리즈를 나열하면 시리즈 층에, 범주를 나열하면 조각 ·
    //   막대 (Cell) 에 색 번호 class 를 단다. 범례가 없거나 흐릴 항목이 하나뿐이면 달지 않는다.
    const focusKeys = legendFocusKeys(legend);
    const legendByCategory = legendColorsByCategory(
      props,
      gridSeriesCount(grid),
    );
    const keyed = focusKeys.length > 0 || grouped;
    const seriesFocus = keyed && !legendByCategory;
    const cellFocus = keyed && legendByCategory;
    const seriesKey = (si: number): string | undefined =>
      seriesFocus ? chartKeyClass(grid.series[si].seriesIndex) : undefined;
    const cellKey = (colorIndex: number): string | undefined =>
      cellFocus ? chartKeyClass(colorIndex) : undefined;
    const backdrop = (
      <Customized
        key="grid"
        component={() => (
          <g data-chart-grid="">
            {axes.flatMap((axis, ai) =>
              axis.grid.map((mark, i) => renderMark(mark, `grid-${ai}-${i}`)),
            )}
            {reference?.back.map((mark, i) =>
              mark.kind === "text"
                ? renderText(mark, `reference-back-${i}`)
                : renderMark(mark, `reference-back-${i}`),
            )}
            {decor.under.map((mark, i) => renderMark(mark, `note-under-${i}`))}
            {extras.back.map((mark, i) => renderMark(mark, `extra-back-${i}`))}
            {decor.series ? (
              <g
                data-chart-series-style=""
                // (가리킴 강조의 흐림 규칙이 이 묶음도 가리킨다 — `ChartSpotlightRules`.)
                data-chart-series-decor={
                  props.chartType === "area" ? "area" : "line"
                }
              >
                {decor.series.map((mark, i) => {
                  const k = markColorKey(mark);
                  const node = renderMark(mark, `series-style-${i}`);
                  return k !== undefined && seriesFocus ? (
                    <g key={`series-style-${i}`} className={chartKeyClass(k)}>
                      {node}
                    </g>
                  ) : (
                    node
                  );
                })}
              </g>
            ) : null}
          </g>
        )}
      />
    );
    // (요소로 넘긴다 — 함수로 넘기면 차트 트리를 다시 만들 때마다 (선택 변경 등) 새 컴포넌트라 축 글자 요소가 전부 다시
    //  만들어진다. 범주 배지가 숨긴 눈금 글자가 그때 되살아났다 — 판독 2026-12-25.)
    const frontExtras =
      props.chartType === "scatter"
        ? null
        : extras.front.map((mark, i) => {
            // 범례 hover 흐리기 — 시리즈를 따르는 보강 mark (막대 목표) 도 그 색 번호로 감싼다.
            const k = markColorKey(mark);
            const node = renderMark(mark, `extra-front-${i}`);
            return k !== undefined && seriesFocus ? (
              <g key={`extra-front-${i}`} className={chartKeyClass(k)}>
                {node}
              </g>
            ) : (
              node
            );
          });
    const foreground = (
      <Customized
        key="decoration"
        component={
          <g data-chart-decoration="">
            {/* (key 는 축의 자리로 — 보조 축 · 레이어의 둘째 값 축은 주 축과 같은 종류 (`x` · `y`) 라 종류로 만들면 겹친다.
                이 묶음은 유지되는 요소라 겹친 key 의 옛 눈금이 지워지지 않고 쌓인다 — 수리 검증 2026-12-25.) */}
            {axes.flatMap((axis, ai) => [
              axis.line && renderMark(axis.line, `axis-${ai}`),
              ...(axis.tickMarks ?? []).map((mark, i) =>
                renderMark(mark, `tick-mark-${ai}-${i}`),
              ),
              ...axis.ticks.map((tick, i) =>
                renderText(tick, `tick-${ai}-${i}`),
              ),
            ])}
            {legend?.items.map((item, i) =>
              renderLegendItem(
                item,
                `legend-${i}`,
                focusKeys.includes(legendItemKey(item) ?? -1),
              ),
            )}
            {legend?.overflow &&
              renderText(legend.overflow.text, "legend-more")}
            <ChartLegendFocusStyle keys={focusKeys} />
            {dotPosition !== "all" && <ChartDotPositionStyle />}
            {/* (Recharts 는 막대를 위 층에 올린다 — 막대 안에 걸친 목표선이 가려지지 않게 그 바로 위에. 값 글자보다는 아래다.) */}
            {props.chartType === "bar" && frontExtras?.length ? (
              <ZIndexLayer zIndex={DefaultZIndexes.bar + 1}>
                <g data-chart-decoration="">{frontExtras}</g>
              </ZIndexLayer>
            ) : (
              frontExtras
            )}
          </g>
        }
      />
    );
    const curve =
      props.curve === "monotone"
        ? horizontal
          ? legacyMonotoneHorizontal
          : legacyMonotoneVertical
        : props.curve === "step"
          ? horizontal
            ? legacyStepHorizontal
            : legacyStepVertical
          : legacyLinear;
    // 값 라벨 — scene 과 같은 자리 함수 (`pointValueLabel` · `barValueLabel`) 와 같은 영역
    //   (`chartValueLabelBox`): 끝 점 라벨은 그림 영역 안으로, 상자 밖으로 나가는 라벨은 반대쪽으로.
    const labelBox = chartValueLabelBox(
      layout.normalizedSize,
      plot,
      legendBox,
      props,
      layout.axisSides,
    );
    // 값 라벨의 범례 흐리기 색 번호 (사용자 2026-12-01) — 시리즈 범례면 시리즈 색, 범주 범례면 그 범주 칸의 색
    //   (`seriesKey` · `cellKey` 와 같은 식). Recharts 3 는 라벨을 시리즈 층 밖 z 층에 그려 라벨마다 감싼다.
    const labelKey = (si: number, ci: number, byCategory: boolean) =>
      seriesFocus
        ? grid.series[si].seriesIndex
        : cellFocus
          ? markColorIndex(
              grid,
              ci,
              grid.series[si].seriesIndex,
              byCategory,
              metrics.seriesCount,
            )
          : undefined;
    const pointLabel = (entry: LabelProps, si: number) => {
      if (entry.value == null || entry.value === "") return null;
      const box = entry.viewBox;
      if (!box || !("x" in box) || !("y" in box)) return null;
      const mark = pointValueLabel(
        { x: Number(box.x), y: Number(box.y) },
        String(entry.value),
        props.orientation,
        { plot, box: labelBox, fontSize },
      );
      return mark
        ? keyedNode(
            labelKey(si, entry.index ?? 0, false),
            renderText(mark, `point-label-${entry.index}`),
          )
        : null;
    };
    const radarLabel = (entry: LabelProps, si: number) => {
      const box = entry.viewBox;
      if (
        !box ||
        !("x" in box) ||
        !("y" in box) ||
        entry.value == null ||
        entry.value === ""
      )
        return null;
      const angle = angleScale(n)(entry.index ?? 0);
      const radians = ((angle - 90) * Math.PI) / 180;
      const { anchor, baseline } = polarLabelAnchor(angle);
      return keyedNode(
        labelKey(si, entry.index ?? 0, false),
        renderText(
          {
            kind: "text",
            x: Number(box.x) + Math.cos(radians) * fontSize * 0.4,
            y: Number(box.y) + Math.sin(radians) * fontSize * 0.4,
            text: String(entry.value),
            anchor,
            baseline,
            role: "value",
          },
          `radar-label-${entry.index}`,
        ),
      );
    };
    const pieLabel = (entry: LabelProps, colorKey: number | undefined) => {
      const box = entry.viewBox;
      if (
        !box ||
        !("cx" in box) ||
        !("cy" in box) ||
        entry.value == null ||
        entry.value === ""
      )
        return null;
      const outer = Number(box.outerRadius),
        inner = Number(box.innerRadius);
      const radius = inner > 0 ? (outer + inner) / 2 : outer * 0.62;
      const radians =
        ((-(Number(box.startAngle) + Number(box.endAngle)) / 2) * Math.PI) /
        180;
      return keyedNode(
        cellFocus ? colorKey : undefined,
        renderText(
          {
            kind: "text",
            x: Number(box.cx) + radius * Math.cos(radians),
            y: Number(box.cy) + radius * Math.sin(radians),
            text: String(entry.value),
            anchor: "middle",
            baseline: "middle",
            role: "value",
          },
          `pie-label-${entry.index}`,
        ),
      );
    };
    const barLabel = (entry: LabelProps, seriesIndex: number) => {
      const box = entry.viewBox;
      if (
        !box ||
        !("x" in box) ||
        !("y" in box) ||
        !("width" in box) ||
        !("height" in box) ||
        entry.value == null ||
        entry.value === ""
      )
        return null;
      const raw = grid.series[seriesIndex].values.get(entry.index ?? 0) ?? 0;
      const mark = barValueLabel(
        // 누적 칸은 틈을 뺀 상자 안 (scene 과 같은 자리).
        stackSegmentBox(
          {
            x: Math.min(Number(box.x), Number(box.x) + Number(box.width)),
            y: Math.min(Number(box.y), Number(box.y) + Number(box.height)),
            w: Math.abs(Number(box.width)),
            h: Math.abs(Number(box.height)),
          },
          stackExtents?.[entry.index ?? 0],
          props.orientation,
          chartBarBase(value),
        ),
        String(entry.value),
        raw,
        props.orientation,
        isRange,
        fontSize,
        labelBox,
        chartBarOptions(props).labelPosition,
      );
      return mark
        ? keyedNode(
            labelKey(
              seriesIndex,
              entry.index ?? 0,
              props.colorBy === "category",
            ),
            renderText(mark, `bar-label-${entry.index}`),
          )
        : null;
    };
    const common = {
      ...size,
      // ADR-327 Phase 2 — hover · 키보드 · 툴팁은 공용 대상 hook (`useChartTargets`) 이 맡는다 — Recharts 의
      //   `Tooltip` · 키보드 층은 쓰지 않는다 (가리키는 대상이 하나 — R1). 동기화도 가리킨 대상의 범주를 보낸다.
      accessibilityLayer: false,
      "aria-label": label,
      style: { fontSize, overflow: "visible" },
    };
    const margin = {
      left: plot.x,
      top: plot.y,
      right: size.width - plot.x - plot.w,
      bottom: size.height - plot.y - plot.h,
    };
    // ADR-216 — 범주 축 domain: 시간이면 scene 과 같은 nice epoch domain, 아니면 슬롯 [0, n].
    const positionDomain: [number, number] = model.time
      ? [...model.time.domain]
      : model.linear
        ? [...model.linear.domain]
        : edge
          ? [0, n - 1]
          : [0, n];
    // ADR-211 — `fitEff = 0` (플롯이 한 슬롯보다 좁다): Canvas scene 과 같이 마크·축 0 인 빈
    //   상자 + 진단만. "No data" 가 아니다 — 데이터는 있다 (`budget.plotTooSmall`).
    if (!n && model.input.categories.length > 0)
      return (
        <div
          role="status"
          data-chart-diagnostics={model.diagnostics
            .map((diagnostic) => diagnostic.code)
            .join(" ")}
          style={{ height: "100%" }}
        />
      );
    // ADR-327 Phase 2-d — 범례 항목을 모두 숨겼으면 「No data」 와 흐린 범례 (scene 과 같은 함수 — 다시 보이게 할 자리).
    const hiddenEmpty =
      !grid.hasValues || grid.categories.length === 0
        ? chartHiddenEmptyScene(layout, props.legendPosition, model.diagnostics)
        : null;
    if (hiddenEmpty)
      return (
        <svg
          role="status"
          data-chart-hidden-empty=""
          width={hiddenEmpty.size.width}
          height={hiddenEmpty.size.height}
          style={{ display: "block", fontSize }}
        >
          {renderChartScene(hiddenEmpty)}
        </svg>
      );
    if (!grid.hasValues || !n || !keys.length || plot.w <= 0 || plot.h <= 0)
      return (
        <div
          role="status"
          style={{
            height: "100%",
            display: "grid",
            placeItems: "center",
            fontSize,
          }}
        >
          <ChartStateText text={CHART_NO_DATA_TEXT} />
        </div>
      );

    if (props.chartType === "scatter") {
      // ADR-217 — 산점도: 점은 **시리즈당 path 1개** (scene 의 `buildDotMarks` 그대로 — Skia 와 글자까지 같은
      //   d, 불투명). Recharts `Scatter` 는 점마다 React 요소를 만들어 P=5,000 점의 창 이동 한 스텝이
      //   ~290 ms 였다 (P6 perf 실측) — Recharts 는 축·여백·Customized 문맥만 제공하고 hover 는 아래
      //   가장 가까운 점 탐색 (`onPointerMove`) 이 담당한다.
      // (ADR-327 Phase 2 — 선택 밖 점은 모든 시리즈의 제 색 점 아래 — scene 과 같은 순서.)
      const dotMarks =
        extras.dots ??
        neutralDotsFirst(
          keys.flatMap((_, si) => {
            // (ADR-327 Phase 2 — 선택 밖 점은 neutral path — scene 과 같은 나눔.)
            const points = seriesAxialPoints(painted, si, band, value);
            return buildSelectionDotMarks(
              points.map((point) => toScreen(props.orientation, point)),
              points.map((point) => point.categoryIndex),
              painted.series[si].seriesIndex,
              painted.unselected?.[si],
              metrics.pointRadius,
              1,
              // 점 + 바깥 고리 (rule `chart.pointRing`) — scene 과 같은 path.
              chartDotRing(metrics),
            );
          }),
        );
      const dots = (
        <Customized
          key="scatter"
          component={() => (
            <g data-chart-scatter="">
              {spotlight ? (
                // 가리킴 강조 — 가리킨 대상이 있으면 점 전체가 옅게 흐려진다 (`ChartSpotlightRules` 의 산점도 규칙).
                <defs>
                  <ChartSpotlightRules scope={fxId} spotlight={spotlight} />
                  <ChartPointBlurFilter
                    id={chartPointBlurId(fxId)}
                    blur={spotlight.pointBlur}
                    region={{ x: 0, y: 0, w: size.width, h: size.height }}
                  />
                </defs>
              ) : null}
              {props.glow === true ? (
                <defs>
                  {dotMarks.map((mark, si) => (
                    <ChartGlowDefs
                      key={si}
                      id={`${fxId}-dot-glow-${si}`}
                      color={seriesVar(mark.fillSeries ?? 0)}
                      region={{ x: 0, y: 0, w: size.width, h: size.height }}
                    />
                  ))}
                </defs>
              ) : null}
              {dotMarks.map((mark, si) => (
                <path
                  key={si}
                  // 점 번짐 (reaviz `ScatterPoint` `glow`) — scene 의 `glow` 점과 같은 σ.
                  filter={
                    props.glow === true
                      ? `url(#${fxId}-dot-glow-${si})`
                      : undefined
                  }
                  data-chart-scatter-series={si}
                  className={
                    seriesFocus && mark.fillSeries !== undefined
                      ? chartKeyClass(mark.fillSeries)
                      : undefined
                  }
                  d={mark.d}
                  fill={seriesVar(mark.fillSeries ?? 0)}
                  fillOpacity={mark.fillOpacity ?? 1}
                  stroke="none"
                />
              ))}
              {extras.front.map((mark, k) =>
                renderMark(mark, `extra-front-${k}`),
              )}
              {props.showValueLabels
                ? keys.flatMap((_, si) =>
                    seriesAxialPoints(grid, si, band, value).map((point, i) => {
                      // scene 산점도와 같은 자리 함수 · 영역 (`pointValueLabel` · `labelBox`).
                      const mark = pointValueLabel(
                        toScreen(props.orientation, point),
                        labelText(point.categoryIndex, point.raw),
                        props.orientation,
                        { plot, box: labelBox, fontSize },
                      );
                      return mark
                        ? keyedNode(
                            seriesFocus
                              ? grid.series[si].seriesIndex
                              : undefined,
                            renderText(mark, `${si}-${i}`),
                            `${si}-${i}`,
                          )
                        : null;
                    }),
                  )
                : null}
            </g>
          )}
        />
      );
      return (
        <ScatterChart {...common} margin={margin}>
          <XAxis
            hide
            type="number"
            dataKey={horizontal ? "y" : "x"}
            domain={horizontal ? [...ticks.domain] : positionDomain}
            allowDataOverflow
          />
          <YAxis
            hide
            type="number"
            dataKey={horizontal ? "x" : "y"}
            domain={horizontal ? positionDomain : [...ticks.domain]}
            allowDataOverflow
          />
          {backdrop}
          {dots}
          {foreground}
        </ScatterChart>
      );
    }

    if (
      props.chartType === "bar" ||
      props.chartType === "line" ||
      props.chartType === "area"
    ) {
      const Parent = isBar
        ? BarChart
        : props.chartType === "line"
          ? LineChart
          : AreaChart;
      // Recharts는 한 점일 때 line/area 경로를 생략한다. 같은 좌표의 끝점을
      // 하나 더 전달해 기존 0길이 선/닫힌 baseline을 유지한다. row 집계에는 넣지 않는다.
      const cartesianData =
        !isBar && n === 1
          ? [
              data[0],
              {
                ...data[0],
                _chartEndpoint: true,
                ...Object.fromEntries(keys.map((_, si) => [`label${si}`, ""])),
              },
            ]
          : data;
      // Recharts 의 `allowDataOverflow` 는 켜면 그 축 방향을 그림 영역에서 자르고, 끄면 자르지 않는 대신 **범위를
      //   데이터까지 늘린다**. 눈금 · 격자는 scene 이 그리므로 범위는 늘 `ticks.domain` 이어야 한다. 선 · 면은 값이 모두
      //   범위 안일 때만 끈다 — 켜 두면 극값에 닿은 선의 바깥 절반이 DOM 에서만 잘렸고, 범위 밖 값 (넓힌 창의 합계 ·
      //   소수 둘째 자리로 깎인 고정 끝) 이 있는데 끄면 눈금과 표식의 비율이 어긋났다 (ADR-352). 막대는 늘 켠다.
      const [low, high] = ticks.domain;
      const slack = (high - low) * 1e-9;
      const clipValues =
        isBar ||
        data.some((row) =>
          keys.some((key) =>
            [(row as Record<string, unknown>)[key]]
              .flat()
              .some(
                (value) =>
                  typeof value === "number" &&
                  (value < low - slack || value > high + slack),
              ),
          ),
        );
      return (
        <Parent
          {...common}
          data={cartesianData}
          margin={margin}
          layout={horizontal ? "vertical" : "horizontal"}
          barCategoryGap="5%"
          barGap={isRange ? -band.bandwidth : barSlots.gap}
        >
          <XAxis
            hide
            type={horizontal ? "number" : isBar ? "category" : "number"}
            dataKey={horizontal ? undefined : isBar ? "category" : "position"}
            domain={horizontal ? [...ticks.domain] : positionDomain}
            allowDataOverflow={!horizontal || clipValues}
          />
          <YAxis
            hide
            type={horizontal && isBar ? "category" : "number"}
            dataKey={horizontal ? (isBar ? "category" : "position") : undefined}
            domain={horizontal ? positionDomain : [...ticks.domain]}
            allowDataOverflow={horizontal || clipValues}
          />
          {dotRing ? (
            <defs key="chart-dot-ring">
              {keys.map((key, si) => (
                <DotRingGradient
                  key={key}
                  id={`${gradientId}-dot-${si}`}
                  color={seriesVar(painted.series[si].seriesIndex)}
                  radius={metrics.pointRadius}
                  ring={dotRing}
                />
              ))}
            </defs>
          ) : null}
          {areaGradients &&
          areaGradients.gradients.size > 0 &&
          !decor.series ? (
            <defs>
              {[...areaGradients.gradients].map(([si, gradient]) => (
                <AreaGradient
                  key={si}
                  id={`${gradientId}-${si}`}
                  gradient={gradient}
                  color={seriesVar(painted.series[si].seriesIndex)}
                />
              ))}
            </defs>
          ) : null}
          {isBar && props.showTooltip ? (
            <ChartActiveBars
              key="chart-active-bars"
              id={`${fxId}-active`}
              scope={fxId}
              region={{ x: 0, y: 0, w: size.width, h: size.height }}
            />
          ) : null}
          {spotlight ? (
            <defs key="chart-spotlight">
              <ChartSpotlightRules scope={fxId} spotlight={spotlight} />
            </defs>
          ) : null}
          {(fxStripes || fxGlow || edgeFade) && !decor.series ? (
            <defs key="chart-fx">
              {fxStripes ? <ChartStripesDefs id={`${fxId}-mask`} /> : null}
              {edgeFade ? (
                <ChartFadeDefs
                  id={`${fxId}-fade`}
                  fade={edgeFade}
                  // 빗금 면은 mask 가 하나뿐이라 빗금 × 흐림을 한 mask 로 (`{id}-stripes`).
                  {...(fxStripes && props.chartType === "area"
                    ? { stripes: `${fxId}-mask-pattern` }
                    : {})}
                />
              ) : null}
              {fxGlow && !isBar
                ? keys.map((key, si) => (
                    <ChartGlowDefs
                      key={key}
                      id={`${fxId}-glow-${si}`}
                      color={seriesVar(painted.series[si].seriesIndex)}
                      region={{ x: 0, y: 0, w: size.width, h: size.height }}
                    />
                  ))
                : null}
              {/* 면 채우기의 빗금 · 선 (면의 위 경계선) 의 번짐 — 시리즈 class (`Area` · `Line` 의 layer) 로 가리킨다. */}
              <style>
                {[
                  // 끝 흐림 — Recharts 선 · 면의 곡선과 채움에 같은 mask (점 · 값 글자는 그대로). 진입 animation 은
                  //   그대로다 (곡선 shape 를 바꾸지 않는다).
                  edgeFade
                    ? `.${fxId}-edge .recharts-line-curve,.${fxId}-edge .recharts-area-curve,.${fxId}-edge .recharts-area-area{mask:url(#${fxId}-fade)}`
                    : "",
                  fxStripes && props.chartType === "area"
                    ? `.${fxId}-area .recharts-area-area{mask:url(#${edgeFade ? `${fxId}-fade-stripes` : `${fxId}-mask`})}`
                    : "",
                  ...(fxGlow && !isBar
                    ? keys.map(
                        (_, si) =>
                          `.${fxId}-s${si} .recharts-line-curve,.${fxId}-s${si} .recharts-area-curve{filter:url(#${fxId}-glow-${si})}`,
                      )
                    : []),
                ].join("")}
              </style>
            </defs>
          ) : null}
          {backdrop}
          {keys.map((key, si) => {
            const paint = seriesVar(painted.series[si].seriesIndex);
            // (ADR-327 Phase 2 — 선택 중인 선 · 면의 점은 Recharts 점 대신 위 overlay 가 그린다 — `selectionDots`.)
            const splitDots = selectionDots !== null;
            const labels = props.showValueLabels ? (
              <LabelList
                dataKey={`label${si}`}
                content={
                  isBar
                    ? (entry) => barLabel(entry, si)
                    : (entry) => pointLabel(entry, si)
                }
              />
            ) : null;
            if (isBar)
              return (
                <Bar
                  key={key}
                  dataKey={key}
                  name={seriesLabel(grid.series[si])}
                  className={seriesKey(si)}
                  fill={paint}
                  // 나란히 막대도 scene 의 칸 폭 (`bar.ts` slot) 을 준다 — 폭을 맡기면 Recharts 가 막대마다
                  //   정수로 반올림하고 묶음을 왼쪽에 붙여, 시리즈가 많을수록 묶음 사이 간격이 scene 과
                  //   갈렸다 (판독 2026-11-29: 4 시리즈 1.9px).
                  barSize={
                    isRange
                      ? band.bandwidth
                      : band.bandwidth > 0
                        ? barSlots.size
                        : undefined
                  }
                  shape={barShape}
                  // 막대 최소 길이 (reaviz `Bar` `minHeight`) — scene `applyBarMinLength` 가 같은 규칙을 옮겼다.
                  {...(barStyle.minHeight > 0
                    ? { minPointSize: barStyle.minHeight }
                    : {})}
                  // 배경 막대 (reaviz `GuideBar` — scene `buildBarMarks` 의 `guides`): 누적은 범주마다 하나라 첫 시리즈만.
                  {...(barStyle.guide && (!isRange || si === 0)
                    ? {
                        background: <GuideBarShape radius={barStyle.corners} />,
                      }
                    : {})}
                  {...animation}
                >
                  {/* 범주별 색일 때만 셀마다 Cell — 시리즈 색이면 Bar 의 fill 하나로 충분하다.
                    W800 에서 Cell 800개는 React 요소·props 병합 비용만 더한다 (ADR-210 P4). */}
                  {/* ADR-306 Phase 6 — 범주 단위 강조 (`grid.dimmed`) 도 셀마다 — scene `bar.ts` 와 같은 식. */}
                  {/* ADR-327 Phase 2 — 선택 밖 칸 (`painted.unselected`) 도 셀마다. 범례 흐리기 class 는 선택 전 색. */}
                  {props.colorBy === "category" ||
                  grid.dimmed ||
                  painted.unselected
                    ? data.map((_, ci) => {
                        const byCategory = props.colorBy === "category";
                        const color = markColorIndex(
                          painted,
                          ci,
                          painted.series[si].seriesIndex,
                          byCategory,
                          metrics.seriesCount,
                          si,
                        );
                        return (
                          <Cell
                            key={ci}
                            className={cellKey(
                              markColorIndex(
                                grid,
                                ci,
                                grid.series[si].seriesIndex,
                                byCategory,
                                metrics.seriesCount,
                              ),
                            )}
                            fill={seriesVar(color)}
                          />
                        );
                      })
                    : null}
                  {labels}
                </Bar>
              );
            // 점 + 바깥 고리 (scene 과 같은 `chartDotRing`), 고리가 없으면 흰 테두리 (`withDotHalo`).
            const dotLook = dotRing
              ? {
                  r: dotRing.radius + dotRing.width / 2,
                  fill: `url(#${gradientId}-dot-${si})`,
                  stroke: "none",
                  style: { stroke: "none" },
                }
              : { r: metrics.pointRadius, fill: paint, ...DOT_HALO_ATTRS };
            const lineProps = {
              dataKey: key,
              name: seriesLabel(grid.series[si]),
              type: curve,
              // ADR-306 Phase 6 — 나눠 칠한 선이 대신 그린다 (격자 층의 `data-chart-series-style`).
              stroke: decor.series ? "none" : paint,
              strokeWidth: metrics.lineWidth,
              strokeLinecap: "round" as const,
              strokeLinejoin: "round" as const,
              // 점 — 범주가 둘 이상이면 속성 객체로 준다: Recharts 는 객체의 `clipDot: false` 일 때만 점을
              //   plot 경계에서 자르지 않는다 (함수 · 요소는 늘 자른다). 선 · 면의 첫 · 마지막 점은 축 끝에
              //   놓여 (`edgeBand`) 자르면 반쪽이 된다 — scene (Canvas) 은 자르지 않는다. 범주가 하나면
              //   끝점을 하나 더 넣었으므로 (`_chartEndpoint`) 함수로 그 점을 뺀다 (점은 축 가운데).
              dot:
                !props.showDots || splitDots
                  ? false
                  : n > 1
                    ? {
                        ...dotLook,
                        fillOpacity: 0.85,
                        clipDot: false,
                        // 점은 Recharts 가 시리즈 층 밖 (z 층) 에 그려 층의 흐리기가 닿지 않는다 — 점마다 표시.
                        //   점 자리 first · last (`dotPosition`) 는 나머지를 CSS 로 숨긴다 (`ChartDotPositionStyle` —
                        //   Recharts 객체 점은 점마다 고를 수 없고, 함수 점은 축 끝 점을 자른다).
                        className:
                          dotPosition === "all"
                            ? seriesKey(si)
                            : `${seriesKey(si)} ${CHART_DOT_ONLY_CLASS[dotPosition]}`,
                      }
                    : (entry: {
                        cx?: number;
                        cy?: number;
                        payload?: Record<string, unknown>;
                      }) =>
                        entry.payload?._chartEndpoint ? (
                          <g />
                        ) : (
                          <Dot
                            className={seriesKey(si)}
                            cx={entry.cx}
                            cy={entry.cy}
                            {...dotLook}
                            fillOpacity={0.85}
                          />
                        ),
              // ADR-352 Phase 0R — 활성점은 Recharts 의 포인터 상태가 아니라 대상 hook 의 대상 하나에서 그린다
              //   (`ChartActivePoints` — 위 overlay). Recharts 점은 키보드 이동을 따라오지 않고 선을 나눠 칠하면
              //   (`stroke: none`) 칠을 잃는다.
              activeDot: false,
              // ADR-306 Phase 5 — scene 과 같은 규칙 (line 은 누적이어도 잇고, 누적 area 는 잇지 않는다).
              connectNulls:
                props.connectNulls === true &&
                (props.chartType !== "area" || stackMode === "none"),
              ...animation,
            };
            // 면 = gradient 채우기 + 위 경계선 (Recharts 는 면 path 와 위 곡선을 따로 그린다 — 선은 위
            //   곡선에만). scene `PathMark.fillGradient` · `strokeD` 와 같은 그림.
            const gradient = areaGradients?.gradients.get(si);
            return props.chartType === "area" ? (
              <Area
                key={key}
                {...lineProps}
                className={`${fxId}-area ${fxId}-edge ${fxId}-s${si} ${seriesKey(si) ?? ""}`}
                shape={areaGradients?.shapes.get(si) ?? AreaTopLineShape}
                fill={
                  decor.series
                    ? "none"
                    : gradient
                      ? `url(#${gradientId}-${si})`
                      : paint
                }
                fillOpacity={gradient ? 1 : 0.85}
              >
                {labels}
              </Area>
            ) : (
              <Line
                key={key}
                {...lineProps}
                className={`${fxId}-edge ${fxId}-s${si} ${seriesKey(si) ?? ""}`}
              >
                {labels}
              </Line>
            );
          })}
          {foreground}
        </Parent>
      );
    }
    const centerText = (y: number, hole: number, total: number) =>
      props.showTotal || props.centerLabel ? (
        <Customized
          component={() => (
            <CenterTotal live={centerLive}>
              {centerLabels(cx, y, hole, fontSize, {
                showTotal: props.showTotal,
                total,
                totalCaption: chartTotalCaption(props),
                totalText: formatValue,
                caption: props.centerLabel,
              }).map((mark, i) => renderText(mark, `center-${i}`))}
            </CenterTotal>
          )}
        />
      ) : null;
    // 원형 · radial 호 hover = 가리킨 호만 밝게 (reaviz `PieArc` · `RadialBar`, 7차 1번 — 막대와 같은 filter).
    const activeArc = <P extends object>(Shape: ComponentType<P>) =>
      chartActiveSector(
        `${fxId}-active-arc`,
        Shape,
        spotlight ??
          // (고리의 강조는 `RingFocus` — 밝히지 않는다.)
          (grouped ? { ...metrics.spotlight, arc: 1, arcShift: 0 } : undefined),
      );
    const activeArcDefs = props.showTooltip ? (
      <ChartActiveArcs
        key="chart-active-arcs"
        id={`${fxId}-active-arc`}
        region={{ x: 0, y: 0, w: size.width, h: size.height }}
        {...(spotlight ? { spotlight } : {})}
      />
    ) : null;
    if (props.chartType === "pie") {
      const pieShape = chartPieShape(props);
      // 값 라벨 = 바깥 링의 원 밖 이름표 — 원 반지름 · 이름표 자리는 scene 과 같은 함수 (`buildPieMarks` →
      //   `pieOutsideLabels`, 2026-11-30). 원을 옮긴 plot 도 scene 과 같은 식 (`computeChartScene` 의 pie 분기).
      const pieY = cy - (plot.y + plot.h / 2);
      const piePlot = pieSpanPlot(
        pieY === 0 ? plot : { ...plot, y: r2(plot.y + pieY) },
        pieShape.half,
      );
      const pieCy = pieShape.half ? piePlot.y + piePlot.h / 2 : cy;
      // 조각 모양 (reaviz `PieArcSeries` 의 `padAngle` · `padRadius` · `cornerRadius` · `explode`, 2026-12-01) — 각도 틈은
      //   Recharts `paddingAngle` (scene 과 같은 분배), 틈 반지름 · 모서리 · 값 비례 반지름은 scene 과 같은 path 함수를
      //   그리는 조각 shape.
      const customSlice =
        pieShape.cornerRadius > 0 || pieShape.explode || pieShape.padRadius > 0;
      const pieScene = buildPieMarks({
        grid,
        plot: piePlot,
        seriesCount: metrics.seriesCount,
        showValueLabels: props.showValueLabels,
        labelText,
        innerRadius: props.innerRadius,
        showTotal: false,
        totalCaption: "",
        stackMode,
        fontSize,
        shape: pieShape,
      });
      const outer = pieOuterRadius(piePlot, fontSize, props.showValueLabels);
      const inner =
        (outer * Math.min(90, Math.max(0, props.innerRadius))) / 100;
      const count = stackMode === "none" ? 1 : keys.length;
      const ring = (outer - inner) / count;
      const total = grid.series
        .slice(0, count)
        .reduce(
          (sum, series) =>
            sum +
            grid.categories.reduce(
              (subtotal, category, ci) =>
                subtotal + Math.abs(series.values.get(ci) ?? 0),
              0,
            ),
          0,
        );
      const pies: ReactNode[] = [];
      for (let si = 0; si < count; si++) {
        const slices = grid.categories.flatMap((category, ci) => {
          const raw = grid.series[si].values.get(ci);
          if (!raw) return [];
          return [
            {
              category,
              categoryIndex: ci,
              raw,
              magnitude: Math.abs(raw),
              label: labelText(ci, raw),
            },
          ];
        });
        const ro = outer - si * ring,
          ri = count > 1 ? ro - ring + 2 : inner;
        if (ro <= ri) continue;
        const maxMagnitude = Math.max(0, ...slices.map((s) => s.magnitude));
        // 틈 반지름 (reaviz `padRadius`, 3단계 D4a) — Recharts 틈은 0, 변은 조각 shape 가 민다 (scene `buildPieMarks`).
        const radial = pieShape.padRadius > 0 && slices.length > 1;
        const SliceShape = customSlice
          ? pieSliceShape(ro, ri, maxMagnitude, pieShape, radial)
          : null;
        pies.push(
          <Pie
            key={keys[si]}
            data={slices}
            dataKey="magnitude"
            nameKey="category"
            cx={cx}
            cy={pieCy}
            outerRadius={ro}
            innerRadius={ri}
            startAngle={pieShape.half ? 180 : 90}
            endAngle={pieShape.half ? 0 : -270}
            stroke="none"
            fillOpacity={0.85}
            // Tab 자리는 그림 상자 하나다 (`data-chart-targets`) — Recharts Pie 의 뿌리 묶음 (기본 `tabIndex` 0) 은
            //   이름 없는 둘째 Tab 자리가 된다.
            rootTabIndex={-1}
            paddingAngle={radial ? 0 : pieShape.padAngle}
            {...(props.showTooltip
              ? {
                  shape: SliceShape ? activeArc(SliceShape) : activeArc(Sector),
                }
              : SliceShape
                ? { shape: SliceShape }
                : {})}
            {...animation}
          >
            {slices.map((slice) => {
              // (ADR-327 Phase 2 — 선택 밖 조각 (고리 = 격자 시리즈 자리) 은 neutral, 범례 흐리기 class 는 선택 전 색.)
              const color = categoryColorIndex(
                slice.categoryIndex,
                metrics.seriesCount,
                grid,
              );
              return (
                <Cell
                  key={slice.categoryIndex}
                  className={cellKey(color)}
                  fill={seriesVar(
                    markColorIndex(
                      painted,
                      slice.categoryIndex,
                      0,
                      true,
                      metrics.seriesCount,
                      si,
                    ),
                  )}
                />
              );
            })}
            {props.showValueLabels && si > 0 && (
              <LabelList
                dataKey="label"
                content={(entry) =>
                  pieLabel(
                    entry,
                    slices[entry.index ?? -1]
                      ? categoryColorIndex(
                          slices[entry.index!].categoryIndex,
                          metrics.seriesCount,
                          grid,
                        )
                      : undefined,
                  )
                }
              />
            )}
          </Pie>,
        );
      }
      return (
        <PieChart {...common} margin={{ left: 0, right: 0, top: 0, bottom: 0 }}>
          {activeArcDefs}
          {pies}
          {pieScene.outsideLabels.length > 0 && (
            <Customized
              key="pie-labels"
              component={
                <PieOutsideLabels
                  leaders={pieScene.leaders}
                  labels={pieScene.outsideLabels}
                  fadeDelay={
                    animation.isAnimationActive
                      ? animation.animationBegin + animation.animationDuration
                      : null
                  }
                  keyed={cellFocus}
                />
              }
            />
          )}
          {foreground}
          {centerText(
            pieCenterTextY(pieCy, count > 1 ? inner + 2 : inner, pieShape.half),
            count > 1 ? inner + 2 : inner,
            total,
          )}
        </PieChart>
      );
    }
    if (props.chartType === "radar") {
      // 채우기 = 중심에서 바깥으로 옅게 → 진하게 · 선 = 꼭짓점을 잇는 다각형 또는 닫힌 곡선 — scene 과 같은 함수
      //   (`radarFillGradient` · `radarPath`, 2026-11-30). 곡선은 Recharts 의 animation 중 점에도 그린다 (shape).
      const radarGradient = radarFillGradient(
        {
          x: cx,
          y: cy,
          outer: polarRadius,
          inner: hole,
        },
        // 균일 채움 (`shapeGradient: false`) — scene `buildRadarMarks` 와 같은 값.
        props.shapeGradient === false,
      );
      const radarSmooth = props.curve === "monotone";
      const radarShape = (shapeProps: {
        points?: readonly { x: number; y: number }[];
        fill?: string;
        stroke?: string;
        strokeWidth?: number;
      }) => (
        <path
          className="recharts-polygon"
          d={radarPath(shapeProps.points ?? [], radarSmooth)}
          fill={shapeProps.fill}
          stroke={shapeProps.stroke}
          strokeWidth={shapeProps.strokeWidth}
          strokeLinejoin="round"
        />
      );
      return (
        <RadarChart
          {...common}
          data={data}
          cx={cx}
          cy={cy}
          innerRadius={hole}
          outerRadius={polarRadius}
          startAngle={90}
          endAngle={-270}
          margin={{ left: 0, right: 0, top: 0, bottom: 0 }}
        >
          <PolarAngleAxis dataKey="category" tick={false} axisLine={false} />
          <PolarRadiusAxis
            domain={[
              Math.max(0, ticks.domain[0]),
              radarFlatDomain ? 1 : Math.max(0, ticks.domain[1]),
            ]}
            tick={false}
            axisLine={false}
          />
          {props.fillArea ? (
            <defs>
              {keys.map((key, si) => (
                <AreaGradient
                  key={key}
                  id={`${gradientId}-radar-${si}`}
                  gradient={radarGradient}
                  color={seriesVar(painted.series[si].seriesIndex)}
                />
              ))}
            </defs>
          ) : null}
          {backdrop}
          {n >= 3 &&
            keys.map((key, si) => (
              <Radar
                key={key}
                dataKey={key}
                name={seriesLabel(grid.series[si])}
                className={seriesKey(si)}
                fill={
                  props.fillArea ? `url(#${gradientId}-radar-${si})` : "none"
                }
                stroke={seriesVar(painted.series[si].seriesIndex)}
                strokeWidth={metrics.strokeWidth}
                shape={radarShape}
                // (가리킴 강조는 도형과 점을 같이 키운다 — Recharts 의 활성점은 제자리에 남는다.)
                activeDot={!grouped}
                dot={
                  // (ADR-327 Phase 2 — 선택 중이면 모든 꼭짓점을 위 overlay 가 그린다: neutral 점이 아래.)
                  !props.showDots || selectionDots !== null
                    ? false
                    : painted.unselected?.[si]?.size
                      ? // (ADR-327 Phase 2 — 선택 밖 꼭짓점은 neutral. radar 점은 자르지 않아 함수 점으로 고른다.)
                        (dot: { cx?: number; cy?: number; index?: number }) => (
                          <Dot
                            key={dot.index}
                            className={seriesKey(si)}
                            cx={dot.cx}
                            cy={dot.cy}
                            r={dotRadius(metrics.strokeWidth)}
                            fill={seriesVar(
                              painted.unselected![si]!.has(dot.index ?? -1)
                                ? CHART_OTHERS_COLOR_INDEX
                                : painted.series[si].seriesIndex,
                            )}
                            {...RADAR_DOT_ATTRS}
                          />
                        )
                      : {
                          r: dotRadius(metrics.strokeWidth),
                          fill: seriesVar(painted.series[si].seriesIndex),
                          ...RADAR_DOT_ATTRS,
                          className: seriesKey(si),
                        }
                }
                {...animation}
              >
                {props.showValueLabels && (
                  <LabelList
                    dataKey={`label${si}`}
                    content={(entry) => radarLabel(entry, si)}
                  />
                )}
              </Radar>
            ))}
          {foreground}
        </RadarChart>
      );
    }
    const ringSpan = (polarRadius - hole) / n;
    const thickness = radialRingThickness(ringSpan);
    const gap = ringSpan - thickness;
    const shift = gap - Math.round(gap / 2);
    const start = Number.isFinite(props.startAngle) ? props.startAngle : 0;
    const rawSweep = props.endAngle - props.startAngle;
    const sweep = rawSweep > 0 && rawSweep < 360 ? rawSweep : 360;
    const d0 = Math.max(0, ticks.domain[0]),
      d1 = Math.max(d0, ticks.domain[1]);
    const clamp = (v: number) => Math.min(d1, Math.max(d0, v));
    const goals = radialGoals(grid);
    const radialData = data.map((row, ci) => {
      const scale = radialGoalScale(goals, ci, [d0, d1]);
      return {
        ...row,
        ...Object.fromEntries(
          keys.map((key, si) => {
            const range = bands[si].get(ci);
            return [
              key,
              range
                ? [clamp(range.from * scale), clamp(range.to * scale)]
                : [d0, d0],
            ];
          }),
        ),
      };
    });
    const total = bands
      .flatMap((ranges) => Array.from(ranges.values()))
      .reduce(
        (sum, range) =>
          sum +
          (range.to > range.from && clamp(range.to) > clamp(range.from)
            ? range.to - range.from
            : 0),
        0,
      );
    // 고리 색 — 시리즈 하나면 범주색 (scene `buildRadialMarks` 와 같은 판정 — 숨김 전 시리즈 수, ADR-327 Phase 2-d).
    const radialByCategory = gridSeriesCount(grid) <= 1;
    return (
      <RadialBarChart
        {...common}
        data={radialData}
        cx={cx}
        cy={cy}
        innerRadius={hole + shift}
        outerRadius={polarRadius + shift}
        startAngle={90 - start}
        endAngle={90 - start - sweep}
        barGap={-thickness}
        barCategoryGap={0}
        margin={{ left: 0, right: 0, top: 0, bottom: 0 }}
      >
        <PolarAngleAxis
          type="number"
          domain={[d0, d1]}
          tick={false}
          axisLine={false}
        />
        <PolarRadiusAxis
          type="category"
          dataKey="category"
          reversed
          tick={false}
          axisLine={false}
        />
        {activeArcDefs}
        {backdrop}
        {keys.map((key, si) => (
          <RadialBar
            key={key}
            dataKey={key}
            name={seriesLabel(grid.series[si])}
            className={seriesKey(si)}
            shape={
              props.showTooltip ? (
                activeArc(NonEmptyRadialSector)
              ) : (
                <NonEmptyRadialSector />
              )
            }
            barSize={thickness}
            fillOpacity={0.85}
            stroke="none"
            // 끝이 둥글다 (scene `radialCap`) — 한 고리에 조각이 여럿이면 각진 끝. 트랙도 Recharts 가 이 값을 쓴다.
            cornerRadius={radialCap(thickness, keys.length, props.cornerRadius)}
            background={si === 0 ? ringTrack : false}
            {...animation}
          >
            {data.map((_, ci) => {
              const color = markColorIndex(
                grid,
                ci,
                grid.series[si].seriesIndex,
                radialByCategory,
                metrics.seriesCount,
              );
              return (
                <Cell
                  key={ci}
                  className={cellKey(color)}
                  // (ADR-327 Phase 2 — 선택 밖 고리 조각은 neutral.)
                  fill={seriesVar(
                    markColorIndex(
                      painted,
                      ci,
                      painted.series[si].seriesIndex,
                      radialByCategory,
                      metrics.seriesCount,
                      si,
                    ),
                  )}
                />
              );
            })}
            {props.showValueLabels && (
              <LabelList
                dataKey={`label${si}`}
                content={(entry) => {
                  const ci = entry.index ?? 0,
                    range = bands[si].get(ci);
                  const box = entry.viewBox;
                  if (
                    !range ||
                    clamp(range.to) <= clamp(range.from) ||
                    !box ||
                    !("cx" in box)
                  )
                    return null;
                  // (scene 과 같은 각도 — 고리마다의 목표까지.)
                  const scale = radialGoalScale(goals, ci, [d0, d1]);
                  const angle = (v: number) =>
                    d1 > d0 ? (sweep * (clamp(v * scale) - d0)) / (d1 - d0) : 0;
                  const label = radialValueLabel(
                    { x: Number(box.cx), y: Number(box.cy) },
                    {
                      inner: Number(box.innerRadius),
                      outer: Number(box.outerRadius),
                    },
                    {
                      start: start + angle(range.from),
                      sweep: angle(range.to) - angle(range.from),
                    },
                    keys.length > 1,
                    labelText(ci, range.to - range.from),
                    fontSize,
                  );
                  if (!label) return null;
                  return keyedNode(
                    labelKey(si, ci, radialByCategory),
                    renderText(label, `radial-label-${ci}`),
                  );
                }}
              />
            )}
          </RadialBar>
        ))}
        {foreground}
        <Customized
          component={() => (
            <g>
              {radialHalfLabels(
                props,
                { x: cx, y: cy, outer: polarRadius, inner: hole },
                ticks.domain,
                fontSize,
                formatValue,
                grid,
              ).map((mark, i) => renderText(mark, `half-${i}`))}
            </g>
          )}
        />
        {centerText(radialCenterY(props, cy, hole), hole, total)}
      </RadialBarChart>
    );
  }, [
    legend,
    presentation.ok,
    presentation.diagnostics,
    fontSize,
    model.time,
    model.linear,
    model.input.categories.length,
    model.diagnostics,
    grid,
    painted,
    selectionDots,
    horizontal,
    plot,
    ticks,
    props.chartType,
    props.showAxis,
    props.innerRadius,
    props.gridType,
    props.gridLine,
    props.showSpokes,
    props.gridRings,
    props.fillGrid,
    props.orientation,
    props.legendPosition,
    props.showTooltip,
    props.curve,
    props.startAngle,
    props.endAngle,
    props.showTotal,
    centerLive,
    grouped,
    props.showValueLabels,
    props.colorBy,
    props.showDots,
    props.metric,
    props.fillArea,
    // ADR-306 Phase 5 — 보강 prop (배열은 직렬화 키 — 같은 내용의 재전송에 다시 그리지 않는다).
    props.centerLabel,
    props.connectNulls,
    props.endLabels,
    props.currentValue,
    props.sizeField,
    props.labelField,
    props.fit,
    sizeRangeKey,
    quadrantsKey,
    // ADR-306 Phase 6 — 띠 시작 · 띠 밖 점 (주석 · 강조 · 손익 색은 `decor` · `grid` 가 덮는다).
    props.bandFrom,
    props.outside,
    decor,
    presentation.referenceLines,
    n,
    tickText,
    legendBox,
    legendEntries,
    size,
    label,
    keys,
    data,
    radarFlatDomain,
    bands,
    reference?.back,
    formatValue,
    isRange,
    metrics.strokeWidth,
    metrics.lineWidth,
    metrics.gridDash,
    metrics.tickSize,
    metrics.axisOpacity,
    metrics.pointRadius,
    metrics.seriesCount,
    labelText,
    isBar,
    animation,
    stackMode,
    edge,
    areaGradients,
    gradientId,
  ]);
  // ADR-211 창 트랙 — layout 이 예약한 자리 (플롯 아래) 에 뷰 상태 Slider (`windowTrack.tsx`).
  //   ADR-216: thumb 2 — 손잡이 = 한쪽 경계, 본체 드래그 = 길이 보존 이동. clamp 는 모델과 같은 함수.
  const track = model.layout.windowTrack;
  const win = model.budget.window;
  const total = model.budget.n;
  const fitEff = model.budget.fitEff;
  // ADR-217 — `front` 기준선 overlay (Recharts svg 의 형제, 같은 좌표계, 입력 차단 0).
  // ADR-306 Phase 6 — 주석 위 층 · 범위 선택 띠 · 동기화 안내선도 같은 overlay (시리즈 위).
  const syncIndex = syncedId?.startsWith("band-")
    ? Number(syncedId.slice(5))
    : -1;
  // 가리킨 범주의 안내선 (툴팁을 켠 선 · 면 — 점선 `CHART_MARK_LINE`, 사용자 결정 2026-11-30 · radar — 중심에서 그 범주
  //   방향). 대상 hook 이 정한 범주 — Recharts 의 `cursor` 는 그 툴팁의 것이라 쓰지 않는다 (ADR-327 Phase 2).
  //   가리킴 강조에서는 실선 안내선이 대신한다 (`ChartSpotlightGuide` — 양 끝이 흐려진다).
  //   날짜로 묶어 가리키는 산점도 (`chartPointGroupsOn` — 대상이 범주 대상이다) 도 같은 안내선.
  const guide = chartHoverGuide(props, target, spotlight !== null, plot);
  const cursorMarks: Mark[] =
    guide?.kind === "dashed"
      ? [
          plotLine(plot, !horizontal, guide.at, {
            dash: chartGuideDash(guide.width),
            width: guide.width,
          }),
        ]
      : // (가리킴 강조의 radar 는 포인터 밑의 도형을 남긴다 — 축 안내선은 키보드로 가리킬 때만.)
        props.chartType === "radar" &&
          props.showTooltip &&
          (!grouped || pointing.byKeys)
        ? chartRadarGuide(target)
        : [];
  const bandMarks = bandRange
    ? {
        range: bandRange,
        centers,
        labels: grid.categories,
        values: primaryValues,
        acrossOf: (k: number) => geometry.value(primaryValues[k]!),
        plot,
        horizontal,
        dragging: brush.dragging,
        plain: overview,
        formatValue,
      }
    : null;
  const syncCursor =
    syncIndex >= 0 && centers[syncIndex] !== undefined
      ? {
          at: centers[syncIndex],
          plot,
          horizontal,
          text:
            primaryValues[syncIndex] !== undefined
              ? `${grid.categories[syncIndex]} · ${formatValue(primaryValues[syncIndex]!)}`
              : grid.categories[syncIndex],
        }
      : null;
  const showsBand = interacts || overview;
  const interactionMarks = [...cursorMarks];
  // ADR-352 Phase 0R — 가리킨 범주의 활성점 (선 · 면, 툴팁을 켠 Chart — 안내선과 같은 조건 · 같은 대상). 색은 선과 같은
  //   칠 격자에서 읽는다 (`painted` — 대상 scene 은 선택 없이 풀어 선택 밖 계열의 neutral 을 모른다, HC3).
  const hoverPoint = chartHoverPointOf(props, spotlight !== null);
  const activePoints = useMemo(
    () =>
      target?.points && props.showTooltip && hoverPoint !== "none"
        ? target.points.map((point) => ({
            ...point,
            series:
              // 막대의 점 (가리킴 강조) 은 그린 막대의 색 — 범주색 · 강조 밖 · 선택 밖 neutral (`Cell` 과 같은 식).
              props.chartType === "bar" && activeCategory !== null
                ? markColorIndex(
                    painted,
                    activeCategory,
                    painted.series[point.si]?.seriesIndex ?? point.series,
                    props.colorBy === "category",
                    metrics.seriesCount,
                    point.si,
                  )
                : // 산점도의 점 — 선택 밖 칠이 점 단위다 (`unselected` 의 범주 index), 그린 점과 같은 neutral.
                  point.ci !== undefined &&
                    painted.unselected?.[point.si]?.has(point.ci)
                  ? CHART_OTHERS_COLOR_INDEX
                  : (painted.series[point.si]?.seriesIndex ?? point.series),
          }))
        : null,
    [
      target,
      props.showTooltip,
      props.chartType,
      props.colorBy,
      activeCategory,
      painted,
      metrics.seriesCount,
      hoverPoint,
    ],
  );
  // ADR-352 Phase 1-C — 가리킴 강조의 선 · 면: 가리킨 범주의 앞 · 뒤 관측 사이만 계열 선을 다시 긋는다 (scene 이 실은
  //   `hoverLines` — 그린 선 표식). 끝 범주는 남은 한쪽만. 계열색은 활성점과 같이 칠 격자에서 읽는다.
  const spotlightLines = useMemo(() => {
    const lines = hoverScene?.hoverLines;
    if (!spotlight || !lines) return null;
    // ADR-352 Phase 3 — 고른 구간이 있으면 그 구간의 선이 남는다 (가리킨 자리보다 먼저).
    const [a, b] = bandRange
      ? [centers[bandRange.from]!, centers[bandRange.to]!]
      : [0, 0];
    const clip = bandRange
      ? horizontal
        ? { x: 0, y: a, w: size.width, h: b - a }
        : { x: a, y: 0, w: b - a, h: size.height }
      : activeCategory === null
        ? null
        : chartSpotlightClip(targets, activeCategory, horizontal, size);
    if (!clip) return null;
    return {
      lines: lines.map(({ si, mark }) =>
        mark.strokeSeries === undefined
          ? mark
          : {
              ...mark,
              strokeSeries:
                painted.series[si]?.seriesIndex ?? mark.strokeSeries,
            },
      ),
      clip,
    };
  }, [
    hoverScene,
    spotlight,
    activeCategory,
    bandRange?.from,
    bandRange?.to,
    centers,
    targets,
    horizontal,
    painted,
    size,
  ]);
  const front =
    presentation.ok &&
    ((reference && reference.front.length > 0) ||
      selectionDots !== null ||
      decor.over.length > 0 ||
      interactionMarks.length > 0 ||
      showsBand ||
      (guide !== null && guide.kind !== "dashed") ||
      spotlightLines !== null ||
      activePoints !== null) ? (
      <svg
        className="chart-decoration-front"
        data-chart-reference-front=""
        aria-hidden="true"
        width={size.width}
        height={size.height}
        style={{
          // 글자는 Recharts svg 의 형제라 차트 글자 크기를 여기서 받는다 (없으면 화면의 font-size).
          fontSize,
          position: "absolute",
          left: 0,
          top: 0,
          pointerEvents: "none",
          overflow: "visible",
        }}
      >
        {/* (정지한 층은 차트 상자에서 잘린다 — 그림 svg 와 같게, Canvas 도 같은 상자에서 자른다. 가리킨 동안의 층은
            밖으로 나온다.) */}
        <svg width={size.width} height={size.height} overflow="hidden">
          {selectionDots ? (
            // (ADR-327 Phase 2 — 선택 중인 선 · 면의 점: Recharts 점과 같은 칠 · 고리, neutral 점이 아래.)
            <g data-chart-selection-dots="">
              {selectionDots.map(({ si, mark, halo }, k) => (
                <path
                  key={`${si}-${k}`}
                  data-chart-selection-dot-series={si}
                  d={mark.d}
                  fill={seriesVar(mark.fillSeries ?? 0)}
                  fillOpacity={0.85}
                  {...(halo ? DOT_HALO_ATTRS : { stroke: "none" })}
                />
              ))}
            </g>
          ) : null}
          {reference?.front.map((mark, i) =>
            mark.kind === "text"
              ? renderText(mark, `reference-front-${i}`)
              : renderMark(mark, `reference-front-${i}`),
          )}
          {decor.over.length > 0 ? (
            <g data-chart-annotations="">
              {decor.over.map((mark, i) => renderMark(mark, `note-over-${i}`))}
            </g>
          ) : null}
        </svg>
        {interactionMarks.length > 0 || showsBand ? (
          <g data-chart-interaction="">
            {showsBand ? (
              <ChartBand
                band={bandMarks}
                cursor={syncCursor}
                line={plotLine}
                render={renderMark}
              />
            ) : null}
            {interactionMarks.map((mark, i) =>
              renderMark(mark, `interaction-${i}`),
            )}
          </g>
        ) : null}
        {guide && guide.kind !== "dashed" ? (
          <ChartSpotlightGuide
            id={`${fxId}-spot-guide`}
            at={guide.at}
            plot={guide.plot}
            horizontal={horizontal}
            fade={guide.kind === "plain" ? 0 : metrics.spotlight.guideFade}
            width={guide.width}
            point={guide.kind === "point"}
          />
        ) : null}
        {spotlightLines ? (
          <ChartSpotlightLines
            id={`${fxId}-spot-clip`}
            lines={spotlightLines.lines}
            clip={spotlightLines.clip}
          />
        ) : null}
        {activePoints ? (
          <ChartActivePoints
            points={activePoints}
            // 키보드로 가리킨 부분 (선택 · 실행을 켠 Chart) — 그 점만 표식을 남긴다: 고를 점이 보인다.
            focus={chartPartPoint(target, pointing.part)}
            {...chartActivePointLook(
              props.chartType,
              spotlight,
              metrics,
              hoverPoint,
            )}
          />
        ) : null}
      </svg>
    ) : null;
  // ADR-306 Phase 6 — 범위 선택 · ADR-327 Phase 2 — 가리킨 대상: 그림 상자 하나가 포인터 · 키를 받는다 (family host 와
  //   같은 틀 — `FamilySceneHost`). 확대 중이면 「Show all」 로 돌아온다 (Esc 도).
  const surface =
    targets.length > 0 ? (
      <div
        ref={setSurfaceEl}
        data-chart-targets=""
        data-chart-echo={fxId}
        {...(spotlight ? { "data-chart-spotlight": fxId } : {})}
        // 가리킨 점이 있다 — 가리킴 강조의 산점도 규칙이 읽는다 (날짜 묶음 · 점 하나 모두 점 구름을 흐린다).
        {...(spotlight && activePoints ? { "data-chart-pointing": "" } : {})}
        tabIndex={0}
        aria-label={label}
        style={{
          position: "relative",
          width: size.width,
          height: size.height,
          // (그림을 끄는 차트 — 축 글자가 골라지지 않게.)
          ...(brushMode || overview || zoom.panning
            ? { userSelect: "none" as const, WebkitUserSelect: "none" as const }
            : {}),
        }}
        {...pointing.listbox}
        onPointerDown={(event) => {
          pointing.handlers.onPointerDown?.(event);
          brush.handlers.onPointerDown?.(event);
        }}
        onPointerUp={(event) => {
          pointing.handlers.onPointerUp?.(event);
          brush.handlers.onPointerUp?.(event);
        }}
        onPointerCancel={brush.handlers.onPointerCancel}
        onLostPointerCapture={brush.handlers.onLostPointerCapture}
        onPointerMove={(event) => {
          brush.handlers.onPointerMove?.(event);
          pointing.handlers.onPointerMove(event);
        }}
        onPointerLeave={pointing.handlers.onPointerLeave}
        onBlur={pointing.handlers.onBlur}
        onFocus={pointing.handlers.onFocus}
        onKeyDown={pointing.handlers.onKeyDown}
      >
        <ChartActiveCategory.Provider
          // (고른 구간만 있으면 -1 — 선 · 면은 흐려지고 어느 범주도 가리키지 않는다.)
          value={
            activeCategory ??
            (bandRange && spotlight && hoverScene?.hoverLines ? -1 : null)
          }
        >
          {chart}
        </ChartActiveCategory.Provider>
        {/* ADR-352 Phase 0R — 위 층 (기준선 · 주석 · 안내선 · 활성점) 은 툴팁 아래다 (family host 와 같은 순서). 그림
            상자의 뒤 형제로 두면 툴팁 글자 위에 그려진다. */}
        {front}
        {pointing.options}
        {props.showTooltip ? (
          <ChartLegendEcho
            scope={fxId}
            legend={legend}
            target={target}
            grouped={grouped && props.chartType !== "radial"}
            {...(grouped && CHART_EMPHASIS[props.chartType]
              ? { opacity: metrics.spotlight[CHART_EMPHASIS[props.chartType]!] }
              : {})}
          />
        ) : null}
        {grouped && props.chartType === "radar" && targets[0]?.arc ? (
          <ChartShapeFocus
            look={metrics.spotlight}
            scope={fxId}
            keys={grid.series.map((s) => s.seriesIndex)}
            active={
              grid.series[target?.parts?.[pointing.part ?? -1]?.series ?? -1]
                ?.seriesIndex
            }
            opacity={metrics.spotlight.restMark}
            center={{ x: targets[0].arc.cx, y: targets[0].arc.cy }}
            solid={props.shapeGradient === false}
          />
        ) : null}
        {grouped && props.chartType === "radial" ? (
          <RingFocus
            look={metrics.spotlight}
            scope={fxId}
            active={activeCategory}
            opacity={metrics.spotlight.restPin}
            center={target?.arc}
          />
        ) : null}
        {chartAxisBadgeOf(props, spotlight !== null).category &&
        props.showTooltip &&
        target &&
        activeCategory !== null &&
        !horizontal &&
        // (범주 축이 있는 종류만 — 원형에는 배지가 설 축이 없다.)
        CHART_TOOLTIP_PLACEMENT_TYPES.has(props.chartType) ? (
          <ChartSpotlightPill
            at={target.x}
            center={pillCenter}
            top={plot.y + plot.h + metrics.spotlight.pillGap}
            text={target.axisLabel ?? target.title}
            titles={bandTitles}
            width={size.width}
            height={size.height}
            duration={metrics.spotlight.duration}
            weight={metrics.spotlight.pillWeight}
          />
        ) : null}
        {target && props.showTooltip ? (
          <ChartHoverTooltip
            detail={detail}
            plot={plot}
            horizontal={horizontal}
            pinned={pointing.pin.target !== null}
            target={target}
            size={size}
            at={pointing.at}
            // 위쪽 고정 (`tooltipPlacement: top`) — 범주 대상만 (점 대상은 포인터 옆 그대로). 막대는 그 범주의 띠 밖에
            //   둔다 (가리킨 막대와 값 끝 점을 덮지 않는다).
            {...(tooltipOnTop && activeCategory !== null
              ? {
                  top: plot.y,
                  ...(isBar && target.rect
                    ? {
                        span: {
                          from: target.rect.x,
                          to: target.rect.x + target.rect.w,
                        },
                      }
                    : {}),
                }
              : {})}
          />
        ) : null}
      </div>
    ) : brushMode ? (
      <div
        data-chart-brush={brushMode}
        style={{ display: "contents" }}
        {...brush.handlers}
        onKeyDown={(event) => {
          if (event.key === "Escape" && zoom.zoomed && !brush.range) {
            zoom.reset();
            return;
          }
          brush.handlers.onKeyDown?.(event);
        }}
      >
        {chart}
      </div>
    ) : (
      chart
    );
  // (도구 줄이 「All」 을 가진다 — 없으면 떠 있는 버튼이 모서리에 선다.)
  const resetFloats = zoom.zoomed && !chartRangeToolsOn(props);
  const controls =
    overview || zoom.zoomed || chartToolsOn(props) ? (
      <ChartRangeControls
        // (그림의 짜임이 바뀌어도 — 창 · 빈 그림 — 같은 도구 줄이다: 열어 둔 표가 닫히지 않는다.)
        key="tools"
        view={zoom}
        props={props}
        size={size}
        metrics={metrics}
        surface={surfaceEl}
        pointOf={chartScenePoint}
        {...(source?.hold ? { hold: source.hold } : {})}
        moment={{
          label,
          props: viewProps,
          rows: viewRows,
          metrics: inputMetrics,
          view: {
            windowStart,
            ...(windowEnd !== undefined ? { windowEnd } : {}),
            windowControl: true,
            ...(selectedKeys ? { selectedKeys } : {}),
            ...(hiddenSeries ? { hiddenSeries } : {}),
          },
          range: zoom.range,
          kit: CHART_EXPORT_KIT,
          early: source?.early,
        }}
        plot={plot}
        horizontal={horizontal}
        {...(overview
          ? {
              overview: {
                centers,
                labels: grid.categories,
                shown: overviewRange,
                onChange: zoomToBands,
              },
            }
          : {})}
      />
    ) : null;
  // ADR-327 Phase 4 — 범례 토글 (그림 영역 listbox 밖의 형제 — listbox 의 자식은 option 뿐).
  const toggles =
    legendToggle || legend?.overflow ? (
      <ChartLegendToggles legend={legend} toggle={legendToggle} />
    ) : null;
  // ADR-352 Phase 2 — 고정 버튼 · 대화상자 (그림 영역 listbox 밖의 형제).
  const pinButton =
    targets.length > 0 && props.tooltipPin ? (
      <ChartPinButton
        {...detail}
        pin={pointing.pin}
        offset={resetFloats ? 84 : 0}
      />
    ) : null;
  // (그림 상자가 있으면 위 층은 그 안에 있다 — 위의 `surface`.)
  const linked =
    reports || syncGroup ? (
      <ChartLinked
        view={zoom}
        props={props}
        rows={viewRows}
        targets={targets}
        target={target}
        shown={overviewRange}
        onReceive={setSyncedId}
        {...(syncScope ? { scope: syncScope } : {})}
        {...(reports ? { reports } : {})}
      />
    ) : null;
  const frontOutside = targets.length > 0 ? null : front;
  if (!track || !win || total <= fitEff || !presentation.ok)
    return front ||
      linked ||
      controls ||
      toggles ||
      pinButton ||
      surface !== chart ? (
      <>
        {linked}
        {surface}
        {frontOutside}
        {controls}
        {pinButton}
        {toggles}
      </>
    ) : (
      chart
    );
  return (
    <>
      {linked}
      {surface}
      {controls}
      {pinButton}
      {frontOutside}
      {toggles}
      {renderWindowTrack({
        track,
        start: win.start,
        end: win.end,
        n: total,
        onChange: (start, end) => {
          const next = clampWindowRange(start, end, total, fitEff);
          setWindow(next.start, next.end);
        },
      })}
    </>
  );
}
