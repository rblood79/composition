/**
 * ADR-352 Phase 6 — plot family: 통계 3 (ECDF · Hexbin · 2D Density) 과 Vector Field — 두 축이 모두 숫자인 종류. chunk 하나 (`registry.ts` 의 `import("./plot")`) — 이 종류를 쓰는 문서만 받는다.
 */
import type { ChartProps, ChartScene } from "../../types";
import { categoryContext, type CategoryContext } from "../category/common";
import { SAMPLES } from "../plotSamples";
import type { ChartFamily } from "../types";
import { ecdfScene } from "./ecdf";
import { hexbinScene } from "./hexbin";
import { density2dScene } from "./density2d";
import { vectorFieldScene } from "./vectorField";

const SCENES: Partial<
  Record<ChartProps["chartType"], (ctx: CategoryContext) => ChartScene>
> = {
  ecdf: ecdfScene,
  hexbin: hexbinScene,
  density2d: density2dScene,
  vectorField: vectorFieldScene,
};

export const plotFamily: ChartFamily = {
  id: "plot",
  buildScene: (props, rows, size, metrics) =>
    SCENES[props.chartType]!(
      categoryContext(props, rows, size, metrics, false),
    ),
  ...SAMPLES,
};
