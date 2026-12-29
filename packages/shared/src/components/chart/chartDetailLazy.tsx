/**
 * ADR-352 Phase 2 — 두 DOM host 가 같이 쓰는 툴팁 · 고정의 입구. 상세 설정을 켠 차트 (`chartDetailOn`) 만 상세 chunk 를
 * 받고, 받는 동안은 기본 툴팁을 그린다.
 */
import { ChunkBoundary } from "../../chunk/ChunkBoundary";
import { chunkLazy } from "../../chunk/chunkLazy";
import { chartPartFailure } from "./chartPartFailure";
import { chartDetailOn } from "@composition/rendering";
import type { ChartDetailInput } from "./ChartDetail";
import type { ChartPinControl } from "./ChartDetail";
import { ChartTargetTooltip } from "./chartTargets";

const DetailTooltip = chunkLazy(() =>
  import("./ChartDetail").then((m) => ({ default: m.ChartDetailTooltip })),
);
const PinControl = chunkLazy(() =>
  import("./ChartDetail").then((m) => ({ default: m.ChartPinControl })),
);

export function ChartHoverTooltip({
  detail,
  plot,
  horizontal,
  pinned,
  ...tip
}: Parameters<typeof ChartTargetTooltip>[0] & {
  detail: ChartDetailInput;
  plot: { x: number; y: number; w: number; h: number };
  horizontal: boolean;
  /** 고정한 동안은 대화상자가 값을 보인다 — 툴팁은 그리지 않는다 (축 배지 · 가운데 값은 남는다). */
  pinned: boolean;
}) {
  const basic = pinned ? null : <ChartTargetTooltip {...tip} />;
  return chartDetailOn(detail.props) ? (
    <ChunkBoundary fallback={basic} failed="fallback">
      <DetailTooltip
        {...tip}
        {...detail}
        plot={plot}
        horizontal={horizontal}
        pinned={pinned}
      />
    </ChunkBoundary>
  ) : (
    basic
  );
}

export function ChartPinButton(input: Parameters<typeof ChartPinControl>[0]) {
  return input.props.tooltipPin === true && input.props.showTooltip ? (
    <ChunkBoundary fallback={null} failed={chartPartFailure("right")}>
      <PinControl {...input} />
    </ChunkBoundary>
  ) : null;
}
