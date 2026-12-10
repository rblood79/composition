import type { DataTable } from "../../../types/builder/data.types";
import {
  ownerFieldsOf,
  storedValue,
  type ChartSourceField,
} from "./chartFieldOptions";

/**
 * ADR-328 — 레이어의 값 필드 선택지: 원천의 열마다 저장 참조 (역할 prop 과 같은 규칙 — id 가 있으면 `#id`,
 * 표본 · 집계 열은 key) 와 표시 이름. 원천 schema 가 없으면 표본 행의 열.
 */
export function chartLayerValueOptions(
  props: Record<string, unknown>,
  collections: readonly DataTable[],
  sourceColumns?: readonly ChartSourceField[],
): { value: string; label: string }[] {
  const owner = ownerFieldsOf(props, collections, sourceColumns);
  if (owner)
    return owner.map((f) => ({
      value: storedValue(f),
      label: f.label ?? f.key,
    }));
  const keys = new Set<string>();
  for (const row of Array.isArray(props.data) ? props.data : [])
    if (row && typeof row === "object")
      for (const key of Object.keys(row)) keys.add(key);
  return [...keys].map((key) => ({ value: key, label: key }));
}
