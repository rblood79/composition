/**
 * ADR-328 · 352 — 직교 · radar 차트에 얹는 표식 레이어의 조립. 레이어가 있는 차트만 받는 chunk 다 (`chartFamilyNeeded`) —
 * 범주 family 와 함께 두면 레이어를 쓰지 않는 문서도 이 코드를 받는다. 차트 종류가 아니라서 자기 scene · 표본은 없다.
 */
import { cartesianLayers } from "./category/cartesianLayers";
import { planFamilyLayers } from "./category/familyLayers";
import { cappedLayerItems, layerItems } from "./category/layerItems";
import { planRadialLayers } from "./category/radialLayers";
import { chartFamilyOf } from "../types";
import type { ChartFamily } from "./types";

export const layersFamily: ChartFamily = {
  id: "layers",
  cartesianLayers,
  planFamilyLayers,
  planRadialLayers,
  // (원본 전체로 그리는 family 는 행 상한이 없다.)
  layerItems: (props, ...rest) =>
    /^(?:distribution|matrix)$/.test(chartFamilyOf(props.chartType) ?? "")
      ? layerItems(props, ...rest)
      : cappedLayerItems(props, ...rest),
  buildScene: () => {
    throw new Error("CHART_LAYERS_DRAW_NO_TYPE");
  },
  sample: () => [],
  sampleProps: () => ({}),
};
