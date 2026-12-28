// budget.ts 와 series.ts 가 같이 쓰는 extras 재배치 — series.ts 에 두면 series → presentation → budget → series 순환이 된다.

export interface SeriesExtras {
  /** 막대 목표 (`goalField` — bar group 형태, 3단계 D3b). */
  goal?: Map<number, number>;
  lower?: Map<number, number>;
  upper?: Map<number, number>;
  size?: Map<number, number>;
  label?: Map<number, string>;
  /** 표준오차 (`errorField`) — 신뢰 띠의 입력 (ADR-352 Phase 7-B). */
  error?: Map<number, number>;
  /** 이동평균 (`bandSource: bollinger`) — 띠의 가운데 선. */
  mid?: Map<number, number>;
  /** `lower` · `upper` 바깥의 띠 (신뢰 수준이 여럿일 때) — 넓은 것부터. */
  outer?: readonly { lower: Map<number, number>; upper: Map<number, number> }[];
}

/** 보조 값을 새 범주 인덱스로 옮긴다 (`map` 이 undefined 면 버린다). */
export function remapExtras(
  extras: SeriesExtras | undefined,
  map: (ci: number) => number | undefined,
): SeriesExtras | undefined {
  if (!extras) return undefined;
  const out: SeriesExtras = {};
  if (extras.outer)
    out.outer = extras.outer.map(
      (band) =>
        remapExtras(band, map) as {
          lower: Map<number, number>;
          upper: Map<number, number>;
        },
    );
  for (const key of [
    "goal",
    "lower",
    "upper",
    "size",
    "label",
    "error",
    "mid",
  ] as const) {
    const src = extras[key] as Map<number, number | string> | undefined;
    if (!src) continue;
    const dst = new Map<number, number | string>();
    for (const [ci, v] of src) {
      const next = map(ci);
      if (next !== undefined) dst.set(next, v);
    }
    (out as Record<string, unknown>)[key] = dst;
  }
  return out;
}
