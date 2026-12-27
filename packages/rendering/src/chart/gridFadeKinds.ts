/**
 * ADR-352 — 격자 끝 흐림 (`gridFade`) 을 읽는 family 종류. `authoring.ts` 와 scene 이 같이 읽는다 (scene 이
 * `authoring.ts` 를 끌어오지 않게 따로 둔다 — `brushKinds.ts` 와 같은 자리).
 */
import type { ChartType } from "./types";

/**
 * 가로 격자선을 그리는 family 종류 — 직교 4 종처럼 격자 끝 흐림 (`gridFade`) 을 읽고 켠 채로 시작한다 (ADR-352,
 * 사용자 결정 2026-12-25: 참조는 격자가 있는 모든 차트에 건다). beeswarm · ridgeline 은 세로 격자선뿐이라 없다.
 */
export const CHART_GRID_FADE_FAMILY: ReadonlySet<ChartType> = new Set([
  "lollipop",
  "pareto",
  "waterfall",
  "marimekko",
  "histogram",
  "box",
  "candlestick",
  "ecdf",
  "hexbin",
  "density2d",
  "vectorField",
]);
