/**
 * Chart 의 저작 진입점 — 팔레트가 종류마다 한 항목으로 보인다 (ADR-209 · 306). 새 차트를 만들 때만 쓰는 값이라 catalog
 * 항목 (`componentCatalog.ts`) 에 싣지 않는다: 그 표는 Publish 도 받는다.
 */
import {
  CHART_DESCRIPTORS,
  createChartInitialProps,
} from "@composition/rendering";
import type { PanelMeta } from "./types";

export const CHART_CREATION_VARIANTS: NonNullable<
  PanelMeta["creationVariants"]
> = CHART_DESCRIPTORS.map((descriptor) => ({
  paletteId: descriptor.paletteId,
  label: descriptor.label,
  icon: descriptor.icon,
  searchLabels: descriptor.searchLabels,
  initialProps: {
    ...createChartInitialProps(descriptor.chartType, descriptor.paletteId),
  },
}));
