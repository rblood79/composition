/**
 * 두 DOM host 가 같이 쓰는 가리킴 강조의 입구 — 강조를 켠 차트만 그림 부품 (`chartHoverParts.tsx`) 을 받는다. 받지 못해도 차트와
 * 툴팁은 그대로다 (강조만 없다).
 */
import { useEffect } from "react";
import type { ChartProps } from "@composition/rendering";
import { createLazyParts } from "../../utils/lazyParts";

const { part, request } = createLazyParts(() => import("./chartHoverParts"));

/** 강조 · 배지 · 안내선을 켠 차트는 가리키기 전에 받아 둔다. (늘 강조하는 종류는 흐림과 다시 그리는 표식뿐이라 받지 않는다.) */
export function useChartHoverParts(
  props: Pick<
    ChartProps,
    "showTooltip" | "hoverStyle" | "axisBadge" | "guideLine"
  >,
): void {
  const on =
    props.showTooltip === true &&
    (props.hoverStyle ?? props.axisBadge ?? props.guideLine) !== undefined;
  useEffect(() => {
    if (on) request();
  }, [on]);
}

export const ChartSpotlightGuide = part("ChartSpotlightGuide");
export const ChartSpotlightLines = part("ChartSpotlightLines");
export const ChartSpotlightPill = part("ChartSpotlightPill");
export const ChartSpotlightRules = part("ChartSpotlightRules");
export const ChartPointBlurFilter = part("ChartPointBlurFilter");
export const ChartShapeFocus = part("ChartShapeFocus");
export const ChartCellGrow = part("ChartCellGrow");
export const RingFocus = part("RingFocus");
