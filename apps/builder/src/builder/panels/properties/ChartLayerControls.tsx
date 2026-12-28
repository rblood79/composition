import { ArrowDown, ArrowUp } from "lucide-react";
import {
  Children,
  Fragment,
  isValidElement,
  memo,
  type ReactNode,
} from "react";
import {
  chartCategoryColorItems,
  chartColorUsers,
  chartSeriesItemsAndNatural,
  getChartDescriptor,
  layerColorSlots,
  releaseChartColor,
  seriesTokenIndex,
  seriesTokenName,
  usedColorTokens,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import {
  CHART_LAYER_BASES,
  CHART_LAYER_GROUP_OF,
  type ChartLayerType,
} from "@composition/rendering/chart/layerGroups";
import {
  CHART_LAYERS_MAX,
  CHART_LAYER_OPTIONS,
  chartLayerKeys,
} from "@composition/rendering/chart/layers";
import type { ResolvedField } from "@composition/shared";
import { chartTerm, useI18n } from "@/i18n";
import { PropertyInput } from "../../components/property/PropertyInput";
import { PropertyNumberInput } from "../../components/property/PropertyNumberInput";
import { PropertyRowMenu } from "../../components/property/PropertyRowMenu";
import { PropertySelect } from "../../components/property/PropertySelect";
import { PropertyChipGroup } from "../../components/property/PropertyChipGroup";
import { PropertySegment } from "../../components/property/PropertySegment";
import { ACTION_ICONS } from "../../config/actionIcons";
import "./ChartAuthoringControls.css";
import type { moveItem as MoveItem } from "./chartPresentationPatch";
import type { ChartPaletteChoices } from "./useChartPaletteChoices";
import type { evaluateVisibility as EvaluateVisibility } from "./generic/evaluateVisibility";
import { CHART_PATTERN_OPTIONS } from "./ChartItemLookCells";
import { ICON_SEG } from "./generic/fieldEditor";

/** 저장 항목 — 값만 있는 객체 (키는 `chartLayerKeys(type)` 로 닫힌다). */
type StoredLayer = Record<string, unknown> & {
  id: string;
  type: string;
  value: string;
};
export interface ChartLayerValueOption {
  /** 저장 참조 (`#id` 또는 key — 역할 prop 과 같은 규칙). */
  value: string;
  label: string;
}

/** 아래 값 필드의 「없음」 (키를 지운다 — 일반 면). 빈 글자는 재지정을 기다리는 범위 띠다 (§3.1). */
const NO_LOW = "\u0000none";
const DERIVE_NONE = "none";
const DEFAULT_WINDOW = 3;
/** 둘째 값 축 · 범위 띠를 그리는 base (직교 시리즈 종류 — family base 는 값 축 하나에 선 · 점만). */
const SERIES_BASES: ReadonlySet<string> = new Set([
  "bar",
  "line",
  "area",
  "scatter",
]);

function readLayers(raw: unknown): StoredLayer[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is StoredLayer =>
      item !== null &&
      typeof item === "object" &&
      !Array.isArray(item) &&
      typeof (item as StoredLayer).id === "string" &&
      typeof (item as StoredLayer).type === "string",
  );
}
/** 범위 띠일 때만 읽는 옵션 (ADR-352 Phase 7-B). */
const BAND_KEYS: ReadonlySet<string> = new Set([
  "bandFill",
  "bandUpperLine",
  "bandLowerLine",
]);
const isLayerType = (type: string): type is ChartLayerType =>
  Object.hasOwn(CHART_LAYER_OPTIONS, type);

/** 칸 목록 — Fragment 를 풀고 빈 자리 (null) 를 뺀다 (`Children.toArray` 는 Fragment 를 풀지 않는다). */
function cellsOf(node: ReactNode): ReactNode[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? cellsOf(child.props.children)
      : [child],
  );
}

/**
 * ADR-328 Phase 5 — 표식 레이어 (`layers[]`) 편집. 자리는 Series 구획 (시리즈 표 아래).
 *
 * - 행 하나 = 레이어 하나: 표식 종류 · 값 필드 · 행 메뉴 (위 · 아래 · 삭제), 이름 · 색, 그 base 가 읽는 칸 (둘째 값 축 ·
 *   반지름 띠 · 아래 값 필드 · 계산), 그리고 그 종류의 표식 모양 옵션.
 * - 옵션 칸은 레이어 옵션 표 (`CHART_LAYER_OPTIONS` — scene 의 실효 옵션과 같은 표) 의 키를 Chart 계약의 그 필드
 *   (라벨 · 값 종류 · 선택지 · 노출 조건) 로 그린다. 레이어가 정하지 않은 옵션은 Chart 의 값을 따른다 (그 값을 보인다).
 * - 모든 편집은 배열 전체 교체 한 번 — 빈 배열은 키를 지운다 (레이어 없음 = 지금의 Chart, HC1).
 * - 레이어를 받지 않는 종류 (묶음 표 `CHART_LAYER_BASES`) 는 칸을 두지 않는다.
 *
 * 레이어 모듈 (옵션 표 · 묶음 표) 은 이 파일이 직접 읽는다 — 이 컨트롤은 지연 chunk 다 (HC4). 첫 화면 모듈의 함수
 * (`moveItem` · `evaluateVisibility`) 는 props 로 받는다: 지연 chunk 가 그 모듈을 import 하면 번들러가 모듈을 따로
 * 떼어 첫 화면이 커진다 (2026-12-03 실측 +930 B gzip).
 */
/**
 * 옵션 칸의 값 — 레이어의 값, 없으면 Chart 의 값, 그것도 없으면 계약의 기준값을 **레이어 종류로** 푼 값
 * (scene 의 실효 옵션과 같은 순서 — scene 의 「없으면」 기본값은 그리는 표식의 종류가 정한다).
 *
 * Why (2026-12-03 판독 M1): Chart 계약의 `currentValue` 는 조건부 기준값 (`defaultWhen`) 을 base 종류로 푼다 —
 * 막대 base 의 선 레이어에서 「Line Width」 가 빈 칸, radial column base 의 면 레이어에서 「Show Outline」 이 꺼짐
 * 으로 보였다 (scene 은 3 · 켬으로 그린다 — 첫 누름이 그림을 바꾸지 않았다).
 */
export function chartLayerOptionValues(
  layer: Record<string, unknown>,
  optionKeys: readonly string[],
  fieldOf: (key: string) => ResolvedField | undefined,
  evaluateVisibility: typeof EvaluateVisibility,
): Record<string, unknown> {
  const effective: Record<string, unknown> = { chartType: layer.type };
  for (const key of optionKeys) {
    const field = fieldOf(key);
    const defaults = field?.defaultOf;
    effective[key] =
      layer[key] ??
      (defaults
        ? (defaults.defaultWhen?.find((entry) =>
            evaluateVisibility(entry.when, effective),
          )?.value ?? defaults.default)
        : field?.currentValue);
  }
  return effective;
}

/**
 * 레이어 색의 기준 — base 의 색 항목 (범주색이면 범주, 아니면 시리즈 — 색을 시리즈 표로 정하지 않는 종류는
 * 비어 있다) 과 그 색을 쓰는 것들.
 */
function layerColorBase(
  props: Record<string, unknown>,
  rows: readonly ChartRow[],
  paletteLength: number,
) {
  const palette = Math.max(1, paletteLength);
  const baseItems =
    chartCategoryColorItems(props as unknown as ChartProps, rows, palette) ??
    chartSeriesItemsAndNatural(props as unknown as ChartProps, rows, palette)
      .items;
  return {
    palette,
    baseItems,
    users: chartColorUsers(props, baseItems, palette),
  };
}

/**
 * 레이어를 하나 더한 목록 — 구획 머리줄의 「+」 가 쓴다. 레이어를 받지 않는 종류 · 상한이면 null.
 */
export function appendedChartLayers(
  props: Record<string, unknown>,
  rows: readonly ChartRow[],
  valueOptions: readonly ChartLayerValueOption[],
  paletteLength: number,
): StoredLayer[] | null {
  const chartType = String(props.chartType ?? "");
  const base = (
    CHART_LAYER_BASES as Record<
      string,
      (typeof CHART_LAYER_BASES)[keyof typeof CHART_LAYER_BASES]
    >
  )[chartType];
  const layers = readLayers(props.layers);
  if (!base || !("group" in base) || !base.open) return null;
  const type = base.layers.find((item) => item !== chartType) ?? base.layers[0];
  if (!type || layers.length >= CHART_LAYERS_MAX) return null;
  const { palette, baseItems, users } = layerColorBase(
    props,
    rows,
    paletteLength,
  );
  const used = new Set(layers.map((layer) => layer.id));
  let n = layers.length + 1;
  while (used.has(`L${n}`)) n += 1;
  // 색 — base 항목 뒤의 다음 빈 토큰 (base 항목 수가 바뀌어도 레이어 색이 그대로다).
  const slot = layerColorSlots(
    [undefined],
    baseItems.length,
    users.map((user) => user.seriesIndex),
    palette,
  )[0]!;
  // 값 필드 — Chart 의 값 필드 (값 열 여러 개면 첫 값 열). 원천에 없는 열이면 비워 두고 고르게 한다
  //   (`metric` 의 기본값 `value` 가 원천에 없는 Chart — 재지정 슬롯, breakdown §3.1).
  const own =
    props.dataMode === "columns" && Array.isArray(props.valueFields)
      ? props.valueFields[0]
      : props.metric;
  // 이름으로 맞은 열은 선택지의 저장값 (`#id`) 으로 쓴다 — key 그대로면 목록에 같은 이름이 두 번 나온다.
  const matched =
    typeof own === "string"
      ? valueOptions.find(
          (option) => option.value === own || option.label === own,
        )
      : undefined;
  const value =
    typeof own !== "string" || own === ""
      ? (valueOptions[0]?.value ?? "")
      : valueOptions.length === 0
        ? own
        : (matched?.value ?? "");
  return [
    ...layers,
    { id: `L${n}`, type, value, colorToken: seriesTokenName(slot) },
  ];
}

export const ChartLayerControls = memo(function ChartLayerControls({
  fields,
  contract,
  rows,
  valueOptions,
  paletteLength,
  choices,
  moveItem,
  evaluateVisibility,
  onPatch,
}: {
  /** Chart 컨트롤이 읽는 필드 (`chartType` · `layers` · 시리즈 축 …). */
  fields: ResolvedField[];
  /** Chart 계약 전체 — 옵션 칸의 정의와 Chart 의 지금 값 (레이어가 따르는 값). */
  contract: readonly ResolvedField[];
  rows: readonly ChartRow[];
  /** 값 필드 선택지 (원천의 열 — 저장 참조와 표시 이름). */
  valueOptions: readonly ChartLayerValueOption[];
  paletteLength: number;
  /** 색 Select 의 선택지 · 견본. */
  choices: ChartPaletteChoices;
  /** 첫 화면 모듈의 함수 — import 하지 않고 받는다 (위 주석). */
  moveItem: typeof MoveItem;
  evaluateVisibility: typeof EvaluateVisibility;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  const { t } = useI18n();
  const term = (text: string) => chartTerm(t, text);
  const props = Object.fromEntries(
    fields.map((field) => [field.key, field.currentValue]),
  ) as Record<string, unknown>;
  const chartType = String(props.chartType ?? "");
  const base = (
    CHART_LAYER_BASES as Record<
      string,
      (typeof CHART_LAYER_BASES)[keyof typeof CHART_LAYER_BASES]
    >
  )[chartType];
  if (!base || !("group" in base) || !base.open) return null;
  const layers = readLayers(props.layers);
  const write = (next: StoredLayer[]): void => {
    onPatch({ layers: next.length === 0 ? undefined : next });
  };
  const update = (index: number, mutate: (layer: StoredLayer) => StoredLayer) =>
    write(layers.map((layer, i) => (i === index ? mutate(layer) : layer)));
  /** 키 하나를 쓴다 — `undefined` 는 키를 지운다 (Chart 의 값을 따른다). */
  const set = (index: number, key: string, value: unknown) =>
    update(index, (layer) => {
      const { [key]: _drop, ...rest } = layer;
      return (
        value === undefined ? rest : { ...rest, [key]: value }
      ) as StoredLayer;
    });
  const fieldOf = (key: string) => contract.find((field) => field.key === key);
  const { palette, baseItems, users } = layerColorBase(
    props,
    rows,
    paletteLength,
  );
  /** 색을 정한다 — 그 색을 정해 둔 다른 레이어 · 시리즈는 「기본」 으로 (남는 색을 받는다). */
  const setColor = (index: number, token: string) => {
    const { layers: released = layers, ...series } = releaseChartColor(
      props,
      token,
      layers[index]!.id,
      new Set(baseItems.map((item) => item.id)),
      palette,
    );
    onPatch({
      ...series,
      layers: (released as StoredLayer[]).map((layer, i) => {
        if (i !== index) return layer;
        const { colorToken: _drop, ...rest } = layer;
        return token ? { ...rest, colorToken: token } : rest;
      }),
    });
  };

  const typeOptions = (current: string) =>
    [
      ...base.layers,
      ...(isLayerType(current) &&
      !(base.layers as readonly string[]).includes(current)
        ? [current]
        : []),
    ].map((type) => ({ value: type, label: getChartDescriptor(type).label }));
  const axisOptions = [
    { value: "primary", label: t("chart.layerAxisPrimary") },
    { value: "secondary", label: t("chart.layerAxisSecondary") },
  ];
  const deriveOptions = [
    { value: DERIVE_NONE, label: t("chart.none") },
    { value: "movingAverage", label: t("chart.layerMovingAverage") },
    { value: "trend", label: t("chart.annotationTrend") },
  ];
  /** 열 선택지 — 지금 값이 목록에 없으면 (사라진 열) 그 값도 한 항목으로 남긴다. */
  const columnOptions = (current: string | undefined, pick: string) => [
    ...(current === "" ? [{ value: "", label: pick }] : []),
    ...(current && !valueOptions.some((option) => option.value === current)
      ? [{ value: current, label: current }]
      : []),
    ...valueOptions,
  ];
  // 레이어의 색 — 증가 · 감소는 부호의 색이라 빼고 중립만 둔다 (`layers.ts` 의 닫힌 어휘).
  const isLayerTone = (token: string) =>
    token !== "--chart-positive" && token !== "--chart-negative";
  const colorOptions = choices.options.filter(({ value }) =>
    isLayerTone(value),
  );
  const colorSections = choices.gridSections.map((section) =>
    section.filter(isLayerTone),
  );
  const seriesBase = SERIES_BASES.has(chartType);
  const selecting =
    typeof props.selectionMode === "string" && props.selectionMode !== "none";

  return (
    <div className="chart-layers" data-chart-layers={layers.length}>
      {layers.map((layer, index) => {
        const name = `${t("chart.layers")} ${index + 1}`;
        const type = isLayerType(layer.type) ? layer.type : null;
        const polar = type !== null && CHART_LAYER_GROUP_OF[type] === "polar";
        const derive = (layer.derive ?? null) as {
          kind?: string;
          window?: number;
        } | null;
        const radius = Array.isArray(layer.radius)
          ? (layer.radius as number[])
          : null;
        // 옵션 칸의 값 — 레이어의 값, 없으면 Chart 의 값 (scene 의 실효 옵션과 같은 순서).
        // (추세 선은 직선이다 — scene 이 곡선을 읽지 않으므로 그 칸을 내지 않는다.)
        const optionKeys: readonly string[] = (
          type ? CHART_LAYER_OPTIONS[type] : []
        ).filter(
          (key) =>
            !(key === "curve" && derive?.kind === "trend") &&
            !(BAND_KEYS.has(key) && typeof layer.valueLow !== "string") &&
            // (범위 띠는 윤곽선 · 명암 대신 띠의 채움 · 경계선 칸을 쓴다.)
            !(
              (key === "showLine" || key === "shapeGradient") &&
              typeof layer.valueLow === "string"
            ),
        );
        const readsKey = new Set(type ? chartLayerKeys(type) : []);
        const effective = chartLayerOptionValues(
          layer,
          optionKeys,
          fieldOf,
          evaluateVisibility,
        );
        // 칸 — 두 개씩 한 줄 (인스펙터 격자의 필드 두 칸; 셋째 칸은 행 메뉴 자리다).
        const cells = cellsOf(
          <>
            <PropertyInput
              label={t("chart.seriesLabel")}
              value={typeof layer.label === "string" ? layer.label : ""}
              placeholder={
                valueOptions.find((option) => option.value === layer.value)
                  ?.label ?? layer.value
              }
              onChange={(text) => set(index, "label", text || undefined)}
            />
            <PropertySelect
              label={t("chart.seriesColor")}
              value={
                typeof layer.colorToken === "string" &&
                (layer.colorToken === "--chart-neutral" ||
                  seriesTokenIndex(layer.colorToken, palette) !== null)
                  ? layer.colorToken
                  : ""
              }
              options={colorOptions}
              grid
              gridSections={colorSections}
              disabledKeys={usedColorTokens(users, layer.id, palette)}
              translateOptions={false}
              swatches={choices.swatches}
              onChange={(next) => setColor(index, next)}
            />
            {seriesBase && !polar ? (
              <PropertySelect
                label={t("chart.referenceAxis")}
                value={layer.axis === "secondary" ? "secondary" : "primary"}
                options={axisOptions}
                translateOptions={false}
                onChange={(next) =>
                  set(index, "axis", next === "secondary" ? next : undefined)
                }
              />
            ) : null}
            {seriesBase && !polar ? (
              <PropertySelect
                label={t("chart.tooltipFieldFormat")}
                value={typeof layer.format === "string" ? layer.format : ""}
                options={[
                  { value: "", label: t("chart.formatAuto") },
                  { value: "decimal", label: t("chart.formatDecimal") },
                  { value: "currency", label: t("chart.formatCurrency") },
                  { value: "percent", label: t("chart.formatPercent") },
                ]}
                translateOptions={false}
                onChange={(next) => set(index, "format", next || undefined)}
              />
            ) : null}
            {polar ? (
              <>
                <PropertyNumberInput
                  label={t("chart.layerInner")}
                  value={radius?.[0]}
                  min={0}
                  max={99}
                  onChange={(next) =>
                    set(
                      index,
                      "radius",
                      next === undefined
                        ? undefined
                        : ringOf(next, radius?.[1] ?? 100, "inner"),
                    )
                  }
                />
                <PropertyNumberInput
                  label={t("chart.layerOuter")}
                  value={radius?.[1]}
                  min={1}
                  max={100}
                  onChange={(next) =>
                    set(
                      index,
                      "radius",
                      next === undefined
                        ? undefined
                        : ringOf(radius?.[0] ?? 0, next, "outer"),
                    )
                  }
                />
              </>
            ) : null}
            {readsKey.has("valueLow") && (seriesBase || polar) ? (
              <PropertySelect
                label={t("chart.layerValueLow")}
                value={
                  typeof layer.valueLow === "string" ? layer.valueLow : NO_LOW
                }
                options={[
                  { value: NO_LOW, label: t("chart.none") },
                  ...columnOptions(
                    typeof layer.valueLow === "string"
                      ? layer.valueLow
                      : undefined,
                    t("chart.layerPickValueLow"),
                  ),
                ]}
                translateOptions={false}
                optionValueMode="literal"
                onChange={(next) =>
                  set(index, "valueLow", next === NO_LOW ? undefined : next)
                }
              />
            ) : null}
            {readsKey.has("derive") ? (
              <>
                <PropertySelect
                  label={t("chart.layerDerive")}
                  value={
                    derive?.kind === "movingAverage" || derive?.kind === "trend"
                      ? derive.kind
                      : DERIVE_NONE
                  }
                  options={deriveOptions}
                  translateOptions={false}
                  onChange={(next) =>
                    set(
                      index,
                      "derive",
                      next === "trend"
                        ? { kind: "trend" }
                        : next === "movingAverage"
                          ? {
                              kind: "movingAverage",
                              window: derive?.window ?? DEFAULT_WINDOW,
                            }
                          : undefined,
                    )
                  }
                />
                {derive?.kind === "movingAverage" ? (
                  <PropertyNumberInput
                    label={t("chart.layerWindow")}
                    value={derive.window}
                    min={2}
                    step={1}
                    allowEmpty={false}
                    onChange={(next) =>
                      set(index, "derive", {
                        kind: "movingAverage",
                        window: Math.max(2, Math.round(next ?? DEFAULT_WINDOW)),
                      })
                    }
                  />
                ) : null}
              </>
            ) : null}
            {readsKey.has("lineType") ? (
              <PropertySelect
                label={t("chart.referenceLineType")}
                value={typeof layer.lineType === "string" ? layer.lineType : ""}
                options={[
                  { value: "", label: t("chart.formatAuto") },
                  { value: "solid", label: t("chart.lineSolid") },
                  { value: "dashed", label: t("chart.lineDashed") },
                  { value: "dotted", label: t("chart.lineDotted") },
                ]}
                translateOptions={false}
                onChange={(next) => set(index, "lineType", next || undefined)}
              />
            ) : null}
            {readsKey.has("pattern") ? (
              <PropertySelect
                label={term("Fill Pattern")}
                value={
                  typeof layer.pattern === "string" ? layer.pattern : "solid"
                }
                options={CHART_PATTERN_OPTIONS.map((option) => ({
                  ...option,
                  label: term(option.label),
                }))}
                translateOptions={false}
                onChange={(next) =>
                  set(index, "pattern", next === "solid" ? undefined : next)
                }
              />
            ) : null}
            {optionKeys.map((key) => {
              const field = fieldOf(key);
              // (띠의 칸은 위에서 아래 값으로 갈렸다 — 계약의 조건은 Chart 의 범위 필드를 본다.)
              if (
                !field ||
                (!BAND_KEYS.has(key) &&
                  !evaluateVisibility(field.visibleWhen, effective))
              )
                return null;
              const value = effective[key];
              // boolean 은 칸이 아니라 아래 칩 한 묶음.
              if (field.kind === "boolean") return null;
              if (field.kind === "number")
                return (
                  <PropertyNumberInput
                    key={key}
                    label={term(field.label)}
                    value={typeof value === "number" ? value : undefined}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    onChange={(next) => set(index, key, next)}
                  />
                );
              const options = (field.options ?? []).filter((option) =>
                evaluateVisibility(option.visibleWhen, effective),
              );
              if (key === "curve")
                return (
                  <PropertySegment
                    key={key}
                    label={term(field.label)}
                    value={typeof value === "string" ? value : "linear"}
                    options={options.map((option) => ({
                      value: option.value,
                      label: term(option.label),
                      icon: ICON_SEG.curve![option.value],
                    }))}
                    onChange={(next) => set(index, key, next)}
                  />
                );
              return (
                <PropertySelect
                  key={key}
                  label={term(field.label)}
                  value={typeof value === "string" ? value : ""}
                  options={options}
                  onChange={(next) => set(index, key, next || undefined)}
                />
              );
            })}
          </>,
        );
        const chips = [
          // 쌓기는 막대 위의 막대만, 뒤에 놓기는 직교 base 만.
          ...(["stack", "behind"] as const)
            .filter(
              (key) =>
                readsKey.has(key) &&
                seriesBase &&
                (key === "behind" || chartType === "bar"),
            )
            .map((key) => ({
              key: key as string,
              label: t(
                key === "stack" ? "chart.layerStack" : "chart.layerBehind",
              ),
              selected: layer[key] === true,
            })),
          ...optionKeys.flatMap((key) => {
            const field = fieldOf(key);
            return field?.kind === "boolean" &&
              evaluateVisibility(field.visibleWhen, effective)
              ? [
                  {
                    key,
                    label: term(field.label),
                    selected: effective[key] === true,
                  },
                ]
              : [];
          }),
        ];
        const rows: ReactNode[][] = [];
        for (let i = 0; i < cells.length; i += 2)
          rows.push(cells.slice(i, i + 2));
        return (
          <div
            key={layer.id}
            className="chart-layer"
            data-chart-layer={layer.id}
          >
            <div className="fieldset-row chart-layer-row">
              <PropertySelect
                label={t("chart.layerMark")}
                value={layer.type}
                options={typeOptions(layer.type)}
                onChange={(next) => {
                  if (!isLayerType(next) || next === layer.type) return;
                  // 새 종류가 받는 키만 남긴다 (닫힌 어휘 — 남은 키는 scene 이 `layers.invalid` 로 뺀다).
                  const allowed = new Set(chartLayerKeys(next));
                  update(
                    index,
                    (old) =>
                      Object.fromEntries(
                        Object.entries({ ...old, type: next }).filter(([key]) =>
                          allowed.has(key),
                        ),
                      ) as StoredLayer,
                  );
                }}
              />
              <PropertySelect
                label={t("chart.layerValue")}
                value={layer.value}
                options={columnOptions(layer.value, t("chart.layerPickValue"))}
                translateOptions={false}
                optionValueMode="literal"
                onChange={(next) => set(index, "value", next)}
              />
              <div className="fieldset-actions actions-chart-layer">
                <PropertyRowMenu
                  label={`${name} ${t("chart.rowActions")}`}
                  items={[
                    {
                      id: "up",
                      label: t("chart.moveUp"),
                      icon: ArrowUp,
                      isDisabled: index === 0,
                    },
                    {
                      id: "down",
                      label: t("chart.moveDown"),
                      icon: ArrowDown,
                      isDisabled: index === layers.length - 1,
                    },
                    {
                      id: "remove",
                      label: t("common.remove"),
                      icon: ACTION_ICONS.delete,
                    },
                  ]}
                  onAction={(id) => {
                    if (id === "up") write(moveItem(layers, index, index - 1));
                    else if (id === "down")
                      write(moveItem(layers, index, index + 1));
                    else if (id === "remove")
                      write(layers.filter((_, i) => i !== index));
                  }}
                />
              </div>
            </div>
            {rows.map((row, at) => (
              <div key={at} className="fieldset-row chart-layer-row">
                {row}
              </div>
            ))}
            {chips.length > 0 ? (
              <PropertyChipGroup
                ariaLabel={name}
                chips={chips}
                onToggle={(key, selected) =>
                  set(
                    index,
                    key,
                    selected || (key !== "stack" && key !== "behind")
                      ? selected
                      : undefined,
                  )
                }
              />
            ) : null}
          </div>
        );
      })}
      <div className="chart-actions">
        {layers.length >= CHART_LAYERS_MAX ? (
          <span slot="description" role="status">
            {t("chart.layersMaxHint", { max: CHART_LAYERS_MAX })}
          </span>
        ) : selecting &&
          layers.some(
            (layer) =>
              layer.type === "scatter" || layer.type === "radialScatter",
          ) ? (
          <span slot="description" role="status">
            {t("chart.layerSelectionHint")}
          </span>
        ) : null}
      </div>
    </div>
  );
});

/** 반지름 띠 — 0 ≤ 안 < 바깥 ≤ 100 (정수). 방금 고친 쪽을 지키고 다른 쪽을 민다. */
function ringOf(
  inner: number,
  outer: number,
  edited: "inner" | "outer",
): [number, number] {
  const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Math.round(value)));
  if (edited === "inner") {
    const a = clamp(inner, 0, 99);
    return [a, clamp(outer, a + 1, 100)];
  }
  const b = clamp(outer, 1, 100);
  return [clamp(inner, 0, b - 1), b];
}

export default ChartLayerControls;
