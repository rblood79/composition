import { chartFieldDisplayOf } from "./fieldDisplay";
/**
 * ADR-210 — 시리즈 표시·숫자 형식 설정의 **검증·정규화·표시 문자열** (순수 모듈).
 *
 * 저장 props 의 새 선택 필드 (`dataMode`·`valueFields`·`seriesConfig`·`value*`) 는
 * 노코드 사용자와 import/외부 patch 가 쓰는 임의 값이다. 여기서 한 번 읽어
 * `{ normalized, diagnostics }` 로 접고, 집계 (`series.ts`)·기하 (`computeChartScene`)·
 * runtime 모델 (`runtimeData.ts`) 이 **같은 정규화 결과**를 소비한다 — 각자 읽으면
 * Canvas 와 DOM 이 다른 설정을 본다.
 *
 * 규칙 (breakdown §2·§3):
 * - 원본 node 를 고치지 않는다. 중복은 first-wins + 진단, 잘못된 타입/형식은 **설정
 *   오류** (error) 이고 조용히 다른 뜻으로 렌더하지 않는다.
 * - `auto`/미설정 형식은 기존 `formatTick` 문자열 그대로다. 새 형식은 raw 값에만
 *   적용하고 expand 축의 정규화 값 (`normalizedPercent`) 은 항상 퍼센트다.
 * - Recharts 를 import 하지 않는다 (Builder initial 번들에 실리면 안 된다).
 */
import { formatTick } from "./scales";
import { isChartMarkPattern } from "./markPatterns";
import { SERIES_CHART_TYPES } from "./types";
import type {
  ChartBudgetAggregate,
  ChartBudgetAxis,
  ChartBudgetOverflow,
  ChartDataMode,
  ChartDiagnostic,
  ChartDiagnosticCode,
  ChartDimensionScale,
  ChartLineType,
  ChartMarkPattern,
  ChartPaintRole,
  ChartPercentUnit,
  ChartProps,
  ChartReferenceLayer,
  ChartReferenceLine,
  ChartType,
  ChartValueFormat,
  ChartValueLocale,
} from "./types";
import {
  type ChartToneRole,
  chartToneColor,
  supportsBudgetMode,
} from "./budget";
import type { ChartLayerModel } from "./layerModel";
import { chartTypeHasForm, CHART_TIME_SCALE_TYPES } from "./roles";

// ── identity ────────────────────────────────────────────────────────────────

export type ChartSeriesSource = "group" | "field";

/**
 * 시리즈 identity 문자열 — `seriesConfig.key` 의 형식. 원본 그룹 값 `"reset"`·
 * `"series0"`·쉼표·따옴표와 충돌하지 않도록 JSON 배열로 감싼다. 단일 그룹 (color
 * 없음) 은 `["group",""]` 이다.
 */
export function seriesIdentity(source: ChartSeriesSource, key: string): string {
  return JSON.stringify([source, key]);
}

/** ADR-328 — 레이어의 시리즈 identity (`hiddenSeries` · 범례 항목 id) — `["layer", id]` 의 JSON. */
export function chartLayerIdentity(id: string): string {
  return JSON.stringify(["layer", id]);
}

/**
 * ADR-327 Phase 2-d — 범주 범례 항목의 identity (`legendColorsByCategory` 인 범례 — 숨김 값 `hiddenSeries` 의 범주 모양).
 * 시리즈 identity 와 겹치지 않게 `"category"` 머리를 단 JSON 배열이다.
 */
export function chartCategoryIdentity(category: string): string {
  return JSON.stringify(["category", category]);
}

/** `seriesIdentity` 의 역. 형식이 아니면 null (임의 문자열을 그룹 키로 추정하지 않는다). */
export function parseSeriesIdentity(
  id: string,
): { source: ChartSeriesSource; key: string } | null {
  if (typeof id !== "string" || !id.startsWith("[")) return null;
  try {
    const parsed: unknown = JSON.parse(id);
    if (
      Array.isArray(parsed) &&
      parsed.length === 2 &&
      (parsed[0] === "group" || parsed[0] === "field") &&
      typeof parsed[1] === "string"
    ) {
      return { source: parsed[0], key: parsed[1] };
    }
  } catch {
    // 형식 아님
  }
  return null;
}

const taggedIdentity = (id: string, tags: readonly string[]): boolean => {
  if (!id.startsWith("[")) return false;
  try {
    const parsed: unknown = JSON.parse(id);
    return (
      Array.isArray(parsed) &&
      parsed.length >= 2 &&
      tags.includes(parsed[0] as string) &&
      parsed.every((part) => typeof part === "string") &&
      (parsed[0] === "path" || parsed.length === 2)
    );
  } catch {
    return false;
  }
};

/** `chartCategoryIdentity` 의 형식인가 — 범주색 Chart 의 색 항목 key (`seriesConfig`). */
export function isChartCategoryIdentity(id: string): boolean {
  return taggedIdentity(id, ["category"]);
}

/** ADR-352 Phase 7-B — 늘었는가 · 줄었는가 (캔들 · 손익 · 기울기), 색 단계 (달력), 계층의 경로도 `seriesConfig` 의 항목이다. */
export const chartSignIdentity = (sign: "up" | "down"): string =>
  JSON.stringify(["sign", sign]);
export const chartLevelIdentity = (level: number): string =>
  JSON.stringify(["level", String(level)]);
export const chartPathIdentity = (path: readonly string[]): string =>
  JSON.stringify(["path", ...path]);
export const isChartShapeIdentity = (id: string): boolean =>
  taggedIdentity(id, ["sign", "level", "path"]);

// ── 팔레트 토큰 ─────────────────────────────────────────────────────────────

/**
 * 팔레트 토큰 이름 접두 — CSS `--chart-series-N` (`CSSGenerator.ts` chart 채널) 과
 * Skia `channel.series[N-1]` 이 같은 배열을 본다. 토큰 N ⇔ 팔레트 인덱스 N-1 은
 * 전단사라 scene 은 인덱스만 싣고 두 consumer 가 각자 해소한다 (P0 inventory).
 */
export const CHART_SERIES_TOKEN_PREFIX = "--chart-series-";

// `resolveChartPalette` 는 `metrics.ts` 로 옮겼다 (첫 화면이 읽는 자리) — 기존 import 경로 유지.
export { resolveChartPalette } from "./metrics";

export function seriesTokenName(paletteIndex: number): string {
  return `${CHART_SERIES_TOKEN_PREFIX}${paletteIndex + 1}`;
}

/** 토큰 이름 → 팔레트 인덱스. 형식이 아니거나 팔레트 밖이면 null. */
export function seriesTokenIndex(
  token: unknown,
  paletteLength: number,
): number | null {
  if (
    typeof token !== "string" ||
    !token.startsWith(CHART_SERIES_TOKEN_PREFIX)
  ) {
    return null;
  }
  const digits = token.slice(CHART_SERIES_TOKEN_PREFIX.length);
  if (!/^[1-9]\d*$/.test(digits)) return null;
  const index = Number(digits) - 1;
  return index < Math.max(1, paletteLength) ? index : null;
}

/** UI 후보 — Intl 이 지원하는 코드 중 첫 화면에 보일 것. 검증은 `isSupportedCurrency`. */
export const CHART_CURRENCY_CANDIDATES: readonly string[] = [
  "USD",
  "KRW",
  "EUR",
  "JPY",
  "GBP",
  "CNY",
];

const CHART_VALUE_FORMATS: readonly ChartValueFormat[] = [
  "auto",
  "decimal",
  "currency",
  "percent",
];
const CHART_VALUE_LOCALES: readonly ChartValueLocale[] = ["en-US", "ko-KR"];
const CHART_PERCENT_UNITS: readonly ChartPercentUnit[] = [
  "ratio",
  "percentagePoints",
];

/** ISO 4217 형식 + 런타임 Intl 지원 여부 (지원 목록 API 가 없으면 형식만). */
export function isSupportedCurrency(code: unknown): code is string {
  if (typeof code !== "string" || !/^[A-Za-z]{3}$/.test(code)) return false;
  const intl = Intl as unknown as {
    supportedValuesOf?: (key: string) => string[];
  };
  if (typeof intl.supportedValuesOf !== "function") return true;
  try {
    return intl.supportedValuesOf("currency").includes(code.toUpperCase());
  } catch {
    return true;
  }
}

// ── 정규화 결과 ─────────────────────────────────────────────────────────────

export interface ResolvedNumberFormat {
  fieldFormat?: Intl.NumberFormatOptions;
  format: ChartValueFormat;
  locale: ChartValueLocale;
  /** 명시 자릿수 (min = max). undefined 면 형식별 기본 (decimal/percent 0–2, currency Intl 기본). */
  fractionDigits?: number;
  currency?: string;
  percentUnit?: ChartPercentUnit;
}

export interface ResolvedSeriesConfig {
  key: string;
  /** 속성 부재 = 기본 이름. 빈 문자열은 명시적 빈 이름. */
  label?: string;
  /** 검증된 팔레트 인덱스 (토큰 N → N-1). 잘못된 토큰은 진단 후 제거. */
  paletteIndex?: number;
  /** 이어지는 색 (둘째 · 셋째) 의 팔레트 번호 — ADR-352 Phase 7-B. */
  ramp?: readonly number[];
  /** 팔레트 대신 뜻 있는 색 (`--chart-positive` · `-negative` · `-neutral`). */
  paint?: ChartPaintRole;
  pattern?: ChartMarkPattern;
  lineWidth?: number;
}

export interface ResolvedChartPresentation {
  dataMode: ChartDataMode;
  /** 중복 제거 (first-wins) 뒤의 필드 순서. group 모드에서도 휴면 값을 그대로 든다. */
  valueFields: readonly string[];
  /** key 중복 제거 (first-wins) 뒤의 설정. 배열 순서 = 표시 순서. */
  seriesConfig: readonly ResolvedSeriesConfig[];
  numberFormat: ResolvedNumberFormat;
  /** ADR-211 — 정규화된 예산 설정 (`auto` · `sum` · `auto` · 상수 라벨 기본). */
  budget: ResolvedBudgetSettings;
  /** ADR-216 — 범주 축 스케일 (`category` 기본) + 파싱/라벨 지시자. */
  dimension: ResolvedDimensionSettings;
  /** ADR-217 — 기본값을 채운 기준선 (미설정 = 빈 배열). */
  referenceLines: readonly ResolvedReferenceLine[];
  diagnostics: readonly ChartDiagnostic[];
  /** error 진단이 없는가 — false 면 소비자는 설정 오류 상태를 보여 준다. */
  ok: boolean;
  /** ADR-328 Phase 2 — 직교 레이어의 모델 입력 (모델이 싣는다 — 레이어 없는 Chart 는 없다). */
  layers?: ChartLayerModel;
}

/** ADR-217 — 기본값 (`solid` · `front`) 을 채운 기준선. */
export interface ResolvedReferenceLine {
  value: number;
  label?: string;
  lineType: ChartLineType;
  layer: ChartReferenceLayer;
  /** 선 두께 px (작성값이 있을 때만 — 없으면 마크가 1 로 긋는다, 5단계 D5a). */
  thickness?: number;
  /** x 값의 세로선 (scatter 의 숫자 x 축만 — 5단계 D5a). 없으면 값 축 선. */
  axis?: "x";
}
/** 기준선 두께 범위 px (reaviz `thickness` 기본 1). */
export const CHART_REFERENCE_THICKNESS_RANGE = [1, 10] as const;

/**
 * 기준선 항목 하나를 푼다 — 직교 (`resolveChartPresentation`) · 원형 (`radialReferenceLines`) 이 같이 부른다.
 * 실패면 진단 문구와 값.
 */
export function resolveReferenceLineItem(
  raw: unknown,
  index: number,
): { line: ResolvedReferenceLine } | { message: string; value: string } {
  const item = (raw ?? {}) as Partial<ChartReferenceLine>;
  if (typeof item.value !== "number" || !Number.isFinite(item.value))
    return {
      message: `referenceLines[${index}].value must be a finite number`,
      value: String(item.value),
    };
  const lineType = item.lineType ?? "solid";
  if (!CHART_REFERENCE_LINE_TYPES.includes(lineType))
    return {
      message: `referenceLines[${index}].lineType must be solid, dashed or dotted`,
      value: String(lineType),
    };
  const layer = item.layer ?? "front";
  if (!CHART_REFERENCE_LAYERS.includes(layer))
    return {
      message: `referenceLines[${index}].layer must be back or front`,
      value: String(layer),
    };
  const axis = item.axis ?? "y";
  if (axis !== "y" && axis !== "x")
    return {
      message: `referenceLines[${index}].axis must be y or x`,
      value: String(axis),
    };
  const rawThickness = item.thickness as unknown;
  if (
    rawThickness !== undefined &&
    (typeof rawThickness !== "number" || !Number.isFinite(rawThickness))
  )
    return {
      message: `referenceLines[${index}].thickness must be a finite number`,
      value: String(rawThickness),
    };
  const [lo, hi] = CHART_REFERENCE_THICKNESS_RANGE;
  return {
    line: {
      value: item.value,
      ...(typeof item.label === "string" && item.label !== ""
        ? { label: item.label }
        : {}),
      lineType,
      layer,
      ...(typeof rawThickness === "number"
        ? { thickness: Math.min(hi, Math.max(lo, rawThickness)) }
        : {}),
      ...(axis === "x" ? { axis: "x" as const } : {}),
    },
  };
}
export const CHART_REFERENCE_LINE_TYPES: readonly ChartLineType[] = [
  "solid",
  "dashed",
  "dotted",
];
export const CHART_REFERENCE_LAYERS: readonly ChartReferenceLayer[] = [
  "back",
  "front",
];
/** 기준선 상한 — 마크 2/개 (선 + 라벨) 라 M 과 무관, 읽히는 수의 상한. */
export const CHART_REFERENCE_LINES_MAX = 4;
/**
 * 기준선을 받는 종류 — 값 축이 있는 직교 차트 + 원형 좌표 둘 (radar = 원, radial = 방사선 — 사용자 결정
 * 2026-11-30 reaviz 대조 7차 2번, `buildPolarReferenceLineMarks`).
 */
export const CHART_REFERENCE_LINE_TYPES_SUPPORTED: readonly ChartType[] = [
  "bar",
  "line",
  "area",
  "scatter",
  "radar",
  "radial",
  // 4단계 D4c — reaviz `RadialValueMarker` (값 반지름의 원, `radialReferenceLines`).
  "radialArea",
  "radialScatter",
  // 5단계 D6 — reaviz `RadialBarSeries` `valueMarkers` (값 반지름의 원).
  "radialColumn",
];

export interface ResolvedBudgetSettings {
  overflow: ChartBudgetOverflow;
  aggregate: ChartBudgetAggregate;
  axis: ChartBudgetAxis;
  /** 사용자 라벨 (없으면 `CHART_OTHERS_LABEL`) */
  othersLabel: string;
}

/** ADR-216 §2.1 · §2.2 — 시간축 설정. `format` 미설정 = 엄격 ISO (`parseIsoStrict`). */
export interface ResolvedDimensionSettings {
  /**
   * 해석된 스케일. 저장 enum 은 `category | time` 둘뿐 — `linear` 는 **scatter 의 해석 결과**
   * (ADR-217: 산점도에는 범주 스케일이 없어 미설정/`category` = linear). 다른 종류는 저장 값 그대로.
   */
  scale: ChartDimensionScale | "linear";
  /** 입력 파싱 지시자 (`time` 전용) */
  format?: string;
  /** 축 라벨 지시자 — 있으면 1단 */
  labelFormat?: string;
}
export const CHART_DIMENSION_SCALES: readonly ChartDimensionScale[] = [
  "category",
  "time",
];

/**
 * ADR-211 §2.7 — 두 leg 가 같은 **영문 상수** 를 그린다 (번역을 export 에 싣지 않는다).
 * others 라벨은 저장 필드 `budgetOthersLabel` 로 문서 언어에 맞춰 덮는다.
 */
export const CHART_OTHERS_LABEL = "Other";
/** 집계 접미 — tooltip · 값 라벨 · 합계가 `formatValue(v) + " " + 접미` 로 통계를 밝힌다. */
export const CHART_AGGREGATE_SUFFIX: Readonly<
  Record<ChartBudgetAggregate, string>
> = {
  sum: "sum",
  mean: "mean",
  median: "median",
  max: "max",
  min: "min",
};
export const CHART_BUDGET_OVERFLOWS: readonly ChartBudgetOverflow[] = [
  "auto",
  "window",
  "aggregate",
  "extrema",
  "others",
];
export const CHART_BUDGET_AGGREGATES: readonly ChartBudgetAggregate[] = [
  "sum",
  "mean",
  "median",
  "max",
  "min",
];
export const CHART_BUDGET_AXES: readonly ChartBudgetAxis[] = [
  "auto",
  "category",
  "ordinal",
];

const DEFAULT_LOCALE: ChartValueLocale = "en-US";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * `seriesConfig` 해석 — 형식 검증 (`seriesConfig.invalid` error) · 중복 key (first-wins 경고) · 팔레트 토큰 검증.
 * ADR-312 Phase 4 — 시리즈 경로 (`resolveChartPresentation`) 와 family (`chartSeriesItems`) 가 같이 읽는다.
 */
export function resolveSeriesConfig(
  rawConfig: unknown,
  paletteLength: number,
  diagnostics: ChartDiagnostic[] = [],
): ResolvedSeriesConfig[] {
  const seriesConfig: ResolvedSeriesConfig[] = [];
  const error = (
    code: ChartDiagnosticCode,
    message: string,
    value?: string,
  ): void => {
    diagnostics.push({ code, severity: "error", message, value });
  };
  const warning = (
    code: ChartDiagnosticCode,
    message: string,
    value?: string,
  ): void => {
    diagnostics.push({ code, severity: "warning", message, value });
  };
  if (rawConfig !== undefined) {
    if (!Array.isArray(rawConfig)) {
      error("seriesConfig.invalid", "seriesConfig must be an array");
    } else {
      const seen = new Set<string>();
      for (const entry of rawConfig as unknown[]) {
        if (
          !isRecord(entry) ||
          typeof entry.key !== "string" ||
          (parseSeriesIdentity(entry.key) === null &&
            !isChartCategoryIdentity(entry.key) &&
            !isChartShapeIdentity(entry.key)) ||
          (Object.hasOwn(entry, "label") && typeof entry.label !== "string") ||
          (Object.hasOwn(entry, "colorToken") &&
            typeof entry.colorToken !== "string")
        ) {
          error(
            "seriesConfig.invalid",
            "seriesConfig entry needs a series identity key and string label/colorToken",
          );
          continue;
        }
        if (seen.has(entry.key)) {
          warning(
            "seriesConfig.duplicateKey",
            `duplicate series config "${entry.key}" — first one is used`,
            entry.key,
          );
          continue;
        }
        seen.add(entry.key);
        const resolved: ResolvedSeriesConfig = { key: entry.key };
        if (Object.hasOwn(entry, "label"))
          resolved.label = entry.label as string;
        const role = /^--chart-(positive|negative|neutral)$/.exec(
          String(entry.colorToken),
        )?.[1] as ChartToneRole | undefined;
        if (role) {
          resolved.paint = role;
          resolved.paletteIndex = chartToneColor(role, seen.size);
        } else if (Object.hasOwn(entry, "colorToken")) {
          const index = seriesTokenIndex(entry.colorToken, paletteLength);
          if (index === null) {
            warning(
              "seriesConfig.colorToken.invalid",
              `unknown palette token "${String(entry.colorToken)}" — default color is used`,
              String(entry.colorToken),
            );
          } else {
            resolved.paletteIndex = index;
          }
        }
        // ADR-352 Phase 7-B — 항목의 모양. 읽을 수 없는 값은 없는 것으로 본다.
        const second = [entry.colorToken2, entry.colorToken3].flatMap(
          (token) => seriesTokenIndex(token, paletteLength) ?? [],
        );
        if (second.length > 0) resolved.ramp = second;
        if (isChartMarkPattern(entry.pattern)) resolved.pattern = entry.pattern;
        if (typeof entry.lineWidth === "number" && entry.lineWidth > 0)
          resolved.lineWidth = Math.min(20, entry.lineWidth);
        seriesConfig.push(resolved);
      }
    }
  }
  return seriesConfig;
}

/**
 * 저장 props → 정규화된 표시 설정. 원본 `props` 는 읽기만 한다.
 *
 * `paletteLength` 는 rule chart 채널의 `series.length` — colorToken 검증 기준이다.
 * `chartType`/`colorBy` 는 columns 조합 검증 (Pie/Radial·범주색 미지원) 에 쓴다.
 */
export function resolveChartPresentation(
  props: Pick<
    ChartProps,
    | "dataMode"
    | "valueFields"
    | "seriesConfig"
    | "dataFieldRules"
    | "valueFormat"
    | "valueLocale"
    | "valueFractionDigits"
    | "valueCurrency"
    | "valuePercentUnit"
    | "budgetOverflow"
    | "budgetAggregate"
    | "budgetAxis"
    | "budgetOthersLabel"
    | "dimensionScale"
    | "dimensionFormat"
    | "dimensionLabelFormat"
    | "referenceLines"
  > &
    Partial<Pick<ChartProps, "chartType" | "colorBy">>,
  paletteLength: number,
): ResolvedChartPresentation {
  const diagnostics: ChartDiagnostic[] = [];
  const error = (
    code: ChartDiagnosticCode,
    message: string,
    value?: string,
  ): void => {
    diagnostics.push({ code, severity: "error", message, value });
  };
  const warning = (
    code: ChartDiagnosticCode,
    message: string,
    value?: string,
  ): void => {
    diagnostics.push({ code, severity: "warning", message, value });
  };

  // ── chartType (ADR-217 P1) — 알 수 없는 종류는 여기서 멈춘다: 모델이 예산 (`slotFit`) 에 닿기 전에
  //   `ok=false` 가 되어 두 leg 가 설정 오류 scene 을 그린다 (구버전은 throw 로 캔버스가 멈췄다).
  if (
    props.chartType !== undefined &&
    !(SERIES_CHART_TYPES as readonly string[]).includes(props.chartType)
  ) {
    error(
      "chartType.unsupported",
      `chartType "${String(props.chartType)}" is not supported by this build`,
      String(props.chartType),
    );
  }

  // ── dataMode ──
  let dataMode: ChartDataMode = "group";
  const rawMode = props.dataMode as unknown;
  if (rawMode !== undefined) {
    if (
      typeof rawMode === "string" &&
      // ADR-312 — 그 종류의 형태 (`CHART_FORMS`) 만. pie · radial 의 columns 는 아래 전용 진단이 맡는다.
      (chartTypeHasForm(props.chartType, rawMode as ChartDataMode) ||
        rawMode === "columns")
    ) {
      dataMode = rawMode as ChartDataMode;
    } else {
      error(
        "dataMode.invalid",
        `dataMode must be one of the chart type's forms`,
        String(rawMode),
      );
    }
  }

  // ── valueFields ── (형식은 모드와 무관하게 검사, 비어 있음은 columns 에서만 오류)
  const valueFields: string[] = [];
  const rawFields = props.valueFields as unknown;
  if (rawFields !== undefined) {
    if (
      !Array.isArray(rawFields) ||
      rawFields.some((f) => typeof f !== "string")
    ) {
      error(
        "valueFields.invalid",
        "valueFields must be an array of field keys",
      );
    } else {
      for (const field of rawFields as string[]) {
        if (valueFields.includes(field)) {
          warning(
            "valueFields.duplicate",
            `duplicate value field "${field}" — first one is used`,
            field,
          );
          continue;
        }
        valueFields.push(field);
      }
    }
  }
  if (dataMode === "columns") {
    if (
      valueFields.length === 0 &&
      !diagnostics.some((d) => d.code === "valueFields.invalid")
    ) {
      error("valueFields.empty", "columns mode needs at least one value field");
    }
    // ADR-312 — 형태 표에 columns 가 없는 종류 (ADR-210 — Pie · Radial).
    if (!chartTypeHasForm(props.chartType, "columns")) {
      error(
        "columns.unsupportedChartType",
        `columns mode is not supported for ${props.chartType} charts`,
        props.chartType,
      );
    }
    if (props.chartType === "bar" && props.colorBy === "category") {
      error(
        "columns.colorByCategory",
        'columns mode colors by series — colorBy "category" is not supported',
        "category",
      );
    }
  }

  // ── seriesConfig ──
  const seriesConfig = resolveSeriesConfig(
    props.seriesConfig,
    paletteLength,
    diagnostics,
  );

  // ── number format ──
  let format: ChartValueFormat = "auto";
  const rawFormat = props.valueFormat as unknown;
  if (rawFormat !== undefined) {
    if (
      typeof rawFormat === "string" &&
      (CHART_VALUE_FORMATS as readonly string[]).includes(rawFormat)
    ) {
      format = rawFormat as ChartValueFormat;
    } else {
      error(
        "valueFormat.invalid",
        "valueFormat must be auto, decimal, currency or percent",
        String(rawFormat),
      );
    }
  }
  let locale: ChartValueLocale = DEFAULT_LOCALE;
  const rawLocale = props.valueLocale as unknown;
  if (rawLocale !== undefined) {
    if (
      typeof rawLocale === "string" &&
      (CHART_VALUE_LOCALES as readonly string[]).includes(rawLocale)
    ) {
      locale = rawLocale as ChartValueLocale;
    } else {
      error(
        "valueLocale.invalid",
        "valueLocale must be en-US or ko-KR",
        String(rawLocale),
      );
    }
  }
  let fractionDigits: number | undefined;
  const rawDigits = props.valueFractionDigits as unknown;
  if (rawDigits !== undefined) {
    if (
      typeof rawDigits === "number" &&
      Number.isInteger(rawDigits) &&
      rawDigits >= 0 &&
      rawDigits <= 6
    ) {
      fractionDigits = rawDigits;
    } else {
      error(
        "valueFractionDigits.invalid",
        "valueFractionDigits must be an integer 0–6",
        String(rawDigits),
      );
    }
  }
  let currency: string | undefined;
  const rawCurrency = props.valueCurrency as unknown;
  if (rawCurrency !== undefined) {
    if (isSupportedCurrency(rawCurrency)) {
      currency = rawCurrency.toUpperCase();
    } else {
      // 활성 (format=currency) 이면 설정 오류, 휴면이면 알리기만 한다 — 휴면 값의
      //   형식 오류로 decimal/auto 차트를 막지 않는다 (colorToken.invalid 와 같은 급).
      (format === "currency" ? error : warning)(
        "valueCurrency.unsupported",
        `currency "${String(rawCurrency)}" is not an Intl-supported ISO 4217 code`,
        String(rawCurrency),
      );
    }
  }
  if (
    format === "currency" &&
    currency === undefined &&
    rawCurrency === undefined
  ) {
    error("valueCurrency.missing", "currency format needs a currency code");
  }
  let percentUnit: ChartPercentUnit | undefined;
  const rawUnit = props.valuePercentUnit as unknown;
  if (rawUnit !== undefined) {
    if (
      typeof rawUnit === "string" &&
      (CHART_PERCENT_UNITS as readonly string[]).includes(rawUnit)
    ) {
      percentUnit = rawUnit as ChartPercentUnit;
    } else {
      (format === "percent" ? error : warning)(
        "valuePercentUnit.invalid",
        "valuePercentUnit must be ratio or percentagePoints",
        String(rawUnit),
      );
    }
  }
  if (
    format === "percent" &&
    percentUnit === undefined &&
    rawUnit === undefined
  ) {
    error(
      "valuePercentUnit.missing",
      "percent format needs the input unit (ratio or percentagePoints)",
    );
  }

  // ── ADR-211 budget* (§2.4 지원표) — 잘못된 값은 error (다른 뜻으로 그리지 않는다).
  const budget: ResolvedBudgetSettings = {
    overflow: "auto",
    aggregate: "sum",
    axis: "auto",
    othersLabel: CHART_OTHERS_LABEL,
  };
  const rawOverflow = props.budgetOverflow as unknown;
  if (rawOverflow !== undefined) {
    if (
      typeof rawOverflow === "string" &&
      (CHART_BUDGET_OVERFLOWS as readonly string[]).includes(rawOverflow)
    ) {
      budget.overflow = rawOverflow as ChartBudgetOverflow;
      if (
        budget.overflow !== "auto" &&
        props.chartType !== undefined &&
        !supportsBudgetMode(props.chartType, budget.overflow)
      ) {
        error(
          "budget.overflow.unsupported",
          `budgetOverflow "${budget.overflow}" is not supported for ${props.chartType} charts`,
          budget.overflow,
        );
      }
    } else {
      error(
        "budget.overflow.invalid",
        "budgetOverflow must be auto, window, aggregate, extrema or others",
        String(rawOverflow),
      );
    }
  }
  const rawAggregate = props.budgetAggregate as unknown;
  if (rawAggregate !== undefined) {
    if (
      typeof rawAggregate === "string" &&
      (CHART_BUDGET_AGGREGATES as readonly string[]).includes(rawAggregate)
    ) {
      budget.aggregate = rawAggregate as ChartBudgetAggregate;
    } else {
      error(
        "budget.aggregate.invalid",
        "budgetAggregate must be sum, mean, median, max or min",
        String(rawAggregate),
      );
    }
  }
  const rawAxis = props.budgetAxis as unknown;
  if (rawAxis !== undefined) {
    if (
      typeof rawAxis === "string" &&
      (CHART_BUDGET_AXES as readonly string[]).includes(rawAxis)
    ) {
      budget.axis = rawAxis as ChartBudgetAxis;
    } else {
      error(
        "budget.axis.invalid",
        "budgetAxis must be auto, category or ordinal",
        String(rawAxis),
      );
    }
  }
  const rawOthers = props.budgetOthersLabel as unknown;
  if (rawOthers !== undefined) {
    if (typeof rawOthers === "string" && rawOthers.trim().length > 0) {
      budget.othersLabel = rawOthers;
    } else {
      error(
        "budget.othersLabel.invalid",
        "budgetOthersLabel must be a non-empty string",
        String(rawOthers),
      );
    }
  }

  // ── ADR-216 dimensionScale · dimensionFormat · dimensionLabelFormat — line/area 만 시간축을 받는다
  //   (Recharts · RSC 둘 다 bar 는 band). 지시자는 비어 있지 않은 문자열이면 받는다 — 모르는 지시자는
  //   d3 처럼 글자로 남고 (format), parse 는 행 단위로 실패해 `dimension.parse.failed` 로 알린다.
  const dimension: ResolvedDimensionSettings = { scale: "category" };
  const rawScale = props.dimensionScale as unknown;
  if (rawScale !== undefined) {
    if (
      typeof rawScale === "string" &&
      (CHART_DIMENSION_SCALES as readonly string[]).includes(rawScale)
    ) {
      dimension.scale = rawScale as ChartDimensionScale;
      if (
        dimension.scale === "time" &&
        props.chartType !== undefined &&
        !CHART_TIME_SCALE_TYPES.has(props.chartType)
      ) {
        error(
          "dimensionScale.unsupportedChartType",
          `time scale is only supported for line, area and scatter charts, not ${props.chartType}`,
          props.chartType,
        );
      }
    } else {
      error(
        "dimensionScale.invalid",
        "dimensionScale must be category or time",
        String(rawScale),
      );
    }
  }
  // ADR-217 — 산점도는 범주 스케일이 없다: 미설정/`category` 는 linear 로 읽는다 (chartType 전환이
  //   `{chartType}` 만 patch 하므로 이것이 오류 상태를 만들지 않는 유일한 길 — breakdown §2.3).
  if (props.chartType === "scatter" && dimension.scale === "category")
    dimension.scale = "linear";
  const rawDimFormat = props.dimensionFormat as unknown;
  if (rawDimFormat !== undefined) {
    if (typeof rawDimFormat === "string" && rawDimFormat.trim().length > 0) {
      dimension.format = rawDimFormat;
    } else {
      // 휴면 (category) 이면 알리기만 — 잘못된 휴면 값으로 현행 차트를 막지 않는다.
      (dimension.scale === "time" ? error : warning)(
        "dimensionFormat.invalid",
        "dimensionFormat must be a non-empty specifier string",
        String(rawDimFormat),
      );
    }
  }
  const rawLabelFormat = props.dimensionLabelFormat as unknown;
  if (rawLabelFormat !== undefined) {
    if (
      typeof rawLabelFormat === "string" &&
      rawLabelFormat.trim().length > 0
    ) {
      dimension.labelFormat = rawLabelFormat;
    } else {
      (dimension.scale === "time" ? error : warning)(
        "dimensionLabelFormat.invalid",
        "dimensionLabelFormat must be a non-empty specifier string",
        String(rawLabelFormat),
      );
    }
  }

  // ── ADR-217 referenceLines — 값 축 기준선 (bar/line/area). 미설정 = 빈 배열.
  const referenceLines: ResolvedReferenceLine[] = [];
  const rawRefs = props.referenceLines as unknown;
  if (rawRefs !== undefined) {
    if (!Array.isArray(rawRefs)) {
      error("referenceLines.invalid", "referenceLines must be an array");
    } else {
      // 기준선을 그리지 않는 종류 (pie 등) 는 오류가 아니라 경고 · 쉼 — 종류 변경은 `{chartType}` 만 바꾸고 값을
      //   보존하므로, 오류면 기준선을 둔 막대를 Pie 로 바꾸는 순간 차트 전체가 「Check chart settings」 가 된다
      //   (사용자 2026-12-02 「d5 전부터 있던 문제 수정해」). 돌아오면 다시 그린다. x 세로선 (5단계 D5a) 은 아래에서
      //   따로 경고하므로 이 경고에서 뺀다.
      const unsupported =
        props.chartType !== undefined &&
        !CHART_REFERENCE_LINE_TYPES_SUPPORTED.includes(props.chartType);
      if (
        unsupported &&
        rawRefs.some(
          (raw) => (raw as Partial<ChartReferenceLine> | null)?.axis !== "x",
        )
      ) {
        warning(
          "referenceLines.unsupportedChartType",
          `reference lines are not supported for ${props.chartType} charts`,
          props.chartType,
        );
      }
      if (rawRefs.length > CHART_REFERENCE_LINES_MAX) {
        error(
          "referenceLines.tooMany",
          `at most ${CHART_REFERENCE_LINES_MAX} reference lines`,
          String(rawRefs.length),
        );
      }
      rawRefs.forEach((raw, index) => {
        const resolved = resolveReferenceLineItem(raw, index);
        if ("message" in resolved) {
          error("referenceLines.invalid", resolved.message, resolved.value);
          return;
        }
        const { line } = resolved;
        if (unsupported && line.axis !== "x") return;
        if (line.axis === "x") {
          // x 세로선은 scatter 의 숫자 x 축만 — 다른 종류는 그릴 x 값 축이 없다. 오류가 아니라 쉬는 값 (경고 · 선
          //   없음): 종류 변경은 `{chartType}` 만 바꾸고 값을 보존한다 (scatter 로 돌아오면 다시 그린다) — 오류면
          //   scatter 에서 x 선을 둔 차트를 Line 으로 바꾸는 순간 차트 전체가 설정 오류가 된다 (판독 2026-12-02).
          if (props.chartType !== undefined && props.chartType !== "scatter") {
            warning(
              "referenceLines.invalid",
              `referenceLines[${index}].axis x is only drawn on scatter charts`,
              props.chartType,
            );
            return;
          }
          if (dimension.scale !== "linear") {
            warning(
              "referenceLines.invalid",
              `referenceLines[${index}].axis x needs a numeric x axis`,
              dimension.scale,
            );
            return;
          }
        }
        referenceLines.push(line);
      });
    }
  }

  const numberFormat: ResolvedNumberFormat = { format, locale };
  const inherited =
    format === "auto" && chartFieldDisplayOf(props)?.formatOptions;
  if (inherited) numberFormat.fieldFormat = inherited;
  if (fractionDigits !== undefined)
    numberFormat.fractionDigits = fractionDigits;
  if (currency !== undefined) numberFormat.currency = currency;
  if (percentUnit !== undefined) numberFormat.percentUnit = percentUnit;

  return {
    dataMode,
    valueFields,
    seriesConfig,
    numberFormat,
    budget,
    dimension,
    referenceLines,
    diagnostics,
    ok: !diagnostics.some((d) => d.severity === "error"),
  };
}

// ── 표시 문자열 ─────────────────────────────────────────────────────────────

/**
 * 값이 어느 단위인가. `raw` 는 집계값 (축 눈금·값 라벨·tooltip 전부), `normalizedPercent`
 * 는 expand 의 0–100 정규화 축 눈금뿐이다 — 값 라벨·tooltip 은 expand 에서도 raw 다
 * (`marks/bar.ts` 값 라벨, `tooltip.ts`; review round 1 h1).
 */
export type ChartNumberContext = "raw" | "normalizedPercent";

const formatterCache = new Map<string, Intl.NumberFormat>();

function numberFormatter(
  locale: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const cacheKey = `${locale}|${JSON.stringify(options)}`;
  let formatter = formatterCache.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    formatterCache.set(cacheKey, formatter);
  }
  return formatter;
}

function digitsOptions(
  config: ResolvedNumberFormat,
  fallback: {
    minimumFractionDigits: number;
    maximumFractionDigits: number;
  } | null,
): Intl.NumberFormatOptions {
  if (config.fractionDigits !== undefined) {
    return {
      minimumFractionDigits: config.fractionDigits,
      maximumFractionDigits: config.fractionDigits,
    };
  }
  return fallback ?? {};
}

const DEFAULT_DIGITS = { minimumFractionDigits: 0, maximumFractionDigits: 2 };

/**
 * 숫자 → 표시 문자열. 기하·집계를 바꾸지 않는다 (display 만).
 *
 * - `auto`: 두 context 모두 기존 `formatTick` (expand 축에 % 를 소급하지 않는다).
 * - opt-in 형식 + `normalizedPercent`: 항상 퍼센트 (통화·raw percent 단위 무관).
 * - `percent` raw: `ratio` 0.25 → 25%, `percentagePoints` 25 → 25%. 단위가 없으면
 *   추정하지 않고 `formatTick` — 하지만 그 설정은 `resolveChartPresentation` 이
 *   error 로 막으므로 렌더에 도달하지 않는다.
 */
export function formatChartNumber(
  value: number,
  config: ResolvedNumberFormat,
  context: ChartNumberContext,
): string {
  if (!Number.isFinite(value)) return "";
  if (config.format === "auto" && !config.fieldFormat) return formatTick(value);

  if (context === "normalizedPercent") {
    return numberFormatter(config.locale, {
      style: "percent",
      ...digitsOptions(config, DEFAULT_DIGITS),
    }).format(value / 100);
  }

  if (config.fieldFormat)
    return numberFormatter(config.locale, config.fieldFormat).format(value);
  switch (config.format) {
    case "decimal":
      return numberFormatter(
        config.locale,
        digitsOptions(config, DEFAULT_DIGITS),
      ).format(value);
    case "currency":
      if (!config.currency) return formatTick(value);
      return numberFormatter(config.locale, {
        style: "currency",
        currency: config.currency,
        ...digitsOptions(config, null),
      }).format(value);
    case "percent": {
      if (!config.percentUnit) return formatTick(value);
      const ratio = config.percentUnit === "ratio" ? value : value / 100;
      return numberFormatter(config.locale, {
        style: "percent",
        ...digitsOptions(config, DEFAULT_DIGITS),
      }).format(ratio);
    }
    default:
      return formatTick(value);
  }
}

/** `auto` — 기존 문자열 경로. 새 설정이 전혀 없을 때 `resolveChartPresentation` 과 같은 결과다. */
export const CHART_AUTO_NUMBER_FORMAT: ResolvedNumberFormat = {
  format: "auto",
  locale: DEFAULT_LOCALE,
};

/**
 * 숫자 형식 prop 만으로 푼 presentation — family (시리즈 설정을 쓰지 않는다) 의 형식 · 진단과, family host
 * 의 범위 선택 글자 (ADR-306 Phase 6) 가 같이 쓴다.
 */
export function resolveNumberPresentation(
  props: Pick<
    ChartProps,
    | "dataFieldRules"
    | "valueFormat"
    | "valueLocale"
    | "valueFractionDigits"
    | "valueCurrency"
    | "valuePercentUnit"
  >,
): ResolvedChartPresentation {
  return resolveChartPresentation(
    {
      dataFieldRules: props.dataFieldRules,
      valueFormat: props.valueFormat,
      valueLocale: props.valueLocale,
      valueFractionDigits: props.valueFractionDigits,
      valueCurrency: props.valueCurrency,
      valuePercentUnit: props.valuePercentUnit,
    } as Parameters<typeof resolveChartPresentation>[0],
    1,
  );
}

/** 값 → 문자열 (`auto` 는 `formatTick` — `formatChartNumber` 가 가른다, 유한이 아니면 「-」). */
export function chartValueFormatter(
  numberFormat: ResolvedNumberFormat,
): (value: number) => string {
  return (value) =>
    Number.isFinite(value)
      ? formatChartNumber(value, numberFormat, "raw")
      : "-";
}
