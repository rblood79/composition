/**
 * ADR-306 Phase 5 — network family (breakdown §2.2 #33 ~ #36): treemap · sunburst · sankey · chord — 행이
 * 계층 경로 · 흐름 관계를 만드는 종류. chunk 하나 (`registry.ts` 의 `import("./network")`). bubble (원 채우기 —
 * 2026-12-01) 도 여기 — 배치가 d3-hierarchy 의 pack 이다.
 *
 * 계층 합 · 노드 값 · 마디 합은 원본 행 전체로 낸다 (`categoryContext(…, capRows = false)`) — 그리는
 * 칸 · 조각만 1px 미만이면 빼고 진단한다.
 *
 * 표본 행은 ztd-charts 0.5.0 (`3c4376c`, MIT — `src/spec/samples.ts`) 의 것을 그대로 쓴다 (sankey 의 두
 * 「Drop-off」 는 ztd 가 끝 공백으로 갈랐다 — 여기서는 이름으로 가른다).
 */
import { chartFrame } from "../../frame";
import {
  CHART_INVALID_SETTINGS_TEXT,
  chartEmptyScene,
} from "../../sceneStates";
import type { FamilyChartType } from "../../types";
import { categoryContext, type CategoryContext } from "../category/common";
import type { ChartFamily } from "../types";
import { SAMPLES } from "../networkSamples";
import { bubbleScene } from "./bubble";
import { vennScene } from "./venn";
import { wordCloudScene } from "./wordCloud";
import { chordScene, sankeyScene } from "./links";
import { sunburstScene, treemapScene } from "./tree";
import { withRowPolicy } from "../rowPolicy";

export const NETWORK_TYPES = [
  "treemap",
  "sunburst",
  "sankey",
  "chord",
  "bubble",
  "venn",
  "wordCloud",
] as const;
type NetworkType = (typeof NETWORK_TYPES)[number];
const isNetwork = (type: FamilyChartType): type is NetworkType =>
  (NETWORK_TYPES as readonly string[]).includes(type);

const SCENES: Record<
  NetworkType,
  (ctx: CategoryContext) => ReturnType<typeof treemapScene>
> = {
  treemap: treemapScene,
  sunburst: sunburstScene,
  sankey: sankeyScene,
  chord: chordScene,
  bubble: bubbleScene,
  venn: vennScene,
  wordCloud: wordCloudScene,
};

export const networkFamily: ChartFamily = {
  id: "network",
  buildScene: withRowPolicy((props, rows, size, metrics) => {
    const type = props.chartType as FamilyChartType;
    if (!isNetwork(type)) {
      const frame = chartFrame(size, metrics);
      return chartEmptyScene(
        frame.size,
        frame.outer,
        CHART_INVALID_SETTINGS_TEXT,
        [
          {
            code: "chartType.unsupported",
            severity: "error",
            message: `network family does not draw ${String(props.chartType)}`,
            value: String(props.chartType),
          },
        ],
      );
    }
    return SCENES[type](categoryContext(props, rows, size, metrics, false));
  }),
  ...SAMPLES,
};
