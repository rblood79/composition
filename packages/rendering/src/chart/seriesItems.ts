/**
 * ADR-312 Phase 4 — 시리즈 표시 표 공통 (breakdown §2.5 · 본문 Decision 6 · F9).
 *
 * 색이 이름 붙은 항목을 가르는 모든 종류가 `seriesConfig` 를 같은 identity (`["group", 값]` · `["field", key]` —
 * ADR-210) 와 같은 규칙 (`applySeriesConfig` — 표에 있는 항목은 표의 순서 · 이름 · 색, 나머지는 출현 순서) 으로
 * 읽는다. 항목 목록은 종류마다 하나 (`CHART_SERIES_KIND`) 이고, family 의 그리기와 패널의 Series 섹션이 같은
 * 함수 (`chartSeriesItems`) 를 읽는다.
 */
import { fieldKey, readLabel } from "./fieldRef";
import {
  chartLevelIdentity,
  chartPathIdentity,
  chartSignIdentity,
  resolveSeriesConfig,
  seriesIdentity,
  type ChartSeriesSource,
} from "./presentation";
import { chartActiveForm, resolveChartRoleDefaults } from "./roles";
import { layerColorClaims } from "./colorSlots";
import { applySeriesConfig, buildSeriesGrid } from "./series";
import {
  SERIES_CHART_TYPES,
  type ChartDiagnostic,
  type ChartPaintRole,
  type ChartProps,
  type ChartRow,
  type ChartType,
} from "./types";

/**
 * 색 항목의 원천.
 * - `grid` — 시리즈 격자 (`buildSeriesGrid` — group 은 `color` 값, columns 는 값 열).
 * - `color` — `color` 열의 값 (marimekko 의 열 안 계열 · histogram 의 묶음 · slope 의 항목).
 * - `category` — 범주 (`dimension`) 값 하나하나가 색 조각 (segmented · waffle).
 * - `startEnd` — 앞 · 뒤 값 열 (dumbbell).
 * - `valueFields` — 값 열 목록 (parallel 의 축).
 * ADR-352 Phase 7-B — 순서가 데이터의 것이라 모양만 정하는 종류:
 * - `stages` — 범주 (funnel 의 단계 · ridgeline 의 행).
 * - `nodes` — 출발 · 도착 이름 (sankey).
 * - `paths` — 계층의 경로 (sunburst · treemap).
 * - `levels` — 색 단계 0 ~ 4 (calendar).
 * - `signs` — 늘었다 · 줄었다 (candlestick).
 */
export type ChartSeriesKind =
  | "grid"
  | "color"
  | "category"
  | "startEnd"
  | "valueFields"
  | "stages"
  | "nodes"
  | "paths"
  | "levels"
  | "signs";

const GRID_FAMILY: readonly ChartType[] = [
  "stream",
  "bump",
  "skyline",
  "radialArea",
  "radialColumn",
];

const CHART_SERIES_KIND: Partial<Record<ChartType, ChartSeriesKind>> = {
  ...Object.fromEntries(
    [...SERIES_CHART_TYPES, ...GRID_FAMILY].map((type) => [type, "grid"]),
  ),
  marimekko: "color",
  histogram: "color",
  slope: "color",
  radialScatter: "color",
  ecdf: "color",
  density2d: "color",
  nodeTree: "color",
  choropleth: "color",
  bubbleMap: "color",
  routeMap: "color",
  globe: "color",
  segmented: "category",
  waffle: "category",
  dumbbell: "startEnd",
  parallel: "valueFields",
  box: "color",
  beeswarm: "color",
  funnel: "stages",
  ridgeline: "stages",
  sankey: "nodes",
  sunburst: "paths",
  treemap: "paths",
  calendar: "levels",
  candlestick: "signs",
};

const FIXED_ORDER: ReadonlySet<ChartSeriesKind> = new Set([
  "stages",
  "nodes",
  "paths",
  "levels",
  "signs",
]);

/** 항목의 순서와 이름이 데이터의 것인가 — 색 · 무늬만 정한다 (패널이 이름 칸과 순서 메뉴를 내지 않는다). */
export function chartSeriesFixedOrder(type: unknown): boolean {
  const kind = chartSeriesKind(type);
  return kind !== undefined && FIXED_ORDER.has(kind);
}

/** 그 종류가 `seriesConfig` 를 읽는가 (패널 Series 섹션을 여는 조건). */
export function chartSeriesKind(type: unknown): ChartSeriesKind | undefined {
  return CHART_SERIES_KIND[type as ChartType];
}

export interface ChartSeriesItem {
  /** identity (`seriesIdentity`) — `seriesConfig.key` 와 대조하는 값 */
  id: string;
  /** 원본 값 (그룹 값 · 필드 key) — 기본 표시 이름 */
  key: string;
  /** 설정된 표시 이름 (부재 = `key`, 빈 글자 = 명시적 빈 이름) */
  label?: string;
  /** 팔레트 자리 — 출현 순서 (팔레트 길이로 나눈 나머지), 설정된 색이면 그 토큰 자리 */
  seriesIndex: number;
  /** 표에서 색을 정했다 — 역할 칠 (accent · neutral) 로 그리는 종류는 이때만 팔레트 색으로 바꾼다 */
  colored?: true;
}

/** 그 열의 값 (출현 순서, 중복 없이) — family 가 범주 · 계열을 가르는 `readLabel` 과 같은 글자. */
const distinct = (rows: readonly ChartRow[], key: string | null): string[] => {
  if (key === null) return [];
  const seen = new Set<string>();
  for (const row of rows) seen.add(readLabel(row, key));
  return [...seen];
};

/** 시리즈 격자 종류의 항목 — `withConfig` 면 표를 적용한 순서 · 이름 · 색, 아니면 자연 순서. */
function gridItems(
  props: ChartProps,
  rows: readonly ChartRow[],
  palette: number,
  withConfig: boolean,
): ChartSeriesItem[] {
  return buildSeriesGrid(
    rows,
    {
      ...props,
      // bump 의 순위 형태는 값 대신 순위 열을 읽는다 (`seriesTable` 과 같다).
      ...(chartActiveForm(props).id === "ranked"
        ? { metric: props.rankField }
        : {}),
      ...(withConfig ? {} : { seriesConfig: undefined, layers: undefined }),
    },
    palette,
  ).series.map(({ id, key, label, seriesIndex }) => ({
    id,
    key,
    ...(label !== undefined ? { label } : {}),
    seriesIndex,
  }));
}

/** 격자 밖 종류의 항목 — 자연 순서 (원본 값의 출현 순 · 열 목록 순). */
function naturalItems(
  kind: Exclude<ChartSeriesKind, "grid">,
  props: ChartProps,
  rows: readonly ChartRow[],
  palette: number,
): ChartSeriesItem[] {
  // `field` 항목의 identity 는 저장된 참조 그대로 (`#id` — 시리즈 격자의 columns 와 같다), 이름은 풀린 key.
  let source: ChartSeriesSource = "group";
  let refs: { ref: string; key: string }[];
  const fieldRefs = (values: unknown[]) =>
    values.flatMap((ref) => {
      const key = fieldKey(ref);
      return key === null ? [] : [{ ref: ref as string, key }];
    });
  const plain = (id: string, key: string, i: number): ChartSeriesItem => ({
    id,
    key,
    seriesIndex: i % palette,
  });
  switch (kind) {
    case "levels":
      return [0, 1, 2, 3, 4].map((level) =>
        plain(chartLevelIdentity(level), String(level), level),
      );
    case "signs":
      return (["up", "down"] as const).map((sign, i) =>
        plain(chartSignIdentity(sign), sign, i),
      );
    case "paths": {
      const keys = (Array.isArray(props.pathFields) ? props.pathFields : [])
        .map(fieldKey)
        .filter((key): key is string => key !== null);
      const seen = new Map<string, readonly string[]>();
      const parents = new Set<string>();
      const ended = new Map<string, readonly string[]>();
      for (const row of rows) {
        // (빈 단계는 트리가 뺀다 — `buildTree`. 하위가 있는 가지에서 끝난 행만 빈 이름의 잎을 따로 갖는다.)
        const path = keys
          .map((key) => readLabel(row, key))
          .filter((part) => part !== "");
        path.forEach((_, i) => {
          const own = path.slice(0, i + 1);
          const id = chartPathIdentity(own);
          if (!seen.has(id)) seen.set(id, own);
          if (i < path.length - 1) parents.add(id);
          else ended.set(id, own);
        });
      }
      for (const [id, own] of ended)
        if (parents.has(id))
          seen.set(chartPathIdentity([...own, ""]), [...own, own.at(-1)!]);
      // (부모 다음에 자식 — 그림의 순서와 같게.)
      return [...seen]
        .map(([id, path]) => ({ id, path, sort: path.join("\u0000") }))
        .sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0))
        .map(({ id, path }, i) => plain(id, path.join(" › "), i));
    }
    case "nodes": {
      const source = fieldKey(props.sourceField);
      const target = fieldKey(props.targetField);
      refs = [
        ...new Set([...distinct(rows, source), ...distinct(rows, target)]),
      ].map((key) => ({ ref: key, key }));
      break;
    }
    case "color":
    case "category":
    case "stages":
      refs = distinct(
        rows,
        fieldKey(kind === "color" ? props.color : props.dimension),
      ).map((key) => ({ ref: key, key }));
      break;
    case "startEnd":
      source = "field";
      refs = fieldRefs([props.startField, props.endField]);
      break;
    case "valueFields":
      source = "field";
      refs = fieldRefs(
        Array.isArray(props.valueFields) ? props.valueFields : [],
      );
      break;
  }
  return refs.map(({ ref, key }, i) => ({
    id: seriesIdentity(source, ref),
    key,
    seriesIndex: i % palette,
  }));
}

/** 표 (`seriesConfig`) 를 자연 순서의 항목에 적용 — 표에서 색을 정한 항목은 `colored`. */
function withSeriesConfig(
  items: ChartSeriesItem[],
  props: ChartProps,
  palette: number,
  diagnostics?: ChartDiagnostic[],
): ChartSeriesItem[] {
  const config = resolveSeriesConfig(props.seriesConfig, palette, diagnostics);
  const colored = new Set(
    config.filter((c) => c.paletteIndex !== undefined).map((c) => c.key),
  );
  return applySeriesConfig(
    items,
    config,
    palette,
    layerColorClaims(props, palette),
  ).map((item) =>
    colored.has(item.id) ? { ...item, colored: true as const } : item,
  );
}

/**
 * 그 종류의 색 항목 — 표 (`seriesConfig`) 를 적용한 순서 · 이름 · 색. `natural` 이면 표를 빼고 (패널이 「key 만
 * 있는 항목을 저장할지」 를 가르는 자연 순서). 표의 형식 진단은 `diagnostics` 에 더한다 (시리즈 경로와 같은 코드).
 */
export function chartSeriesItems(
  inputProps: ChartProps,
  rows: readonly ChartRow[],
  paletteLength: number,
  options: { natural?: boolean; diagnostics?: ChartDiagnostic[] } = {},
): ChartSeriesItem[] {
  const kind = chartSeriesKind(inputProps.chartType);
  if (!kind) return [];
  const props = resolveChartRoleDefaults(inputProps, rows);
  const palette = Math.max(1, paletteLength);
  if (kind === "grid") return gridItems(props, rows, palette, !options.natural);
  const natural = naturalItems(kind, props, rows, palette);
  return options.natural
    ? natural
    : withSeriesConfig(natural, props, palette, options.diagnostics);
}

/**
 * 패널 Series 섹션 — 표를 적용한 항목과 자연 순서를 한 번에. 격자 밖 종류는 원본을 한 번만 읽는다 (격자 종류는
 * 표가 격자의 순서를 바꾸므로 두 번 만든다).
 */
export function chartSeriesItemsAndNatural(
  inputProps: ChartProps,
  rows: readonly ChartRow[],
  paletteLength: number,
): { items: ChartSeriesItem[]; natural: ChartSeriesItem[] } {
  const kind = chartSeriesKind(inputProps.chartType);
  if (!kind) return { items: [], natural: [] };
  const props = resolveChartRoleDefaults(inputProps, rows);
  const palette = Math.max(1, paletteLength);
  if (kind === "grid")
    return {
      items: gridItems(props, rows, palette, true),
      natural: gridItems(props, rows, palette, false),
    };
  const natural = naturalItems(kind, props, rows, palette);
  return { items: withSeriesConfig(natural, props, palette), natural };
}

/** 패널 Series 섹션이 이름만 고치는 종류 (parallel — 축 순서는 값 열 목록, 선 색은 행마다). */
export function chartSeriesNameOnly(type: unknown): boolean {
  return chartSeriesKind(type) === "valueFields";
}

/** 색을 정하지 않은 항목을 역할 칠 (accent · neutral) 로 그리는 차트 — 팔레트 번호가 기본색이 아니다 (`chartSeriesFill`). */
export function chartSeriesRolePainted(
  props: Pick<ChartProps, "chartType" | "stackType" | "colorBy">,
): boolean {
  const type = props.chartType;
  return (
    type === "dumbbell" ||
    (type === "histogram" && props.stackType !== "stacked") ||
    type === "slope" ||
    (chartSeriesFixedOrder(type) &&
      !(type === "ridgeline" && props.colorBy === "category"))
  );
}

/** 항목 표시 이름 (설정 이름, 없으면 원본 값). */
export function chartSeriesName(item: ChartSeriesItem): string {
  return item.label ?? item.key;
}

/** family 가 자기 모델의 원본 값 (그룹 값 · 필드 key) 으로 항목을 찾는 표. */
export interface ChartSeriesLookup {
  get(key: string): ChartSeriesItem | undefined;
  /** 표시 이름 — 표의 이름, 표에 없으면 원본 값 */
  nameOf(key: string): string;
  /** 표 순서 비교 — 표의 항목이 앞, 나머지는 뒤 (안정 정렬로 출현 순서 유지) */
  compare(a: string, b: string): number;
}

export function chartSeriesLookup(
  items: readonly ChartSeriesItem[],
): ChartSeriesLookup {
  const at = new Map(items.map((item, i) => [item.key, i]));
  const get = (key: string) => {
    const i = at.get(key);
    return i === undefined ? undefined : items[i];
  };
  return {
    get,
    nameOf: (key) => {
      const item = get(key);
      return item ? chartSeriesName(item) : key;
    },
    compare: (a, b) => (at.get(a) ?? Infinity) - (at.get(b) ?? Infinity),
  };
}

/**
 * 역할 칠로 그리는 종류 (dumbbell · histogram · slope) 의 채움 — 표에서 색을 정한 항목은 그 팔레트 색, 아니면
 * 그 종류의 역할 칠 그대로.
 */
export function chartSeriesFill(
  item: ChartSeriesItem | undefined,
  paint: ChartPaintRole,
): { fillPaint: ChartPaintRole } | { fillSeries: number; fillOpacity: 1 } {
  return item?.colored
    ? { fillSeries: item.seriesIndex, fillOpacity: 1 }
    : { fillPaint: paint };
}

/** 같은 규칙의 선 (path 마크의 `strokeSeries` · `strokePaint`). */
export function chartSeriesStroke(
  item: ChartSeriesItem | undefined,
  paint: ChartPaintRole,
): { strokePaint: ChartPaintRole } | { strokeSeries: number } {
  return item?.colored
    ? { strokeSeries: item.seriesIndex }
    : { strokePaint: paint };
}

/** 툴팁 · 범례 견본 (역할 칠 또는 팔레트 자리). */
export function chartSeriesSwatch(
  item: ChartSeriesItem | undefined,
  paint: ChartPaintRole,
): { paint: ChartPaintRole } | { series: number } {
  return item?.colored ? { series: item.seriesIndex } : { paint };
}

export type ChartItemLookKey =
  "pattern" | "colorToken2" | "colorToken3" | "lineWidth";

/** ADR-352 Phase 7-B — 그 종류의 항목이 읽는 모양 (패널의 칸). 부호 항목은 무늬를 캔들만 읽는다. */
const ITEM_LOOKS: Partial<Record<ChartType, readonly ChartItemLookKey[]>> = {
  line: ["lineWidth", "colorToken2", "colorToken3"],
  area: ["pattern", "lineWidth", "colorToken2", "colorToken3"],
  bar: ["pattern", "colorToken2", "colorToken3"],
  pie: ["pattern", "colorToken2"],
  radial: ["pattern", "colorToken2"],
  radar: ["pattern"],
  radialColumn: ["pattern", "colorToken2"],
  funnel: ["pattern", "colorToken2"],
  ridgeline: ["pattern"],
  sankey: ["pattern"],
  sunburst: ["pattern", "colorToken2"],
  treemap: ["pattern", "colorToken2"],
  calendar: ["pattern"],
  candlestick: ["pattern"],
  histogram: ["pattern", "colorToken2"],
  box: ["pattern", "colorToken2"],
  slope: ["lineWidth"],
  bump: ["lineWidth"],
};
export const chartItemLookKeys = (type: unknown): readonly ChartItemLookKey[] =>
  ITEM_LOOKS[type as ChartType] ?? [];

/** 늘었다 · 줄었다의 색을 따로 정할 수 있는가 — 손익 색을 켠 막대 · 선 · 면, 기울기 (`candlestick` 은 항목이 부호다). */
export const chartReadsSigns = (props: {
  chartType?: unknown;
  signColors?: unknown;
}): boolean =>
  props.chartType === "slope" ||
  (props.signColors === true &&
    ["bar", "line", "area"].includes(props.chartType as string));
