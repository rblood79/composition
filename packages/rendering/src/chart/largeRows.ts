/**
 * ADR-352 Phase 4 (G4c) — 대량 정적 파일의 그리기와 조회. 원행은 인덱스 하나로 한 번 읽고, 그리기는 화면 폭에 맞춰 줄인 행만
 * 기존 scene 에 주며, 가리킴 · 방향키 · 실행은 줄이기 전의 원행에서 찾는다. Canvas 와 DOM 이 같은 함수를 쓴다.
 *
 * 선은 시간 축, 산점도는 숫자 · 시간 축이다. 통계 (범례 값 · 추세선 …) 는 줄인 행에서 내면 틀리므로 그리지 않는다
 * (`largeChartProps`).
 */
import { computeChartScene } from "./computeChartScene";
import { chartLook } from "./families/registry";
import type { ChartPlaceOf } from "./layerModel";
import { primarySeries } from "./marks/seriesDecor";
import type { ChartRange, ChartRangeAxis } from "./range";
import { chartCellKeys, chartSelecting } from "./selection";
import {
  chartTimeParser,
  readField,
  readSeriesKey,
  rowCategoryLabel,
  seriesLabel,
} from "./series";
import { fieldKey } from "./fieldRef";
import { resolveChartRoleDefaults } from "./roles";
import { r2, toFiniteNumber } from "./scales";
import type {
  ChartActivePoint,
  ChartMetrics,
  ChartPaintRole,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartSize,
  ChartTarget,
} from "./types";

/** 파일을 받는 종류. */
export const CHART_FILE_TYPES: ReadonlySet<string> = new Set([
  "line",
  "scatter",
]);

/** 산점도가 한 번에 그리는 점의 목표 수 — 일반 경로의 점 예산과 같다. */
const SCATTER_DRAWN = 5000;

export interface ChartLargeIndex {
  kind: "line" | "scatter";
  rows: readonly ChartRow[];
  /** 읽지 못해 뺀 행 (시각 · x 또는 값이 없다). */
  skipped: number;
  /** 계열 이름 (격자의 `SeriesData.key`) — 나온 순서. */
  names: readonly string[];
  /** 가로 자리의 값 (선 = 서로 다른 시각, 산점도 = 점) — 오름차순. */
  at: Float64Array;
  /** 선: `values[계열][칸]`, 산점도: 점마다 값 하나 (`values[0]`). 결측은 NaN. */
  values: readonly Float64Array[];
  /** 칸 `i` 의 행 = `order[start[i]] … order[start[i + 1] - 1]`. */
  order: Int32Array;
  start: Int32Array;
  /**
   * 묶음 형태의 선: 그 계열의 행이 있는데 값이 비었다 (1). 행이 아예 없는 칸은 결측이 아니다 — 계열마다 표본 시각이 다르다.
   * 값 열 형태는 없다 (모든 칸에 행이 있다).
   */
  blank?: readonly Uint8Array[];
  /** 산점도: 점의 계열 자리. */
  seriesOf?: Int32Array;
  scale: "time" | "linear";
}

export type ChartLargeRefusal = "type" | "axis" | "value" | "empty";

/** 줄인 행으로는 뜻이 틀리거나 읽을 수 없는 설정을 뺀다 — 틀린 통계를 그리느니 그리지 않는다. */
export function largeChartProps(props: ChartProps): ChartProps {
  const {
    layers: _layers,
    fit: _fit,
    legendValues: _legendValues,
    legendBar: _legendBar,
    sizeField: _sizeField,
    labelField: _labelField,
    lowerFields: _lower,
    upperFields: _upper,
    jitter: _jitter,
    hoverStyle: _hoverStyle,
    axisBadge: _axisBadge,
    budgetOverflow: _overflow,
    brush: _brush,
    syncRange: _syncRange,
    sort: _sort,
    // (원행을 가리키는 자리가 그림 영역 하나다 — `chartFacetProps` 와 같은 답.)
    facetField: _facetField,
    facetColumns: _facetColumns,
    // (띠를 계산할 값이 줄인 행에 없다.)
    errorField: _errorField,
    bandSource: _bandSource,
    annotations,
    ...rest
  } = props;
  return {
    ...rest,
    showValueLabels: false,
    ...(annotations
      ? { annotations: annotations.filter((a) => a.type !== "trend") }
      : {}),
  };
}

/** 원행 → 인덱스. 한 번만 만든다 (크기 · 구간과 무관하다). */
export function buildChartLargeIndex(
  given: ChartProps,
  rows: readonly ChartRow[],
): ChartLargeIndex | ChartLargeRefusal {
  if (!CHART_FILE_TYPES.has(given.chartType)) return "type";
  if (rows.length === 0) return "empty";
  const props = resolveChartRoleDefaults(given, rows);
  const kind = props.chartType as "line" | "scatter";
  const time = props.dimensionScale === "time";
  if (kind === "line" && !time) return "axis";
  const parse = chartTimeParser(props);
  const position = time
    ? (row: ChartRow) => parse(readField(row, props.dimension))
    : (row: ChartRow) => toFiniteNumber(readField(row, props.dimension));
  const columns =
    props.dataMode === "columns"
      ? (props.valueFields ?? []).map((f) => fieldKey(f) ?? f)
      : null;
  const names: string[] = columns ? [...columns] : [];
  const nameAt = new Map(names.map((name, i) => [name, i]));
  const seriesAt = (row: ChartRow): number => {
    const name = readSeriesKey(row, props);
    let i = nameAt.get(name);
    if (i === undefined) {
      i = names.length;
      nameAt.set(name, i);
      names.push(name);
    }
    return i;
  };
  const metric = fieldKey(props.metric) ?? "";

  // 점 (행 × 값) — 행 번호 · 자리 · 값 · 계열.
  const width = columns ? Math.max(1, columns.length) : 1;
  const size = rows.length * (kind === "scatter" ? width : 1);
  const pos = new Float64Array(size);
  const rowOf = new Int32Array(size);
  const raw = kind === "scatter" ? new Float64Array(size) : null;
  const own = new Int32Array(size);
  let n = 0;
  let skipped = 0;
  rows.forEach((row, r) => {
    const t = position(row);
    if (t === null || !Number.isFinite(t)) {
      skipped += 1;
      return;
    }
    if (kind === "line") {
      pos[n] = t;
      rowOf[n] = r;
      own[n] = columns ? 0 : seriesAt(row);
      n += 1;
      return;
    }
    let any = false;
    for (let c = 0; c < width; c++) {
      const v = toFiniteNumber(row[columns ? columns[c]! : metric]);
      if (v === null) continue;
      any = true;
      pos[n] = t;
      rowOf[n] = r;
      raw![n] = v;
      own[n] = columns ? c : seriesAt(row);
      n += 1;
    }
    if (!any) skipped += 1;
  });
  if (n === 0) return "axis";
  // 시각순, 같은 시각은 계열 · 행 순서.
  let sorted = true;
  for (let i = 1; i < n && sorted; i++) sorted = pos[i]! >= pos[i - 1]!;
  const by = Int32Array.from({ length: n }, (_, i) => i);
  if (!sorted || kind === "scatter")
    by.sort((a, b) => pos[a]! - pos[b]! || own[a]! - own[b]! || a - b);

  if (kind === "scatter") {
    const pick = <T extends Float64Array | Int32Array>(from: T): T =>
      from.slice(0, n).map((_, i) => from[by[i]!]!) as T;
    return {
      kind,
      rows,
      skipped,
      names,
      at: pick(pos),
      values: [pick(raw!)],
      order: pick(rowOf),
      start: Int32Array.from({ length: n + 1 }, (_, i) => i),
      seriesOf: pick(own),
      scale: time ? "time" : "linear",
    };
  }
  const starts: number[] = [];
  for (let i = 0; i < n; i++)
    if (i === 0 || pos[by[i]!]! !== pos[by[i - 1]!]!) starts.push(i);
  const slots = starts.length;
  const at = Float64Array.from(starts, (i) => pos[by[i]!]!);
  const order = Int32Array.from({ length: n }, (_, i) => rowOf[by[i]!]!);
  const start = Int32Array.from([...starts, n]);
  const values = names.map(() => new Float64Array(slots).fill(NaN));
  const blank = columns ? undefined : names.map(() => new Uint8Array(slots));
  let any = false;
  for (let s = 0; s < slots; s++)
    for (let i = start[s]!; i < start[s + 1]!; i++) {
      const row = rows[order[i]!]!;
      const put = (k: number, v: number | null) => {
        if (v === null) {
          if (blank) blank[k]![s] = 1;
          return;
        }
        any = true;
        // (같은 시각 · 계열의 행 여럿은 일반 경로처럼 더한다.)
        const held = values[k]![s]!;
        values[k]![s] = Number.isNaN(held) ? v : held + v;
      };
      if (columns)
        columns.forEach((column, k) => put(k, toFiniteNumber(row[column])));
      else put(own[by[i]!]!, toFiniteNumber(row[metric]));
    }
  if (!any) return "value";
  return {
    kind,
    rows,
    skipped,
    names,
    at,
    values,
    order,
    start,
    ...(blank ? { blank } : {}),
    scale: "time",
  };
}

/** `at` 에서 `value` 이상인 첫 자리. */
function lowerBound(at: Float64Array, value: number): number {
  let lo = 0;
  let hi = at.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (at[mid]! < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** 구간이 덮는 칸 `[from, to)`. */
export function largeWindow(
  index: ChartLargeIndex,
  range: ChartRange | null | undefined,
): [number, number] {
  if (!range || range.scale === "category" || range.scale !== index.scale)
    return [0, index.at.length];
  const from = lowerBound(index.at, range.from);
  let to = lowerBound(index.at, range.to);
  while (to < index.at.length && index.at[to]! <= range.to) to += 1;
  return [from, to];
}

/**
 * 선 — 화면 열마다 계열의 최소 · 최대, 결측의 시작, 결측 뒤 첫 값. 구간의 양 끝 두 칸은 늘 둔다 (시작 · 끝 · 마지막 증감).
 * 급등 하나가 열 안에 있어도 남는다.
 */
function reducedSlots(
  index: ChartLargeIndex,
  [from, to]: [number, number],
  width: number,
): number[] {
  const n = to - from;
  const bins = Math.max(1, Math.floor(width));
  if (n <= bins * 2) return Array.from({ length: n }, (_, i) => from + i);
  const keep = new Set<number>([from, from + 1, to - 2, to - 1]);
  const t0 = index.at[from]!;
  const span = index.at[to - 1]! - t0 || 1;
  index.values.forEach((own, k) => {
    const blank = index.blank?.[k];
    let bin = -1;
    let lo = -1;
    let hi = -1;
    let missing = false;
    const flush = () => {
      if (lo >= 0) keep.add(lo).add(hi);
    };
    for (let i = from; i < to; i++) {
      const next = Math.min(
        bins - 1,
        Math.floor(((index.at[i]! - t0) / span) * bins),
      );
      if (next !== bin) {
        flush();
        bin = next;
        lo = hi = -1;
      }
      const v = own[i]!;
      if (Number.isNaN(v)) {
        if (blank && !blank[i]) continue;
        if (!missing) keep.add(i);
        missing = true;
        continue;
      }
      if (missing) keep.add(i);
      missing = false;
      if (lo < 0 || v < own[lo]!) lo = i;
      if (hi < 0 || v > own[hi]!) hi = i;
    }
    flush();
  });
  return [...keep].sort((a, b) => a - b);
}

/** 산점도 — 화면 칸 · 계열마다 점 하나 (먼저 나온 행). 네 끝 (최소 · 최대 x · y) 은 늘 둔다. */
function reducedPoints(
  index: ChartLargeIndex,
  [from, to]: [number, number],
  size: ChartSize,
  hidden: ReadonlySet<number>,
): number[] {
  const ys = index.values[0]!;
  const own = index.seriesOf!;
  const at = Array.from({ length: to - from }, (_, i) => from + i).filter(
    (i) => !hidden.has(own[i]!),
  );
  if (at.length <= SCATTER_DRAWN) return at;
  let low = at[0]!;
  let high = at[0]!;
  for (const i of at) {
    if (ys[i]! < ys[low]!) low = i;
    if (ys[i]! > ys[high]!) high = i;
  }
  const x0 = index.at[at[0]!]!;
  const dx = index.at[at[at.length - 1]!]! - x0 || 1;
  const y0 = ys[low]!;
  const dy = ys[high]! - y0 || 1;
  let cell = 2;
  for (;;) {
    const cols = Math.max(1, Math.ceil(size.width / cell));
    const lines = Math.max(1, Math.ceil(size.height / cell));
    const seen = new Map<number, number>();
    for (const i of at) {
      const cx = Math.min(
        cols - 1,
        Math.floor(((index.at[i]! - x0) / dx) * cols),
      );
      const cy = Math.min(lines - 1, Math.floor(((ys[i]! - y0) / dy) * lines));
      const key = (cy * cols + cx) * index.names.length + own[i]!;
      const held = seen.get(key);
      if (held === undefined || index.order[i]! < index.order[held]!)
        seen.set(key, i);
    }
    if (seen.size <= SCATTER_DRAWN)
      return [
        ...new Set([...seen.values(), at[0]!, at[at.length - 1]!, low, high]),
      ].sort((a, b) => a - b);
    cell *= 1.4;
  }
}

export interface ChartLargeView {
  range?: ChartRange | null;
  hiddenSeries?: readonly string[];
  /** DOM — 원행을 자리로 옮길 식을 scene 에 싣는다. */
  place?: boolean;
}

const placeOf: ChartPlaceOf = ({ props, grid, along, ...at }) => {
  if (!along) return undefined;
  const own = [...primarySeries(props, grid)][0];
  // (선은 쌓지 않는다.)
  const trend = chartLook()?.chartTrendPaint(props, grid, own, "none");
  return {
    ...at,
    along,
    series: grid.series.map((series, si) => ({
      key: series.key,
      label: seriesLabel(series),
      series: series.seriesIndex,
      ...(trend && si === own ? { paint: trend } : {}),
    })),
  };
};

/** 줄인 행의 scene. 행 상한 · 점 예산은 이미 지났으므로 풀어 준다. */
export function computeLargeChartScene(
  given: ChartProps,
  index: ChartLargeIndex,
  size: ChartSize,
  metrics: ChartMetrics,
  view: ChartLargeView = {},
): ChartScene & { drawn: number } {
  const window = largeWindow(index, view.range);
  const props = largeChartProps(given);
  const picked =
    index.kind === "line"
      ? reducedSlots(index, window, size.width / 2)
      : reducedPoints(index, window, size, new Set());
  const at = new Set<number>();
  for (const i of picked)
    for (let k = index.start[i]!; k < index.start[i + 1]!; k++)
      at.add(index.order[k]!);
  const rows = [...at].map((r) => index.rows[r]!);
  const scene = computeChartScene(
    // (대상은 원행에서 만든다 — `chartLargeField`. 여기서는 그림만.)
    {
      ...props,
      showTooltip: false,
      selectionMode: "none",
      syncId: undefined,
      interactive: false,
      budgetOverflow: "extrema",
    },
    rows,
    size,
    {
      ...metrics,
      rowCap: Infinity,
      pointBudget: Infinity,
      minPointGap: 1e-6,
      // (점이 촘촘하면 고리끼리 뭉쳐 점이 보이지 않는다 — 파일의 산점도는 점만.)
      ...(index.kind === "scatter" ? { pointRing: 0 } : {}),
    },
    {
      ...(view.hiddenSeries ? { hiddenSeries: view.hiddenSeries } : {}),
      ...(view.place ? { place: placeOf } : {}),
    },
  );
  return { ...scene, drawn: picked.length };
}

/** 구간 도구가 읽는 축 — 원행을 다시 읽지 않고 인덱스에서. */
export function chartLargeAxis(index: ChartLargeIndex): ChartRangeAxis {
  const values = new Array<number | null>(index.rows.length).fill(null);
  const slots: number[] = [];
  const slotRows: number[] = [];
  for (let i = 0; i < index.at.length; i++) {
    const t = index.at[i]!;
    for (let k = index.start[i]!; k < index.start[i + 1]!; k++)
      values[index.order[k]!] = t;
    if (slots.length === 0 || slots[slots.length - 1] !== t) {
      slots.push(t);
      slotRows.push(index.order[index.start[i]!]!);
    }
  }
  return {
    scale: index.scale,
    values,
    keys: new Array<null>(index.rows.length).fill(null),
    ordered: true,
    slots,
    slotRows,
  };
}

/** 그린 구간 안의 원행을 가리키는 자리 — 항목은 필요할 때 하나씩 만든다. */
export interface ChartLargeField {
  count: number;
  /** 그림 좌표에서 가장 가까운 항목 — 없으면 -1. */
  near: (x: number, y: number) => number;
  target: (item: number) => ChartTarget;
  /** 그 시각 · 값의 항목 — 없으면 -1. */
  indexOf: (value: number) => number;
  /** 그 시각 · 값의 대상 — 그린 구간에 없으면 null. */
  at: (value: number) => ChartTarget | null;
  /** 항목 ↔ 인덱스의 자리 — 구간 · 크기가 바뀌어도 같은 원행을 다시 찾는다 (없으면 -1). */
  rawOf: (item: number) => number;
  itemOf: (raw: number) => number;
  /** 그린 구간의 모든 key — 전체 선택을 펼칠 때만. */
  keys: () => string[];
  /** 고른 key 의 점들. */
  pointsOf: (keys: ReadonlySet<string>) => ChartActivePoint[];
}

export function chartLargeField(
  given: ChartProps,
  index: ChartLargeIndex,
  scene: ChartScene,
  range: ChartRange | null | undefined,
  pointRadius: number,
  /** 선택 · 실행을 켰다 — 점마다 key 를 싣는다. */
  keyed: boolean,
): ChartLargeField | null {
  const place = scene.place;
  if (!place || scene.empty) return null;
  const props = resolveChartRoleDefaults(largeChartProps(given), index.rows);
  const [from, to] = largeWindow(index, range);
  const shown = place.series.map((s) => index.names.indexOf(s.key));
  const cellKey = keyed
    ? chartCellKeys(
        chartSelecting(props) ? props : { ...props, selectionMode: "single" },
        index.rows,
      )
    : null;
  const line = index.kind === "line";
  const visible = new Set(shown);
  const items: number[] = [];
  for (let i = from; i < to; i++)
    if (
      line
        ? shown.some((k) => k >= 0 && !Number.isNaN(index.values[k]![i]!))
        : visible.has(index.seriesOf![i]!)
    )
      items.push(i);
  const rowsAt = (i: number) => [
    ...index.order.subarray(index.start[i]!, index.start[i + 1]!),
  ];
  const label = (i: number) =>
    rowCategoryLabel(index.rows[index.order[index.start[i]!]!]!, props);
  const horizontal = props.orientation === "horizontal";
  const spot = (i: number, v: number) => {
    const along = place.along(index.at[i]!);
    const across = place.across(v);
    return horizontal ? { x: across, y: along } : { x: along, y: across };
  };
  const paint = (own: { paint?: ChartPaintRole }) =>
    own.paint ? { paint: own.paint } : {};

  const target = (item: number): ChartTarget => {
    const i = items[item]!;
    const title = label(i);
    const rows = rowsAt(i);
    const cells = place.series.flatMap((own, si) => {
      const k = shown[si]!;
      if (k < 0 || (!line && index.seriesOf![i] !== k)) return [];
      const v = index.values[line ? k : 0]![i]!;
      if (Number.isNaN(v)) return [];
      // (묶음 형태의 칸은 그 계열의 행만 — 값 열 형태는 그 시각의 행 모두.)
      const cell =
        line && props.dataMode !== "columns"
          ? rows.filter((r) => readSeriesKey(index.rows[r]!, props) === own.key)
          : rows;
      const at = spot(i, v);
      return [{ own, si, v, at, key: cellKey?.(cell, own.key) }];
    });
    const first = cells[0];
    const along = place.along(index.at[i]!);
    return {
      id: line ? `band-${i}` : `point-${i}`,
      ...(line
        ? {
            key: title,
            ...(horizontal
              ? { x: scene.plot.x + scene.plot.w / 2, y: along }
              : { x: along, y: scene.plot.y }),
          }
        : { x: first?.at.x ?? along, y: first?.at.y ?? 0 }),
      reach: pointRadius + 4,
      rows,
      title,
      ...(index.scale === "time"
        ? { time: index.at[i]!, axisLabel: place.pointLabel?.(index.at[i]!) }
        : {}),
      points: cells.map(({ own, si, at }) => ({
        x: r2(at.x),
        y: r2(at.y),
        series: own.series,
        si,
        ...paint(own),
      })),
      entries: cells.map(({ own, si, v }) => ({
        label: own.label,
        text: place.formatValue(v),
        series: own.series,
        raw: v,
        si,
        ...paint(own),
      })),
      ...(cellKey && line
        ? {
            parts: cells.flatMap(({ key, si, at }, entry) =>
              key === undefined
                ? []
                : [
                    {
                      selectKey: key,
                      series: si,
                      x: at.x,
                      y: at.y,
                      r: pointRadius,
                      entry,
                    },
                  ],
            ),
          }
        : first?.key !== undefined
          ? { selectKey: first.key }
          : {}),
    };
  };

  // 산점도의 최근접 — 화면 칸 (32px) 에 점을 담는다. scene 이 바뀔 때 한 번.
  const CELL = 32;
  const cols = Math.ceil(scene.size.width / CELL) + 1;
  let grid: Map<number, number[]> | null = null;
  const xs = line ? null : new Float64Array(items.length);
  const ys = line ? null : new Float64Array(items.length);
  const gridOf = () => {
    if (grid) return grid;
    grid = new Map();
    items.forEach((i, item) => {
      const at = spot(i, index.values[0]![i]!);
      xs![item] = at.x;
      ys![item] = at.y;
      const key = Math.floor(at.y / CELL) * cols + Math.floor(at.x / CELL);
      const held = grid!.get(key);
      if (held) held.push(item);
      else grid!.set(key, [item]);
    });
    return grid;
  };
  const nearPoint = (x: number, y: number): number => {
    const own = gridOf();
    const reach = pointRadius + 4;
    let best = -1;
    let distance = Infinity;
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    for (let gy = cy - 1; gy <= cy + 1; gy++)
      for (let gx = cx - 1; gx <= cx + 1; gx++)
        for (const item of own.get(gy * cols + gx) ?? []) {
          const d = Math.hypot(xs![item]! - x, ys![item]! - y);
          // (같은 거리는 먼저 나온 행.)
          if (
            d <= reach &&
            (d < distance ||
              (d === distance &&
                index.order[items[item]!]! < index.order[items[best]!]!))
          ) {
            best = item;
            distance = d;
          }
        }
    return best;
  };
  const nearTime = (x: number, y: number): number => {
    const { plot } = scene;
    if (
      items.length === 0 ||
      x < plot.x ||
      x > plot.x + plot.w ||
      y < plot.y ||
      y > plot.y + plot.h
    )
      return -1;
    const p = horizontal ? y : x;
    const alongOf = (item: number) => place.along(index.at[items[item]!]!);
    // (가로로 놓인 축은 커지는 쪽이 정해져 있지 않다 — 두 끝으로 방향을 본다.)
    const rising = alongOf(items.length - 1) >= alongOf(0);
    let lo = 0;
    let hi = items.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (rising ? alongOf(mid) < p : alongOf(mid) > p) lo = mid + 1;
      else hi = mid;
    }
    // (같은 거리는 이른 시각.)
    return lo > 0 && Math.abs(alongOf(lo - 1) - p) <= Math.abs(alongOf(lo) - p)
      ? lo - 1
      : lo;
  };
  const itemOf = (i: number): number => {
    let lo = 0;
    let hi = items.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (items[mid]! < i) lo = mid + 1;
      else hi = mid;
    }
    return items[lo] === i ? lo : -1;
  };
  let keyAt: Map<string, [number, number]> | null = null;
  const keysAt = () => {
    if (keyAt) return keyAt;
    keyAt = new Map();
    items.forEach((_, item) => {
      const own = target(item);
      if (own.selectKey !== undefined) keyAt!.set(own.selectKey, [item, 0]);
      own.parts?.forEach((part) =>
        keyAt!.set(part.selectKey, [item, part.entry ?? 0]),
      );
    });
    return keyAt;
  };
  const indexOf = (value: number) => {
    const i = lowerBound(index.at, value);
    return index.at[i] === value ? itemOf(i) : -1;
  };
  return {
    count: items.length,
    near: line ? nearTime : nearPoint,
    target,
    indexOf,
    at: (value) => {
      const item = indexOf(value);
      return item < 0 ? null : target(item);
    },
    rawOf: (item) => items[item] ?? -1,
    itemOf,
    keys: () => [...keysAt().keys()],
    pointsOf: (keys) =>
      keys.size === 0
        ? []
        : [...keys].flatMap((key) => {
            const own = keysAt().get(key);
            const point = own && target(own[0]).points?.[own[1]];
            return point ? [point] : [];
          }),
  };
}
