/**
 * ADR-306 Phase 3 — category family (breakdown §2.2 #10 ~ #21). chunk 하나 (`registry.ts` 의
 * `import("./category")`) — 계산 · sample 은 첫 화면 번들 밖이다.
 *
 * 표본 행은 ztd-charts 0.5.0 (`3c4376c`, MIT — `src/spec/samples.ts`) 의 영어 표본이다.
 */
import { chartFrame } from "../../frame";
import {
  CHART_INVALID_SETTINGS_TEXT,
  chartEmptyScene,
} from "../../sceneStates";
import type { FamilyChartType } from "../../types";
import type { ChartFamily } from "../types";
import { SAMPLES } from "../categorySamples";
import {
  funnelScene,
  lollipopScene,
  paretoScene,
  segmentedScene,
  waffleScene,
  waterfallScene,
} from "./bars";
import { marimekkoScene, skylineScene } from "./blocks";
import { barListScene } from "./barList";
import { sonarScene } from "./sonar";
import {
  radialAreaScene,
  radialColumnScene,
  radialScatterScene,
} from "./radial";
import { categoryContext, type CategoryContext } from "./common";
import { bumpScene, slopeScene, sparklineScene, streamScene } from "./lines";
import { withRowPolicy } from "../rowPolicy";
import { cartesianLayers } from "./cartesianLayers";
import { cappedLayerItems } from "./layerItems";

export const CATEGORY_TYPES = [
  "lollipop",
  "segmented",
  "waffle",
  "funnel",
  "pareto",
  "waterfall",
  "sparkline",
  "marimekko",
  "stream",
  "bump",
  "slope",
  "skyline",
  "barList",
  "sonar",
  "radialArea",
  "radialScatter",
  "radialColumn",
] as const;
type CategoryType = (typeof CATEGORY_TYPES)[number];
const isCategory = (type: FamilyChartType): type is CategoryType =>
  (CATEGORY_TYPES as readonly string[]).includes(type);

const SCENES: Record<
  CategoryType,
  (ctx: CategoryContext) => ReturnType<typeof lollipopScene>
> = {
  lollipop: lollipopScene,
  segmented: segmentedScene,
  waffle: waffleScene,
  funnel: funnelScene,
  pareto: paretoScene,
  waterfall: waterfallScene,
  sparkline: sparklineScene,
  marimekko: marimekkoScene,
  stream: streamScene,
  bump: bumpScene,
  slope: slopeScene,
  skyline: skylineScene,
  barList: barListScene,
  sonar: sonarScene,
  radialArea: radialAreaScene,
  radialScatter: radialScatterScene,
  radialColumn: radialColumnScene,
};

export const categoryFamily: ChartFamily = {
  id: "category",
  cartesianLayers,
  layerItems: cappedLayerItems,
  buildScene: withRowPolicy((props, rows, size, metrics) => {
    const type = props.chartType as FamilyChartType;
    if (!isCategory(type)) {
      const frame = chartFrame(size, metrics);
      return chartEmptyScene(
        frame.size,
        frame.outer,
        CHART_INVALID_SETTINGS_TEXT,
        [
          {
            code: "chartType.unsupported",
            severity: "error",
            message: `category family does not draw ${String(props.chartType)}`,
            value: String(props.chartType),
          },
        ],
      );
    }
    return SCENES[type](categoryContext(props, rows, size, metrics));
  }),
  ...SAMPLES,
};
