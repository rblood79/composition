export type ChartLayerDerive =
  { kind: "movingAverage"; window: number } | { kind: "trend" };

/** 계산 선의 닫힌 어휘. Code 보기의 편집과 scene이 같은 검사를 쓴다. */
export function isChartLayerDerive(value: unknown): value is ChartLayerDerive {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (record.kind === "trend")
    return keys.length === 1 && keys.includes("kind");
  return (
    record.kind === "movingAverage" &&
    keys.length === 2 &&
    keys.includes("kind") &&
    keys.includes("window") &&
    typeof record.window === "number" &&
    Number.isInteger(record.window) &&
    record.window >= 2
  );
}
