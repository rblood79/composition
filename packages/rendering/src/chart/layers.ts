/**
 * ADR-328 — Chart 레이어 (`ChartProps.layers`): 한 좌표계에 여러 종류의 표식을 겹친다. 이 파일은 레이어의 모양 ·
 * 검증만 둔다. 이 파일과 `layerGroups.ts` 는 family chunk 만 값으로 읽는다 — 첫 화면 모듈과 barrel (`index.ts`) 은
 * 타입만 내보낸다 (HC4 — 패키지에 `sideEffects` 선언이 없어 barrel 의 값 re-export 는 첫 화면 chunk 에 실린다).
 * 그래서 필드 참조 `chartFieldRefs` 는 `roles.ts`, identity `chartLayerIdentity` 는 `presentation.ts` 에 있다.
 *
 * 레이어 = 표식 종류 하나 + 값 필드 하나 + 그 종류의 표식 모양 옵션 (닫힌 어휘 — HC5). 레이어 = 시리즈 하나다
 * (레이어 안에서 색 필드로 나누지 않는다). 데이터는 Chart 의 행을 같이 읽는다 (사용자 결정 1).
 */
import { chartToneColor } from "./budget";
import { seriesTokenIndex } from "./presentation";
import { isChartLayerDerive, type ChartLayerDerive } from "./layerDerive";
import { fieldKey, hasColumn } from "./fieldRef";
import { chartLayerIdentity } from "./presentation";
import {
  CHART_LAYER_GROUP_OF,
  CHART_LAYER_TYPES,
  chartLayerBase,
  type ChartLayerGroup,
  type ChartLayerType,
} from "./layerGroups";
import type {
  ChartDiagnostic,
  ChartFillPattern,
  ChartLineType,
  ChartProps,
  ChartRow,
} from "./types";

/** 레이어 수 상한 — 9 번째부터 `layers.tooMany`. */
export const CHART_LAYERS_MAX = 8;

/**
 * 레이어 옵션 표 — 종류마다 그 표식의 모양 옵션 (`ChartProps` 와 같은 키 이름). 차트 전체의 것 (범례 · 축 · 툴팁 ·
 * 각도 범위 · 누적) 은 들지 않는다. scene 의 실효 옵션 계산과 패널의 옵션 칸이 이 표 하나를 읽는다 (R4).
 */
export const CHART_LAYER_OPTIONS = {
  bar: ["barRadius", "shapeGradient"],
  line: [
    "curve",
    "lineWidth",
    "showDots",
    "dotPosition",
    "connectNulls",
    "lineGradient",
    "edgeFade",
  ],
  area: [
    "curve",
    "lineWidth",
    "showDots",
    "dotPosition",
    "connectNulls",
    "showLine",
    "shapeGradient",
    "edgeFade",
    "bandFill",
    "bandUpperLine",
    "bandLowerLine",
  ],
  scatter: ["dotRadius", "dotRing", "glow"],
  radialColumn: ["shapeGradient", "curvedBars"],
  radialArea: [
    "curve",
    "fillArea",
    "showLine",
    "lineWidth",
    "showDots",
    "dotPosition",
  ],
  radialScatter: ["dotRadius"],
} as const satisfies Record<
  ChartLayerType,
  readonly (keyof ChartProps & string)[]
>;

export type ChartLayerOptionKey =
  (typeof CHART_LAYER_OPTIONS)[ChartLayerType][number];

/** 레이어 하나 (저장 모양 — breakdown §3). */
export type ChartLayer = {
  /** 문서 안 고정 id — 대상 · 범례 · 선택 identity. */
  id: string;
  type: ChartLayerType;
  /** 값 필드 참조 (`#id` 또는 key — 역할 prop 과 같은 규약). */
  value: string;
  /** 범례 · 툴팁 이름. 없으면 값 필드 이름. */
  label?: string;
  /** 팔레트 토큰 이름 (`--chart-series-N`). 없으면 base 시리즈 뒤의 다음 자리. */
  colorToken?: string;
  /** 직교 — 값 축. */
  axis?: "primary" | "secondary";
  /** 직교 — 그 값의 표시 형식 (둘째 축 눈금 · 툴팁). 없으면 차트의 형식 (ADR-352 Phase 7). */
  format?: ChartLayerFormat;
  /** 극좌표 — 안쪽 · 바깥 반지름 (%). 있으면 그 띠 안에 자기 값 범위를 쓴다. */
  radius?: readonly [number, number];
  /** 직교 area — 범위 띠의 아래 값 필드 참조. */
  valueLow?: string;
  /** 직교 line · area — 계산 선. */
  derive?: ChartLayerDerive;
  /** 직교 line — 선 모양 (비면 실선, 추세는 파선 — ADR-352 Phase 7-B). */
  lineType?: ChartLineType;
  /** 직교 bar — base 막대 (또는 앞의 쌓는 레이어) 위에 쌓는다. */
  stack?: boolean;
  /** 직교 — base 표식 뒤에 그린다. */
  behind?: boolean;
  /** 채우기 무늬 (bar · area). */
  pattern?: ChartFillPattern;
} & Partial<Pick<ChartProps, ChartLayerOptionKey>>;

export type { ChartLayerDerive } from "./layerDerive";

export const CHART_LAYER_FORMATS = ["decimal", "currency", "percent"] as const;
export type ChartLayerFormat = (typeof CHART_LAYER_FORMATS)[number];

/** 검증을 지난 레이어 — 표식 조립이 읽는다. */
export interface ResolvedChartLayer {
  /** 저장된 항목 그대로. */
  layer: ChartLayer;
  id: string;
  type: ChartLayerType;
  /** 값 필드의 행 key (참조를 푼 것). */
  value: string;
  /** 범례 · 툴팁 이름 — `label` 또는 풀린 열의 지금 이름. */
  name: string;
  /** `layers` 배열 안 자리 (기본 색 자리 · 진단). */
  index: number;
  /** 시리즈 identity. */
  identity: string;
  /** 극좌표 — 자기 띠 (%). */
  radius?: readonly [number, number];
  /** 직교 area — 범위 띠 아래 값 필드의 행 key (참조를 푼 것). */
  valueLow?: string;
  /** 직교 line — 계산 선. */
  derive?: ChartLayerDerive;
  /** 그 종류가 읽는 표식 모양 옵션 (레이어에 적힌 것만). */
  options: Partial<ChartProps>;
}

export interface ResolvedChartLayers {
  group: ChartLayerGroup | null;
  layers: ResolvedChartLayer[];
  diagnostics: ChartDiagnostic[];
}

const NONE: ResolvedChartLayers = { group: null, layers: [], diagnostics: [] };

const COMMON_KEYS = ["id", "type", "value", "label", "colorToken"] as const;
const TOKEN = /^--chart-(?:series-[1-9]\d*|neutral)$/;
const isLayerType = (type: unknown): type is ChartLayerType =>
  typeof type === "string" &&
  (CHART_LAYER_TYPES as readonly string[]).includes(type);

/** 그 종류의 레이어가 받는 키 (공통 + 묶음 · 종류의 것 + 옵션 표). */
export function chartLayerKeys(type: ChartLayerType): readonly string[] {
  return [
    ...COMMON_KEYS,
    ...(CHART_LAYER_GROUP_OF[type] === "polar"
      ? ["radius"]
      : ["axis", "format", "behind"]),
    ...(type === "area" || type === "radialArea" ? ["valueLow"] : []),
    ...(type === "line" || type === "area" ? ["derive"] : []),
    ...(type === "line" ? ["lineType"] : []),
    ...(type === "bar" ? ["stack"] : []),
    ...(type === "bar" || type === "area" ? ["pattern"] : []),
    ...CHART_LAYER_OPTIONS[type],
  ];
}

function shapeOk(item: Record<string, unknown>, type: ChartLayerType): boolean {
  const allowed = new Set(chartLayerKeys(type));
  for (const key of Object.keys(item)) if (!allowed.has(key)) return false;
  if (typeof item.id !== "string" || item.id === "") return false;
  if (typeof item.value !== "string") return false;
  if (item.label !== undefined && typeof item.label !== "string") return false;
  if (
    item.colorToken !== undefined &&
    (typeof item.colorToken !== "string" || !TOKEN.test(item.colorToken))
  )
    return false;
  if (
    item.axis !== undefined &&
    item.axis !== "primary" &&
    item.axis !== "secondary"
  )
    return false;
  if (
    item.format !== undefined &&
    !(CHART_LAYER_FORMATS as readonly unknown[]).includes(item.format)
  )
    return false;
  if (item.valueLow !== undefined && typeof item.valueLow !== "string")
    return false;
  if (item.radius !== undefined) {
    const r = item.radius;
    if (
      !Array.isArray(r) ||
      r.length !== 2 ||
      !r.every((v) => typeof v === "number" && Number.isFinite(v)) ||
      r[0] < 0 ||
      r[1] > 100 ||
      !(r[0] < r[1])
    )
      return false;
  }
  if (item.derive !== undefined && !isChartLayerDerive(item.derive))
    return false;
  return true;
}

/**
 * `layers` 를 검증해 그릴 레이어와 진단을 낸다 (breakdown §3 — 진단은 warning, 그 레이어만 뺀다). 레이어가 없으면
 * 진단도 없다 (HC1).
 */
export function resolveChartLayers(
  props: Pick<ChartProps, "chartType" | "layers">,
  rows: readonly ChartRow[],
): ResolvedChartLayers {
  const raw: unknown = props.layers;
  if (raw === undefined || raw === null) return NONE;
  const diagnostics: ChartDiagnostic[] = [];
  const warn = (
    code: ChartDiagnostic["code"],
    message: string,
    value?: string,
  ) => diagnostics.push({ code, severity: "warning", message, value });
  if (!Array.isArray(raw)) {
    warn("layers.invalid", "layers must be a list");
    return { group: null, layers: [], diagnostics };
  }
  if (raw.length === 0) return NONE;
  const base = chartLayerBase(props.chartType);
  if (base === null) {
    warn(
      "layers.unsupportedBase",
      `chartType "${String(props.chartType)}" does not take layers`,
      String(props.chartType),
    );
    return { group: null, layers: [], diagnostics };
  }
  const layers: ResolvedChartLayer[] = [];
  const seen = new Set<string>();
  raw.forEach((item: unknown, index) => {
    const at = String(index);
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      warn("layers.invalid", `layer ${index} is not an object`, at);
      return;
    }
    const record = item as Record<string, unknown>;
    if (!isLayerType(record.type) || !base.layers.includes(record.type)) {
      warn(
        "layers.typeMismatch",
        `layer type "${String(record.type)}" cannot be drawn on "${props.chartType}"`,
        typeof record.id === "string" && record.id ? record.id : at,
      );
      return;
    }
    const type = record.type;
    if (!shapeOk(record, type)) {
      warn(
        "layers.invalid",
        `layer ${index} has an unknown key or a malformed value`,
        typeof record.id === "string" && record.id ? record.id : at,
      );
      return;
    }
    const layer = record as unknown as ChartLayer;
    if (seen.has(layer.id)) {
      warn(
        "layers.duplicateId",
        `layer id "${layer.id}" is used twice — the later one is dropped`,
        layer.id,
      );
      return;
    }
    const value = fieldKey(layer.value);
    if (value === null || (rows.length > 0 && !hasColumn(rows, value))) {
      warn(
        "layers.valueMissing",
        `layer "${layer.id}" has no readable value field`,
        `${layer.id}:value`,
      );
      return;
    }
    let valueLow: string | undefined;
    if (layer.valueLow !== undefined) {
      const low = fieldKey(layer.valueLow);
      valueLow = low ?? undefined;
      if (low === null || (rows.length > 0 && !hasColumn(rows, low))) {
        warn(
          "layers.valueMissing",
          `layer "${layer.id}" has no readable lower value field`,
          `${layer.id}:valueLow`,
        );
        return;
      }
    }
    // 그릴 수 있는 레이어만 id 를 차지한다 (값 필드가 없는 앞 항목이 뒤의 같은 id 를 밀어내지 않게).
    seen.add(layer.id);
    if (layers.length >= CHART_LAYERS_MAX) {
      warn(
        "layers.tooMany",
        `only the first ${CHART_LAYERS_MAX} layers are drawn`,
        layer.id,
      );
      return;
    }
    const options: Record<string, unknown> = {};
    for (const key of CHART_LAYER_OPTIONS[type])
      if (record[key] !== undefined) options[key] = record[key];
    layers.push({
      layer,
      id: layer.id,
      type,
      value,
      name: layer.label || value,
      index,
      identity: chartLayerIdentity(layer.id),
      ...(layer.radius ? { radius: layer.radius } : {}),
      ...(valueLow !== undefined ? { valueLow } : {}),
      ...(layer.derive ? { derive: layer.derive } : {}),
      options: options as Partial<ChartProps>,
    });
  });
  return { group: base.group, layers, diagnostics };
}

/** 레이어마다 정한 색의 번호 (없으면 undefined). 회색은 팔레트 밖의 자리라 다른 색을 밀지 않는다. */
export const layerColorTokens = (
  layers: readonly ResolvedChartLayer[],
  palette: number,
): (number | undefined)[] =>
  layers.map(({ layer }, at) =>
    layer.colorToken === "--chart-neutral"
      ? chartToneColor("neutral", 100 + at)
      : (seriesTokenIndex(layer.colorToken, palette) ?? undefined),
  );
