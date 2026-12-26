/**
 * ADR-306 Phase 4 — matrix family (breakdown §2.2 #29 ~ #32): heatmap · calendar · candlestick ·
 * parallel — 행 하나가 칸 · 봉 · 선 하나인 종류. chunk 하나 (`registry.ts` 의 `import("./matrix")`).
 *
 * 칸 합계 · 이동평균은 원본 행 전체로 낸다 (`categoryContext(…, capRows = false)`) — 그리는 요소만
 * 종류마다 줄인다 (heatmap 칸 2px · calendar 해 · candlestick 봉 합치기 · parallel 선 1,500).
 *
 * 표본 행은 ztd-charts 0.5.0 (`3c4376c`, MIT — `src/spec/samples.ts`) 의 생성식을 그대로 쓴다.
 * calendar 표본은 날짜를 UTC 로 만든다 (timezone 과 무관 — breakdown §7.1).
 */
import { chartFrame } from "../../frame";
import {
  CHART_INVALID_SETTINGS_TEXT,
  chartEmptyScene,
} from "../../sceneStates";
import type { FamilyChartType } from "../../types";
import { categoryContext, type CategoryContext } from "../category/common";
import type { ChartFamily } from "../types";
import { SAMPLES } from "../matrixSamples";
import { calendarScene, heatmapScene } from "./grid";
import { parallelScene } from "./parallel";
import { candlestickScene } from "./price";
import { withRowPolicy } from "../rowPolicy";
import { layerItems } from "../category/layerItems";

export const MATRIX_TYPES = [
  "heatmap",
  "calendar",
  "candlestick",
  "parallel",
] as const;
type MatrixType = (typeof MATRIX_TYPES)[number];
const isMatrix = (type: FamilyChartType): type is MatrixType =>
  (MATRIX_TYPES as readonly string[]).includes(type);

const SCENES: Record<
  MatrixType,
  (ctx: CategoryContext) => ReturnType<typeof heatmapScene>
> = {
  heatmap: heatmapScene,
  calendar: calendarScene,
  candlestick: candlestickScene,
  parallel: parallelScene,
};

export const matrixFamily: ChartFamily = {
  id: "matrix",
  // ADR-328 Phase 4 — candlestick base 의 레이어 표식 항목 (`!item`).
  layerItems,
  buildScene: withRowPolicy((props, rows, size, metrics) => {
    const type = props.chartType as FamilyChartType;
    if (!isMatrix(type)) {
      const frame = chartFrame(size, metrics);
      return chartEmptyScene(
        frame.size,
        frame.outer,
        CHART_INVALID_SETTINGS_TEXT,
        [
          {
            code: "chartType.unsupported",
            severity: "error",
            message: `matrix family does not draw ${String(props.chartType)}`,
            value: String(props.chartType),
          },
        ],
      );
    }
    return SCENES[type](categoryContext(props, rows, size, metrics, false));
  }),
  ...SAMPLES,
};
