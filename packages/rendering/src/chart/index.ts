/**
 * ADR-194 — 차트 기하 SSOT 배럴.
 *
 * `packages/rendering` 에 사는 이유: workspace 의존이 shared→rendering 단방향이라
 * (`packages/shared/package.json`, rendering 은 shared 미의존) Skia primitive 가 사는
 * rendering 에 두어야 shared 의 DOM 렌더러가 import 할 수 있다. shared 에 두면
 * skiaPrimitives → shared 가 순환이 된다 (review round 1 h1).
 */
export * from "./types";
// ADR-306 — family 등록 · 지연 로드 (계산 코드는 family chunk — 여기서 `./families/kpi` 를 export 하지 않는다).
export {
  chartFamilyAvailable,
  chartFamilyEpoch,
  chartFamilyError,
  getChartFamily,
  loadChartFamily,
  subscribeChartFamilies,
} from "./families/registry";
export type {
  ChartCamera,
  ChartFamily,
  ChartTurn,
  ChartVisitInput,
  ChartVisitKit,
} from "./families/types";
export {
  CHART_PAINT_FALLBACK_TOKENS,
  chartPaintToken,
  chartPaintVar,
} from "./paint";
export {
  CHART_INK_LUMINANCE,
  chartInkComposite,
  chartInkGradientMean,
  chartInkCss,
  chartInkIsWhite,
} from "./ink";
export {
  CHART_NO_DATA_TEXT,
  chartEmptyScene,
  chartPendingScene,
} from "./sceneStates";
export {
  CHART_UNCONNECTED_TEXT,
  chartSkeletonMissing,
  chartUnconnected,
  computeChartSkeletonScene,
} from "./skeletonScene";
export { chartFrame } from "./frame";
export {
  chartLegendEntries,
  chartValueLabelBox,
  legendColorsByCategory,
} from "./layout";
export type { ChartFrame } from "./frame";
export {
  CHART_REFERENCE_DASH,
  CHART_REFERENCE_FALLBACK_TOKEN,
  buildPolarReferenceLineMarks,
  buildReferenceLineMarks,
} from "./marks/referenceLine";
export type {
  PolarReferenceLineInput,
  ReferenceLineInput,
  ReferenceLineMarks,
} from "./marks/referenceLine";
export * from "./arcWidth";
export * from "./chartKinds";
export { fieldKey } from "./fieldRef";
// ADR-352 Phase 3 — 구간 (확대 · 이동 · 개요 · 연동) 과 도구 줄.
export * from "./range";
export * from "./rangeMoves";
// ADR-352 Phase 4 — 대량 정적 파일.
export * from "./largeRows";
// ADR-352 Phase 5 — 드릴다운의 자리 · 표의 행.
export * from "./drill";
export * from "./tableRows";
export {
  chartCrumbBox,
  chartHoldGlyph,
  chartMenuGlyph,
  chartRangeToolBoxes,
  chartVisitToolBoxes,
  CHART_OVERVIEW_HANDLE,
  CHART_RANGE_TOOL_RADIUS,
  withRangeControlMarks,
} from "./rangeTools";
export type { ChartRangeTool, ChartRangeToolBox } from "./rangeTools";
export * from "./authoring";
export * from "./roles";
export * from "./selection";
export * from "./selectionPaint";
// ADR-328 — 레이어 모듈은 타입만 내보낸다 (값은 family chunk 가 직접 import — HC4, `adr328Layers.test.ts`).
export type * from "./layerGroups";
export type * from "./layers";
// ADR-328 Phase 2 — 직교 레이어의 연결 타입 · 판정 (조립은 family chunk).
export {
  CHART_LAYER_OPEN_BASES,
  chartFamilyNeeded,
  chartFaceted,
  chartPartsMissing,
  chartPartsNeeded,
  chartHasLayers,
} from "./layerModel";
export type {
  CartesianLayerDraw,
  CartesianLayerHook,
  CartesianLayerPlan,
  ChartLayerModel,
} from "./layerModel";
export * from "./options";
export * from "./hiddenSeries";
export * from "./highlightOptions";
// ADR-352 Phase 1-C — 가리킴 표시를 읽는 종류 · 판정 (scene · 옵션 목록 · DOM host 공용).
export * from "./hoverKinds";
export * from "./hoverGeometry";
export * from "./pillColumns";
export * from "./targetDetail";
export * from "./seriesItems";
export {
  CHART_TONE_TOKENS,
  chartColorUsers,
  defaultColorSlots,
  isChartToneToken,
  layerColorClaims,
  layerColorSlots,
  releaseChartColor,
  usedColorTokens,
} from "./colorSlots";
export {
  chartCategoryColorItems,
  type ChartCategoryColorItem,
} from "./categoryColors";
export * from "./runtimeData";
export {
  approxTextWidth,
  bandScale,
  clampLabelCenter,
  edgeBand,
  labelWidthUpper,
  formatTick,
  linearScale,
  niceTicks,
  r2,
} from "./scales";
export { toFiniteNumber } from "./finite";
export type { BandScale, LinearScale, TickResult } from "./scales";
export {
  buildSeriesGrid,
  seriesLabel,
  stackBands,
  stackRangeEdges,
  stackedAreaCategoryRanges,
  stackedAreaRuns,
  stackedRunsDiffer,
  stackRangesBySeries,
  valueExtent,
} from "./series";
export type {
  SeriesData,
  SeriesGrid,
  SeriesGridProps,
  StackMode,
  StackRange,
} from "./series";
export {
  CHART_AGGREGATE_SUFFIX,
  CHART_AUTO_NUMBER_FORMAT,
  CHART_BUDGET_AGGREGATES,
  CHART_BUDGET_AXES,
  CHART_BUDGET_OVERFLOWS,
  CHART_OTHERS_LABEL,
  CHART_CURRENCY_CANDIDATES,
  CHART_SERIES_TOKEN_PREFIX,
  chartValueFormatter,
  formatChartNumber,
  resolveNumberPresentation,
  isSupportedCurrency,
  chartCategoryIdentity,
  isChartCategoryIdentity,
  chartLayerIdentity,
  chartLevelIdentity,
  chartPathIdentity,
  chartSignIdentity,
  isChartShapeIdentity,
  parseSeriesIdentity,
  resolveChartPresentation,
  seriesIdentity,
  seriesTokenIndex,
  seriesTokenName,
} from "./presentation";
export type {
  ChartNumberContext,
  ChartSeriesSource,
  ResolvedBudgetSettings,
  ResolvedChartPresentation,
  ResolvedNumberFormat,
  ResolvedSeriesConfig,
} from "./presentation";
export {
  barFillGradient,
  barRangeLine,
  chartBarBase,
  barRectPath,
  type BarCorners,
  barValueLabel,
  buildBarMarks,
  CHART_GUIDE_BAR_OPACITY,
  chartBarPadding,
  chartBarSlots,
  chartBarOptions,
  chartBarStyle,
  chartStackExtent,
  stackSegmentCorners,
  stackSegmentBox,
  STACKED_BAR_GRADIENT_STOPS,
  stackedBarGradient,
} from "./marks/bar";
export type {
  ChartBandPadding,
  ChartBarStyle,
  ChartRangeLinePosition,
} from "./marks/bar";
export {
  CHART_GLOW_SIGMA,
  CHART_STRIPE_SPACING,
  CHART_STRIPE_WIDTH,
  chartGlow,
  chartGlowPad,
  chartStripeLines,
  withChartEffects,
} from "./marks/effects";
export type { ChartGlowSpec } from "./marks/effects";
export { CHART_PATTERN_TILES } from "./marks/pattern";
export { CHART_MARK_PATTERNS, isChartMarkPattern } from "./markPatterns";
export type { BarMarks } from "./marks/bar";
export {
  bandCenter,
  buildLineMarks,
  seriesAxialPoints,
  seriesPoints,
  splitRuns,
  pointValueLabel,
} from "./marks/line";
export type { AxialSeriesPoint, LineMarks, SeriesPoint } from "./marks/line";
export {
  areaFillGradient,
  centerFillGradient,
  buildAreaMarks,
  resolveAreaStack,
} from "./marks/area";
export type { AreaOutline } from "./marks/area";
export type { AreaMarks } from "./marks/area";
export {
  buildDotMarks,
  buildSelectionDotMarks,
  neutralDotsFirst,
  chartDotPosition,
  activeDotGlyphPath,
  chartDotRing,
  circlePath,
  dotRadius,
  dotsAt,
  CHART_DOT_HALO,
  withDotHalo,
} from "./marks/dots";
export type { ChartDotPosition, ChartDotRing } from "./marks/dots";
export { chartEdgeFade } from "./marks/gradientStops";
export {
  buildSeriesExtraMarks,
  SIZE_RANGE_DEFAULT,
} from "./marks/seriesExtras";
export { linearFit } from "./marks/fit";
export type { SeriesExtraInput, SeriesExtraMarks } from "./marks/seriesExtras";
// ADR-306 Phase 6 — 공통 상호작용 (강조 · 주석 · 손익 색 · 예측 파선).
export { buildSeriesDecor, primarySeries } from "./marks/seriesDecor";
export {
  chartTimeParser,
  gridSeriesCount,
  readField,
  readSeriesKey,
  rowCategoryLabel,
} from "./series";
export { isChartAnnotation } from "./marks/annotations";
export { plotLine } from "./marks/seriesStyle";
export {
  buildWindowTrackMarks,
  CHART_WINDOW_THUMB,
  CHART_WINDOW_TRACK_BAR,
} from "./marks/windowTrack";
export { curveCommands, monotoneTangents, toScreen } from "./curves";
export type { AxialPoint, ScreenPoint } from "./curves";
export {
  angleScale,
  circlePathAt,
  polarPoint,
  polygonPath,
  radiusScale,
} from "./polar";
export type { AngleScale, PolarPoint, RadiusScale } from "./polar";
export {
  buildPolarAxes,
  polarLabelAnchor,
  polarLabelStride,
} from "./polarAxes";
export type { PolarAxesInput, PolarCenter } from "./polarAxes";
export {
  arcPath,
  arcSlicePath,
  buildPieMarks,
  centerLabels,
  centerTotalLabels,
  chartTotalCaption,
  chartPieShape,
  pieOuterRadius,
  pieSpanPlot,
  pieCenterTextY,
  pieSliceOuter,
  roundedSlicePath,
  paddedSlicePath,
} from "./marks/pie";
export {
  buildRadarMarks,
  radarCurve,
  radarFillGradient,
  radarPath,
  withRadarDotRing,
} from "./marks/radar";
export {
  buildRadialMarks,
  radialGoals,
  radialGoalScale,
  radialHalfLabels,
  radialCenterY,
  radialValueLabel,
  RADIAL_RING_PADDING,
  radialCap,
  radialRingThickness,
} from "./marks/radial";
export type { RadialMarkInput, RadialMarks, RadialRing } from "./marks/radial";
export type { RadarMarkInput, RadarMarks } from "./marks/radar";
export type { ChartPieShape, PieHit, PieMarks } from "./marks/pie";
export {
  buildAxes,
  CHART_GRID_STRIPE_OPACITY,
  CHART_TICK_ELLIPSIS_LENGTH,
  ellipsizeTick,
  labelStride,
  resolveAxisOptions,
} from "./axes";
export type { AxisOptions } from "./axes";
export {
  buildBandTooltip,
  buildPolarBandTooltip,
  buildRadialTooltip,
  buildRingTooltip,
  chartTooltipTargets,
  hitTooltipBand,
  seriesGoalEntry,
} from "./tooltip";
export type { LegendEntry } from "./legend";
export type { TooltipValueFormatter } from "./tooltip";
export {
  buildLegend,
  legendExtent,
  legendItemWidth,
  LEGEND_ITEM_GAP,
  LEGEND_CHART_GAP,
  LEGEND_LABEL_GAP,
  LEGEND_ROW_GAP,
  LEGEND_SWATCH_H,
  LEGEND_SWATCH_W,
} from "./legend";
// 기본값 · rule 채널 해석 — 첫 화면이 읽는다 (계산 모듈을 거치지 않고 `metrics.ts` 에서 바로).
export {
  CHART_BUDGET_DEFAULTS,
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  CHART_DEFAULT_SERIES_COUNT,
  chartMetricFontSize,
  chartMetricPx,
  mergeBudgetMetrics,
  resolveChartMetrics,
  resolveChartPalette,
} from "./metrics";
export type { ChartBudgetMetrics, ChartRuleChannel } from "./metrics";
export {
  CHART_INVALID_SETTINGS_TEXT,
  CHART_TICK_COUNT,
  computeChartScene,
  chartEdgeToEdge,
  chartWantsTargets,
  resolveCategoryBand,
  resolveChartLayout,
  skiaTextAnchorX,
  toSkiaTextGeometry,
  withChartPropMetrics,
} from "./computeChartScene";
export type { ChartLayout, SkiaTextGeometry } from "./computeChartScene";
// ADR-211 — 표시 예산 · 모델 층
export {
  CHART_OTHERS_COLOR_INDEX,
  chartToneColor,
  chartToneOfColor,
  CHART_OTHERS_FALLBACK_TOKEN,
  CHART_OTHERS_KEY,
  aggregateBuckets,
  applyBudget,
  applyWindow,
  bucketBounds,
  bucketLabel,
  categoryColorIndex,
  groupOthers,
  markColorIndex,
  parseIsoStrict,
  pickCategories,
  resolveAxisKind,
  selectExtrema,
  supportsBudgetMode,
  budgetSweep,
  capRows,
  clampWindowRange,
  clampWindowStart,
  defaultBudgetMode,
  markFactor,
  polarCenterY,
  polarGeometry,
  resolveDisplayBudget,
  resolveFitEff,
  slotFit,
} from "./budget";
export type {
  AppliedBudget,
  ChartAxisKind,
  ChartBudgetGeometry,
  ChartBudgetMode,
  ExtremaSelection,
  ExtremaStep,
  OthersResult,
  ChartWindow,
  DisplayBudget,
  DisplayBudgetInput,
} from "./budget";
export { resolveChartModel } from "./model";
export type { ChartModel, ChartModelView } from "./model";
// ADR-216 — 시간 interval · 눈금 · 지시자 형식 (d3 규칙 이식, 외부 의존 0)
export {
  DURATION_DAY,
  DURATION_HOUR,
  DURATION_MINUTE,
  DURATION_MONTH,
  DURATION_SECOND,
  DURATION_WEEK,
  DURATION_YEAR,
  millisecond,
  unixDay,
  utcDay,
  utcDayOfYear,
  utcHour,
  utcMinute,
  utcMonth,
  utcSecond,
  utcWeek,
  utcYear,
} from "./timeIntervals";
export type { TimeInterval } from "./timeIntervals";
export { niceTime, tickStep, timeTickInterval, timeTicks } from "./timeTicks";
export type {
  TimeGranularity,
  TimeTickInterval,
  TimeTickResult,
} from "./timeTicks";
export {
  TIME_LOCALE_EN_US,
  TIME_LOCALE_KO_KR,
  formatTime,
  parseTime,
  resolveTimeLocale,
  timeLabelFormats,
} from "./timeFormat";
export type { TimeLabelFormats, TimeLocale } from "./timeFormat";
export {
  positionBand,
  resolveTimeAxisModel,
  timeAxisTwoTier,
  timeBoundaryInterval,
  timeScaleFor,
  timeTickCount,
} from "./timeAxis";
export type { ChartTimeAxisModel, TimeTickLabel } from "./timeAxis";
export { resolveDimensionParser } from "./series";
export { CHART_DIMENSION_SCALES } from "./presentation";
export type { ResolvedDimensionSettings } from "./presentation";
// ADR-217
export {
  CHART_REFERENCE_LAYERS,
  CHART_REFERENCE_LINES_MAX,
  CHART_REFERENCE_LINE_TYPES,
  CHART_REFERENCE_LINE_TYPES_SUPPORTED,
} from "./presentation";
export type { ResolvedReferenceLine } from "./presentation";
export { firstReferenceValue, referenceValues, referenceXAt } from "./series";

export { chartHint, chartHintOf, type ChartHint } from "./hint";
export { legendItemKey } from "./legend";
