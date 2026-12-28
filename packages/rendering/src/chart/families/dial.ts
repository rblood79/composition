/**
 * ADR-352 Phase 7-B — gauge 의 부품 (바늘 · 눈금자 · 고리 …) 을 켠 차트만 받는 chunk (`chartDialNeeded`). `look` 처럼 차트 종류가
 * 아니라서 자기 scene · 표본은 없다.
 */
import * as dial from "./gaugeParts";
import type { ChartFamily } from "./types";

export const dialFamily: ChartFamily = {
  id: "dial",
  dial,
  buildScene: () => {
    throw new Error("CHART_DIAL_DRAWS_NO_TYPE");
  },
  sample: () => [],
  sampleProps: () => ({}),
};
