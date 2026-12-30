/**
 * ADR-209: 공통 collection rows를 소비하는 lazy Recharts runtime 컨테이너.
 * Builder의 Canvas scene은 유지하며, Preview/Publish는 같은 adapter를 사용한다.
 * CSS base class와 variant 토큰은 이 경계에서 유지한다 (공개 size 축은 ADR-306 에서 삭제).
 *
 * ADR-335 Phase 3 (사용자 결정 3 — 루트와 표식 선택까지): a RAC-shaped component — `ChartProps`,
 * `ChartContext` read with `useContextProps`, the state hook `useChartState` (the marks' selection
 * and the hidden legend items — controlled · uncontrolled, react-stately `useControlledState`), the
 * behavior hook `useChart` (the root's `group` role and name — in the site's language — and the run
 * screen's status · alert lines; the plot's listbox is `chart/chartTargets.tsx` `useChartTargets`,
 * ADR-327 §6) and `useRenderProps` for the default class · render props. The drawing (Recharts ·
 * the family hosts) stays the lazy chunk it was.
 */

import type { ChartProps as SpecChartProps } from "@composition/rendering";

import {
  CHART_DEFAULT_PROPS,
  CHART_FAMILY_PROP_KEYS,
  CHART_UNCONNECTED_TEXT,
  chartFacetProps,
  chartFamilyEpoch,
  chartFamilyError,
  chartFamilyNeeded,
  chartPartsMissing,
  chartUnconnected,
  chartKindOf,
  chartDrillOn,
  chartVisitOn,
  chartLiveMode,
  loadChartFamily,
  pickChartFamilyProps,
  chartMetricFontSize,
  chartMetricPx,
  chartWholeActionKey,
  resolveChartMetrics,
  subscribeChartFamilies,
} from "@composition/rendering";

import React, { createContext } from "react";
import { useControlledState } from "react-stately/useControlledState";
import { Button } from "react-aria-components/Button";
import { useLocale } from "react-aria-components/I18nProvider";
import { VisuallyHidden } from "react-aria/VisuallyHidden";
import {
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";

import { resolveComponentRule } from "../catalog/resolvers/resolveComponentRule";

import {
  asPropertyBinding,
  useCollectionData,
} from "../hooks/useCollectionData";

import type { DataBinding } from "../types";
import type { ChartViewProps } from "./chart/source/chartSource";

import { useComponentStrings } from "../i18n";
import {
  type ChartProps as ChartRuntimeProps,
  useBoxSize,
} from "./Chart.runtime";
import { renderChartWindowTrack } from "./chart/windowTrack";
import { ChunkBoundary } from "../chunk/ChunkBoundary";
import { chunkLazy } from "../chunk/chunkLazy";
import { racDomElement } from "./racDomElement";
import { mergeRefs } from "react-aria/mergeRefs";

// (`renderChartScene` · `seriesVar` 는 `./chart/svgDecorations` 에서 바로 import 한다 — 여기서 재수출하면 그리기
//   모듈과 그 계산 import 가 Chart 를 싣는 첫 로드에 같이 실린다. `rendering/src/chart/metrics.ts` 머리말.)

const RechartsRuntime = chunkLazy(() =>
  import("./chart/RechartsChart").then((module) => ({
    default: module.RechartsChart,
  })),
);

// ADR-352 Phase 7 — 데이터가 없는 차트만 받는 chunk.
const ChartSkeleton = chunkLazy(() =>
  import("./chart/ChartSkeleton").then((module) => ({
    default: module.ChartSkeleton,
  })),
);

/** 자리 모양 위에 서는 상태 글자 — 그림 영역 가운데. */
const STATE_BOX: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "var(--spacing-sm)",
  textAlign: "center",
};

const retryStyle = ({
  isHovered,
}: {
  isHovered: boolean;
}): React.CSSProperties => ({
  // (도구 버튼과 같은 칠 — `ChartRangeTools` `toolStyle`.)
  border: "1px solid var(--chart-grid, currentColor)",
  borderRadius: "var(--radius-md)",
  background: isHovered
    ? "color-mix(in srgb, var(--chart-grid) 35%, transparent)"
    : "transparent",
  color: "inherit",
  font: "inherit",
  padding: "var(--spacing-2xs) var(--spacing-sm)",
});

/**
 * ADR-327 사용자 결정 2 — what the run screen says of rows short of the query's whole: the shared
 * strings' keys (`componentStrings.ts` — the viewer's locale, en · ko).
 */
const CHART_DATA_NOTICES = {
  refused: "chartRowsRefused",
  failed: "chartRowsFailed",
  loading: "chartRowsLoading",
  incomplete: "chartRowsIncomplete",
} as const;

export interface ChartRenderProps {
  /** The marks' selection mode (`none` — no listbox). */
  selectionMode: string;
  /** `loading` · `error` · `empty` · `ready`. */
  status: string;
}

export interface ChartProps
  extends
    Omit<ChartRuntimeProps, "className" | "style">,
    Omit<RenderProps<ChartRenderProps, "div">, "children">,
    SlotProps {
  ref?: React.Ref<HTMLDivElement>;
}

export const ChartContext =
  createContext<ContextValue<ChartProps, HTMLDivElement>>(null);

export interface ChartState {
  /** The marks chosen (`"all"` — every one). */
  readonly selected: ReadonlySet<string> | "all";
  setSelected(keys: ReadonlySet<string> | "all"): void;
  /** The legend items hidden (`null` — none written). */
  readonly hiddenNow: readonly string[] | null;
  setHidden(keys: readonly string[] | null): void;
}

/** The Chart's state, for the parts drawn inside it. */
export const ChartStateContext = React.createContext<ChartState | null>(null);

/**
 * The Chart's state: its marks' selection and its hidden legend items, each controlled or not
 * (RAC's way — react-stately `useControlledState`).
 */
export function useChartState(props: ChartProps): ChartState {
  // ADR-327 Phase 3 — 선택 상태 (RAC 처럼 제어 · 비제어 — react-stately `useControlledState`). 값은 배열 · Set · "all" 을
  //   받는다 (Preview runtime 은 배열, RAC 는 Set). 비제어 Chart 도 누르면 바뀐다 — 기본값 = 그림의 시작 (Canvas 와 같다).
  const controlledKey = chartSelectionText(props.selectedKeys);
  const defaultKey = chartSelectionText(props.defaultSelectedKeys);
  const [selected, setSelected] = useControlledState<
    ReadonlySet<string> | "all"
  >(
    React.useMemo(() => chartSelectionOf(controlledKey), [controlledKey]),
    React.useMemo(
      () => chartSelectionOf(defaultKey) ?? new Set<string>(),
      [defaultKey],
    ),
    props.onSelectionChange as
      ((keys: ReadonlySet<string> | "all") => void) | undefined,
  );
  // ADR-327 Phase 2-d · 4 — 숨긴 범례 항목 (선택처럼 제어 · 비제어 — `useControlledState`). 비제어 Chart 도 범례 토글로
  //   바뀐다. 내용으로 안정화해 같은 항목의 새 배열에 다시 풀지 않는다 (숨김은 모델 memo 의존성).
  const controlledHidden = props.hiddenSeries
    ? JSON.stringify(props.hiddenSeries)
    : undefined;
  const defaultHidden = JSON.stringify(props.defaultHiddenSeries ?? null);
  const [hiddenNow, setHidden] = useControlledState<readonly string[] | null>(
    React.useMemo(
      () =>
        controlledHidden === undefined
          ? undefined
          : (JSON.parse(controlledHidden) as string[]),
      [controlledHidden],
    ) as readonly string[] | null,
    React.useMemo(
      () => JSON.parse(defaultHidden) as readonly string[] | null,
      [defaultHidden],
    ),
    props.onHiddenSeriesChange as
      ((keys: readonly string[] | null) => void) | undefined,
  );
  return { selected, setSelected, hiddenNow, setHidden };
}

/**
 * The root's role and name (written, else its kind's — in the site's language) and the run
 * screen's status · alert lines.
 */
export function useChart(props: ChartProps, chartType: unknown) {
  const { locale } = useLocale();
  const kind = chartKindOf(chartType);
  const named =
    locale.split("-")[0] === "ko"
      ? (CHART_NAMES_KO[kind.chartType] ?? kind.label)
      : kind.label;
  return {
    chartProps: {
      role: "group" as const,
      "aria-label": props["aria-label"] ?? named,
    },
    statusProps: { role: "status" as const },
    alertProps: { role: "alert" as const },
  };
}

/** A Chart kind's default name in Korean (the descriptor's `label` is English). */
const CHART_NAMES_KO: Readonly<Record<string, string>> = {
  bar: "막대 차트",
  line: "선 차트",
  area: "영역 차트",
  pie: "원형 차트",
  radar: "레이더 차트",
  radial: "방사형 막대 차트",
  scatter: "산점도",
  gauge: "게이지",
  bullet: "불릿 차트",
  dumbbell: "덤벨 차트",
  lollipop: "롤리팝 차트",
  segmented: "구간 막대",
  waffle: "와플 차트",
  funnel: "깔때기 차트",
  pareto: "파레토 차트",
  waterfall: "폭포 차트",
  sparkline: "스파크라인",
  marimekko: "마리메코 차트",
  stream: "스트림 그래프",
  bump: "범프 차트",
  slope: "기울기 차트",
  skyline: "스카이라인 차트",
  histogram: "히스토그램",
  box: "상자 그림",
  beeswarm: "벌떼 그림",
  ridgeline: "능선 그림",
  heatmap: "히트맵",
  calendar: "달력 히트맵",
  candlestick: "캔들스틱 차트",
  parallel: "평행 좌표",
  treemap: "트리맵",
  sunburst: "선버스트",
  sankey: "생키 다이어그램",
  chord: "코드 다이어그램",
  bubble: "버블 차트",
  barList: "막대 목록",
  meter: "미터",
  sonar: "소나 차트",
  radialArea: "방사형 영역 차트",
  radialScatter: "방사형 산점도",
  radialColumn: "방사형 기둥 차트",
  venn: "벤 다이어그램",
  wordCloud: "단어 구름",
  map: "지도",
  ecdf: "누적 분포",
  hexbin: "육각 격자 차트",
  density2d: "2차원 밀도 차트",
  vectorField: "벡터장",
  nodeTree: "트리",
  nodeLink: "네트워크",
  choropleth: "단계 구분도",
  bubbleMap: "버블 지도",
  routeMap: "경로 지도",
  globe: "지구본",
};

// ADR-352 Phase 4 — 그릴 행을 따로 정하는 차트만 받는 chunk.
const sources = () => import("./chart/source/chartSources");
const ChartLive = chunkLazy(() =>
  sources().then((module) => ({ default: module.ChartLive })),
);
const ChartFile = chunkLazy(() =>
  sources().then((module) => ({ default: module.ChartFile })),
);

// ADR-352 Phase 5 — 드릴다운을 켠 계층 차트만 받는 chunk.
const ChartDrill = chunkLazy(() =>
  import("./chart/explore/ChartDrill").then((module) => ({
    default: module.ChartDrill,
  })),
);

// ADR-352 Phase 6 — 방문자가 옮기는 지도 · 지구본 · 관계망 · 트리만 받는 chunk.
const ChartVisit = chunkLazy(() =>
  import("./chart/explore/ChartVisit").then((module) => ({
    default: module.ChartVisit,
  })),
);

/** 행을 고르는 앞의 겹을 받지 못한 차트 — 그림 대신 알림과 「다시 시도」 (받은 행을 그 데이터처럼 그리지 않는다). */
function ChartSourceFailed({
  input,
  retry,
}: {
  input: ChartProps;
  retry: () => Promise<void>;
}): React.ReactElement {
  const strings = useComponentStrings();
  return (
    <ChartView
      {...input}
      data={[]}
      dataBinding={undefined}
      source={{
        rowsKey: "",
        viewKey: "",
        wait: "error",
        says: (
          <>
            {strings("loadFailed")}
            <Button
              style={retryStyle}
              onPress={() => void retry().catch(() => {})}
            >
              {strings("retry")}
            </Button>
          </>
        ),
      }}
    />
  );
}

/** 데이터 파일 · 실시간을 켠 차트는 보이는 판본을 앞에서 고르고, 나머지는 받은 행을 그대로 그린다. */
export function Chart(input: ChartProps): React.ReactElement {
  if (input.dataAsset)
    return (
      <ChunkBoundary
        key="file"
        failed={(retry) => <ChartSourceFailed input={input} retry={retry} />}
        fallback={
          <ChartView
            {...input}
            data={[]}
            dataBinding={undefined}
            source={{ rowsKey: "", viewKey: "", wait: "loading" }}
          />
        }
      >
        <ChartFile View={ChartView} input={input} asset={input.dataAsset} />
      </ChunkBoundary>
    );
  if (chartDrillOn(input as unknown as SpecChartProps))
    return (
      // (받지 못하면 가지 · 옮기기 없이 전체를 그린다.)
      <ChunkBoundary
        key="drill"
        fallback={<ChartView {...input} source={{ early: true }} />}
        failed={() => <ChartView {...input} />}
      >
        <ChartDrill View={ChartView} input={input} />
      </ChunkBoundary>
    );
  if (chartVisitOn(input as unknown as SpecChartProps))
    return (
      // (받지 못하면 가지 · 옮기기 없이 전체를 그린다.)
      <ChunkBoundary
        key="visit"
        fallback={<ChartView {...input} source={{ early: true }} />}
        failed={() => <ChartView {...input} />}
      >
        <ChartVisit View={ChartView} input={input} />
      </ChunkBoundary>
    );
  if (chartLiveMode(input as unknown as SpecChartProps) === null)
    return <ChartView {...input} />;
  return (
    <ChunkBoundary
      key="live"
      fallback={<ChartView {...input} source={{ early: true }} />}
      failed={(retry) => <ChartSourceFailed input={input} retry={retry} />}
    >
      <ChartLive View={ChartView} input={input} />
    </ChunkBoundary>
  );
}

function ChartView(input: ChartViewProps): React.ReactElement {
  const [given, ref] = useContextProps(
    input,
    input.ref ?? null,
    ChartContext,
  ) as [ChartViewProps, React.RefObject<HTMLDivElement | null>];
  const props = chartFacetProps(given);
  const state = useChartState(props);
  const {
    isAnimationActive,
    animationBegin,
    animationDuration,
    animationEasing,
    chartType,
    dimension,
    metric,
    color,
    orientation,
    stackType,
    curve,
    showDots,
    showValueLabels,
    colorBy,
    innerRadius,
    gridType,
    showSpokes,
    gridRings,
    fillGrid,
    fillArea,
    startAngle,
    endAngle,
    labelKey,
    showTotal,
    showTooltip,
    showAxis,
    gridLine,
    showLegend,
    legendPosition,
    dataMode,
    valueFields,
    seriesConfig,
    valueFormat,
    valueLocale,
    valueFractionDigits,
    valueCurrency,
    valuePercentUnit,
    budgetOverflow,
    budgetAggregate,
    budgetAxis,
    budgetOthersLabel,
    dimensionScale,
    dimensionFormat,
    dimensionLabelFormat,
    referenceLines,
    palette,
    dataKeys,
    dataFieldRules,
    dataNotice,
    onRetry,
    isSkeleton,
    dataSource: _dataSource,
    dataAsset: _dataAsset,
    recordId: _recordId,
    source,
    selectionMode,
    selectedKeys,
    defaultSelectedKeys,
    onSelectionChange,
    onAction,
    disallowEmptySelection,
    hiddenSeries,
    defaultHiddenSeries,
    onHiddenSeriesChange,
    legendToggle,
    syncScope,
    onActiveChange,
    onVisibleRangeChange,
    onSelectedValuesChange,
    variant = "default",
    data,
    dataBinding,
    style,
    className,
    render,
    ref: _ref,
    ...rest
  } = props;
  const strings = useComponentStrings();
  const rule = resolveComponentRule("Chart");
  // ADR-306 — family 종류의 역할 · 옵션은 목록 하나 (`CHART_FAMILY_PROP_KEYS`) 로 골라 `rest` 에서
  //   뺀다 (div 속성으로 새지 않게). 배열 값이 있어 직렬화 키로 안정화한다 (`valueFieldsKey` 선례).
  const { familyProps, domRest } = splitFamilyProps(rest);
  const familyKey = JSON.stringify(familyProps);
  // ADR-327 Phase 3 — 실행 규칙 (`onAction`) 이 있는 Chart (Decision 13).
  const actionKeys = onAction !== undefined;
  const reporting = !!(
    onActiveChange ||
    onVisibleRangeChange ||
    onSelectedValuesChange
  );
  // ADR-306 (R1) — family 로드는 여기서 건다. epoch 가 memo 키라 로드 · 실패 뒤 다시 계산한다.
  //   (ADR-328 — 레이어가 있는 직교 Chart 는 조립이 든 `category` chunk.)
  //   (ADR-352 Phase 7-B — 얹는 모양은 목록 밖의 두 prop, 쌓기와 시리즈 표에서도 켜진다.)
  const partProps = {
    ...familyProps,
    chartType: chartType ?? CHART_DEFAULT_PROPS.chartType,
    stackType,
    seriesConfig,
  };
  const familyId = chartFamilyNeeded(partProps);
  const familyEpoch = React.useSyncExternalStore(
    subscribeChartFamilies,
    chartFamilyEpoch,
    chartFamilyEpoch,
  );
  // (chunk 가 없는 family 는 기다릴 것이 없다 — scene 이 설정 오류를 그린다, Canvas 와 같은 결과.)
  const missing = chartPartsMissing(partProps);
  const familyReady = missing.length === 0;
  const familyFailed = missing.some((id) => chartFamilyError(id) !== undefined);
  const loadParts = () => {
    for (const id of missing) void loadChartFamily(id).catch(() => undefined);
  };
  React.useEffect(() => {
    if (!familyFailed) loadParts();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 빠진 이름의 글자가 목록을 덮는다
  }, [missing.join(), familyFailed]);
  const { size: box, ref: boxRef } = useBoxSize();
  const rootRef = React.useMemo(() => mergeRefs(ref, boxRef), [ref, boxRef]);

  const chartSize = React.useMemo(
    () => ({ width: box.width, height: box.height }),
    [box.width, box.height],
  );
  // 배열 props 는 **직렬화 키**로 안정화한다 — postMessage 가 같은 내용을 새 참조로
  //   재전송해도 model·animation 이 재시작하지 않는다 (`rowsKey` 선례, breakdown §2.2).
  const valueFieldsKey = JSON.stringify(valueFields ?? null);
  const seriesConfigKey = JSON.stringify(seriesConfig ?? null);
  // (ADR-327 — 원천의 행 key: resolver 가 해석마다 새 배열을 준다 — 같은 내용이면 같은 props.)
  const dataKeysKey = JSON.stringify(dataKeys ?? null);
  const dataFieldRulesKey = JSON.stringify(dataFieldRules ?? null);
  const chartProps = React.useMemo(
    () => ({
      isAnimationActive,
      animationBegin,
      animationDuration,
      animationEasing,
      chartType: chartType ?? CHART_DEFAULT_PROPS.chartType,
      dimension: dimension ?? CHART_DEFAULT_PROPS.dimension,
      metric: metric ?? CHART_DEFAULT_PROPS.metric,
      // ADR-312 — 빈 글자는 「Series 해제」 (명시), 없음은 「기본 열 이름」 — 둘을 합치지 않는다.
      ...(color !== undefined ? { color } : {}),
      orientation: orientation ?? CHART_DEFAULT_PROPS.orientation,
      stackType: stackType ?? CHART_DEFAULT_PROPS.stackType,
      curve: curve ?? CHART_DEFAULT_PROPS.curve,
      showDots: showDots ?? CHART_DEFAULT_PROPS.showDots,
      showValueLabels: showValueLabels ?? CHART_DEFAULT_PROPS.showValueLabels,
      colorBy: colorBy ?? CHART_DEFAULT_PROPS.colorBy,
      innerRadius: innerRadius ?? CHART_DEFAULT_PROPS.innerRadius,
      gridType: gridType ?? CHART_DEFAULT_PROPS.gridType,
      showSpokes: showSpokes ?? CHART_DEFAULT_PROPS.showSpokes,
      gridRings: gridRings ?? CHART_DEFAULT_PROPS.gridRings,
      fillGrid: fillGrid ?? CHART_DEFAULT_PROPS.fillGrid,
      fillArea: fillArea ?? CHART_DEFAULT_PROPS.fillArea,
      startAngle: startAngle ?? CHART_DEFAULT_PROPS.startAngle,
      endAngle: endAngle ?? CHART_DEFAULT_PROPS.endAngle,
      labelKey: labelKey ?? CHART_DEFAULT_PROPS.labelKey,
      showTotal: showTotal ?? CHART_DEFAULT_PROPS.showTotal,
      showTooltip: showTooltip ?? CHART_DEFAULT_PROPS.showTooltip,
      showAxis: showAxis ?? CHART_DEFAULT_PROPS.showAxis,
      gridLine: gridLine ?? CHART_DEFAULT_PROPS.gridLine,
      showLegend: showLegend ?? CHART_DEFAULT_PROPS.showLegend,
      legendPosition: legendPosition ?? CHART_DEFAULT_PROPS.legendPosition,
      // ADR-210 — 미설정 키는 싣지 않는다 (specs 가 미설정 = group/auto 로 읽는다).
      ...(dataMode !== undefined ? { dataMode } : {}),
      ...(valueFields !== undefined
        ? { valueFields: JSON.parse(valueFieldsKey) as string[] }
        : {}),
      ...(seriesConfig !== undefined
        ? {
            seriesConfig: JSON.parse(
              seriesConfigKey,
            ) as SpecChartProps["seriesConfig"],
          }
        : {}),
      ...(valueFormat !== undefined ? { valueFormat } : {}),
      ...(valueLocale !== undefined ? { valueLocale } : {}),
      ...(valueFractionDigits !== undefined ? { valueFractionDigits } : {}),
      ...(valueCurrency !== undefined ? { valueCurrency } : {}),
      ...(valuePercentUnit !== undefined ? { valuePercentUnit } : {}),
      ...(budgetOverflow !== undefined ? { budgetOverflow } : {}),
      ...(budgetAggregate !== undefined ? { budgetAggregate } : {}),
      ...(budgetAxis !== undefined ? { budgetAxis } : {}),
      ...(budgetOthersLabel !== undefined ? { budgetOthersLabel } : {}),
      // ADR-216 — 시간축 3 키 (미설정은 싣지 않는다 — specs 가 category 로 읽는다).
      ...(dimensionScale !== undefined ? { dimensionScale } : {}),
      ...(dimensionFormat !== undefined ? { dimensionFormat } : {}),
      ...(dimensionLabelFormat !== undefined ? { dimensionLabelFormat } : {}),
      // ADR-217 — 기준선 (배열 identity 가 memo 키 — 편집기가 새 배열을 줄 때만 다시 푼다).
      ...(referenceLines !== undefined ? { referenceLines } : {}),
      // ADR-327 — 원천의 행 key · 표식 선택 (미설정은 싣지 않는다 — scene 은 지금과 같다, HC1).
      ...(dataKeysKey !== "null"
        ? { dataKeys: JSON.parse(dataKeysKey) as string[] }
        : {}),
      // (ADR-341 Phase 4 — what the data fields say of folding; the model refuses the measure it cannot fold.)
      ...(dataFieldRulesKey !== "null"
        ? { dataFieldRules: JSON.parse(dataFieldRulesKey) as string[] }
        : {}),
      // (ADR-327 Phase 3 — 실행 (`onAction`) 만 있는 Chart 도 표식 key 를 낸다 (Decision 13): scene 의 key 는
      //  `selectionMode` 를 켠 Chart 만 내므로 그 Chart 의 scene 입력은 `single` — 고른 key 가 없어 칠은 그대로다.)
      ...(selectionMode !== undefined && selectionMode !== "none"
        ? { selectionMode }
        : actionKeys
          ? { selectionMode: "single" as const }
          : selectionMode !== undefined
            ? { selectionMode }
            : {}),
      ...(reporting ? { interactive: true } : {}),
      // ADR-306 — family 역할 · 옵션 (미설정 키는 싣지 않는다).
      ...(JSON.parse(familyKey) as Partial<SpecChartProps>),
    }),
    [
      isAnimationActive,
      animationBegin,
      animationDuration,
      animationEasing,
      chartType,
      dimension,
      metric,
      color,
      orientation,
      stackType,
      curve,
      showDots,
      showValueLabels,
      colorBy,
      innerRadius,
      gridType,
      showSpokes,
      gridRings,
      fillGrid,
      fillArea,
      startAngle,
      endAngle,
      labelKey,
      showTotal,
      showTooltip,
      showAxis,
      gridLine,
      showLegend,
      legendPosition,
      dataMode,
      valueFields,
      valueFieldsKey,
      seriesConfig,
      seriesConfigKey,
      valueFormat,
      valueLocale,
      valueFractionDigits,
      valueCurrency,
      valuePercentUnit,
      budgetOverflow,
      budgetAggregate,
      budgetAxis,
      budgetOthersLabel,
      dimensionScale,
      dimensionFormat,
      dimensionLabelFormat,
      referenceLines,
      dataKeysKey,
      dataFieldRulesKey,
      selectionMode,
      actionKeys,
      reporting,
      familyKey,
    ],
  );

  const {
    data: boundRows,
    loading,
    error,
    reload,
  } = useCollectionData({
    dataBinding: dataBinding as DataBinding,
    componentName: "Chart",
  });
  const rows = dataBinding ? boundRows : (data ?? []);
  const { selected, setSelected, hiddenNow, setHidden } = state;
  // 칠의 고른 key — 내용으로 안정화해 같은 key 의 새 값에 다시 칠하지 않는다. `"all"` 은 칠할 것이 없다 (모두 제 색).
  const selectionKey =
    selected === "all" ? "null" : JSON.stringify([...selected]);
  const chosenKeys = React.useMemo(
    () => JSON.parse(selectionKey) as readonly string[] | null,
    [selectionKey],
  );
  const mode = selectionMode ?? "none";
  // (대상 하나 형태 — 고를 수 없는 표식의 실행 key `""`.)
  const wholeActionKey = React.useMemo(
    () => (onAction ? chartWholeActionKey(chartProps, rows) : undefined),
    [onAction, chartProps, rows],
  );
  const picking = React.useMemo(
    () =>
      mode !== "none" || onAction
        ? {
            mode,
            selected,
            disallowEmptySelection: disallowEmptySelection === true,
            onChange: (keys: Set<string>) => setSelected(keys),
            ...(onAction ? { onAction } : {}),
            ...(wholeActionKey !== undefined ? { wholeActionKey } : {}),
            ...(source?.drill?.view.press || source?.visit?.view.press
              ? { space: true }
              : {}),
          }
        : undefined,
    [
      mode,
      selected,
      disallowEmptySelection,
      setSelected,
      onAction,
      wholeActionKey,
      source?.drill?.view.press,
      source?.visit?.view.press,
    ],
  );
  // ADR-352 Phase 3 — 이름 붙인 상태 · 규칙이 듣는 가리킨 값 · 구간 (듣는 쪽이 있을 때만 대상을 낸다).
  // (행은 고른 값을 듣는 쪽이 있을 때만 의존한다 — 빈 `data ?? []` 는 그릴 때마다 새 배열이다.)
  const pickedRows = onSelectedValuesChange ? rows : undefined;
  const reports = React.useMemo(
    () =>
      reporting
        ? {
            onActiveChange,
            onVisibleRangeChange,
            // (고른 값은 고른 key 와 전체 행에서 낸다.)
            ...(onSelectedValuesChange
              ? { onSelectedValuesChange, selected, rows: pickedRows }
              : {}),
          }
        : undefined,
    [
      reporting,
      onActiveChange,
      onVisibleRangeChange,
      onSelectedValuesChange,
      selected,
      pickedRows,
    ],
  );
  const hiddenKey = JSON.stringify(hiddenNow ?? null);
  const hiddenItems = React.useMemo(
    () => JSON.parse(hiddenKey) as readonly string[] | null,
    [hiddenKey],
  );
  // ADR-327 Phase 4 — 범례 토글: 켠 Chart 만 범례 항목이 RAC ToggleButton 이 된다 (끄면 그대로 — HC1).
  const toggle = React.useMemo(
    () =>
      legendToggle
        ? {
            hidden: hiddenItems ?? [],
            onChange: (next: string[]) => setHidden(next),
          }
        : undefined,
    [legendToggle, hiddenItems, setHidden],
  );
  const {
    chartProps: rootProps,
    statusProps,
    alertProps,
  } = useChart(props, chartProps.chartType);
  const label = rootProps["aria-label"];
  const status = isSkeleton
    ? "loading"
    : source?.wait
      ? source.wait
      : dataBinding && loading
        ? "loading"
        : dataBinding && error
          ? "error"
          : rows.length > 0
            ? "ready"
            : // (행이 없는 까닭 — 아직 오지 않은 것 · 오지 못한 것 · 정말 없는 것을 가른다.)
              dataNotice === "loading"
              ? "loading"
              : dataNotice === "failed" || dataNotice === "refused"
                ? "error"
                : "empty";
  const unconnected =
    status === "empty" &&
    chartUnconnected({ dataKeys, dataBinding, dataNotice }, rows);
  const renderProps = useRenderProps({
    // (An author's class goes after the default one — the catalog's `className` is a string.)
    className:
      typeof className === "string"
        ? (values: { defaultClassName?: string }) =>
            `${values.defaultClassName} ${className}`
        : className,
    style,
    defaultClassName: "react-aria-Chart",
    values: { selectionMode: mode, status },
    render,
  });
  // metrics 해석은 두 consumer 공용 (resolveChartMetrics) — 각자 풀면 좌표가 갈린다.
  //   (The style resolved — an author's style function is given the render values.)
  const { padding, paddingTop, paddingRight, paddingBottom, paddingLeft } =
    renderProps.style ?? {};
  // 축 글자는 토큰 — 테마 · 기기 벌이 바꾸는 px 를 memo 키에 (rule 객체는 그대로라서).
  const axisFontSize = chartMetricFontSize(rule?.chart?.metrics?.fontSize);
  // 막대 모서리 기본값도 토큰 (radius — 테마의 모서리 단계가 px 를 바꾼다) 이라 같은 이유로 memo 키에.
  const barRadius = chartMetricPx(rule?.chart?.barRadius, 0);
  const metrics = React.useMemo(
    () =>
      resolveChartMetrics(
        rule?.chart,
        {
          padding,
          paddingTop,
          paddingRight,
          paddingBottom,
          paddingLeft,
        },
        palette,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- axisFontSize · barRadius: 설치된 토큰 맵이 바뀌면 다시 푼다
    [
      rule,
      palette,
      axisFontSize,
      barRadius,
      padding,
      paddingTop,
      paddingRight,
      paddingBottom,
      paddingLeft,
    ],
  );

  const stateStyle = { ...STATE_BOX, fontSize: axisFontSize };

  return racDomElement(
    "div",
    {
      ...domRest,
      ref: rootRef,
      ...rootProps,
      className: renderProps.className,
      "data-variant": variant,
      "data-palette":
        palette && palette !== "categorical" ? palette : undefined,
      "data-chart-status": status,
      "data-chart-row-count": rows.length,
      "data-chart-notice": dataNotice,
      style: { position: "relative", ...renderProps.style },
      children: (
        <>
          {source?.look}
          {(dataNotice || source?.says) && status === "ready" && (
            // ADR-327 사용자 결정 2 — rows short of the query's whole, said on the run screen (the Canvas
            //   draws the authored rows — as the loading state, a designed asymmetry). The Chart's own
            //   text colour and axis size (rule `chart.metrics.fontSize`).
            <div
              {...statusProps}
              className="react-aria-ChartNotice"
              style={{
                position: "absolute",
                // (The legend row's free end — the plot's marks start above it.)
                // (ADR-352 Phase 4 — a live Chart's line is the tool row's free start: its axis fills the end.)
                ...(source?.says
                  ? { insetInlineStart: 12, insetBlockStart: 12 }
                  : { insetInlineEnd: 8, insetBlockEnd: 4 }),
                fontSize: axisFontSize,
                pointerEvents: "none",
                zIndex: 1,
              }}
            >
              {source?.says ?? strings(CHART_DATA_NOTICES[dataNotice!])}
            </div>
          )}
          {(status === "loading" || unconnected) &&
            box.width > 0 &&
            box.height > 0 && (
              <ChunkBoundary fallback={null} failed="fallback">
                <div
                  style={{
                    position: "absolute",
                    left: -box.borderLeft,
                    top: -box.borderTop,
                    width: box.width,
                    height: box.height,
                  }}
                >
                  <ChartSkeleton
                    props={chartProps}
                    size={chartSize}
                    metrics={metrics}
                    moving={status === "loading"}
                    {...(unconnected ? { text: CHART_UNCONNECTED_TEXT } : {})}
                  />
                </div>
              </ChunkBoundary>
            )}
          {unconnected ? (
            // (보이는 글자는 그림 안에 있다 — Canvas 와 같은 자리. 낭독은 상태 영역이 한다.)
            <VisuallyHidden {...statusProps}>
              {strings("chartUnconnected")}
            </VisuallyHidden>
          ) : status === "error" ? (
            <div {...alertProps} style={stateStyle}>
              {source?.wait
                ? source.says
                : (error ??
                  strings(CHART_DATA_NOTICES[dataNotice ?? "failed"]))}
              {source?.wait
                ? null
                : (onRetry ??
                    (dataBinding &&
                    asPropertyBinding(dataBinding)?.source !== "dataTable"
                      ? reload
                      : undefined)) && (
                    <Button
                      style={retryStyle}
                      onPress={() => (onRetry ?? reload)()}
                    >
                      {strings("retry")}
                    </Button>
                  )}
            </div>
          ) : status === "loading" ? (
            <div {...statusProps} style={stateStyle}>
              {isSkeleton ? null : (source?.says ?? strings("loadingPlain"))}
            </div>
          ) : familyFailed ? (
            <div {...alertProps} style={stateStyle}>
              {strings("loadFailed")}
              <Button style={retryStyle} onPress={loadParts}>
                {strings("retry")}
              </Button>
            </div>
          ) : !familyReady ? (
            <div {...statusProps} style={stateStyle}>
              {strings("loadingPlain")}
            </div>
          ) : box.width > 0 && box.height > 0 ? (
            <ChunkBoundary
              failed={(retry) => (
                <div {...alertProps} style={stateStyle}>
                  {strings("loadFailed")}
                  <Button
                    style={retryStyle}
                    onPress={() => void retry().catch(() => {})}
                  >
                    {strings("retry")}
                  </Button>
                </div>
              )}
              fallback={
                <div {...statusProps} style={stateStyle}>
                  {strings("loadingPlain")}
                </div>
              }
            >
              {/* viewport는 border box 원점을 공유한다. 사용자 padding은 공통 metrics가
              내부 plot/범례에 적용하므로 CSS가 viewport를 한 번 더 밀지 않는다. */}
              <div
                // (범례 토글의 hover 흐리기 범위 — `svgDecorations.ts` `LEGEND_SCOPE`. 첫 화면 chunk 에 그 모듈을 넣지 않게 글자로.)
                {...(toggle || source?.drill
                  ? { "data-chart-legend-scope": "" }
                  : {})}
                style={{
                  position: "absolute",
                  left: -box.borderLeft,
                  top: -box.borderTop,
                  width: box.width,
                  height: box.height,
                }}
              >
                <RechartsRuntime
                  key={familyId ?? "series"}
                  familyEpoch={familyEpoch}
                  props={chartProps}
                  rows={rows}
                  size={chartSize}
                  metrics={metrics}
                  label={label}
                  renderWindowTrack={renderChartWindowTrack}
                  {...(chosenKeys ? { selectedKeys: chosenKeys } : {})}
                  {...(hiddenItems ? { hiddenSeries: hiddenItems } : {})}
                  {...(picking ? { selection: picking } : {})}
                  {...(toggle ? { legendToggle: toggle } : {})}
                  {...(syncScope ? { syncScope } : {})}
                  {...(reports ? { reports } : {})}
                  {...(source ? { source } : {})}
                />
              </div>
            </ChunkBoundary>
          ) : null}
        </>
      ),
    },
    renderProps.render,
  );
}

/** ADR-306 — family 역할 · 옵션을 `rest` 에서 떼어 낸다 (목록 하나 — R2). */
function splitFamilyProps(rest: Record<string, unknown>): {
  familyProps: Partial<SpecChartProps>;
  domRest: Record<string, unknown>;
} {
  const domRest: Record<string, unknown> = {};
  const keys = new Set<string>(CHART_FAMILY_PROP_KEYS);
  for (const [key, value] of Object.entries(rest))
    if (!keys.has(key)) domRest[key] = value;
  return { familyProps: pickChartFamilyProps(rest), domRest };
}

/** ADR-327 Phase 3 — 선택 값 (배열 · Set · `"all"`) 의 내용 글자 — memo 키. 없으면 `"none"`. */
function chartSelectionText(
  value: Iterable<string> | "all" | undefined,
): string {
  if (value === undefined || value === null) return "none";
  if (value === "all") return '"all"';
  return JSON.stringify([...value].map(String));
}

function chartSelectionOf(
  text: string,
): ReadonlySet<string> | "all" | undefined {
  if (text === "none") return undefined;
  const value = JSON.parse(text) as string[] | "all";
  return value === "all" ? "all" : new Set(value);
}
