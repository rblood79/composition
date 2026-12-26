// 직교 레이어 (`cartesianLayers` — 따로 받는 chunk) 와 category family 의 레이어가 같이 쓰는 값 계산.
import type { ChartLayerDerive } from "../../layers";

/**
 * 계산 선 (breakdown §3) — 범주 값에서 새 값을 낸다 (NaN = 그 범주에 점이 없다).
 * - 이동 평균: 그 범주까지 `window` 개 범주의 평균. 구간이 차지 않았거나 빈 값이 들면 점이 없다.
 * - 추세: 최소제곱 직선. x 는 범주 자리 (연속 축이면 그 시각 · 수, 등간격이면 순번). 점이 둘 미만이면 없다.
 */
export function deriveValues(
  values: readonly number[],
  derive: ChartLayerDerive,
  positions: readonly number[] | undefined,
): number[] {
  if (derive.kind === "movingAverage")
    return values.map((_, i) => {
      if (i + 1 < derive.window) return NaN;
      let sum = 0;
      for (let k = i - derive.window + 1; k <= i; k++) {
        if (!Number.isFinite(values[k])) return NaN;
        sum += values[k]!;
      }
      return sum / derive.window;
    });
  const x = (i: number) => positions?.[i] ?? i;
  const at = values.flatMap((v, i) => (Number.isFinite(v) ? [i] : []));
  const none = values.map(() => NaN);
  if (at.length < 2) return none;
  const mx = at.reduce((a, i) => a + x(i), 0) / at.length;
  const my = at.reduce((a, i) => a + values[i]!, 0) / at.length;
  let sxx = 0;
  let sxy = 0;
  for (const i of at) {
    sxx += (x(i) - mx) ** 2;
    sxy += (x(i) - mx) * (values[i]! - my);
  }
  if (!(sxx > 0)) return none;
  const slope = sxy / sxx;
  return values.map((_, i) => my + slope * (x(i) - mx));
}

/** 고른 간격으로 `share` 개만 (행 순서 — breakdown §6). 넘지 않으면 그대로. */
export function thinEvenly<T>(items: readonly T[], share: number): T[] {
  const n = items.length;
  if (n <= share) return items as T[];
  const keep = Math.max(1, Math.floor(share));
  return Array.from(
    { length: keep },
    (_, i) => items[Math.floor((i * n) / keep)]!,
  );
}
