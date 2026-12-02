/**
 * ADR-306 Phase 6 — 범위 선택 (`brush`) · 동기화 (`syncId`) 를 읽는 종류. `authoring.ts` 에서 옮겼다 (ADR-327 Phase 2 —
 * scene 이 대상을 낼지 판정할 때 읽는데, `authoring.ts` 는 `computeChartScene` 을 import 해 순환이 된다).
 */
import type { ChartProps, ChartType } from "./types";

export const CHART_BRUSH_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "bar",
  "candlestick",
]);

/** 범위 선택 방식 — 읽는 종류 (`brush` 옵션이 있는 종류) 이고 select · zoom 일 때만, 아니면 null. */
export function chartBrushMode(
  props: Pick<ChartProps, "chartType" | "brush">,
): "select" | "zoom" | null {
  return CHART_BRUSH_TYPES.has(props.chartType) &&
    (props.brush === "select" || props.brush === "zoom")
    ? props.brush
    : null;
}

/** 동기화 묶음 이름 — 읽는 종류이고 비어 있지 않을 때만, 아니면 "". */
export function chartSyncGroup(
  props: Pick<ChartProps, "chartType" | "syncId">,
): string {
  return CHART_BRUSH_TYPES.has(props.chartType) &&
    typeof props.syncId === "string" &&
    props.syncId.trim() !== ""
    ? props.syncId
    : "";
}

/**
 * ADR-327 Phase 2 (breakdown §5 「대상 생성 조건」) — scene 이 hover · 키보드 · 선택 대상 (`ChartScene.targets`) 을 내는가:
 * 툴팁 · 선택 · 규칙 (`interactive` — DOM host 가 준다) · 범위 선택 · 동기화. 종류마다 더하는 조건 (bar 배경 막대 ·
 * family 의 focus 표식) 은 그 자리에서 더한다. Canvas 는 대상을 읽지 않는다.
 */
export function chartPropsWantTargets(
  props: Pick<
    ChartProps,
    | "chartType"
    | "showTooltip"
    | "interactive"
    | "selectionMode"
    | "brush"
    | "syncId"
  >,
): boolean {
  return (
    props.showTooltip ||
    props.interactive === true ||
    props.selectionMode === "single" ||
    props.selectionMode === "multiple" ||
    chartBrushMode(props) !== null ||
    chartSyncGroup(props) !== ""
  );
}
