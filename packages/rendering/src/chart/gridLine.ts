import type { ChartGridLine, LineMark } from "./types";

/**
 * 격자선 하나의 모양 (`ChartProps.gridLine`) — `none` (· 미지정) 이면 `null` = 그리지 않는다. 아니면 격자 mark 에
 * 펼칠 조각: `dashed` 는 점선 배열 (`ChartMetrics.gridDash`), `solid` 는 빈 조각. 격자를 그리는 모든 경로 (공용 축 ·
 * 범주 family 의 값 축 · 극좌표 고리 · funnel 경계선 · candlestick) 가 이 함수 하나를 읽는다 — 그전에는 공용 축만
 * 점선을 읽어 종류마다 선 모양이 갈렸다 (2026-12-03).
 */
export function gridLineStroke(
  gridLine: ChartGridLine | undefined,
  dash: readonly number[] | undefined,
): Pick<LineMark, "dash"> | null {
  if (gridLine !== "dashed" && gridLine !== "solid") return null;
  return gridLine === "dashed" && dash && dash.length > 0
    ? { dash: [...dash] }
    : {};
}
