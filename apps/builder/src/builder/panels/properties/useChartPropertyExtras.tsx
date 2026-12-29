import {
  readDataBindingRows,
  resolveComponentRule,
  type ResolvedField,
} from "@composition/shared";
import {
  CHART_DEFAULT_SERIES_COUNT,
  CHART_FILE_TYPES,
  CHART_LAYER_OPEN_BASES,
  CHART_REFERENCE_LINE_TYPES_SUPPORTED,
  capRows,
  chartCategoryColorItems,
  chartItemLookKeys,
  chartReadsSigns,
  chartSeriesFixedOrder,
  chartSeriesItems,
  chartSeriesKind,
  chartSignIdentity,
  type ChartCategoryColorItem,
  type ChartItemLookKey,
  type ChartSeriesItem,
  chartForms,
  chartLegendToggleItems,
  chartTypeAcceptsColumns,
  chartTypeReadsDates,
  chartTypesReading,
  isFamilyChartType,
  resolveChartPalette,
  type ChartProps,
  type ChartRow,
  type ChartType,
} from "@composition/rendering";
import { CHART_LAYERS_MAX } from "@composition/rendering/chart/layers";
import {
  useCallback,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { chunkLazy } from "../../../../../../packages/shared/src/chunk/chunkLazy";
import { PartBoundary } from "../../components/feedback/PartBoundary";
import {
  peekChartFile,
  retainChartFile,
  subscribeChartFiles,
} from "../../../../../../packages/shared/src/components/chart/source/fileStore";
import { chartTerm, useI18n } from "../../../i18n";
import { useLatestCallbacks } from "../../components/property/latestCallbacks";
import { useCollections } from "../../stores/data";
import type { DataTable } from "../../../types/builder/data.types";
import type { DataBindingValue } from "../../../../../../packages/shared/src/types/collection.types";
import {
  catalogBindingRef,
  catalogBoundRows,
} from "../../catalogRuntime/dataBinding";
import { ChartAuthoringControls } from "./ChartAuthoringControls";
import { chartPanelControls } from "./chartFieldEditors";
import { chartHighlightInput } from "./chartDrawnInput";
import { chartMetrics } from "./drawnChartModel";
import { ChartBarCornerFields } from "./ChartBarCorners";
import { useOwnedState } from "./useOwnedState";
import { ChartAddMenu, type ChartAddItem } from "./ChartAddMenu";
import { CHART_PANEL_SECTION_SET, chartPanelGroupOf } from "./chartPanelLayout";
import { ChartBudgetControls } from "./ChartBudgetControls";
import { ChartCategoryColorControls } from "./ChartCategoryColorControls";
import { ChartDataMappingControls } from "./ChartDataMappingControls";
import { useOptionalCatalogWorkspace } from "../../catalogRuntime/react.runtime";
import { chartPanelSourceColumns } from "../../catalogRuntime/chartRoleReconcile";
import {
  buildChartSemanticFields,
  ownerFieldsOf,
  storedValue,
} from "./chartFieldOptions";
import { chartLayerValueOptions } from "./chartLayerValueOptions";
import { evaluateVisibility } from "./generic/evaluateVisibility";
import { SelectionKeysField } from "./generic/SelectionKeysField";
import type {
  PanelField,
  PanelSectionSet,
  SectionHeaders,
  SectionInsert,
} from "./generic/GenericFieldRenderer";
import { ChartNumberFormatControls } from "./ChartNumberFormatControls";
import {
  chartColumnCandidates,
  chartPresentationPatch,
  moveItem,
} from "./chartPresentationPatch";
import {
  appendedReferenceLines,
  ChartReferenceLineControls,
} from "./ChartReferenceLineControls";
import {
  appendedAnnotations,
  ChartAnnotationControls,
} from "./ChartAnnotationControls";
import {
  ChartSeriesControls,
  chartSeriesConfigApplies,
} from "./ChartSeriesControls";
import {
  ChartDateFormatControl,
  ChartTimeAxisControls,
} from "./ChartTimeAxisControls";
import { useChartPaletteChoices } from "./useChartPaletteChoices";

/**
 * ADR-210 컨트롤 3개가 읽는 필드 — `buildSeriesGrid`/`resolveChartPresentation` 입력 + 종류/색 축.
 * 이 밖의 필드 (gridLine · 크기 …) 변경은 컨트롤을 다시 그리지 않는다.
 */
const CHART_CONTROL_FIELD_KEYS: ReadonlySet<string> = new Set([
  "chartType",
  "dimension",
  "metric",
  "color",
  "colorBy",
  // 범주 색의 기본 견본이 그린 순서를 따른다.
  "sort",
  "stackType",
  "dataMode",
  "valueFields",
  "seriesConfig",
  "valueFormat",
  "valueLocale",
  "valueFractionDigits",
  "valueCurrency",
  "valuePercentUnit",
  // ADR-211 — 표시 예산 4 키 (ChartBudgetControls).
  "budgetOverflow",
  "budgetAggregate",
  "budgetAxis",
  "budgetOthersLabel",
  // ADR-216 — 시간축 3 키 (ChartTimeAxisControls).
  "dimensionScale",
  "dimensionFormat",
  "dimensionLabelFormat",
  // ADR-217 — 기준선 (ChartReferenceLineControls).
  "referenceLines",
  // ADR-306 Phase 6 — 주석 (ChartAnnotationControls).
  "annotations",
  // ADR-328 — 표식 레이어 (ChartLayerControls) · 점 레이어의 선택 안내.
  "layers",
  "selectionMode",
  "dataBinding",
]);
// ADR-328 HC4 — 레이어 컨트롤은 레이어 모듈 (옵션 표 · 묶음 표) 을 읽는다: 첫 화면 밖 chunk.
const ChartLayerControls = chunkLazy(() => import("./ChartLayerControls"));
/** 강조 칸을 내는 종류 — binding `highlight` 의 표시 조건과 같은 목록. */
const CHART_HIGHLIGHT_TYPES: ReadonlySet<string> = new Set(
  chartTypesReading("highlight"),
);
const CHART_ANNOTATION_TYPES_READING: ReadonlySet<string> = new Set(
  chartTypesReading("annotations"),
);
// 강조 칸 — 첫 화면 밖 chunk (Builder initial 상한, ADR-201). 항목 계산도 그 chunk 가 부른다.
const ChartHighlightField = chunkLazy(() => import("./ChartHighlightField"));
// ADR-352 Phase 2 — 툴팁 상세 행: 툴팁을 켠 차트만 받는다.
const ChartTooltipFieldControls = chunkLazy(
  () => import("./ChartTooltipFieldControls"),
);
// ADR-352 Phase 4 — 데이터 파일: 파일을 받는 종류만.
const ChartDataFileControl = chunkLazy(() => import("./ChartDataFileControl"));
const EMPTY_FIELDS: ResolvedField[] = [];
const EMPTY_ROWS: readonly ChartRow[] = [];
/** 누적 면은 손익 색과 범위 띠, 0 구간 선 끊기를 읽지 않는다 (signColorsOn · lineExtras · buildAreaMarks). */
const UNSTACKED_AREA_FIELDS: ReadonlySet<string> = new Set([
  "signColors",
  "baseline",
  "lowerFields",
  "upperFields",
  "bandFrom",
  "bandSource",
  "bandPeriod",
  "bandWidth",
  "bandShape",
  "bandFill",
  "bandUpperLine",
  "bandLowerLine",
  "bandCenterLine",
  "confidenceLevels",
  "errorField",
  "outside",
  "showZeroStroke",
]);
const NO_LOOKS: readonly ChartItemLookKey[] = [];
/** 부호 항목의 이름 (`chartSignIdentity`). */
const FIXED_ITEM_LABELS: Readonly<Record<string, string>> = {
  up: "Increase",
  down: "Decrease",
};
/** 데이터 파일이 읽지 않는 칸 (`largeChartProps`) — 표본 행과, 줄인 행으로는 틀리는 것. */
const NO_FILE_FIELDS: ReadonlySet<string> = new Set([
  "data",
  "budgetOverflow",
  "budgetAggregate",
  "budgetAxis",
  "budgetOthersLabel",
  "fit",
  "legendValues",
  "legendBar",
  "sizeField",
  "sizeRange",
  "labelField",
  "lowerFields",
  "upperFields",
  "bandFrom",
  "outside",
  "errorField",
  "bandSource",
  "bandPeriod",
  "bandWidth",
  "confidenceLevels",
  "jitter",
  "hoverStyle",
  "axisBadge",
  "brush",
  "syncRange",
  "sort",
  "showValueLabels",
  "liveMode",
  "liveCount",
  "liveSeconds",
  "livePause",
]);
const FILE_SAMPLE_ROWS = 200;
const PENDING_FILE = { status: "pending" } as const;
const noSubscription = () => () => {};

/** 연결한 파일의 상태 — 고른 동안 읽어 둔다. */
function useChartFile(ref: string | undefined) {
  const state = useSyncExternalStore(
    ref ? subscribeChartFiles : noSubscription,
    () => (ref ? peekChartFile(ref) : PENDING_FILE),
  );
  useEffect(() => (ref ? retainChartFile(ref) : undefined), [ref]);
  return ref ? state : undefined;
}

function withFileSample<T extends ResolvedField>(
  fields: readonly T[],
  ref: string | undefined,
  rows: readonly ChartRow[] | undefined,
): T[] {
  if (!ref) return fields as T[];
  const sample = rows?.slice(0, FILE_SAMPLE_ROWS) ?? [];
  return fields.map((field) =>
    field.key === "data"
      ? { ...field, currentValue: sample }
      : field.key === "dataBinding"
        ? { ...field, currentValue: undefined }
        : field,
  );
}

/** The rows a connected Chart draws from — its lists' reading (reference cells in them, ADR-338). */
const chartBoundRows = (
  binding: unknown,
  collections: readonly DataTable[],
): readonly ChartRow[] => {
  const ref = catalogBindingRef(binding as DataBindingValue);
  const rows = ref && catalogBoundRows(ref, collections as never, "records");
  return (
    rows
      ? rows.map((row) => row.values)
      : readDataBindingRows(binding, collections as never)
  ) as ChartRow[];
};

export interface ChartPropertyExtras {
  /** The fields to render (a Chart's options filled from its data). */
  fields: PanelField[];
  contentExtras: ReactNode;
  sectionExtras?: Record<string, ReactNode>;
  /** Controls at a section's start, after its Data source (a Chart's mode · value fields · time axis). */
  sectionLeads?: Record<string, ReactNode>;
  /** A Chart's own sections (7 groups). */
  sectionSet?: readonly PanelSectionSet[];
  /** Controls between a section's rows. */
  sectionInserts?: readonly SectionInsert[];
  /** Controls of fields a Chart draws itself (`editorHint: custom`), by field key. */
  customEditors?: Readonly<Record<string, ReactNode>>;
  /** A drag's picture on a Chart field (`undefined` = restore). */
  onPreview?: (key: string, value: number | undefined) => void;
  /** A section header's actions · badge, by section key. */
  sectionHeaders?: SectionHeaders;
  /** A row's action cell, by one of its field keys. */
  rowActions?: Readonly<Record<string, ReactNode>>;
}

export interface ChartPropertyExtrasInput {
  elementId: string;
  /** The whole contract (current values of every field). */
  contractFields: readonly ResolvedField[];
  /** The semantic fields shown (before Chart options). */
  semanticFields: ResolvedField[];
  contentExtras?: ReactNode;
  onPatch: (patch: Record<string, unknown>) => void;
  /** A reusable instance (the series array's explicit pin button shows). */
  isRefInstance: boolean;
}

/**
 * The Chart editor's extra controls (ADR-210/211/215/216/217) around the generic fields — shared
 * with the Properties panel through `ChartFieldExtras`. Every control writes through `onPatch`; a
 * control's patch keeps only what changed (arrays compared by meaning).
 */
export function useChartPropertyExtras({
  elementId,
  contractFields: givenContract,
  semanticFields: givenFields,
  contentExtras,
  onPatch,
  isRefInstance,
}: ChartPropertyExtrasInput): ChartPropertyExtras {
  const { t } = useI18n();
  const collections = useCollections();
  // ADR-352 Phase 4 — 파일을 연결한 Chart 의 열 · 계열 · 범례 칸은 그 파일의 행을 읽는다: 원본의 표본 자리에 앞의 몇 행을
  //   둔다 (전체를 편집마다 훑지 않는다). 표본 편집 · 표시 예산 칸은 없다.
  const fileRef = givenContract.find((field) => field.key === "dataAsset")
    ?.currentValue as string | undefined;
  const file = useChartFile(fileRef);
  const fileRows = file?.status === "ready" ? file.rows : undefined;
  const contractFields = useMemo(
    () => withFileSample(givenContract, fileRef, fileRows),
    [givenContract, fileRef, fileRows],
  );
  const baseFields = useMemo(
    () =>
      fileRef
        ? withFileSample(givenFields, fileRef, fileRows).filter(
            (field) => !NO_FILE_FIELDS.has(field.key),
          )
        : givenFields,
    [givenFields, fileRef, fileRows],
  );
  // ADR-312 F14 — 연결한 Chart 의 열 선택지는 보기의 결과 schema (묶기 · 집계면 묶음 열 + 집계 이름). 보기만
  //   바뀌어도 (연결 값 `dataBinding` 은 같다) 달라지므로 그릴 때마다 읽고, 내용이 같으면 같은 배열을 쓴다.
  const workspace = useOptionalCatalogWorkspace();
  const sourceColumnsNow =
    workspace && !fileRef
      ? chartPanelSourceColumns(workspace, elementId)
      : undefined;
  const sourceColumnsKey = JSON.stringify(sourceColumnsNow ?? null);
  const sourceColumns = useMemo(
    () => sourceColumnsNow,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 내용 (key) 이 같으면 같은 배열
    [sourceColumnsKey],
  );
  const semanticFields = useMemo(
    () =>
      buildChartSemanticFields(
        baseFields,
        collections,
        {
          none: t("chart.none"),
          columnQualifier: t("chart.columnQualifier"),
        },
        sourceColumns,
      ),
    [baseFields, collections, sourceColumns, t],
  );
  // 패널의 자리는 7묶음 (`chartPanelLayout`) — 계약의 분류는 그대로 두고 화면 section 만 바꾼다.
  const panelFields = useMemo(
    () =>
      semanticFields.map((field) => {
        const group = chartPanelGroupOf(field.key);
        return group ? { ...field, section: group } : field;
      }),
    [semanticFields],
  );
  const chartValues: Record<string, unknown> = useMemo(
    () =>
      Object.fromEntries(
        contractFields.map((field) => [field.key, field.currentValue]),
      ),
    [contractFields],
  );
  // ADR-210 P4 — Chart 전용 컨트롤은 **자기 입력이 바뀔 때만** 다시 그린다 (contract 는 매 편집마다
  //   새 객체다 — frame A/B 실측으로 longtask 가 2배였다).
  const dataBindingKey = JSON.stringify(chartValues.dataBinding ?? null);
  const chartControlKey = JSON.stringify(
    contractFields
      .filter((field) => CHART_CONTROL_FIELD_KEYS.has(field.key))
      .map((field) => [
        field.key,
        field.currentValue,
        field.isOverridden,
        field.options,
      ]),
  );
  const chartControlFields = useMemo(
    () =>
      semanticFields.filter((field) => CHART_CONTROL_FIELD_KEYS.has(field.key)),
    // semanticFields 는 contract 마다 새 배열 — 실제 의존은 chartControlKey 다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chartControlKey],
  );
  const chartData = Array.isArray(chartValues.data)
    ? (chartValues.data as ChartRow[])
    : null;
  const chartRows: readonly ChartRow[] = useMemo(
    () =>
      chartValues.dataBinding
        ? chartBoundRows(chartValues.dataBinding, collections)
        : (chartData ?? EMPTY_ROWS),
    // dataBinding 객체는 contract 마다 새 참조 — 직렬화 키로 본다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dataBindingKey, collections, chartData],
  );
  // memo된 컨트롤에서도 패치 기준은 마지막으로 커밋된 차트 값이다.
  const { handleChartPatch } = useLatestCallbacks(
    {
      handleChartPatch(
        patch: Record<string, unknown>,
        force?: readonly string[],
      ) {
        const changed = chartPresentationPatch(chartValues, patch, force);
        if (Object.keys(changed).length > 0) onPatch(changed);
      },
    },
    ["handleChartPatch"],
  );
  const previewChartProp = useCallback(
    (patch: Record<string, unknown> | undefined) => {
      // 슬라이더 · 라벨을 끄는 동안 — Canvas 만 다시 그린다 (Styles 끌기와 같은 `previewRecord`).
      workspace?.root.previewRecord(
        elementId,
        patch === undefined ? undefined : { props: patch },
      );
    },
    [workspace, elementId],
  );
  const previewChartField = useCallback(
    (key: string, value: number | undefined) =>
      previewChartProp(value === undefined ? undefined : { [key]: value }),
    [previewChartProp],
  );
  const [cornersOpen, setCornersOpen] = useOwnedState(elementId, false);
  const controls = useMemo(
    () =>
      chartPanelControls({
        cornersOpen,
        onToggleCorners: setCornersOpen,
        onPreview: previewChartProp,
        fields: panelFields,
        elementId,
        onPatch: handleChartPatch,
        term: (text) => chartTerm(t, text),
        t,
      }),
    [
      panelFields,
      elementId,
      handleChartPatch,
      t,
      cornersOpen,
      setCornersOpen,
      previewChartProp,
    ],
  );
  const chartColumns = useMemo(
    () =>
      chartColumnCandidates(
        { dataBinding: chartValues.dataBinding, data: chartData },
        collections,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dataBindingKey, chartData, collections],
  );
  // ADR-215 — 선택된 팔레트의 길이. Series 섹션 색 Select 의 순번 후보 수.
  const chartPalette =
    typeof chartValues.palette === "string" ? chartValues.palette : undefined;
  const chartPaletteLength =
    resolveChartPalette(resolveComponentRule("Chart")?.chart, chartPalette)
      .length || CHART_DEFAULT_SERIES_COUNT;
  const paletteChoices = useChartPaletteChoices(
    chartPalette,
    chartPaletteLength,
  );
  // 섹션 자리 (ADR-210/211 · 사용자 결정 2026-11-12 「Property 탭 섹션 병합」 5단계): Content = 정체 (종류 ·
  //   기준선) / Collection = Data source → 모드 · 값 필드 · 시간축 → 축 필드 (목록과 같은 섹션) / Series = 시리즈별 레코드 (적용되지 않는
  //   종류에서는 열지 않는다) / Appearance 말미 = 숫자 형식 / Interaction 말미 = 표시 예산.
  //   family 의 항목 목록은 행 전체를 읽으므로 자기 입력이 바뀔 때만 다시 계산한다 (편집마다 아님).
  const seriesApplies = useMemo(
    () =>
      chartSeriesConfigApplies(
        chartControlFields,
        chartRows,
        chartPaletteLength,
      ),
    [chartControlFields, chartRows, chartPaletteLength],
  );
  // 범주가 색을 가르는 Chart 는 시리즈 표 대신 범주별 색을 낸다. 범주는 Canvas 가 그리는 행에서 읽는다 — 연결의
  //   보기 (조건 · 묶기) 를 지난 행이라 원본 collection 행과 다를 수 있다 (`chartHighlightInput` 과 같은 이유).
  const drawnInput = chartHighlightInput(
    fileRef ? null : workspace,
    elementId,
    chartValues,
    chartRows,
  );
  const drawnRows = drawnInput.rows;
  // (종류 목록은 memo 컴포넌트 — 입력이 같으면 같은 객체를 넘긴다.)
  const typeData = useMemo(
    () => ({ props: drawnInput.props, rows: drawnRows }),
    [drawnInput.props, drawnRows],
  );
  const categoryItems = useMemo(
    () =>
      chartCategoryColorItems(
        Object.fromEntries(
          chartControlFields.map((field) => [field.key, field.currentValue]),
        ) as unknown as ChartProps,
        drawnRows,
        chartPaletteLength,
      ),
    [chartControlFields, drawnRows, chartPaletteLength],
  );
  // ADR-352 Phase 7-B — 순서와 이름이 데이터의 것인 항목 (깔때기 단계 · 생키 노드 · 계층 경로 · 달력 단계 · 캔들의 부호) 과
  //   손익 색의 두 부호. 범주 색과 같은 칸으로 색 · 무늬만 정한다.
  //   (역할 필드 · 부호 색 켜기까지 읽으므로 값 전체에서 계산하고, 항목이 같으면 같은 배열을 넘긴다.)
  const fixedItemsNow = useMemo(() => {
    const props = chartValues as unknown as ChartProps;
    const itemOf = ({ id, key, seriesIndex }: ChartSeriesItem) => ({
      id,
      label: FIXED_ITEM_LABELS[key]
        ? chartTerm(t, FIXED_ITEM_LABELS[key])
        : chartSeriesKind(props.chartType) === "levels"
          ? `${chartTerm(t, "Step")} ${Number(key) + 1}`
          : key,
      seriesIndex,
      defaultIndex: seriesIndex,
    });
    return {
      own: chartSeriesFixedOrder(props.chartType)
        ? chartSeriesItems(props, drawnRows, chartPaletteLength, {
            natural: true,
          }).map(itemOf)
        : null,
      signs: chartReadsSigns(props)
        ? (["up", "down"] as const).map((sign, seriesIndex) =>
            itemOf({ id: chartSignIdentity(sign), key: sign, seriesIndex }),
          )
        : null,
    };
  }, [chartValues, drawnRows, chartPaletteLength, t]);
  const fixedItemsKey = JSON.stringify(fixedItemsNow);
  const fixedItems = useMemo(
    () => fixedItemsNow,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 내용 (key) 이 같으면 같은 배열
    [fixedItemsKey],
  );
  const itemControls = (
    items: readonly ChartCategoryColorItem[] | null,
    lookKeys: readonly ChartItemLookKey[],
    rolePainted: boolean,
  ) =>
    items && items.length > 0 ? (
      <ChartCategoryColorControls
        elementId={elementId}
        fields={chartControlFields}
        items={items}
        choices={paletteChoices}
        lookKeys={lookKeys}
        rolePainted={rolePainted}
        isRefInstance={isRefInstance}
        onPatch={handleChartPatch}
      />
    ) : null;
  const lookKeys = chartItemLookKeys(chartValues.chartType);
  const mainControls = fixedItems.own ? (
    itemControls(fixedItems.own, lookKeys, true)
  ) : categoryItems ? (
    itemControls(categoryItems, lookKeys, false)
  ) : seriesApplies ? (
    <ChartSeriesControls
      elementId={elementId}
      fields={chartControlFields}
      rows={chartRows}
      paletteLength={chartPaletteLength}
      choices={paletteChoices}
      isRefInstance={isRefInstance}
      onPatch={handleChartPatch}
    />
  ) : null;
  const seriesControls =
    mainControls || fixedItems.signs ? (
      <>
        {mainControls}
        {itemControls(fixedItems.signs, NO_LOOKS, true)}
      </>
    ) : null;
  // ADR-327 Phase 4 — 처음 숨긴 범례 항목 (`defaultHiddenSeries`): 범례 토글 · Do 가 다루는 항목 (`chartLegendToggleItems`)
  //   중에서 고른다. 숨길 수 있는 범례를 그리지 않는 종류는 칸이 없다.
  // area 의 범례 후보 수 = 누적 판정에 쓰는 숨기기 전 계열 수. 연결된 보기와 표시 예산의 행 상한을 따른다.
  const area = chartValues.chartType === "area";
  const legendRows = area ? drawnRows : chartRows;
  const legendItems = useMemo(
    () =>
      chartLegendToggleItems(
        (area ? drawnInput.props : chartValues) as unknown as ChartProps,
        area ? capRows(legendRows, chartMetrics().rowCap).rows : legendRows,
        chartPaletteLength,
      ).map((item) => ({ value: item.id, label: item.label })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chartControlKey 가 범례를 정하는 칸들이다
    [chartControlKey, area, legendRows, chartPaletteLength],
  );
  // stackType 이 남은 line 과 단일 계열 area 는 누적하지 않는다. 설정 저장값은 보존한다.
  const stackedArea =
    area &&
    legendItems.length > 1 &&
    (chartValues.stackType === "stacked" || chartValues.stackType === "expand");
  // 강조 칸 (사용자 결정 2026-12-03 「모드 선택과 항목 고르기」): 항목 = 그리는 경로가 강조 이름을 맞춰 보는 이름.
  //   scene 을 한 번 계산하므로 목록을 열 때만 잰다 (`getCandidates`).
  const readsHighlight = CHART_HIGHLIGHT_TYPES.has(
    String(chartValues.chartType),
  );
  const highlightControl = readsHighlight ? (
    <PartBoundary>
      <ChartHighlightField
        value={chartValues.highlight}
        getInput={() =>
          chartHighlightInput(
            fileRef ? null : workspace,
            elementId,
            chartValues,
            chartRows,
          )
        }
        onChange={(next) => onPatch({ highlight: next })}
      />
    </PartBoundary>
  ) : null;
  const hiddenDefault = chartValues.defaultHiddenSeries;
  const hiddenControl =
    legendItems.length > 0 ? (
      <SelectionKeysField
        label="Hidden Series"
        value={Array.isArray(hiddenDefault) ? hiddenDefault : []}
        options={legendItems}
        onChange={(next) =>
          onPatch({
            defaultHiddenSeries:
              Array.isArray(next) && next.length > 0 ? next : undefined,
          })
        }
      />
    ) : undefined;
  // ADR-328 Phase 5 — 표식 레이어: Series 구획의 시리즈 표 아래. 레이어를 받는 종류만 (묶음 표의 열린 base).
  //   옵션 칸이 Chart 의 지금 값을 따르므로 레이어가 있는 Chart 만 계약 전체를 넘긴다 (없으면 편집마다 다시 그리지 않는다).
  const layerValueOptions = useMemo(
    () =>
      chartLayerValueOptions(
        { dataBinding: chartValues.dataBinding, data: chartData },
        collections,
        sourceColumns,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dataBindingKey, chartData, collections, sourceColumns],
  );
  const hasLayers =
    Array.isArray(chartValues.layers) && chartValues.layers.length > 0;
  const layerControl = CHART_LAYER_OPEN_BASES.has(
    String(chartValues.chartType),
  ) ? (
    <PartBoundary>
      <ChartLayerControls
        fields={chartControlFields}
        contract={hasLayers ? contractFields : EMPTY_FIELDS}
        rows={chartRows}
        valueOptions={layerValueOptions}
        moveItem={moveItem}
        evaluateVisibility={evaluateVisibility}
        paletteLength={chartPaletteLength}
        choices={paletteChoices}
        onPatch={handleChartPatch}
      />
    </PartBoundary>
  ) : null;
  // 툴팁 상세 행의 필드 선택지 — 연결한 원천의 열, 없으면 표본 행의 열.
  const tooltipFieldOptions = useMemo(() => {
    if (chartValues.showTooltip !== true) return [];
    const columns = ownerFieldsOf(
      { dataBinding: chartValues.dataBinding, data: chartData },
      collections,
      sourceColumns,
    );
    return columns
      ? columns.map((field) => ({
          value: storedValue(field),
          label: field.label ?? field.key,
        }))
      : [...new Set((chartData ?? []).flatMap((row) => Object.keys(row)))].map(
          (key) => ({ value: key, label: key }),
        );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    chartValues.showTooltip,
    dataBindingKey,
    chartData,
    collections,
    sourceColumns,
  ]);
  // ADR-306 — family 종류 (gauge · bullet · dumbbell …) 는 시리즈 격자를 지나지 않는다: 시리즈 원천 ·
  //   값 필드 · 범주 간격 · 표시 예산은 읽지 않으니 내지 않는다 (숫자 형식 · 시리즈 표만 공유). 기준선은 받는 family
  //   (radial area · scatter — 4단계 D4c) 만. 값 필드 목록 (columns 모드) 을 읽는 family (stream · slope ·
  //   skyline) 만 원천 모드 · 값 필드를 낸다.
  // ADR-312 — 형태가 둘 이상이거나 값 열 목록을 읽는 종류 (parallel) 만 원천 모드 · 값 열 컨트롤, 범주가 날짜인
  //   종류 (calendar · candlestick) 는 날짜 입력 형식 (Decision 9 — 시간 축과 같은 parser).
  const chartType = chartValues.chartType as ChartType;
  const family = isFamilyChartType(chartValues.chartType);
  const showMapping =
    !family ||
    chartForms(chartValues.chartType).length > 1 ||
    chartTypeAcceptsColumns(chartValues.chartType);
  const showDateFormat = family && chartTypeReadsDates(chartValues.chartType);
  // 「해당 없음」 판정 — 그리는 것이 없는 컨트롤은 넘기지 않는다.
  const referenceControl = CHART_REFERENCE_LINE_TYPES_SUPPORTED.includes(
    chartType,
  ) ? (
    <ChartReferenceLineControls
      fields={chartControlFields}
      onPatch={handleChartPatch}
    />
  ) : null;
  const annotationControl =
    !family && CHART_ANNOTATION_TYPES_READING.has(chartType) ? (
      <ChartAnnotationControls
        fields={chartControlFields}
        choices={paletteChoices}
        onPatch={handleChartPatch}
      />
    ) : null;
  const referenceLeads =
    referenceControl || annotationControl || layerControl ? (
      <>
        {referenceControl}
        {annotationControl}
        {layerControl}
      </>
    ) : undefined;
  // 머리줄의 「+」 · 개수 — 이 차트가 받는 것만.
  const count = (value: unknown) => (Array.isArray(value) ? value.length : 0);
  const nextLines = appendedReferenceLines(chartValues.referenceLines);
  const nextAnnotations = appendedAnnotations(chartValues.annotations);
  const addItems: ChartAddItem[] = [
    ...(referenceControl
      ? [
          {
            id: "reference" as const,
            full: nextLines === null,
            add: () => {
              if (nextLines) handleChartPatch({ referenceLines: nextLines });
            },
          },
        ]
      : []),
    ...(annotationControl
      ? [
          {
            id: "annotation" as const,
            full: nextAnnotations === null,
            add: () => {
              if (nextAnnotations)
                handleChartPatch({ annotations: nextAnnotations });
            },
          },
        ]
      : []),
    ...(layerControl
      ? [
          {
            id: "layer" as const,
            full: count(chartValues.layers) >= CHART_LAYERS_MAX,
            add: () => {
              // 레이어 칸은 지연 chunk — 더할 때 같은 chunk 에서 읽는다.
              void import("./ChartLayerControls").then((module) => {
                const layers = module.appendedChartLayers(
                  chartValues,
                  chartRows,
                  layerValueOptions,
                  chartPaletteLength,
                );
                if (layers) handleChartPatch({ layers });
              });
            },
          },
        ]
      : []),
  ];
  const total =
    count(chartValues.referenceLines) +
    count(chartValues.annotations) +
    count(chartValues.layers);
  const takesFile = CHART_FILE_TYPES.has(chartType);
  const dataLeads =
    showMapping || showDateFormat || takesFile || fileRef ? (
      <>
        {takesFile || fileRef ? (
          <PartBoundary>
            <ChartDataFileControl
              key={elementId}
              asset={fileRef}
              file={file}
              chartType={chartType}
              columnsField={(value, options, onChange) => (
                <SelectionKeysField
                  label="Columns"
                  value={value}
                  options={options}
                  onChange={(next) =>
                    onChange(
                      next === "all"
                        ? options.map((option) => option.value)
                        : Array.isArray(next)
                          ? next.map(String)
                          : [],
                    )
                  }
                />
              )}
              onConnect={(ref) => onPatch({ dataAsset: ref })}
            />
          </PartBoundary>
        ) : null}
        {/* 로컬 상태 (선택 화면 · pending 통화) 는 요소마다 새로 시작한다 (`useOwnedState`). */}
        {showMapping && (
          <ChartDataMappingControls
            elementId={elementId}
            fields={chartControlFields}
            columns={chartColumns}
            onPatch={handleChartPatch}
          />
        )}
        {!family && (
          <ChartTimeAxisControls
            fields={chartControlFields}
            rows={drawnRows}
            columns={sourceColumns}
            onPatch={handleChartPatch}
          />
        )}
        {showDateFormat && (
          <ChartDateFormatControl
            fields={chartControlFields}
            onPatch={handleChartPatch}
          />
        )}
      </>
    ) : undefined;
  const barRadiusField = panelFields.find((field) => field.key === "barRadius");
  const barRadiusShown =
    barRadiusField !== undefined &&
    evaluateVisibility(barRadiusField.visibleWhen, chartValues);
  const sectionInserts: SectionInsert[] = [
    // 네 방향 칸은 「막대 모서리」 가 서는 차트만 — 종류를 바꿔도 값은 남아 있다.
    ...(barRadiusShown
      ? [
          {
            section: "chartType",
            afterKey: "barRadius",
            node: (
              <ChartBarCornerFields
                elementId={elementId}
                baseValue={barRadiusField?.baseValue}
                open={cornersOpen}
                onPatch={handleChartPatch}
              />
            ),
          },
        ]
      : []),
    // 계열 색은 색 칸들 다음, 효과 칩 앞 (ADR-312 Phase 4 — family 도 같은 자리).
    ...(seriesControls
      ? [{ section: "chartColor", atEnd: true as const, node: seriesControls }]
      : []),
    {
      section: "chartLabels",
      beforeKey: "legendPosition",
      node: (
        <ChartNumberFormatControls
          elementId={elementId}
          fields={chartControlFields}
          onPatch={handleChartPatch}
        />
      ),
    },
    ...(family || fileRef
      ? []
      : [
          {
            section: "chartData",
            beforeKey: "data",
            node: (
              <ChartBudgetControls
                elementId={elementId}
                fields={chartControlFields}
                rows={chartRows}
                sourceRowCount={chartRows.length}
                onPatch={handleChartPatch}
              />
            ),
          },
        ]),
  ];
  return {
    fields: stackedArea
      ? controls.fields.filter((field) => !UNSTACKED_AREA_FIELDS.has(field.key))
      : controls.fields,
    rowActions: controls.rowActions,
    customEditors: controls.customEditors,
    onPreview: previewChartField,
    contentExtras,
    sectionSet: CHART_PANEL_SECTION_SET,
    sectionHeaders:
      addItems.length > 0
        ? {
            chartReference: {
              actions: <ChartAddMenu items={addItems} />,
              badge: <span className="category-count">{total}</span>,
            },
          }
        : undefined,
    sectionInserts,
    sectionLeads: {
      chartType: (
        <ChartAuthoringControls
          fields={panelFields}
          data={typeData}
          onPatch={onPatch}
        />
      ),
      ...(dataLeads ? { chartData: dataLeads } : {}),
      ...(highlightControl ? { chartColor: highlightControl } : {}),
      ...(referenceLeads ? { chartReference: referenceLeads } : {}),
    },
    sectionExtras: {
      ...(hiddenControl ? { chartLabels: hiddenControl } : {}),
      ...(chartValues.showTooltip === true
        ? {
            chartBehavior: (
              <PartBoundary>
                <ChartTooltipFieldControls
                  value={chartValues.tooltipFields}
                  options={tooltipFieldOptions}
                  onPatch={handleChartPatch}
                />
              </PartBoundary>
            ),
          }
        : {}),
    },
  };
}

/**
 * The hook as a component, so that only a Chart mounts it: called in the panel's own body it ran for
 * every type — its memos and its data file's subscription on each selection of any element.
 */
export function ChartFieldExtras({
  children,
  ...input
}: ChartPropertyExtrasInput & {
  children: (extras: ChartPropertyExtras) => ReactNode;
}): ReactNode {
  return children(useChartPropertyExtras(input));
}
