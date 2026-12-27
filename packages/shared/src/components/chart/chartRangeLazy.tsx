/** ADR-352 Phase 3 — 두 DOM host 가 같이 쓰는 구간 도구 · 연동의 입구. 켠 차트만 chunk 를 받는다. */
import { lazy, Suspense, type ComponentProps } from "react";
import {
  chartSyncGroup,
  chartToolsOn,
  type ChartScene,
} from "@composition/rendering";
import type { ChartLinkProps } from "./ChartLink";
import type { ChartRangeToolsProps } from "./ChartRangeTools";
import type { ChartExportKit } from "./source/chartSource";
import { renderChartScene } from "./svgDecorations";
import {
  backdropOf,
  chartInkKey,
  rgbaOf,
  useChartInks,
  type ChartInkSpot,
} from "./useChartInks";

const parts = () => import("./chartRangeParts");
const Tools = lazy(() => parts().then((m) => ({ default: m.ChartRangeTools })));
const Link = lazy(() => parts().then((m) => ({ default: m.ChartLink })));
const Marks = lazy(() => parts().then((m) => ({ default: m.ChartBandMarks })));

/** 범위 선택 · 묶음을 켠 차트에 늘 둔다 — 끌기 전에 받아 둔다. */
export function ChartBand(input: ComponentProps<typeof Marks>) {
  return (
    <Suspense fallback={null}>
      <Marks {...input} />
    </Suspense>
  );
}

export function ChartRangeControls(input: ChartRangeToolsProps) {
  return input.overview || input.view.zoomed || chartToolsOn(input.props) ? (
    <Suspense fallback={null}>
      <Tools {...input} />
    </Suspense>
  ) : null;
}

export function ChartLinked(input: ChartLinkProps) {
  return input.reports || chartSyncGroup(input.props) ? (
    <Suspense fallback={null}>
      <Link {...input} />
    </Suspense>
  ) : null;
}

/** 장면이 칠 위 글자를 얹은 자리 (`TextMark.inkOn`). */
export function chartInkSpots(scene: ChartScene): ChartInkSpot[] {
  const spots = new Map<string, ChartInkSpot>();
  for (const m of scene.marks)
    if (m.kind === "text" && m.inkOn !== undefined)
      spots.set(chartInkKey(m.inkOn, m.inkAlpha), {
        index: m.inkOn,
        ...(m.inkAlpha !== undefined ? { alpha: m.inkAlpha } : {}),
      });
  return [...spots.values()];
}

/** ADR-352 Phase 5 — 내려받기가 그리는 장면: 화면과 같은 그리기, 가리킨 것 없이. */
function StillScene({ scene }: { scene: ChartScene }) {
  const { inks, attach } = useChartInks(chartInkSpots(scene));
  return (
    <g ref={attach}>
      {renderChartScene(scene, (n, alpha) => inks.get(chartInkKey(n, alpha)))}
    </g>
  );
}

export const CHART_EXPORT_KIT: ChartExportKit = {
  Scene: StillScene,
  rgbaOf,
  backdropOf,
};
