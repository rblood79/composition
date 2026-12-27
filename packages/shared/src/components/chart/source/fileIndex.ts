/** ADR-352 Phase 4 (G4c) — 파일의 행과 그것을 읽는 설정 → 인덱스. 같은 파일 · 같은 설정이면 하나를 나눠 쓴다. */
import {
  buildChartLargeIndex,
  type ChartLargeIndex,
  type ChartLargeRefusal,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";

/** 인덱스가 읽는 설정 — 이것이 바뀔 때만 다시 만든다. */
const INDEX_KEYS = [
  "chartType",
  "dimension",
  "dimensionScale",
  "dimensionFormat",
  "valueLocale",
  "dataMode",
  "valueFields",
  "metric",
  "color",
] as const;

const held = new WeakMap<
  readonly ChartRow[],
  Map<string, ChartLargeIndex | ChartLargeRefusal>
>();

export const chartFileIndexKey = (
  props: Readonly<Record<string, unknown>>,
): string => JSON.stringify(INDEX_KEYS.map((key) => props[key] ?? null));

export function chartFileIndex(
  props: Readonly<Record<string, unknown>>,
  rows: readonly ChartRow[],
): ChartLargeIndex | ChartLargeRefusal {
  let own = held.get(rows);
  if (!own) held.set(rows, (own = new Map()));
  const key = chartFileIndexKey(props);
  const found = own.get(key);
  if (found) return found;
  // (설정을 고르는 동안의 옛 인덱스는 놓는다 — 한 파일에 둘까지.)
  if (own.size > 1) own.delete(own.keys().next().value!);
  const index = buildChartLargeIndex(props as unknown as ChartProps, rows);
  own.set(key, index);
  return index;
}
