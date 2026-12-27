/**
 * ADR-352 Phase 4 (G4c) — 차트 데이터 파일의 형태와 상한. 넣을 때 (Builder) 와 읽을 때 (Canvas · Preview · Publish) 같은
 * 검사를 한다. 넘치거나 틀리면 자르지 않고 거절한다.
 */
import type { ChartRow } from "@composition/rendering";

export const CHART_FILE_LIMITS = {
  bytes: 16 * 1024 * 1024,
  rows: 200_000,
  columns: 32,
} as const;

export type ChartFileRefusal =
  /** 저장된 파일이 없다. */
  | "missing"
  /** 받지 못했다 (다시 읽을 수 있다). */
  | "network"
  | "bytes"
  /** JSON 이 아니다. */
  | "json"
  /** 평면 행의 배열이 아니다. */
  | "shape"
  /** 글자 · 유한수 · 참거짓 · null 밖의 값. */
  | "value"
  | "rows"
  | "columns"
  | "empty";

export interface ChartFileRows {
  rows: readonly ChartRow[];
  /** 나온 순서의 열. */
  columns: readonly string[];
}

export function checkChartFileRows(
  value: unknown,
): ChartFileRows | ChartFileRefusal {
  if (!Array.isArray(value)) return "shape";
  if (value.length === 0) return "empty";
  if (value.length > CHART_FILE_LIMITS.rows) return "rows";
  const columns = new Set<string>();
  for (const row of value) {
    if (typeof row !== "object" || row === null || Array.isArray(row))
      return "shape";
    for (const key of Object.keys(row)) {
      const cell = (row as Record<string, unknown>)[key];
      if (
        cell !== null &&
        typeof cell !== "string" &&
        typeof cell !== "boolean" &&
        !(typeof cell === "number" && Number.isFinite(cell))
      )
        return "value";
      if (!columns.has(key)) {
        columns.add(key);
        if (columns.size > CHART_FILE_LIMITS.columns) return "columns";
      }
    }
  }
  return columns.size === 0
    ? "shape"
    : { rows: value as ChartRow[], columns: [...columns] };
}
