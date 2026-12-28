/**
 * ADR-352 Phase 7-B — 기본 종류 (bar · line · area · scatter · pie · radar · radial) 에 얹는 모양을 켠 차트만 받는 chunk
 * (`chartArtNeeded`). `look` 처럼 차트 종류가 아니라서 자기 scene · 표본은 없다.
 */
import * as art from "../marks/art";
import type { ChartFamily } from "./types";

export const artFamily: ChartFamily = {
  id: "art",
  art,
  buildScene: () => {
    throw new Error("CHART_ART_DRAWS_NO_TYPE");
  },
  sample: () => [],
  sampleProps: () => ({}),
};
