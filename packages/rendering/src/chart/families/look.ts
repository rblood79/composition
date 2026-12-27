/**
 * ADR-352 Phase 4 — 마지막 값 · 증감 색 · 바탕 무늬를 켠 차트만 받는 chunk (`chartPartsNeeded`). `layers` 처럼 차트 종류가
 * 아니라서 자기 scene · 표본은 없다.
 */
import * as look from "../marks/live";
import type { ChartFamily } from "./types";

export const lookFamily: ChartFamily = {
  id: "look",
  look,
  buildScene: () => {
    throw new Error("CHART_LOOK_DRAWS_NO_TYPE");
  },
  sample: () => [],
  sampleProps: () => ({}),
};
