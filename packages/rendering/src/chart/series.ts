/**
 * ADR-194 — rows → 범주 × 시리즈 격자.
 *
 * 입력이 노코드 사용자의 임의 테이블이라 방어가 계약의 일부다: 값이 비수치인
 * 행은 **버리지 않고 0 이 아니라 "없음"** 으로 둔다 (0 으로 접으면 없는 막대가
 * 바닥에 붙어 그려져 데이터에 없는 사실이 화면에 생긴다).
 */
import { chartFieldDisplayOf } from "./fieldDisplay";
import { monotoneTangents } from "./curves";
import { toFiniteNumber } from "./scales";
import { resolveFieldRef } from "../data/fieldIdIndex";
import { assignColorSlots, layerColorClaims } from "./colorSlots";
import { resolveChartPresentation, seriesIdentity } from "./presentation";
import type {
  ResolvedChartPresentation,
  ResolvedSeriesConfig,
} from "./presentation";
import { parseIsoStrict } from "./budget";
import { parseTime, resolveTimeLocale } from "./timeFormat";
import type { ChartProps, ChartRow, ChartType } from "./types";
import { type SeriesExtras, remapExtras } from "./remapExtras";
export { type SeriesExtras, remapExtras } from "./remapExtras";

export interface SeriesData {
  /**
   * 원본 키 — group 은 `color` 필드의 문자열화 값, columns 는 필드 키. 표시명이
   * 아니다 (표시명은 `label`). 기존 consumer 의 `key || "series"` 기본 이름 규칙은
   * 그대로다.
   */
  key: string;
  /** identity (`seriesIdentity`) — `seriesConfig.key` 와 대조하는 값. 영속 저장하지 않는다. */
  id: string;
  /** 설정된 표시명. 속성 부재 = 기본 이름 (`key`), 빈 문자열 = 명시적 빈 이름. */
  label?: string;
  /**
   * 계열 칸이 없는 group 의 하나뿐인 시리즈 — 값 열의 이름 (ADR-352: 「series」 대신 무엇의 값인지 보인다).
   * columns 형태의 시리즈 이름이 값 열 key 인 것과 같다. identity (`key` · `id`) 는 그대로다.
   */
  valueName?: string;
  /** 팔레트 인덱스 (seriesCount 로 modulo 됨, 또는 검증된 토큰 인덱스) */
  seriesIndex: number;
  /**
   * ADR-327 Phase 2 — `highlight` 가 neutral 로 바꾸기 전의 팔레트 번호 (강조 밖 시리즈만). 선택이 강조를 끌 때
   * (칠 규칙 3 — `withoutGridHighlight`) 이 번호로 돌아간다.
   */
  paletteIndex?: number;
  /** 범주 인덱스 → 값. 없는 조합은 키 자체가 없다. */
  values: Map<number, number>;
  /**
   * ADR-306 Phase 5 — 범주 인덱스 → 보조 값 (breakdown §2.1). line · area 범위 띠의 아래 · 위 경계
   * (`lowerFields` · `upperFields`), scatter 점 크기 (`sizeField`) · 이름 (`labelField`). 창 · 솎기 ·
   * 정렬이 `values` 와 같이 옮긴다 (`remapExtras`) — 집계 bucket 은 버린다 (띠 · 크기의 집계 뜻이 없다).
   */
  extras?: SeriesExtras;
}

export interface SeriesGrid {
  categories: string[];
  series: SeriesData[];
  /** 값이 하나라도 있는가 — false 면 empty scene */
  hasValues: boolean;
  /**
   * ADR-211 others — synthetic "기타" 범주의 index (묶였을 때만). 범주색 자리는
   * `categoryColorIndex` 로 이 범주를 `--chart-others` 토큰으로 보낸다.
   */
  othersIndex?: number;
  /**
   * ADR-216 시간 스케일 — 범주 index → epoch ms (UTC), 라벨과 **분리** 보존 (HC8). 범주는
   * epoch 오름차순이다. 창 · 극값은 이 값을 그대로 옮기고, 집계는 bucket 의 첫 epoch (`t0`).
   */
  positions?: readonly number[];
  /** 집계 bucket 의 `[t0, t1]` (bucket 안 첫·끝 범주의 epoch) — 집계에서만. */
  positionRanges?: ReadonlyArray<readonly [number, number]>;
  /** 시간 파싱에 실패해 제외한 행 수 (input 격자에만) — 진단 `dimension.parse.failed` 의 값. */
  parseFailures?: number;
  /**
   * ADR-306 Phase 6 — 강조 밖 범주 (`highlight` 범주 단위 — pie · 시리즈 1 bar · radial). 범주색 · 시리즈색
   * 자리가 neutral (`CHART_OTHERS_COLOR_INDEX`) 로 칠한다 (`categoryColorIndex`).
   */
  dimmed?: ReadonlySet<number>;
  /**
   * ADR-327 Phase 2 — 선택 밖 칸 (`applyChartSelection`): 시리즈 자리마다 선택 밖 범주 index. 색 자리
   * (`markColorIndex` 의 시리즈 자리 인자) 가 neutral 로 칠한다. 선택이 없으면 없다.
   */
  unselected?: ReadonlyArray<ReadonlySet<number>>;
  /**
   * ADR-327 Phase 2 — 범주마다 그 범주에 든 원본 행 번호 (격자를 만든 `rows` 의 index). 예산 변환 (창 · 집계 ·
   * 극값 · 기타) 과 정렬이 범주와 같이 옮긴다 — hover 대상 (`ChartTarget.rows`) 이 읽는다. 없으면 모른다.
   */
  rowsAt?: ReadonlyArray<readonly number[]>;
  /** ADR-352 Phase 7 — radial 의 고리 (범주 이름) 마다의 목표 (`goalField`). 정렬 · 숨김 뒤에도 이름으로 찾는다. */
  goalOf?: ReadonlyMap<string, number>;
  /**
   * ADR-327 Phase 2 — 범주마다 범주색 자리. 범주를 숨긴 모델의 그리는 격자 (input · transformed · visible) 에만 있다 —
   * 숨김 전 모델의 그린 격자에서 같은 이름의 범주 자리를 가져온다 (`withPreHideColors`). 없으면 범주 index.
   */
  categoryColors?: readonly number[];
  /**
   * 사용자가 색을 지정한 범주 (`seriesConfig` 의 범주 항목) 와 그 색에서 비켜난 범주 — 범주 index → 팔레트 번호. 모델이 그리는 격자마다
   * 이름으로 싣는다 (`categoryColorizer`). neutral (「기타」 · 강조 밖 · 선택 밖) 이 앞선다.
   */
  categoryOverrides?: ReadonlyMap<number, number>;
  /**
   * ADR-327 Phase 2 — 숨김 전 시리즈 수 (시리즈를 숨긴 격자에만). 범례 종류 · 범주색 판정 (`gridSeriesCount`) 이
   * 읽는다 — 시리즈 둘인 radial 에서 하나를 숨겨도 시리즈 범례 · 시리즈 색이 그대로다.
   */
  seriesTotal?: number;
}

/** 범례 종류 · 범주색 판정의 시리즈 수 — 숨김 전 수 (ADR-327 Phase 2). */
export function gridSeriesCount(
  grid: Pick<SeriesGrid, "series" | "seriesTotal">,
): number {
  return grid.seriesTotal ?? grid.series.length;
}

export function readField(row: ChartRow, key: string | undefined): unknown {
  if (!key) return undefined;
  // ADR-152 Phase 1b: `#<fieldId>` 참조는 색인으로 행 key 를 얻는다 (rename-safe). key
  //   참조 (v1) 는 그대로. 미등록 id 는 undefined (빈 범주 / 값 0 과 같은 규약).
  const resolved = resolveFieldRef(key);
  if (resolved === null) return undefined;
  return (row as Record<string, unknown>)[resolved];
}

function toLabel(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

export type SeriesGridProps = Pick<
  ChartProps,
  "dimension" | "metric" | "color"
> &
  Partial<
    Pick<
      ChartProps,
      | "dataFieldRules"
      | "dataMode"
      | "valueFields"
      | "seriesConfig"
      | "chartType"
      | "colorBy"
      | "dimensionScale"
      | "dimensionFormat"
      | "dimensionLabelFormat"
      | "valueLocale"
      | "lowerFields"
      | "upperFields"
      | "sizeField"
      | "labelField"
      | "goalField"
      | "errorField"
      | "bandSource"
      | "layers"
    >
  >;

/** ADR-306 Phase 6 — 시리즈마다 유한 값의 합 (강조의 max · min 비교 값). */
export function seriesTotals(grid: Pick<SeriesGrid, "series">): number[] {
  return grid.series.map((s) => {
    let t = 0;
    for (const v of s.values.values()) if (Number.isFinite(v)) t += v;
    return t;
  });
}

/**
 * ADR-216 — 시간 스케일의 범주 파서. `dimensionFormat` 이 있으면 지시자 (`parseTime`), 없으면
 * 엄격 ISO (`parseIsoStrict`). 둘 다 UTC · 달력 넘침 거부 (HC7). 실패는 null → 행 제외.
 */
export function resolveDimensionParser(
  presentation: Pick<ResolvedChartPresentation, "dimension" | "numberFormat">,
): ((label: string) => number | null) | null {
  // ADR-217 — 산점도 linear x: 숫자 문자열 (`toFiniteNumber`). 실패 행은 time 과 같은 정책.
  if (presentation.dimension.scale === "linear")
    return (label) => toFiniteNumber(label);
  if (presentation.dimension.scale !== "time") return null;
  return timeLabelParser({
    dimensionFormat: presentation.dimension.format,
    valueLocale: presentation.numberFormat.locale,
  });
}

/**
 * 시간 축 범주 이름 → epoch — 격자와 같은 파서 (`dimensionFormat` 지시자 + 값 locale, 없으면 엄격 ISO).
 * 주석 x · 예측 시작 · 띠 시작처럼 격자 밖에서 날짜를 읽는 곳도 이것을 쓴다.
 */
export function timeLabelParser(
  props: Pick<ChartProps, "dimensionFormat" | "valueLocale">,
): (label: string) => number | null {
  const format = props.dimensionFormat;
  if (!format) return parseIsoStrict;
  const locale = resolveTimeLocale(props.valueLocale);
  return (label) => parseTime(format, label, locale);
}

/**
 * ADR-312 Decision 9 — 날짜 범주 **값** → epoch ms (UTC). 시간 축 · calendar · candlestick 이 같이 읽는 해석 하나
 * (F12 — calendar · candlestick 의 자체 해석을 없앴다). 글자는 `timeLabelParser` (`dimensionFormat` 지시자 + 값
 * locale, 없으면 엄격 ISO), 숫자는 epoch ms 로 볼 만큼 클 때만 (|v| > 1e10 — 네 자리 연도 · 순번은 날짜가 아니다).
 */
export function chartTimeParser(
  props: Pick<ChartProps, "dimensionFormat" | "valueLocale">,
): (value: unknown) => number | null {
  const parse = timeLabelParser(props);
  return (value) =>
    typeof value === "number"
      ? Number.isFinite(value) && Math.abs(value) > 1e10
        ? value
        : null
      : typeof value === "string"
        ? parse(value.trim())
        : null;
}

/**
 * 행을 (범주 × 시리즈) 격자로 접는다. 같은 (범주, 시리즈) 가 여러 행이면 **합산**
 * (dataTable 이 이미 집계돼 있지 않은 흔한 형태 — 집계 없이 마지막 행만 남기면
 * 사용자가 준 값의 일부가 조용히 사라진다).
 *
 * ADR-210: `dataMode:"columns"` 면 `valueFields` 의 필드마다 시리즈 하나다 — 같은
 * 행에서 필드 수만큼 값을 읽는다 (O(rows × fields), long 배열 복제 없음). 원본 wide
 * 행을 그대로 Recharts 에 주면 중복 범주가 합산되지 않으므로 (P0 spike) columns 도
 * 이 격자를 거친다. `seriesConfig` 는 **격자를 만든 뒤** 순서·이름·색만 바꾼다.
 */
export function buildSeriesGrid(
  rows: readonly ChartRow[],
  props: SeriesGridProps,
  seriesCount: number,
  presentation: ResolvedChartPresentation = resolveChartPresentation(
    props,
    seriesCount,
  ),
): SeriesGrid {
  const categories: string[] = [];
  const categoryIndex = new Map<string, number>();
  const seriesByKey = new Map<string, SeriesData>();
  const orderedSeries: SeriesData[] = [];
  const palette = Math.max(1, seriesCount);
  let hasValues = false;
  // ADR-216 — 시간 스케일: 범주 key 는 epoch (같은 시각의 다른 표기는 한 범주 — 합산), 라벨은
  //   첫 출현 문자열. 파싱 실패 행은 범주 push **전에** 걸러 categories 에 들어가지 않는다 (x 결측 —
  //   y 결측 gap sentinel 과 다른 정책, breakdown §2.1).
  const parseDimension = resolveDimensionParser(presentation);
  const positions: number[] = [];
  const rowsAt: number[][] = [];
  const epochIndex = new Map<number, number>();
  let parseFailures = 0;
  // ADR-217 — 산점도는 **행 = 점**: 같은 x 를 합치지 않는다 (같은 x 두 행 = 점 두 개, HC9).
  const pointPerRow = props.chartType === "scatter";

  const columns = presentation.dataMode === "columns";
  const addSeries = (key: string, id: string): SeriesData => {
    const series: SeriesData = {
      key,
      id,
      seriesIndex: orderedSeries.length % palette,
      values: new Map(),
    };
    seriesByKey.set(key, series);
    orderedSeries.push(series);
    return series;
  };
  // columns — 시리즈는 필드 선택 순서로 **미리** 만든다 (값이 없는 필드도 시리즈다:
  //   행 출현에 따라 순서가 흔들리면 팔레트 색이 데이터에 좌우된다).
  //   ADR-312 — 이름 (`key`) 은 풀린 필드 key, identity 는 저장된 참조 그대로 (`#id` — 필드 이름을 바꿔도 시리즈
  //   표의 항목이 남는다). 연결 때 값 열이 `#id` 로 저장되면 범례에 id 글자가 그려졌다 (Phase 5 live).
  const columnIndex = new Map<SeriesData, number>();
  if (columns) {
    presentation.valueFields.forEach((field, i) => {
      columnIndex.set(
        addSeries(
          resolveFieldRef(field) ?? field,
          seriesIdentity("field", field),
        ),
        i,
      );
    });
  }

  const valueName = props.metric
    ? (resolveFieldRef(props.metric) ?? undefined)
    : undefined;
  const accumulate = (series: SeriesData, ci: number, raw: unknown): void => {
    const value = toFiniteNumber(raw);
    if (value === null) return;
    series.values.set(ci, (series.values.get(ci) ?? 0) + value);
    hasValues = true;
  };
  // ADR-306 Phase 5 — 보조 값 (breakdown §2.1). 띠 경계는 line · area 만 (columns 는 값 필드와 같은
  //   순서, group 은 첫 필드 하나를 모든 시리즈에), 크기 · 이름은 scatter 만 (행 = 점 — 합산 없음).
  const lineLike = props.chartType === "line" || props.chartType === "area";
  const lowerRefs = lineLike ? (props.lowerFields ?? []) : [];
  const upperRefs = lineLike ? (props.upperFields ?? []) : [];
  const banded = lowerRefs.length > 0 && upperRefs.length > 0;
  // 막대 목표 — group 형태만 (`roles.ts` BAR_FORMS), 같은 범주 × 시리즈의 행은 값처럼 더한다 (가산 역할).
  const goalRef =
    props.chartType === "bar" && !columns ? props.goalField : undefined;
  const sizeRef = pointPerRow ? props.sizeField : undefined;
  const labelRef = pointPerRow ? props.labelField : undefined;
  const errorRef =
    lineLike && props.bandSource === "confidence"
      ? props.errorField
      : undefined;
  const fieldOf = (refs: readonly string[], series: SeriesData) =>
    columns ? refs[columnIndex.get(series) ?? -1] : refs[0];
  const addExtra = (
    series: SeriesData,
    key: "goal" | "lower" | "upper" | "size" | "error",
    ci: number,
    raw: unknown,
  ): void => {
    const value = toFiniteNumber(raw);
    if (value === null) return;
    const extras = (series.extras ??= {});
    const map = (extras[key] ??= new Map());
    map.set(ci, (map.get(ci) ?? 0) + value);
  };
  const extrasOf = (series: SeriesData, ci: number, row: ChartRow): void => {
    if (banded) {
      const lo = fieldOf(lowerRefs, series);
      const hi = fieldOf(upperRefs, series);
      if (lo && hi) {
        addExtra(series, "lower", ci, readField(row, lo));
        addExtra(series, "upper", ci, readField(row, hi));
      }
    }
    if (errorRef) addExtra(series, "error", ci, readField(row, errorRef));
    if (goalRef) addExtra(series, "goal", ci, readField(row, goalRef));
    if (sizeRef) addExtra(series, "size", ci, readField(row, sizeRef));
    if (labelRef) {
      const text = toLabel(readField(row, labelRef));
      if (text) ((series.extras ??= {}).label ??= new Map()).set(ci, text);
    }
  };
  const withExtras =
    banded || !!goalRef || !!sizeRef || !!labelRef || !!errorRef;

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    if (!row || typeof row !== "object") continue;

    const label = toLabel(readField(row, props.dimension));
    let ci: number | undefined;
    if (parseDimension) {
      const t = parseDimension(label);
      if (t === null) {
        parseFailures++;
        continue;
      }
      ci = pointPerRow ? undefined : epochIndex.get(t);
      if (ci === undefined) {
        ci = categories.length;
        categories.push(label);
        positions.push(t);
        if (!pointPerRow) epochIndex.set(t, ci);
      }
    } else {
      ci = categoryIndex.get(label);
      if (ci === undefined) {
        ci = categories.length;
        categories.push(label);
        categoryIndex.set(label, ci);
      }
    }
    (rowsAt[ci] ??= []).push(rowIndex);

    if (columns) {
      for (const series of orderedSeries) {
        accumulate(series, ci, readField(row, series.key));
        if (withExtras) extrasOf(series, ci, row);
      }
      continue;
    }

    const seriesKey = props.color ? toLabel(readField(row, props.color)) : "";
    let series = seriesByKey.get(seriesKey);
    if (!series) {
      series = addSeries(seriesKey, seriesIdentity("group", seriesKey));
      // (계열 칸이 있는데 그 행의 값이 빈 것은 값 열 이름이 아니다 — 다른 시리즈와 나란한 한 묶음이다.)
      if (!props.color && valueName) series.valueName = valueName;
    }
    accumulate(series, ci, readField(row, props.metric));
    if (withExtras) extrasOf(series, ci, row);
  }

  const display = chartFieldDisplayOf(props);
  const seriesChoices = display?.series;
  if (seriesChoices && !columns) {
    const rank = (s: SeriesData) => seriesChoices.get(s.key)?.rank ?? Infinity;
    orderedSeries.sort((a, b) => rank(a) - rank(b));
    orderedSeries.forEach((s, i) => {
      const choice = seriesChoices.get(s.key);
      if (choice) s.label = choice.label;
      s.seriesIndex = i % palette;
    });
  }
  const styled = (series: SeriesData[]) =>
    applySeriesConfig(
      series,
      presentation.seriesConfig,
      palette,
      layerColorClaims(props, palette),
    );
  if (!parseDimension) {
    const dimension = display?.dimension;
    if (dimension) {
      // Group by raw value before substituting labels (inactive values may share a label).
      const sorted = sortByPosition(
        categories,
        categories.map((key) => dimension.get(key)?.rank ?? Infinity),
        orderedSeries,
        rowsAt,
      );
      return {
        categories: sorted.categories.map(
          (key) => dimension.get(key)?.label ?? key,
        ),
        rowsAt: sorted.rowsAt,
        series: styled(sorted.series),
        hasValues,
      };
    }
    return {
      categories,
      series: styled(orderedSeries),
      hasValues,
      rowsAt,
    };
  }
  const sorted = sortByPosition(categories, positions, orderedSeries, rowsAt);
  return {
    categories: sorted.categories,
    positions: sorted.positions,
    rowsAt: sorted.rowsAt,
    series: styled(sorted.series),
    hasValues,
    parseFailures,
  };
}

/**
 * ADR-216 — 시간 스케일은 **epoch 오름차순** 이 범주 순서다 (첫 출현 순이 아니다): 창 index ·
 * 집계 bucket 이 "인접 index = 인접 시각" 을 전제한다. 시리즈 값 Map 의 index 도 같이 옮긴다.
 */
function sortByPosition(
  categories: readonly string[],
  positions: readonly number[],
  series: readonly SeriesData[],
  rowsAt: ReadonlyArray<readonly number[]>,
): Pick<SeriesGrid, "categories" | "positions" | "series" | "rowsAt"> {
  const order = positions
    .map((_, i) => i)
    .sort((a, b) => positions[a] - positions[b]);
  let sorted = true;
  for (let i = 0; i < order.length; i++) {
    if (order[i] !== i) {
      sorted = false;
      break;
    }
  }
  if (sorted)
    return {
      categories: [...categories],
      positions: [...positions],
      series: [...series],
      rowsAt,
    };
  const remap = new Map<number, number>();
  order.forEach((oldIndex, newIndex) => remap.set(oldIndex, newIndex));
  return {
    categories: order.map((i) => categories[i]),
    positions: order.map((i) => positions[i]),
    rowsAt: order.map((i) => rowsAt[i] ?? []),
    series: series.map((sd) => {
      const values = new Map<number, number>();
      for (const [ci, v] of sd.values) values.set(remap.get(ci)!, v);
      const extras = remapExtras(sd.extras, (ci) => remap.get(ci));
      return { ...sd, values, ...(extras ? { extras } : {}) };
    }),
  };
}

/**
 * `seriesConfig` 적용 — 설정된 시리즈를 배열 순서대로 앞에, 미설정 시리즈를 출현
 * (group) / valueFields (columns) 순서대로 뒤에 둔다. 팔레트 인덱스는 **정렬 전**
 * 출현 순서로 이미 배정돼 있어 config 만 재정렬해도 색은 그대로다 (breakdown §2);
 * 검증된 토큰만 그 인덱스를 덮고, 그 색이 기본값이던 시리즈는 빈 번호로 비켜난다 (`assignColorSlots`). 보이지 않는 시리즈의 설정은 건드리지 않는다
 * (휴면 보존 — 저장 배열은 여기서 읽기만 한다). ADR-312 Phase 4 — family 의 색 항목도 같은 규칙 (`chartSeriesItems`).
 */
export function applySeriesConfig<
  T extends { id: string; label?: string; seriesIndex: number },
>(
  series: T[],
  seriesConfig: readonly ResolvedSeriesConfig[],
  palette: number,
  /** 레이어가 정한 번호 (`layerColorClaims`) */
  claimed: ReadonlySet<number>,
): T[] {
  if (seriesConfig.length === 0 && claimed.size === 0) return series;
  const fixed = new Map(seriesConfig.map((c) => [c.key, c.paletteIndex]));
  const slots = assignColorSlots(
    series.map((s) => s.seriesIndex),
    series.map((s) => fixed.get(s.id)),
    palette,
    claimed,
  );
  series.forEach((s, i) => {
    s.seriesIndex = slots[i]!;
  });
  const byId = new Map(series.map((s) => [s.id, s]));
  const ordered: T[] = [];
  const placed = new Set<T>();
  for (const config of seriesConfig) {
    const target = byId.get(config.key);
    if (!target || placed.has(target)) continue;
    if (config.label !== undefined) target.label = config.label;
    ordered.push(target);
    placed.add(target);
  }
  for (const s of series) if (!placed.has(s)) ordered.push(s);
  return ordered;
}

/**
 * ADR-306 Phase 6 — 행의 범주 이름 (`buildSeriesGrid` 와 같은 읽기). 범위 선택의 확대가 고른 범주의 행만
 * 남길 때 쓴다.
 */
export function rowCategoryLabel(
  row: ChartRow,
  props: Pick<
    ChartProps,
    "dimension" | "dataFieldRules" | "dimensionScale" | "chartType"
  >,
): string {
  const key = toLabel(readField(row, props.dimension));
  if (props.dimensionScale === "time" || props.chartType === "scatter")
    return key;
  return chartFieldDisplayOf(props)?.dimension?.get(key)?.label ?? key;
}

/**
 * ADR-327 Phase 2 — 격자 칸 (범주 `ci` × 시리즈 자리 `si`) 의 원본 행: 범주의 행 (`rowsAt`) 중 그 시리즈의 행
 * (`buildSeriesGrid` 와 같은 읽기 — columns 형태 · 시리즈 없음은 범주의 행 모두). 선택 key · 선택 칠이 읽는다.
 */
export function seriesCellRows(
  grid: Pick<SeriesGrid, "rowsAt" | "series">,
  rows: readonly ChartRow[],
  props: Pick<ChartProps, "color" | "dataMode">,
  ci: number,
  si: number,
): readonly number[] {
  const at = grid.rowsAt?.[ci] ?? [];
  const series = grid.series[si];
  if (!series || props.dataMode === "columns") return at;
  return at.filter((r) => {
    const row = rows[r];
    return row !== undefined && readSeriesKey(row, props) === series.key;
  });
}

/** 행의 시리즈 key (`group` 형태 — `color` 열의 글자, 열이 없으면 빈 key). `buildSeriesGrid` 와 같은 읽기. */
export function readSeriesKey(
  row: ChartRow,
  props: Pick<ChartProps, "color">,
): string {
  return props.color ? toLabel(readField(row, props.color)) : "";
}

/**
 * 시리즈 표시명 — 설정 label (빈 문자열 포함) > 원본 키 > `fallback` (그 종류가 정한 말 — 「Value」) > 값 열 이름
 * (계열 칸이 없을 때) > 「series」.
 */
export function seriesLabel(series: SeriesData, fallback?: string): string {
  return (
    series.label ?? (series.key || (fallback ?? series.valueName ?? "series"))
  );
}

export interface ValueExtent {
  min: number;
  max: number;
}

/**
 * 누적 방식.
 * - `none` — 시리즈끼리 겹치거나 나란히 (dodged / 겹친 area)
 * - `stacked` — 원래 값을 그대로 쌓는다
 * - `expand` — 범주별 합을 100 으로 정규화해 쌓는다 (shadcn `stacked-expand` 대응)
 *
 * `expand` 의 단위는 **퍼센트(0~100)** 다. 0~1 로 두면 눈금이 "0.2" 로 나와
 * 사람이 읽는 축이 아니게 된다 — 정규화 단위를 여기서 한 번 정하면 축·마크·
 * 값 레이블이 전부 같은 단위를 쓴다.
 */
export type StackMode = "none" | "stacked" | "expand" | "centered";

/** 한 범주 안에서 한 시리즈가 차지하는 누적 구간. */
export interface StackRange {
  from: number;
  to: number;
}

/**
 * 누적 구간의 두 경계를 「0 쪽 · 0 에서 먼 쪽」 으로 나눈다. 값이 바뀌는 쪽은 먼 경계다 — 양수 띠는
 * `to`, 음수 띠는 `from` (`stackBands` 가 음수를 [먼 쪽, 0 쪽] 으로 낸다). 면의 선 · 점 · 값 글자는
 * 먼 경계에 놓는다 (0 쪽에 두면 첫 음수 시리즈의 선이 0 선 위에 놓인다).
 */
export function stackRangeEdges(range: StackRange): {
  near: number;
  far: number;
} {
  return Math.abs(range.from) > Math.abs(range.to)
    ? { near: range.to, far: range.from }
    : { near: range.from, far: range.to };
}

/** expand 정규화 배수 — 범주 합(절대값)을 100 으로 만든다. 합이 0 이면 0. */
function expandScale(grid: SeriesGrid, categoryIndex: number): number {
  let total = 0;
  for (const series of grid.series) {
    const v = series.values.get(categoryIndex);
    if (v !== undefined) total += Math.abs(v);
  }
  return total === 0 ? 0 : 100 / total;
}

/**
 * 값 축 범위. 누적은 범주별 누적 구간의 최소/최대가 축을 정한다 —
 * dodged 의 개별 최대값을 쓰면 쌓인 막대가 plot 밖으로 나간다.
 */
export function valueExtent(
  grid: SeriesGrid,
  mode: StackMode,
  /** ADR-217 — domain 에 포함할 추가 값 (기준선). scene 이 domain 을 정한다 (HC3). */
  include: readonly number[] = [],
  /**
   * ADR-306 Phase 5 — false 면 0 을 넣지 않는다 (line · area · scatter 의 `includeZero: false` — 누적은
   * 늘 0 에서 쌓으므로 무시). 기본 true = 지금까지의 축.
   */
  fromZero = true,
): ValueExtent {
  const zero = fromZero || mode !== "none";
  let min = zero ? 0 : Number.POSITIVE_INFINITY;
  let max = zero ? 0 : Number.NEGATIVE_INFINITY;
  for (const v of include) {
    if (v > max) max = v;
    if (v < min) min = v;
  }
  if (mode !== "none") {
    for (let ci = 0; ci < grid.categories.length; ci++) {
      for (const band of stackBands(grid, ci, mode)) {
        if (band.to > max) max = band.to;
        if (band.from < min) min = band.from;
      }
    }
    // 몫의 합은 부동소수로 100.00000000000001 이 되기도 한다 — 눈금이 한 칸 늘어 축이 150 까지 갔다 (`stackedAreaExtent`
    //   의 `clean` 과 같은 판정, ADR-352 같은 데이터 비교).
    if (mode === "expand") {
      const over = (v: number, end: number) => Math.abs(v - end) < 1e-6;
      if (over(max, 100)) max = 100;
      if (over(min, -100)) min = -100;
    }
    return { min, max };
  }
  for (const series of grid.series) {
    for (const v of series.values.values()) {
      if (v > max) max = v;
      if (v < min) min = v;
    }
    // ADR-306 Phase 5 — 범위 띠 경계도 축 안에 (띠가 plot 밖으로 나가지 않게).
    for (const band of [
      series.extras?.lower,
      series.extras?.upper,
      ...(series.extras?.outer?.flatMap((own) => [own.lower, own.upper]) ?? []),
    ])
      if (band)
        for (const v of band.values()) {
          if (v > max) max = v;
          if (v < min) min = v;
        }
  }
  return Number.isFinite(min) && Number.isFinite(max)
    ? { min, max }
    : { min: 0, max: 0 };
}

/**
 * ADR-217 — 기준선 값 목록 (domain 확장 입력). 미설정이면 빈 배열 (현행 extent 와 같다). 원형 좌표 (radar ·
 * radial) 는 0 아래가 없어 그 기준선을 그리지 않으므로 범위에도 넣지 않는다 — 넣으면 nice 끝 · 눈금이 바뀐다
 * (Codex 판독 2026-11-30). Canvas (`computePolarScene`) 와 DOM (`valueIncludes`) 이 같이 부른다.
 */
export function referenceValues(
  presentation: Pick<ResolvedChartPresentation, "referenceLines">,
  chartType?: ChartType,
): readonly number[] {
  if (presentation.referenceLines.length === 0) return EMPTY_VALUES;
  // x 세로선 (scatter — 5단계 D5a) 은 x 범위에 들어간다 (`referenceXValues`).
  const values = presentation.referenceLines
    .filter((line) => line.axis !== "x")
    .map((line) => line.value);
  return chartType === "radar" || chartType === "radial"
    ? values.filter((value) => value >= 0)
    : values;
}
const EMPTY_VALUES: readonly number[] = [];

/** scatter 의 x 세로선 값 (5단계 D5a) — 숫자 x 축 범위 확장 입력 (`model.linear`, 두 consumer 공용). */
export function referenceXValues(
  presentation: Pick<ResolvedChartPresentation, "referenceLines">,
): readonly number[] {
  const values = presentation.referenceLines
    .filter((line) => line.axis === "x")
    .map((line) => line.value);
  return values.length === 0 ? EMPTY_VALUES : values;
}

/**
 * scatter 사분면의 세로 기준 px — x 세로선의 첫 값을 숫자 x 축 스케일로 (5단계 D5a). 선 · 축이 없으면 빈 객체
 * (`buildSeriesExtraMarks` 가 x 평균을 쓴다). 두 consumer 가 같이 부른다.
 */
export function referenceXAt(
  presentation: Pick<ResolvedChartPresentation, "referenceLines">,
  scale: ((v: number) => number) | undefined,
): { referenceXAt?: number } {
  const x = firstReferenceValue(presentation, "x");
  return x === undefined || scale === undefined
    ? {}
    : { referenceXAt: scale(x) };
}

/** 값 축 기준선의 첫 값 (scatter 사분면의 y 기준 — x 세로선은 건너뛴다). */
export function firstReferenceValue(
  presentation: Pick<ResolvedChartPresentation, "referenceLines">,
  axis: "x" | "y",
): number | undefined {
  return presentation.referenceLines.find(
    (line) => (line.axis === "x") === (axis === "x"),
  )?.value;
}

/**
 * 지금 문서가 그리는 쌓기 — scene (극좌표) · layout · 실행 데이터가 같이 읽는다. `seriesCount` 는 숨김 전 시리즈 수.
 *
 * - 시리즈가 하나거나 `stackType` 을 읽지 않는 종류 (line · radar · scatter) 는 쌓지 않는다.
 * - radial 은 `dodged` 여도 한 고리에 호를 이어 그리므로 값 범위를 합으로 잡아야 한다 (계열 하나의 최댓값이면 뒤
 *   계열의 호가 사라졌다).
 */
export function chartStackMode(
  props: Pick<ChartProps, "chartType" | "stackType">,
  seriesCount: number,
): StackMode {
  const { chartType, stackType } = props;
  if (seriesCount <= 1) return "none";
  if (chartType === "line" || chartType === "radar" || chartType === "scatter")
    return "none";
  if (chartType === "radial")
    return stackType === "expand" ? "expand" : "stacked";
  // (가운데 맞춤은 막대만 — 면은 이어지는 경계가 0 을 넘나들면 읽을 수 없다.)
  if (stackType === "centered" && chartType !== "bar") return "none";
  return stackType !== "dodged" ? stackType : "none";
}

/** 누적 — 한 범주 안의 시리즈 순서대로 [시작, 끝] 구간을 만든다. */
export function stackBands(
  grid: SeriesGrid,
  categoryIndex: number,
  mode: StackMode = "stacked",
): Array<{ series: SeriesData } & StackRange> {
  const bands: Array<{ series: SeriesData } & StackRange> = [];
  const scale =
    mode === "expand" || mode === "centered"
      ? expandScale(grid, categoryIndex)
      : 1;
  if (mode === "centered") {
    // 가운데 계열 (홀수 개) 은 0 의 양쪽에 반씩 — 앞 계열은 왼쪽, 뒤 계열은 오른쪽 (ADR-352 Phase 7-B). 크기만 본다.
    const sizes = grid.series.map(
      (series) => Math.abs(series.values.get(categoryIndex) ?? 0) * scale,
    );
    const half = (sizes.length - 1) / 2;
    let at = 0;
    sizes.forEach((size, i) => {
      at -= i < half ? size : i === half ? size / 2 : 0;
    });
    grid.series.forEach((series, i) => {
      if (series.values.has(categoryIndex))
        bands.push({ series, from: at, to: at + sizes[i]! });
      at += sizes[i]!;
    });
    return bands;
  }
  let positive = 0;
  let negative = 0;
  for (const series of grid.series) {
    const raw = series.values.get(categoryIndex);
    if (raw === undefined) continue;
    const v = raw * scale;
    if (v >= 0) {
      bands.push({ series, from: positive, to: positive + v });
      positive += v;
    } else {
      bands.push({ series, from: negative + v, to: negative });
      negative += v;
    }
  }
  return bands;
}

/** 누적 면 윤곽의 한 점 — `pos` 는 범주 축 위 자리 (범주 i = i, 두 범주 사이 = 소수). */
export interface StackNode {
  pos: number;
  range: StackRange;
  /** 범주 위의 점이면 그 범주, 두 범주 사이에 끼운 점 (0 을 지나는 자리) 이면 null */
  categoryIndex: number | null;
}

/**
 * 누적 면의 시리즈별 윤곽 — 끊긴 자리마다 나뉜 run 의 목록.
 *
 * 한 시리즈의 부호가 두 범주 사이에서 바뀌면 그 시리즈가 쌓이는 더미 (양수 · 음수) 가 바뀐다. 범주 점만
 * 이으면 그 구간에서 다른 시리즈의 띠와 겹친다. 그래서 두 범주 사이를 **어느 시리즈든 0 을 지나는 자리**
 * 에서 나누고 (그 자리에 점을 끼운다 — 모든 시리즈의 값을 같은 비율로 보간), 나눈 구간마다 그 구간의
 * 부호로 쌓는다. 구간 안에서는 모든 시리즈의 부호가 그대로라 누적 경계가 값의 선형 결합이고, 양 끝에서
 * 순서가 맞으면 사이에서도 맞는다 (직선 보간 기준 — 겹침 0).
 *
 * 값이 0 인 범주는 이웃 구간의 부호로 쌓는다 (0 → 음수 구간이면 음수 더미 위). 그 범주의 왼쪽 · 오른쪽
 * 구간 부호가 다르면 그 점에서 run 을 끊는다 (두께 0 이라 면은 이어져 보인다). 값이 없는 범주는 지금처럼
 * 끊긴다. 시리즈가 범주에 값이 있어도 이웃에 없으면 그 범주 점 하나짜리 run 이다.
 */
export function stackedAreaRuns(
  grid: SeriesGrid,
  mode: StackMode,
  /**
   * 곡선 (monotone) 표본 — 있으면 두 범주 사이의 값을 직선이 아니라 각 시리즈 값의 monotone 곡선으로 읽고
   * (`along` = 범주의 범주 축 좌표 — 접선 계산), 구간마다 `samples(ci)` 개로 나눠 쌓는다. 경계선마다 곡선을
   * 따로 그리면 범주 점에서 순서가 맞아도 점 사이에서 엇갈리므로, 촘촘한 표본을 꺾은선으로 잇는다.
   */
  curve?: {
    along: (categoryIndex: number) => number;
    samples: (categoryIndex: number) => number;
  },
): StackNode[][][] {
  const n = grid.categories.length;
  const count = grid.series.length;
  const runs: StackNode[][][] = grid.series.map(() => []);
  const covered = grid.series.map(() => new Set<number>());
  const valueAt = (si: number, ci: number) => grid.series[si].values.get(ci);
  const sign = (v: number) => (v < 0 ? -1 : 1);
  // monotone — 시리즈마다 값이 이어진 범주 묶음의 접선 (그리기의 `monotoneTangents` 와 같은 식).
  const tangents: Map<number, number>[] = grid.series.map(() => new Map());
  if (curve)
    for (let si = 0; si < count; si++) {
      let start = 0;
      while (start < n) {
        if (valueAt(si, start) === undefined) {
          start++;
          continue;
        }
        let end = start;
        while (end + 1 < n && valueAt(si, end + 1) !== undefined) end++;
        const idx = Array.from(
          { length: end - start + 1 },
          (_, k) => start + k,
        );
        const t = monotoneTangents(
          idx.map(curve.along),
          idx.map((ci) => valueAt(si, ci)!),
        );
        idx.forEach((ci, k) => tangents[si].set(ci, t[k]));
        start = end + 1;
      }
    }
  /** 두 범주 사이 t 자리의 값 (양 끝 값이 있을 때) — 직선 또는 monotone 곡선 (Hermite). */
  const between = (si: number, ci: number, a: number, b: number, t: number) => {
    if (!curve) return a + (b - a) * t;
    const h = curve.along(ci + 1) - curve.along(ci);
    const m0 = tangents[si].get(ci) ?? 0;
    const m1 = tangents[si].get(ci + 1) ?? 0;
    const t2 = t * t,
      t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * a +
      (t3 - 2 * t2 + t) * h * m0 +
      (-2 * t3 + 3 * t2) * b +
      (t3 - t2) * h * m1
    );
  };

  /** 한 점의 누적 — 시리즈 순서대로 양수 · 음수 더미에 쌓는다 (`stackBands` 와 같은 규칙). */
  const stackAt = (
    entries: readonly { si: number; v: number; s: number }[],
  ): Map<number, StackRange> => {
    // 값의 부호가 구간 부호와 어긋나면 0 으로 둔다 — 0 지점 (곡선 근사) 의 잔여 · 표본 사이에서 놓친 0
    //   지점이 띠를 뒤집지 않게 (expand 는 그 점에서 합이 작아 잔여가 크게 불어난다).
    const clamped = entries.map((e) => ({
      ...e,
      v: e.s > 0 ? Math.max(0, e.v) : Math.min(0, e.v),
    }));
    let total = 0;
    for (const e of clamped) total += Math.abs(e.v);
    const scale = mode === "expand" ? (total === 0 ? 0 : 100 / total) : 1;
    const out = new Map<number, StackRange>();
    let positive = 0;
    let negative = 0;
    for (const e of clamped) {
      const v = e.v * scale;
      if (e.s > 0) {
        out.set(e.si, { from: positive, to: positive + v });
        positive += v;
      } else {
        out.set(e.si, { from: negative + v, to: negative });
        negative += v;
      }
    }
    return out;
  };
  const same = (a: StackNode, b: StackNode) =>
    Math.abs(a.pos - b.pos) < 1e-9 &&
    Math.abs(a.range.from - b.range.from) < 1e-9 &&
    Math.abs(a.range.to - b.range.to) < 1e-9;
  const append = (si: number, from: StackNode, to: StackNode) => {
    const list = runs[si];
    const last = list[list.length - 1];
    const tail = last?.[last.length - 1];
    if (tail && same(tail, from)) last.push(to);
    else list.push([from, to]);
  };

  for (let ci = 0; ci + 1 < n; ci++) {
    // 표본 자리 (직선은 양 끝뿐) + 그 사이에서 0 을 지나는 자리 (양 끝 값이 있고 부호가 바뀌는 시리즈).
    const parts = curve ? Math.max(1, Math.round(curve.samples(ci))) : 1;
    const base = Array.from({ length: parts + 1 }, (_, i) => i / parts);
    // 자리 → 그 자리를 0 지점으로 가진 시리즈 (표본 자리는 빈 집합).
    const cuts = new Map<number, Set<number>>(
      base.map((t) => [t, new Set<number>()]),
    );
    /**
     * 0 지점 하나를 넣는다 — 거의 같은 자리 (1e-9 안) 의 **다른 0 지점** 이 있으면 그 자리에 합친다 (비례하는 두
     * 시리즈가 같은 자리에서 0 을 지날 때 각자 찾은 자리가 부동소수만큼 어긋난다 — 폭 0 구간을 만들지 않는다).
     * 표본 · 범주 자리와는 합치지 않는다 — 합치면 그 자리의 실제 값을 0 으로 지우거나 (범주) 0 지점이 사라져
     * 구간 부호가 끝 범주까지 이어진다. 범주 끝과 같은 자리로 반올림된 0 지점은 넣지 않는다 (범주 점은 실제 부호).
     */
    const addRoot = (t: number, si: number) => {
      if (!(t > 0 && t < 1)) return;
      // 다른 0 지점 → 구간 안쪽 표본 자리 순으로 가까운 (1e-9 안) 자리에 합친다. 표본 자리에 따로 두면 폭이 0 에
      //   가까운 구간이 생겨 그 안의 값이 부동소수 잡음이 된다. 범주 끝 (0 · 1) 과는 합치지 않는다 (범주 점은
      //   실제 값 · 부호).
      for (const [at, roots] of cuts)
        if (roots.size > 0 && Math.abs(at - t) <= 1e-9) {
          roots.add(si);
          return;
        }
      for (const [at, roots] of cuts)
        if (at > 0 && at < 1 && Math.abs(at - t) <= 1e-9) {
          roots.add(si);
          return;
        }
      cuts.set(t, new Set([si]));
    };
    for (let si = 0; si < count; si++) {
      const a = valueAt(si, ci);
      const b = valueAt(si, ci + 1);
      if (a === undefined || b === undefined) continue;
      for (let i = 0; i + 1 < base.length; i++) {
        const va = between(si, ci, a, b, base[i]);
        const vb = between(si, ci, a, b, base[i + 1]);
        if (!((va > 0 && vb < 0) || (va < 0 && vb > 0))) continue;
        // 0 지점 — 직선은 정확한 비율, 곡선은 이분법으로 좁힌다 (직선 근사는 곡선에서 잔여를 남긴다).
        let lo = base[i];
        let hi = base[i + 1];
        if (!curve) addRoot(lo + ((hi - lo) * va) / (va - vb), si);
        else {
          for (let step = 0; step < 40; step++) {
            const m = (lo + hi) / 2;
            const vm = between(si, ci, a, b, m);
            if (vm === 0) {
              lo = hi = m;
              break;
            }
            if (vm > 0 === va > 0) lo = m;
            else hi = m;
          }
          addRoot((lo + hi) / 2, si);
        }
      }
    }
    const ts = [...cuts.keys()].sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) {
      const t0 = ts[k];
      const t1 = ts[k + 1];
      const mid = (t0 + t1) / 2;
      // 각 점에서 쌓이는 시리즈 · 값 — 끝점은 그 범주에 값이 있는 시리즈, 사이 점은 양 끝 모두 있는 시리즈.
      const entriesAt = (t: number) => {
        const entries: { si: number; v: number; s: number }[] = [];
        for (let si = 0; si < count; si++) {
          const a = valueAt(si, ci);
          const b = valueAt(si, ci + 1);
          const both = a !== undefined && b !== undefined;
          let v: number;
          if (t === 0) {
            if (a === undefined) continue;
            v = a;
          } else if (t === 1) {
            if (b === undefined) continue;
            v = b;
          } else {
            if (!both) continue;
            // 이 자리를 0 지점으로 가진 시리즈는 정확히 0 — 곡선 근사 · 합친 자리의 잔여를 남기지 않는다 (남으면
            //   expand 가 그 잔여를 100 % 로 키운다). 다른 시리즈는 크기와 상관없이 실제 값 그대로.
            v = cuts.get(t)?.has(si) ? 0 : between(si, ci, a, b, t);
          }
          // 부호 — 범주 점은 그 범주의 실제 부호 (값 0 이면 이 구간의 부호), 사이 점은 이 구간 안의 부호 (가운데
          //   값). 한쪽 끝만 있으면 그 값 — 0 은 양수.
          const s =
            (t === 0 || t === 1) && v !== 0
              ? sign(v)
              : both
                ? sign(between(si, ci, a, b, mid))
                : sign(v);
          entries.push({ si, v, s });
        }
        return entries;
      };
      // expand 에서 합이 0 인 점 (모든 시리즈가 그 자리에서 0 — 함께 0 을 지나는 사이 점이나, 값이 모두 0 인 범주)
      //   은 비율이 정의되지 않는다. 0 으로 접으면 (d3) 앞 · 뒤에서 일정하던 비율이 그 한 점에서만 0 으로 꺾여
      //   경계가 튄다 (판독 2026-11-29: 8.33 % → 0 %). 극한 비율을 쓴다 — 왼쪽 · 오른쪽 구간의 극한이 다르면 그
      //   점에서 run 이 끊긴다.
      //   - 값이 모두 0 인 범주: 이 구간의 이웃 범주 비율 (직선의 극한 — 0 에서 이웃 값으로 가는 기울기의 비).
      //     곡선 (monotone) 의 극한은 범주 비율과 무관한 값 (−100 % 까지) 이 되어 축 밖으로 나간다 (판독
      //     2026-11-29: 181px).
      //   - 사이 점: 그 구간 안쪽으로 조금 들어간 자리의 비율.
      const stackNode = (t: number, inward: number) => {
        const entries = entriesAt(t);
        if (
          mode !== "expand" ||
          entries.length === 0 ||
          !entries.every((e) => e.v === 0)
        )
          return stackAt(entries);
        if (t === 0 || t === 1) {
          const other = t === 0 ? ci + 1 : ci;
          return stackAt(
            entries.map((e) => {
              const v = valueAt(e.si, other);
              return v === undefined || v === 0
                ? e
                : { si: e.si, v, s: sign(v) };
            }),
          );
        }
        return stackAt(entriesAt(t + inward * Math.min((t1 - t0) / 2, 1e-4)));
      };
      const start = stackNode(t0, 1);
      const end = stackNode(t1, -1);
      for (let si = 0; si < count; si++) {
        if (valueAt(si, ci) === undefined || valueAt(si, ci + 1) === undefined)
          continue;
        const r0 = start.get(si);
        const r1 = end.get(si);
        if (!r0 || !r1) continue;
        append(
          si,
          { pos: ci + t0, range: r0, categoryIndex: t0 === 0 ? ci : null },
          { pos: ci + t1, range: r1, categoryIndex: t1 === 1 ? ci + 1 : null },
        );
        covered[si].add(ci).add(ci + 1);
      }
    }
  }
  // 이웃 없이 혼자인 범주 점 — 점 하나짜리 run (지금과 같다).
  const single = stackRangesBySeries(grid, mode);
  for (let si = 0; si < count; si++)
    for (let ci = 0; ci < n; ci++) {
      const range = single[si].get(ci);
      if (range && !covered[si].has(ci))
        runs[si].push([{ pos: ci, range, categoryIndex: ci }]);
    }
  for (const list of runs) list.sort((a, b) => a[0].pos - b[0].pos);
  return runs;
}

/**
 * monotone 누적 면을 촘촘히 쌓는 곡선 표본 (`stackedAreaRuns` 의 `curve`) — 그리기 (`resolveAreaStack`) 와 축
 * 범위 (`stackedAreaExtent`) 가 같이 쓴다. 표본 수는 범주 수로만 정하고 (픽셀 폭으로 정하면 축이 그리지 않는
 * 표본을 쟀다), 보간 자리는 범주 순번 또는 시간 (epoch) 이다 — 화면 좌표는 반올림돼 (`positionBand`) 그 자리로
 * 곡선을 구하면 축 범위와 값이 갈렸다 (판독 2026-11-29: `valueMax: 100` 이 120 으로). 화면 좌표와는 1 차
 * 변환이라 monotone 곡선의 모양이 같다. 범주가 많으면 표본을 줄인다 (범주 1,600 개 넘게 = 1).
 */
export function stackedAreaDense(grid: SeriesGrid): {
  along: (categoryIndex: number) => number;
  samples: (categoryIndex: number) => number;
} {
  const samples = Math.max(
    1,
    Math.min(16, Math.floor(1600 / Math.max(1, grid.categories.length))),
  );
  return {
    along: (ci) => grid.positions?.[ci] ?? ci,
    samples: () => samples,
  };
}

/**
 * 누적 윤곽 (`stackedAreaRuns`) 이 범주 점만 이은 것과 다른가 — 범주 사이에 끼운 점, 끊김, 범주 점의 다른 누적
 * 자리 (값 0 인 범주를 이웃 부호 · 비율로 쌓음) 중 하나라도 있으면 다르다. 면 mark · 축 범위가 같이 쓴다.
 */
export function stackedRunsDiffer(
  runs: readonly (readonly StackNode[])[],
  categoryRanges: ReadonlyMap<number, StackRange>,
): boolean {
  // 범주 점만 이은 run — 이어진 범주 번호끼리.
  const plain: number[][] = [];
  for (const ci of [...categoryRanges.keys()].sort((a, b) => a - b)) {
    const last = plain[plain.length - 1];
    if (last && ci === last[last.length - 1] + 1) last.push(ci);
    else plain.push([ci]);
  }
  if (runs.length !== plain.length) return true;
  return runs.some(
    (run, r) =>
      run.length !== plain[r].length ||
      run.some((node, i) => {
        if (node.categoryIndex !== plain[r][i]) return true;
        const range = categoryRanges.get(plain[r][i])!;
        return (
          Math.abs(node.range.from - range.from) > 1e-9 ||
          Math.abs(node.range.to - range.to) > 1e-9
        );
      }),
  );
}

/**
 * 누적 면이 실제로 그리는 값의 범위 — 축 범위에 넣는다. monotone 의 촘촘한 표본은 시리즈마다 곡선을 구해 쌓아
 * 범주 점 누적보다 조금 넘을 수 있고, expand 의 사이 점 비율도 범주 비율 밖일 수 있다 (판독 2026-11-29: 축 밖
 * 1 ~ 13 px). 그리기와 같은 윤곽을 잰다 — linear 는 직선 윤곽, monotone 은 같은 곡선 표본 (`stackedAreaDense`).
 */
export function stackedAreaExtent(
  grid: SeriesGrid,
  mode: StackMode,
  curve: "linear" | "monotone" | "step",
): number[] {
  if (mode === "none" || curve === "step") return [];
  // 그리기와 같은 결정 (`resolveAreaStack`) — 윤곽이 범주 점과 같으면 범주 누적만 그린다 (축은 이미 담는다).
  //   monotone 의 촘촘한 표본은 윤곽이 다를 때만 그리므로 그때만 잰다 (안 그리는 표본의 합이 `valueMax` 를
  //   무효화했다 — 판독 2026-11-29: 축 120).
  const linear = stackedAreaRuns(grid, mode);
  const plain = stackRangesBySeries(grid, mode);
  if (!grid.series.some((_, si) => stackedRunsDiffer(linear[si], plain[si])))
    return [];
  // monotone 은 그리기와 같은 곡선 표본 — 그때 직선 윤곽은 그리지 않는다.
  const runs =
    curve === "monotone"
      ? stackedAreaRuns(grid, mode, stackedAreaDense(grid))
      : linear;
  let min = Infinity;
  let max = -Infinity;
  for (const list of runs)
    for (const run of list)
      for (const node of run) {
        min = Math.min(min, node.range.from, node.range.to);
        max = Math.max(max, node.range.from, node.range.to);
      }
  if (!Number.isFinite(min)) return [];
  // 부동소수 끝자리를 지운다 — 100.0000000001 % 같은 값이 눈금을 한 칸 늘리지 않게. expand 는 ±100 을 넘지 않는다.
  const clean = (v: number) => {
    const r = Number(v.toPrecision(12));
    return mode === "expand" ? Math.min(100, Math.max(-100, r)) : r;
  };
  return [clean(min), clean(max)];
}

/**
 * 누적 면 윤곽 (`stackedAreaRuns`) 에서 범주 점의 누적 구간 — 점 · 값 글자 · 끝 이름표 · DOM 의 범주 행이
 * 면과 같은 자리에 놓이게 한다 (값 0 인 범주는 이웃 부호로 쌓여 `stackRangesBySeries` 와 다를 수 있다).
 * 한 범주가 두 run 에 걸치면 (그 점에서 끊김) 앞 run 의 자리.
 */
export function stackedAreaCategoryRanges(
  runs: readonly (readonly (readonly StackNode[])[])[],
): Array<Map<number, StackRange>> {
  return runs.map((list) => {
    const out = new Map<number, StackRange>();
    for (const run of list)
      for (const node of run)
        if (node.categoryIndex !== null && !out.has(node.categoryIndex))
          out.set(node.categoryIndex, node.range);
    return out;
  });
}

/**
 * 시리즈 위치 → (범주 인덱스 → 누적 구간).
 *
 * area 누적이 쓴다: bar 는 범주 하나를 한 번에 그리면 되지만 area 는 **한 시리즈의
 * 띠를 범주 축을 따라 이어야** 해서 시리즈 기준으로 뒤집은 색인이 필요하다.
 */
export function stackRangesBySeries(
  grid: SeriesGrid,
  mode: StackMode,
): Array<Map<number, StackRange>> {
  const bySeries = grid.series.map(() => new Map<number, StackRange>());
  const indexOf = new Map<SeriesData, number>();
  grid.series.forEach((series, i) => indexOf.set(series, i));
  for (let ci = 0; ci < grid.categories.length; ci++) {
    for (const band of stackBands(grid, ci, mode)) {
      const si = indexOf.get(band.series);
      if (si === undefined) continue;
      bySeries[si].set(ci, { from: band.from, to: band.to });
    }
  }
  return bySeries;
}

/**
 * ADR-306 Phase 5 — 범주를 값 합으로 정렬 (bar · pie 의 `sort`, breakdown §2.1). 합은 시리즈 값의 합
 * (pie 는 크기 — 절대값). 같은 합은 원래 순서. 시리즈 값 · 보조 값의 인덱스도 같이 옮긴다.
 */
export function sortCategories(
  grid: SeriesGrid,
  sort: "ascending" | "descending",
  magnitude: boolean,
): SeriesGrid {
  const n = grid.categories.length;
  const totals = new Array<number>(n).fill(0);
  for (const series of grid.series)
    for (const [ci, v] of series.values)
      totals[ci] += magnitude ? Math.abs(v) : v;
  const order = [...Array(n).keys()].sort((a, b) =>
    sort === "descending"
      ? totals[b] - totals[a] || a - b
      : totals[a] - totals[b] || a - b,
  );
  if (order.every((ci, i) => ci === i)) return grid;
  const at = new Map(order.map((ci, i) => [ci, i]));
  return {
    ...grid,
    categories: order.map((ci) => grid.categories[ci]),
    ...(grid.rowsAt
      ? { rowsAt: order.map((ci) => grid.rowsAt![ci] ?? []) }
      : {}),
    series: grid.series.map((sd) => {
      const values = new Map<number, number>();
      for (const [ci, v] of sd.values) values.set(at.get(ci)!, v);
      const extras = remapExtras(sd.extras, (ci) => at.get(ci));
      return { ...sd, values, ...(extras ? { extras } : {}) };
    }),
  };
}
