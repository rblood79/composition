/** ADR-352 Phase 3 — 두 DOM host 가 같이 쓰는 구간 도구 · 연동의 입구. 켠 차트만 chunk 를 받는다. */
import { lazy, Suspense, type ComponentProps } from "react";
import { chartRangeToolsOn, chartSyncGroup } from "@composition/rendering";
import type { ChartLinkProps } from "./ChartLink";
import type { ChartRangeToolsProps } from "./ChartRangeTools";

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
  return input.overview ||
    input.view.zoomed ||
    chartRangeToolsOn(input.props) ? (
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
