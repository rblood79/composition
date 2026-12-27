/**
 * ADR-352 Phase 7 — 자리 모양의 입구 (그리는 쪽은 `families/skeleton.ts`, 받은 뒤에만 그린다). 두 소비자가 같은 함수를 부른다.
 */
import { chartFrame } from "./frame";
import { computeChartScene } from "./computeChartScene";
import { chartFamilyAvailable, getChartFamily } from "./families/registry";
import { r2 } from "./scales";
import { chartPendingScene } from "./sceneStates";
import type {
  ChartFamilyId,
  ChartMetrics,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartSize,
} from "./types";
import { chartFamilyOf } from "./types";

/** 데이터를 잇지도 넣지도 않은 차트의 글자. 조회가 빈 결과를 낸 「No data」 와 다르다. */
export const CHART_UNCONNECTED_TEXT = "No data connected";

/** 연결 · 데이터 파일 · 표본 행이 모두 없다. 연결한 차트는 행이 0 이어도 행 key 목록이 있다. */
export const chartUnconnected = (
  props: {
    dataKeys?: unknown;
    dataAsset?: unknown;
    dataBinding?: unknown;
    dataNotice?: unknown;
  },
  rows: readonly ChartRow[],
): boolean =>
  rows.length === 0 &&
  !props.dataKeys &&
  !props.dataAsset &&
  !props.dataBinding &&
  !props.dataNotice;

/** 자리 모양을 그리려면 아직 받아야 할 묶음. */
export function chartSkeletonMissing(props: {
  chartType?: unknown;
}): ChartFamilyId[] {
  const own = chartFamilyOf(props.chartType);
  return [...(own ? [own] : []), "skeleton" as const].filter(
    (id) => chartFamilyAvailable(id) && !getChartFamily(id),
  );
}

export function computeChartSkeletonScene(
  props: ChartProps,
  size: ChartSize,
  metrics: ChartMetrics,
  /** 가운데 글자 (Canvas 와 DOM 이 같이 그리는 것 — 조회 중 글자는 DOM 의 상태 영역이 적는다). */
  text?: string,
): ChartScene {
  const draw = getChartFamily("skeleton")?.skeleton;
  if (!draw || chartSkeletonMissing(props).length > 0) {
    const frame = chartFrame(size, metrics);
    return chartPendingScene(frame.size, frame.outer);
  }
  const scene = draw(computeChartScene, props, size, metrics);
  if (!text) return scene;
  const { outer } = chartFrame(size, metrics);
  return {
    ...scene,
    marks: [
      ...scene.marks,
      {
        kind: "text",
        x: r2(outer.x + outer.w / 2),
        y: r2(outer.y + outer.h / 2),
        text,
        anchor: "middle",
        baseline: "middle",
        role: "empty",
      },
    ],
  };
}
