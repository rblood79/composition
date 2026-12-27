/**
 * ADR-352 Phase 7 — 데이터가 없는 차트의 자리 모양. 그리는 차트만 받는 chunk 다. 장식이라 낭독 · 가리킴에 나가지 않고, 상태 글자는
 * `Chart` 의 상태 영역이 적는다.
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import {
  chartFamilyEpoch,
  chartFamilyError,
  chartSkeletonMissing,
  computeChartSkeletonScene,
  loadChartFamily,
  subscribeChartFamilies,
  type ChartMetrics,
  type ChartProps,
  type ChartSize,
} from "@composition/rendering";
import { prefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { renderChartScene } from "./svgDecorations";

/** 옅어졌다 돌아오는 한 번 — 화면의 모든 자리 모양이 같이 움직인다 (`skeletonAnimation.ts` 와 같은 방식). */
const PULSE_MS = 1600;
const FAINT = 0.45;

export function ChartSkeleton({
  props,
  size,
  metrics,
  moving,
  text,
}: {
  props: ChartProps;
  size: ChartSize;
  metrics: ChartMetrics;
  /** 조회 중 — 멈춘 모양은 연결 전이다. */
  moving: boolean;
  text?: string;
}) {
  const epoch = useSyncExternalStore(
    subscribeChartFamilies,
    chartFamilyEpoch,
    chartFamilyEpoch,
  );
  const missing = chartSkeletonMissing(props).filter(
    (id) => chartFamilyError(id) === undefined,
  );
  useEffect(() => {
    for (const id of missing) void loadChartFamily(id).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 빠진 이름의 글자가 목록을 덮는다
  }, [missing.join()]);
  const scene = useMemo(
    () => computeChartSkeletonScene(props, size, metrics, text),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- epoch: 묶음을 받으면 다시 계산한다
    [props, size, metrics, text, epoch],
  );
  const pulse = useCallback(
    (node: SVGGElement | null) => {
      if (!node || !moving || !node.animate || prefersReducedMotion()) return;
      const running = node.animate(
        [{ opacity: 1 }, { opacity: FAINT }, { opacity: 1 }],
        { duration: PULSE_MS, iterations: Infinity, easing: "ease-in-out" },
      );
      running.startTime = 0;
      return () => running.cancel();
    },
    [moving],
  );
  if (scene.pending) return null;
  return (
    <svg
      aria-hidden="true"
      data-chart-skeleton={moving ? "loading" : "placeholder"}
      width={size.width}
      height={size.height}
      style={{
        position: "absolute",
        inset: 0,
        fontSize: metrics.fontSize,
        pointerEvents: "none",
      }}
    >
      <g ref={pulse}>{renderChartScene(scene)}</g>
    </svg>
  );
}
