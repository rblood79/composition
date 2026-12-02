/** ADR-209: 공통 collection rows를 소비하는 lazy Recharts runtime 컨테이너.
 * Builder의 Canvas scene은 유지하며, Preview/Publish는 같은 adapter를 사용한다.
 * CSS base class와 variant 토큰은 이 경계에서 유지한다 (공개 size 축은 ADR-306 에서 삭제).
 */

import type { ChartProps as SpecChartProps } from "@composition/rendering";

import {
  CHART_DEFAULT_PROPS,
  CHART_FAMILY_PROP_KEYS,
  chartFamilyAvailable,
  chartFamilyEpoch,
  chartFamilyError,
  chartFamilyNeeded,
  getChartDescriptor,
  getChartFamily,
  loadChartFamily,
  pickChartFamilyProps,
  chartMetricFontSize,
  chartWholeActionKey,
  resolveChartMetrics,
  subscribeChartFamilies,
} from "@composition/rendering";

import React from "react";
import { useControlledState } from "react-stately/useControlledState";

import { resolveComponentRule } from "../catalog/resolvers/resolveComponentRule";

import {
  asPropertyBinding,
  useCollectionData,
} from "../hooks/useCollectionData";

import type { DataBinding } from "../types";

import { useComponentStrings } from "../i18n";
import { ChartProps, useBoxSize } from "./Chart.runtime";
import { renderChartWindowTrack } from "./chart/windowTrack";

const RechartsRuntime = React.lazy(() =>
  import("./chart/RechartsChart").then((module) => ({
    default: module.RechartsChart,
  })),
);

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

export function Chart({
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
  showGrid,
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
  dataNotice,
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
  variant = "default",
  data,
  dataBinding,
  style,
  className,
  "aria-label": ariaLabel,
  ...rest
}: ChartProps): React.ReactElement {
  const strings = useComponentStrings();
  const ref = React.useRef<HTMLDivElement>(null);
  const rule = resolveComponentRule("Chart");
  // ADR-306 — family 종류의 역할 · 옵션은 목록 하나 (`CHART_FAMILY_PROP_KEYS`) 로 골라 `rest` 에서
  //   뺀다 (div 속성으로 새지 않게). 배열 값이 있어 직렬화 키로 안정화한다 (`valueFieldsKey` 선례).
  const { familyProps, domRest } = splitFamilyProps(rest);
  const familyKey = JSON.stringify(familyProps);
  // ADR-327 Phase 3 — 실행 규칙 (`onAction`) 이 있는 Chart (Decision 13).
  const actionKeys = onAction !== undefined;
  // ADR-306 (R1) — family 로드는 여기서 건다. epoch 가 memo 키라 로드 · 실패 뒤 다시 계산한다.
  //   (ADR-328 — 레이어가 있는 직교 Chart 는 조립이 든 `category` chunk.)
  const familyId = chartFamilyNeeded({
    chartType,
    layers: familyProps.layers,
  });
  const familyEpoch = React.useSyncExternalStore(
    subscribeChartFamilies,
    chartFamilyEpoch,
    chartFamilyEpoch,
  );
  // (chunk 가 없는 family 는 기다릴 것이 없다 — scene 이 설정 오류를 그린다, Canvas 와 같은 결과.)
  const familyReady =
    familyId === null ||
    getChartFamily(familyId) !== undefined ||
    !chartFamilyAvailable(familyId);
  const familyFailed =
    familyId !== null &&
    !familyReady &&
    chartFamilyError(familyId) !== undefined;
  React.useEffect(() => {
    if (familyId && !familyReady && !familyFailed)
      void loadChartFamily(familyId).catch(() => undefined);
  }, [familyId, familyReady, familyFailed]);
  const box = useBoxSize(ref);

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
      showGrid: showGrid ?? CHART_DEFAULT_PROPS.showGrid,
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
      // (ADR-327 Phase 3 — 실행 (`onAction`) 만 있는 Chart 도 표식 key 를 낸다 (Decision 13): scene 의 key 는
      //  `selectionMode` 를 켠 Chart 만 내므로 그 Chart 의 scene 입력은 `single` — 고른 key 가 없어 칠은 그대로다.)
      ...(selectionMode !== undefined && selectionMode !== "none"
        ? { selectionMode }
        : actionKeys
          ? { selectionMode: "single" as const }
          : selectionMode !== undefined
            ? { selectionMode }
            : {}),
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
      showGrid,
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
      selectionMode,
      actionKeys,
      familyKey,
    ],
  );

  // metrics 해석은 두 consumer 공용 (resolveChartMetrics) — 각자 풀면 좌표가 갈린다.
  const { padding, paddingTop, paddingRight, paddingBottom, paddingLeft } =
    style ?? {};
  // 축 글자는 토큰 — 테마 · 기기 벌이 바꾸는 px 를 memo 키에 (rule 객체는 그대로라서).
  const axisFontSize = chartMetricFontSize(rule?.chart?.metrics?.fontSize);
  const metrics = React.useMemo(
    () =>
      resolveChartMetrics(rule?.chart, {
        padding,
        paddingTop,
        paddingRight,
        paddingBottom,
        paddingLeft,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- axisFontSize: 설치된 글자 맵이 바뀌면 다시 푼다
    [
      rule,
      axisFontSize,
      padding,
      paddingTop,
      paddingRight,
      paddingBottom,
      paddingLeft,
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
  // ADR-327 Phase 3 — 선택 상태 (RAC 처럼 제어 · 비제어 — react-stately `useControlledState`). 값은 배열 · Set · "all" 을
  //   받는다 (Preview runtime 은 배열, RAC 는 Set). 비제어 Chart 도 누르면 바뀐다 — 기본값 = 그림의 시작 (Canvas 와 같다).
  const controlledKey = chartSelectionText(selectedKeys);
  const defaultKey = chartSelectionText(defaultSelectedKeys);
  const [selected, setSelected] = useControlledState<
    ReadonlySet<string> | "all"
  >(
    React.useMemo(() => chartSelectionOf(controlledKey), [controlledKey]),
    React.useMemo(
      () => chartSelectionOf(defaultKey) ?? new Set<string>(),
      [defaultKey],
    ),
    onSelectionChange as
      ((keys: ReadonlySet<string> | "all") => void) | undefined,
  );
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
          }
        : undefined,
    [
      mode,
      selected,
      disallowEmptySelection,
      setSelected,
      onAction,
      wholeActionKey,
    ],
  );
  // ADR-327 Phase 2-d · 4 — 숨긴 범례 항목 (선택처럼 제어 · 비제어 — `useControlledState`). 비제어 Chart 도 범례 토글로
  //   바뀐다. 내용으로 안정화해 같은 항목의 새 배열에 다시 풀지 않는다 (숨김은 모델 memo 의존성).
  const controlledHidden = hiddenSeries
    ? JSON.stringify(hiddenSeries)
    : undefined;
  const defaultHidden = JSON.stringify(defaultHiddenSeries ?? null);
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
    onHiddenSeriesChange as
      ((keys: readonly string[] | null) => void) | undefined,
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
  const label = ariaLabel ?? getChartDescriptor(chartProps.chartType).label;
  const status =
    dataBinding && loading
      ? "loading"
      : dataBinding && error
        ? "error"
        : rows.length === 0
          ? "empty"
          : "ready";
  return (
    <div
      {...domRest}
      ref={ref}
      role="group"
      aria-label={label}
      className={
        className ? `react-aria-Chart ${className}` : "react-aria-Chart"
      }
      data-variant={variant}
      data-palette={palette && palette !== "categorical" ? palette : undefined}
      data-chart-status={status}
      data-chart-row-count={rows.length}
      data-chart-notice={dataNotice}
      style={{ position: "relative", ...style }}
    >
      {dataNotice && (
        // ADR-327 사용자 결정 2 — rows short of the query's whole, said on the run screen (the Canvas
        //   draws the authored rows — as the loading state, a designed asymmetry). The Chart's own
        //   text colour and axis size (rule `chart.metrics.fontSize`).
        <div
          role="status"
          className="react-aria-ChartNotice"
          style={{
            position: "absolute",
            // (The legend row's free end — the plot's marks start above it.)
            insetInlineEnd: 8,
            insetBlockEnd: 4,
            fontSize: axisFontSize,
            pointerEvents: "none",
            zIndex: 1,
          }}
        >
          {strings(CHART_DATA_NOTICES[dataNotice])}
        </div>
      )}
      {status === "error" ? (
        <div role="alert">
          {error}
          {asPropertyBinding(dataBinding)?.source !== "dataTable" && (
            <button type="button" onClick={reload}>
              Retry
            </button>
          )}
        </div>
      ) : status === "loading" ? (
        <div role="status">Loading…</div>
      ) : familyFailed ? (
        <div role="alert">
          Chart failed to load
          <button
            type="button"
            onClick={() => {
              if (familyId)
                void loadChartFamily(familyId).catch(() => undefined);
            }}
          >
            Retry
          </button>
        </div>
      ) : !familyReady ? (
        <div role="status">Loading chart…</div>
      ) : box.width > 0 && box.height > 0 ? (
        <React.Suspense fallback={<div role="status">Loading chart…</div>}>
          {/* viewport는 border box 원점을 공유한다. 사용자 padding은 공통 metrics가
              내부 plot/범례에 적용하므로 CSS가 viewport를 한 번 더 밀지 않는다. */}
          <div
            // (범례 토글의 hover 흐리기 범위 — `svgDecorations.ts` `LEGEND_SCOPE`. 첫 화면 chunk 에 그 모듈을 넣지 않게 글자로.)
            {...(toggle ? { "data-chart-legend-scope": "" } : {})}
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
            />
          </div>
        </React.Suspense>
      ) : null}
    </div>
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
