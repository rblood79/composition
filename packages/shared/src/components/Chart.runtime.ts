/** ADR-209: 공통 collection rows를 소비하는 lazy Recharts runtime 컨테이너.
 * Builder의 Canvas scene은 유지하며, Preview/Publish는 같은 adapter를 사용한다.
 * CSS base class와 variant 토큰은 이 경계에서 유지한다 (공개 size 축은 ADR-306 에서 삭제).
 */

import type { ChartSyncScope } from "./chart/chartSync";
import type {
  ChartAnimationEasing,
  ChartColorBy,
  ChartCurve,
  ChartLabelKey,
  ChartGridLine,
  ChartLegendPosition,
  ChartOrientation,
  ChartRow,
  ChartStackType,
  ChartType,
  PolarGridType,
  ChartProps as SpecChartProps,
} from "@composition/rendering";

import React from "react";

import type { DataBinding } from "../types";

export interface ChartProps {
  isAnimationActive?: boolean;
  animationBegin?: number;
  animationDuration?: number;
  animationEasing?: ChartAnimationEasing;
  chartType?: ChartType;
  dimension?: string;
  metric?: string;
  color?: string;
  orientation?: ChartOrientation;
  stackType?: ChartStackType;
  curve?: ChartCurve;
  showDots?: boolean;
  showValueLabels?: boolean;
  colorBy?: ChartColorBy;
  innerRadius?: number;
  /** radar 격자 모양 (ADR-207) */
  gridType?: PolarGridType;
  /** radar 스포크 표시 (shadcn `PolarGrid radialLines`) */
  showSpokes?: boolean;
  /** 동심 격자 링 개수 (0=값 눈금 따름) */
  gridRings?: number;
  /** 가장 바깥 격자 링 채우기 */
  fillGrid?: boolean;
  /** radar 다각형 채우기 (false=선만) */
  fillArea?: boolean;
  /** radial 값 호의 각도 범위 (도, 12시=0 시계). 반원 게이지 = 0~180 */
  startAngle?: number;
  endAngle?: number;
  /** 마크 위 레이블 내용 — 값 또는 범주명 */
  labelKey?: ChartLabelKey;
  showTotal?: boolean;
  showTooltip?: boolean;
  showAxis?: boolean;
  /** 격자선 — 없음 · 점선 · 실선 (기본 none). */
  gridLine?: ChartGridLine;
  showLegend?: boolean;
  legendPosition?: ChartLegendPosition;
  // ── ADR-210 — 전부 선택적 (specs `ChartProps` 와 같은 뜻). 명시 destructure 가 필수다:
  //   빠뜨리면 `...rest` 로 `<div>` 속성에 새어 나간다 (P0 inventory `Chart.tsx:300`).
  dataMode?: SpecChartProps["dataMode"];
  valueFields?: SpecChartProps["valueFields"];
  seriesConfig?: SpecChartProps["seriesConfig"];
  valueFormat?: SpecChartProps["valueFormat"];
  valueLocale?: SpecChartProps["valueLocale"];
  valueFractionDigits?: number;
  valueCurrency?: string;
  valuePercentUnit?: SpecChartProps["valuePercentUnit"];
  // ── ADR-211 — 표시 예산 4 키 (전부 선택적, 스칼라).
  budgetOverflow?: SpecChartProps["budgetOverflow"];
  budgetAggregate?: SpecChartProps["budgetAggregate"];
  budgetAxis?: SpecChartProps["budgetAxis"];
  budgetOthersLabel?: string;
  /** ADR-215 — 시리즈 팔레트 (`categorical` 기본 · `mono`). `data-palette` 로 CSS 블록을 고른다. */
  palette?: SpecChartProps["palette"];
  // ── ADR-216 — 시간축 3 키 (전부 선택적, 스칼라). line/area 만.
  dimensionScale?: SpecChartProps["dimensionScale"];
  dimensionFormat?: string;
  dimensionLabelFormat?: string;
  // ── ADR-217 — 값 축 기준선 (선택적 배열, bar/line/area). 미설정 = 현행.
  referenceLines?: SpecChartProps["referenceLines"];
  // ── ADR-328 — 표식 레이어 (전달 목록 `CHART_FAMILY_PROP_KEYS` 에 든다 — `...rest` 로 새지 않는다).
  layers?: SpecChartProps["layers"];
  // ── ADR-327 — 행 key 열 (family 역할 목록에 든다 — `CHART_ROLE_KEYS`) · 원천의 행 key (실행 전용, resolver 가
  //   싣는다) · 표식 선택. 명시 destructure — `<div>` 속성으로 새지 않게.
  idKey?: string;
  dataKeys?: readonly string[];
  /** ADR-341 Phase 4 — what the data fields say of folding their values (JSON texts — the resolver writes them). */
  dataFieldRules?: readonly string[];
  /**
   * ADR-327 Decision 9 · 사용자 결정 2 — the rows are not the query's whole (실행 전용, resolver 가 싣는다):
   * `refused` (past the row cap — no rows) · `incomplete` (no total · no pages — maybe part).
   */
  dataNotice?: "refused" | "failed" | "loading" | "incomplete";
  /** ADR-352 Phase 7 — 로딩 중인 Skeleton 안이다 (실행 전용). 데이터와 상관없이 자리 모양만 그린다. */
  isSkeleton?: boolean;
  /** ADR-352 Phase 7 — 읽지 못한 행을 다시 묻는다 (실행 전용). 있으면 오류 화면에 「다시 시도」 가 선다. */
  onRetry?: () => void;
  /** ADR-352 Phase 4 — 실시간 차트의 원천: 행이 아직 그 답이 아닌가와 묻는 것의 신원 (`stale\n신원`, 실행 전용 — resolver 가 싣는다). */
  dataSource?: string;
  /** ADR-352 Phase 4 — 이 차트를 그리는 record (실행 전용) — `!item` 이 화면의 판본을 찾는다. */
  recordId?: string;
  selectionMode?: SpecChartProps["selectionMode"];
  /**
   * ADR-327 Phase 2 — 고른 표식 key (RAC `selectedKeys` · `defaultSelectedKeys`). 선택 밖 표식은 neutral. 실행 값은
   * 그림 계산의 props 밖으로 넘겨 바뀌어도 모델을 다시 풀지 않는다 (HC3).
   */
  selectedKeys?: Iterable<string> | "all";
  defaultSelectedKeys?: Iterable<string> | "all";
  /**
   * ADR-327 Phase 3 — RAC 선택 · 실행 (사용자 결정 4 = listbox). 바뀐 선택은 RAC 처럼 `Set` 으로 알린다. `onAction` 은
   * 선택이 비었거나 고를 수 없는 표식의 누르기 · Enter (RAC `useSelectableItem` 의 toggle 방식).
   */
  onSelectionChange?: (keys: Set<string>) => void;
  onAction?: (key: string) => void;
  disallowEmptySelection?: boolean;
  /**
   * ADR-327 Phase 2-d — 숨긴 범례 항목 (React Spectrum Charts `hiddenSeries` · 기본값). 값은 범례 항목 identity. 실행
   * 값은 그림 계산의 props 밖으로 넘긴다 (Canvas 는 기본값을 `ChartProps` 로 읽는다).
   */
  hiddenSeries?: readonly string[];
  defaultHiddenSeries?: readonly string[];
  /**
   * ADR-327 Phase 4 — 숨긴 범례 항목이 바뀔 때 (범례 토글 · 규칙). composition 확장 (React Spectrum Charts 는 `hiddenSeries`
   * 를 내부 상태로만 바꾼다) — Interactions 의 「Hidden series」 개념이 이 이름을 쓴다.
   */
  onHiddenSeriesChange?: (keys: string[]) => void;
  /** ADR-352 Phase 3 — 동기화 묶음의 범위와 원천 (실행 값 — session 이 준다, 저장하지 않는다). */
  syncScope?: ChartSyncScope;
  /** ADR-352 Phase 3 — 가리킨 값 · 보이는 구간이 바뀔 때 (이름 붙인 상태 · 규칙). composition 확장. */
  onActiveChange?: (value: Readonly<Record<string, unknown>>) => void;
  onVisibleRangeChange?: (value: Readonly<Record<string, unknown>>) => void;
  /** ADR-352 G7 — 고른 표식의 차원 값이 바뀔 때 (이름 붙인 상태 · 목록의 조건). composition 확장. */
  onSelectedValuesChange?: (values: readonly unknown[]) => void;
  /** ADR-327 Phase 4 — 범례 항목을 눌러 숨기기 · 보이기 (React Spectrum Charts `Legend` `isToggleable`). */
  legendToggle?: boolean;
  // ── ADR-306 — family 종류의 역할 · 옵션 (`CHART_FAMILY_PROP_KEYS` 와 같은 목록 — 컴포넌트는 그
  //   목록으로 골라 `...rest` 에서 뺀다, `<div>` 속성으로 새지 않게).
  goalField?: string;
  rangeFields?: SpecChartProps["rangeFields"];
  startField?: string;
  endField?: string;
  valueMin?: number;
  valueMax?: number;
  centerLabel?: string;
  centerNote?: string;
  facetField?: string;
  facetColumns?: number;
  shape?: SpecChartProps["shape"];
  arcWidth?: SpecChartProps["arcWidth"];
  arcWidthValue?: number;
  bands?: SpecChartProps["bands"];
  bandColors?: SpecChartProps["bandColors"];
  independent?: boolean;
  sort?: SpecChartProps["sort"];
  includeZero?: boolean;
  cells?: SpecChartProps["cells"];
  columns?: SpecChartProps["columns"];
  showRates?: SpecChartProps["showRates"];
  rateBase?: SpecChartProps["rateBase"];
  rateLabel?: SpecChartProps["rateLabel"];
  threshold?: SpecChartProps["threshold"];
  rankLabels?: SpecChartProps["rankLabels"];
  kindField?: SpecChartProps["kindField"];
  startTotal?: SpecChartProps["startTotal"];
  endTotal?: SpecChartProps["endTotal"];
  connectors?: SpecChartProps["connectors"];
  showExtremes?: SpecChartProps["showExtremes"];
  streamOffset?: SpecChartProps["streamOffset"];
  reorder?: SpecChartProps["reorder"];
  rankField?: SpecChartProps["rankField"];
  periodLabels?: SpecChartProps["periodLabels"];
  frontFields?: SpecChartProps["frontFields"];
  depth?: SpecChartProps["depth"];
  wall?: SpecChartProps["wall"];
  texture?: SpecChartProps["texture"];
  frontRate?: SpecChartProps["frontRate"];
  binStartField?: SpecChartProps["binStartField"];
  binEndField?: SpecChartProps["binEndField"];
  countField?: SpecChartProps["countField"];
  percentiles?: SpecChartProps["percentiles"];
  edges?: SpecChartProps["edges"];
  binWidth?: SpecChartProps["binWidth"];
  bins?: SpecChartProps["bins"];
  log?: SpecChartProps["log"];
  kde?: SpecChartProps["kde"];
  outliers?: SpecChartProps["outliers"];
  whiskers?: SpecChartProps["whiskers"];
  labelField?: SpecChartProps["labelField"];
  dotRadius?: SpecChartProps["dotRadius"];
  dotRing?: SpecChartProps["dotRing"];
  showMedian?: SpecChartProps["showMedian"];
  overlap?: SpecChartProps["overlap"];
  bandwidth?: SpecChartProps["bandwidth"];
  rowField?: SpecChartProps["rowField"];
  legendLabels?: SpecChartProps["legendLabels"];
  weekStart?: SpecChartProps["weekStart"];
  cellGap?: SpecChartProps["cellGap"];
  openField?: SpecChartProps["openField"];
  highField?: SpecChartProps["highField"];
  lowField?: SpecChartProps["lowField"];
  volumeField?: SpecChartProps["volumeField"];
  movingAverages?: SpecChartProps["movingAverages"];
  invertFields?: SpecChartProps["invertFields"];
  // ADR-306 Phase 5 — network family · 기존 종류 보강.
  pathFields?: SpecChartProps["pathFields"];
  sourceField?: SpecChartProps["sourceField"];
  targetField?: SpecChartProps["targetField"];
  nodeWidth?: SpecChartProps["nodeWidth"];
  nodePadding?: SpecChartProps["nodePadding"];
  padAngle?: SpecChartProps["padAngle"];
  lowerFields?: SpecChartProps["lowerFields"];
  upperFields?: SpecChartProps["upperFields"];
  endLabels?: SpecChartProps["endLabels"];
  fillPattern?: SpecChartProps["fillPattern"];
  glow?: SpecChartProps["glow"];
  connectNulls?: SpecChartProps["connectNulls"];
  sizeField?: SpecChartProps["sizeField"];
  sizeRange?: SpecChartProps["sizeRange"];
  fit?: SpecChartProps["fit"];
  quadrants?: SpecChartProps["quadrants"];
  // ADR-306 Phase 6 — 공통 상호작용.
  highlight?: SpecChartProps["highlight"];
  annotations?: SpecChartProps["annotations"];
  signColors?: SpecChartProps["signColors"];
  baseline?: SpecChartProps["baseline"];
  bandFrom?: SpecChartProps["bandFrom"];
  outside?: SpecChartProps["outside"];
  brush?: SpecChartProps["brush"];
  syncId?: SpecChartProps["syncId"];
  // ADR-352 Phase 3 — 구간 · 연동.
  syncRange?: SpecChartProps["syncRange"];
  zoomControls?: SpecChartProps["zoomControls"];
  rangePresets?: SpecChartProps["rangePresets"];
  cellWidth?: SpecChartProps["cellWidth"];
  // ADR-352 Phase 4 — 실시간 · 마지막 값 · 바탕 무늬.
  liveMode?: SpecChartProps["liveMode"];
  liveCount?: SpecChartProps["liveCount"];
  liveSeconds?: SpecChartProps["liveSeconds"];
  livePause?: SpecChartProps["livePause"];
  currentValue?: SpecChartProps["currentValue"];
  trendColor?: SpecChartProps["trendColor"];
  plotPattern?: SpecChartProps["plotPattern"];
  // ADR-352 Phase 5 — 드릴다운 · 표 · 내려받기.
  drillDown?: SpecChartProps["drillDown"];
  drillDepth?: SpecChartProps["drillDepth"];
  branchLegend?: SpecChartProps["branchLegend"];
  tableView?: SpecChartProps["tableView"];
  exportAs?: SpecChartProps["exportAs"];
  exportScale?: SpecChartProps["exportScale"];
  // ADR-352 Phase 6 — 새 종류 10.
  longitudeField?: SpecChartProps["longitudeField"];
  latitudeField?: SpecChartProps["latitudeField"];
  uField?: SpecChartProps["uField"];
  vField?: SpecChartProps["vField"];
  directionField?: SpecChartProps["directionField"];
  cellStat?: SpecChartProps["cellStat"];
  hexSize?: SpecChartProps["hexSize"];
  colorSteps?: SpecChartProps["colorSteps"];
  colorEdges?: SpecChartProps["colorEdges"];
  bandwidthY?: SpecChartProps["bandwidthY"];
  treeLayout?: SpecChartProps["treeLayout"];
  openDepth?: SpecChartProps["openDepth"];
  collapsedNodes?: SpecChartProps["collapsedNodes"];
  nodeToggle?: SpecChartProps["nodeToggle"];
  moveNodes?: SpecChartProps["moveNodes"];
  mapRegion?: SpecChartProps["mapRegion"];
  graticule?: SpecChartProps["graticule"];
  landDots?: SpecChartProps["landDots"];
  mapZoom?: SpecChartProps["mapZoom"];
  pointerTilt?: SpecChartProps["pointerTilt"];
  stripedSeries?: SpecChartProps["stripedSeries"];
  markerShape?: SpecChartProps["markerShape"];
  markerPulse?: SpecChartProps["markerPulse"];
  globeTurn?: SpecChartProps["globeTurn"];
  centerLongitude?: SpecChartProps["centerLongitude"];
  centerLatitude?: SpecChartProps["centerLatitude"];
  coordinates?: SpecChartProps["coordinates"];
  arrowLength?: SpecChartProps["arrowLength"];
  // ADR-352 Phase 2 — 가리킴 표시의 독립 설정 · 상세 툴팁 · 고정.
  guideLine?: SpecChartProps["guideLine"];
  guideWidth?: SpecChartProps["guideWidth"];
  hoverPoint?: SpecChartProps["hoverPoint"];
  axisBadge?: SpecChartProps["axisBadge"];
  tooltipFields?: SpecChartProps["tooltipFields"];
  tooltipCompare?: SpecChartProps["tooltipCompare"];
  tooltipShare?: SpecChartProps["tooltipShare"];
  tooltipPin?: SpecChartProps["tooltipPin"];
  tooltipMotion?: SpecChartProps["tooltipMotion"];
  centerValue?: SpecChartProps["centerValue"];
  legendValues?: SpecChartProps["legendValues"];
  jitter?: SpecChartProps["jitter"];
  legendBar?: SpecChartProps["legendBar"];
  gainLabel?: SpecChartProps["gainLabel"];
  lossLabel?: SpecChartProps["lossLabel"];
  groupEvents?: SpecChartProps["groupEvents"];
  valueLabelEnds?: SpecChartProps["valueLabelEnds"];
  pieSpan?: SpecChartProps["pieSpan"];
  hintText?: SpecChartProps["hintText"];
  previousField?: SpecChartProps["previousField"];
  // ADR-352 Phase 7-B — P1 로 배정한 예제의 모양.
  errorField?: SpecChartProps["errorField"];
  areaFade?: SpecChartProps["areaFade"];
  areaPeak?: SpecChartProps["areaPeak"];
  areaBase?: SpecChartProps["areaBase"];
  fillAbove?: SpecChartProps["fillAbove"];
  valueLabelFit?: SpecChartProps["valueLabelFit"];
  barShape?: SpecChartProps["barShape"];
  barTrack?: SpecChartProps["barTrack"];
  colorRamp?: SpecChartProps["colorRamp"];
  dotBorder?: SpecChartProps["dotBorder"];
  ringGap?: SpecChartProps["ringGap"];
  ringWidth?: SpecChartProps["ringWidth"];
  bandSource?: SpecChartProps["bandSource"];
  bandPeriod?: SpecChartProps["bandPeriod"];
  bandWidth?: SpecChartProps["bandWidth"];
  confidenceLevels?: SpecChartProps["confidenceLevels"];
  bandShape?: SpecChartProps["bandShape"];
  bandFill?: SpecChartProps["bandFill"];
  bandUpperLine?: SpecChartProps["bandUpperLine"];
  bandLowerLine?: SpecChartProps["bandLowerLine"];
  bandCenterLine?: SpecChartProps["bandCenterLine"];
  secondaryMin?: SpecChartProps["secondaryMin"];
  secondaryMax?: SpecChartProps["secondaryMax"];
  itemLayout?: SpecChartProps["itemLayout"];
  rankOrder?: SpecChartProps["rankOrder"];
  betterWhen?: SpecChartProps["betterWhen"];
  needle?: SpecChartProps["needle"];
  needleTip?: SpecChartProps["needleTip"];
  needleLength?: SpecChartProps["needleLength"];
  gaugeScale?: SpecChartProps["gaugeScale"];
  scaleLabels?: SpecChartProps["scaleLabels"];
  sectorFill?: SpecChartProps["sectorFill"];
  outerRing?: SpecChartProps["outerRing"];
  dotRings?: SpecChartProps["dotRings"];
  centerDisc?: SpecChartProps["centerDisc"];
  bandArc?: SpecChartProps["bandArc"];
  angleTicks?: SpecChartProps["angleTicks"];
  ringLabels?: SpecChartProps["ringLabels"];
  previousPattern?: SpecChartProps["previousPattern"];
  quarterSplit?: SpecChartProps["quarterSplit"];
  weekdayLabels?: SpecChartProps["weekdayLabels"];
  legendStyle?: SpecChartProps["legendStyle"];
  linkColor?: SpecChartProps["linkColor"];
  nodeLabelAngle?: SpecChartProps["nodeLabelAngle"];
  tileLayout?: SpecChartProps["tileLayout"];
  cellShape?: SpecChartProps["cellShape"];
  labelAmount?: SpecChartProps["labelAmount"];
  labelInside?: SpecChartProps["labelInside"];
  variant?: string;
  /** ADR-352 Phase 4 — 저장한 데이터 파일의 참조. 있으면 `data` · `dataBinding` 을 읽지 않는다. */
  dataAsset?: string;
  /** 샘플/정적 rows — dataBinding 이 없을 때만 사용하는 입력 */
  data?: readonly ChartRow[];
  /**
   * dataTable/API 바인딩 (ADR-152/159 계약 재사용 — 새 data source 경로 0).
   *
   * **`useResolvedCollectionItems` 가 아니라 `useCollectionData` 를 쓴다**: 전자는 행을
   * `{label, description, value}` projection 으로 정규화하는데, 차트는 사용자가 지정한
   * 임의 필드명(`dimension`/`metric`/`color`)을 읽어야 해서 **원본 레코드** 가 필요하다.
   */
  dataBinding?: DataBinding;
  /** 요소 id — 바인딩 캐시 키 */
  "data-element-id"?: string;
  /** 접근성 라벨 (미지정 시 "chart") */
  "aria-label"?: string;
  style?: React.CSSProperties;
  className?: string;
  [dataAttr: `data-${string}`]: unknown;
}

/**
 * The chart's border box, and the callback ref that gives it its element. The scene is drawn on the
 * measured box so it has the coordinates the Skia scene has (the engine layout's w/h) — a fixed
 * viewBox stretched to fit would distort only the text. The ref observes whatever element React
 * attaches — a custom `render` may draw another element, or a component that swaps its own
 * (ADR-335 Phase 3) — and the first measure is the mount's effect, as before.
 */
export function useBoxSize(): {
  size: {
    width: number;
    height: number;
    borderLeft: number;
    borderTop: number;
  };
  ref: (node: HTMLElement | null) => void;
} {
  const [size, setSize] = React.useState({
    width: 0,
    height: 0,
    borderLeft: 0,
    borderTop: 0,
  });
  const watched = React.useRef<{
    node: HTMLElement;
    observer: ResizeObserver | null;
  } | null>(null);
  const measure = React.useCallback((node: HTMLElement): void => {
    const rect = node.getBoundingClientRect();
    setSize((prev) =>
      prev.width === rect.width &&
      prev.height === rect.height &&
      prev.borderLeft === node.clientLeft &&
      prev.borderTop === node.clientTop
        ? prev
        : {
            width: rect.width,
            height: rect.height,
            borderLeft: node.clientLeft,
            borderTop: node.clientTop,
          },
    );
  }, []);
  const ref = React.useCallback(
    (node: HTMLElement | null) => {
      if (watched.current?.node === node) return;
      watched.current?.observer?.disconnect();
      watched.current = null;
      if (!node) return;
      // (The observer's first report comes after layout — a swapped element is measured then.)
      const observer =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver(() => measure(node));
      observer?.observe(node);
      watched.current = { node, observer };
    },
    [measure],
  );
  React.useEffect(() => {
    const node = watched.current?.node;
    if (node && typeof ResizeObserver !== "undefined") measure(node);
  }, [measure]);

  return { size, ref };
}
