/**
 * ADR-352 Phase 3 — 범주 축의 구간. 확대 · 이동 · 개요 · 차트 사이 전달이 한 형태를 쓴다. 구간은 화면 글자가 아니라 값으로
 * 적는다: 시각은 epoch (ms, UTC), 숫자는 실제 값, 범주는 타입을 포함한 key — 「Jan」 이라고 같이 적힌 다른 해의 달이 섞이지
 * 않는다. 시각 · 숫자 구간은 양 끝을 포함한다.
 */
import { chartTimeParser, readField } from "./series";
import type { ChartProps, ChartRow } from "./types";

export type ChartRange =
  | { scale: "time" | "linear"; from: number; to: number }
  | { scale: "category"; keys: readonly string[] };

export interface ChartRangeAxis {
  /** 값의 뜻 — 모두 날짜 · 숫자로 읽히면 막대처럼 범주로 그려도 time · linear 다 (선의 시간 축과 같은 구간을 받는다). */
  scale: ChartRange["scale"];
  /** 행마다 축 값 — time · linear 는 수, category 는 key (읽을 수 없으면 null). */
  values: readonly (number | string | null)[];
  /** 행마다 범주 key. */
  keys: readonly (string | null)[];
  /**
   * 그린 순서가 값의 순서다 — 이웃한 칸이 이웃한 값이다. 아니면 (뒤섞인 날짜 · 정렬한 막대) 고른 칸은 값의 구간이 아니라 그
   * 범주들이다.
   */
  ordered: boolean;
  /** 그린 순서의 칸 — 칸마다 값 (`ordered`) 또는 key 와, 그 칸의 첫 행. */
  slots: readonly (number | string)[];
  slotRows: readonly number[];
}

/** 범주 값의 key — 글자 「1」 과 숫자 1 은 다르다. */
export function chartRangeKey(value: unknown): string | null {
  return typeof value === "string"
    ? `s:${value}`
    : typeof value === "number" && Number.isFinite(value)
      ? `n:${value}`
      : typeof value === "boolean"
        ? `b:${value}`
        : null;
}

export function chartRangeAxis(
  rows: readonly ChartRow[],
  props: Pick<
    ChartProps,
    "dimension" | "dimensionScale" | "dimensionFormat" | "valueLocale" | "sort"
  >,
): ChartRangeAxis {
  const raw = rows.map((row) => readField(row, props.dimension));
  const keys = raw.map(chartRangeKey);
  const drawnTime = props.dimensionScale === "time";
  const times = raw.map(chartTimeParser(props));
  const numbers = raw.map((v) =>
    typeof v === "number" && Number.isFinite(v) ? v : null,
  );
  const whole = (values: readonly (number | null)[]) =>
    values.length > 0 && values.every((v) => v !== null);
  const scale =
    drawnTime || whole(times) ? "time" : whole(numbers) ? "linear" : "category";
  const values = scale === "time" ? times : scale === "linear" ? numbers : keys;
  // 칸 = 나온 순서의 서로 다른 값. 시간 축은 읽지 못한 행을 빼고 시각순으로 그린다.
  const first = new Map<number | string, number>();
  values.forEach((v, r) => {
    if (v !== null && !first.has(v)) first.set(v, r);
  });
  const slots = [...first.keys()];
  const sorted = props.sort !== undefined && props.sort !== "none";
  const ordered =
    drawnTime ||
    (scale !== "category" &&
      !sorted &&
      slots.every((v, i) => i === 0 || v > slots[i - 1]!));
  if (drawnTime) slots.sort((a, b) => (a as number) - (b as number));
  const slotRows = slots.map((v) => first.get(v)!);
  return {
    scale,
    values,
    keys,
    ordered,
    slots: ordered ? slots : slotRows.map((r) => keys[r]!),
    slotRows,
  };
}

/** 행 `r` 이 구간 안인가. 뜻이 다른 축이면 아니다. */
export function chartRangeCovers(
  axis: ChartRangeAxis,
  range: ChartRange,
  r: number,
): boolean {
  if (range.scale === "category")
    return range.keys.includes(axis.keys[r] ?? "");
  const value = axis.values[r];
  return (
    axis.scale === range.scale &&
    typeof value === "number" &&
    value >= range.from &&
    value <= range.to
  );
}

/** `slots` 의 자리 `from` ~ `to` (둘 다 포함) 의 구간. */
export function chartSlotRange(
  axis: ChartRangeAxis,
  from: number,
  to: number,
): ChartRange | null {
  const own = axis.slots.slice(
    Math.max(0, Math.min(from, to)),
    Math.max(from, to) + 1,
  );
  if (own.length === 0) return null;
  return axis.ordered && axis.scale !== "category"
    ? {
        scale: axis.scale,
        from: own[0] as number,
        to: own[own.length - 1] as number,
      }
    : { scale: "category", keys: own as string[] };
}

/** 구간이 덮는 `slots` 의 첫 · 끝 자리 — 겹치는 값이 없으면 null. */
export function chartRangeSlots(
  axis: ChartRangeAxis,
  range: ChartRange,
): { from: number; to: number } | null {
  const at = axis.slotRows.flatMap((r, i) =>
    chartRangeCovers(axis, range, r) ? [i] : [],
  );
  return at.length ? { from: at[0]!, to: at[at.length - 1]! } : null;
}

/** 구간 안의 행 번호 — 원본 순서 그대로. */
export function chartRangeRows(
  axis: ChartRangeAxis,
  range: ChartRange,
): number[] {
  // (범주는 집합으로 — 행 × key 를 훑지 않는다.)
  const keys = range.scale === "category" ? new Set<unknown>(range.keys) : null;
  return axis.keys.flatMap((key, r) =>
    (keys ? keys.has(key) : chartRangeCovers(axis, range, r)) ? [r] : [],
  );
}

/** 고른 행들의 구간. */
export function chartRowsRange(
  axis: ChartRangeAxis,
  rows: Iterable<number>,
): ChartRange | null {
  if (!axis.ordered || axis.scale === "category") {
    const own = new Set([...rows].map((r) => axis.keys[r]));
    const keys = axis.slots.filter((v) => own.has(v as string)) as string[];
    return keys.length ? { scale: "category", keys } : null;
  }
  let from = Infinity;
  let to = -Infinity;
  for (const r of rows) {
    const value = axis.values[r];
    if (typeof value !== "number") continue;
    if (value < from) from = value;
    if (value > to) to = value;
  }
  return from <= to ? { scale: axis.scale, from, to } : null;
}

export function sameChartRange(
  a: ChartRange | null,
  b: ChartRange | null,
): boolean {
  if (a === b) return true;
  if (!a || !b || a.scale !== b.scale) return false;
  return a.scale === "category"
    ? a.keys.length === (b as typeof a).keys.length &&
        a.keys.every((k, i) => k === (b as typeof a).keys[i])
    : a.from === (b as typeof a).from && a.to === (b as typeof a).to;
}
