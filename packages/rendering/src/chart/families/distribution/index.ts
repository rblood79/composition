/**
 * ADR-306 Phase 4 — distribution family (breakdown §2.2 #25 ~ #28): histogram · box · beeswarm ·
 * ridgeline. chunk 하나 (`registry.ts` 의 `import("./distribution")`) — 통계 · 계산 · 표본은 첫 화면
 * 번들 밖이다.
 *
 * 분포 통계는 원본 행 전체로 낸다 (`categoryContext(…, capRows = false)` — 잘린 표본으로 분위를 내지
 * 않는다, breakdown §4.2). 그리는 요소 (점 · 그룹) 만 종류마다 줄이고 진단한다.
 *
 * 표본 행은 ztd-charts 0.5.0 (`3c4376c`, MIT — `src/spec/samples.ts`) 의 생성식 (seed 난수 + 정규 분포) 을
 * 그대로 쓰되, 문서에 저장되는 행 수를 줄이려고 표본 수를 줄였다 — histogram 320 → 200 · box 그룹당 80 → 30 ·
 * ridgeline 120 → 30 (Library 의 Types 카드도 이 행을 저장한다 — 사용자 원칙
 * 「Builder 의 데이터 행 = 디자인 표본」).
 */
import { chartFrame } from "../../frame";
import {
  CHART_INVALID_SETTINGS_TEXT,
  chartEmptyScene,
} from "../../sceneStates";
import type { FamilyChartType } from "../../types";
import { categoryContext, type CategoryContext } from "../category/common";
import type { ChartFamily } from "../types";
import { SAMPLES } from "../distributionSamples";
import { histogramScene } from "./histogram";
import { beeswarmScene, boxScene, ridgelineScene } from "./spread";
import { withRowPolicy } from "../rowPolicy";
import { layerItems } from "../category/layerItems";

export const DISTRIBUTION_TYPES = [
  "histogram",
  "box",
  "beeswarm",
  "ridgeline",
] as const;
type DistributionType = (typeof DISTRIBUTION_TYPES)[number];
const isDistribution = (type: FamilyChartType): type is DistributionType =>
  (DISTRIBUTION_TYPES as readonly string[]).includes(type);

const SCENES: Record<
  DistributionType,
  (ctx: CategoryContext) => ReturnType<typeof histogramScene>
> = {
  histogram: histogramScene,
  box: boxScene,
  beeswarm: beeswarmScene,
  ridgeline: ridgelineScene,
};

export const distributionFamily: ChartFamily = {
  id: "distribution",
  // ADR-328 Phase 4 — box base 의 레이어 표식 항목 (`!item`).
  layerItems,
  buildScene: withRowPolicy((props, rows, size, metrics) => {
    const type = props.chartType as FamilyChartType;
    if (!isDistribution(type)) {
      const frame = chartFrame(size, metrics);
      return chartEmptyScene(
        frame.size,
        frame.outer,
        CHART_INVALID_SETTINGS_TEXT,
        [
          {
            code: "chartType.unsupported",
            severity: "error",
            message: `distribution family does not draw ${String(props.chartType)}`,
            value: String(props.chartType),
          },
        ],
      );
    }
    return SCENES[type](categoryContext(props, rows, size, metrics, false));
  }),
  ...SAMPLES,
};
