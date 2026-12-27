/**
 * ADR-211 · 216 창 상태 (`[start, end]` — 저장하지 않는 뷰 상태) — 두 직교 host (Recharts host · scene host, ADR-328
 * Phase 3) 가 같이 쓴다. 데이터 · 차트 종류 · dataMode · overflow 가 바뀌면 처음 창으로 돌아간다 (결정적 문자열 키 —
 * memo 참조 동일성은 성능 힌트지 의미 보증이 아니다). 최소 창 · resize 는 모델 (`clampWindowRange`) 이 맞춘다.
 */
import type { ChartProps } from "@composition/rendering";
import { useState } from "react";
import type { ChartNamedWindow } from "./source/chartSource";

export function chartWindowResetKey(
  props: Pick<ChartProps, "chartType" | "dataMode" | "budgetOverflow">,
  rowsKey: string,
): string {
  return `${props.chartType}|${props.dataMode ?? ""}|${props.budgetOverflow ?? ""}|${rowsKey}`;
}

export function useChartWindow(
  resetKey: string,
  /** ADR-352 Phase 4 — 행이 계속 바뀌는 차트: 앞이 만료돼 자리가 밀려도 보던 것을 본다. */
  named?: ChartNamedWindow,
): {
  windowStart: number;
  /** 미지정 = 시작 + 들어가는 범주 수 (모델이 정한다). */
  windowEnd: number | undefined;
  setWindow: (start: number, end: number) => void;
} {
  const [state, setState] = useState<{
    key: string;
    start: number;
    end?: number;
    first?: string;
    last?: string;
  }>({ key: resetKey, start: 0 });
  const untouched = state.key !== resetKey || state.end === undefined;
  const own =
    named?.at(untouched ? undefined : state) ??
    (untouched ? { start: 0 } : state);
  return {
    windowStart: own.start,
    windowEnd: own.end,
    setWindow: (start, end) =>
      setState({ key: resetKey, start, end, ...named?.names(start, end) }),
  };
}
