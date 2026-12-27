/**
 * ADR-352 Phase 6 — atlas family: 공간 4 (Choropleth · Bubble Map · Route Map · Globe). chunk 하나 (`registry.ts` 의 `import("./atlas")`) — 이 종류를 쓰는 문서만 받는다.
 */
import type { ChartProps, ChartScene } from "../../types";
import type { CategoryContext } from "../category/common";
import { SAMPLES } from "../atlasSamples";
import type { ChartFamily } from "../types";
import { choroplethScene } from "./choropleth";
import { bubbleMapScene } from "./bubbleMap";
import { routeMapScene } from "./routeMap";
import { globeScene } from "./globe";
import { atlasContext } from "./common";
import { visitKit } from "./visit";

const SCENES: Partial<
  Record<ChartProps["chartType"], (ctx: CategoryContext) => ChartScene>
> = {
  choropleth: choroplethScene,
  bubbleMap: bubbleMapScene,
  routeMap: routeMapScene,
  globe: globeScene,
};

export const atlasFamily: ChartFamily = {
  id: "atlas",
  buildScene: (props, rows, size, metrics) =>
    SCENES[props.chartType]!(atlasContext(props, rows, size, metrics)),
  ...SAMPLES,
  visit: visitKit,
};
