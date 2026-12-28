/**
 * ADR-352 Phase 1-C — 가리킴 강조의 자리 계산 (범주 대상 · 다시 긋는 구간 · 범주 배지의 글자 칸과 세로 자리). scene 과 두
 * DOM host 만 읽는다 — 종류 표 (`hoverKinds.ts`) 와 나눈 것은 Publish 첫 로드에 계산이 실리지 않게 하기 위해서다
 * (`publishFirstLoad.build.test.ts`).
 */
import { CHART_GUIDE_TYPES, chartGuideOf } from "./hoverKinds";
import type {
  ChartPaintRole,
  AxisScene,
  ChartProps,
  ChartTarget,
  Rect,
} from "./types";

const BAND = "band-";

/** 범주 대상 (`band-<범주 index>`) 의 범주 index — 범주 대상이 아니면 null. */
export function chartBandTargetIndex(id: string): number | null {
  if (!id.startsWith(BAND)) return null;
  const ci = Number(id.slice(BAND.length));
  return Number.isInteger(ci) ? ci : null;
}

/**
 * 가리킴 강조가 계열 선을 다시 긋는 구간 — 가리킨 범주의 앞 · 뒤 **관측** 사이 (진행축), 교차축은 상자 전체. 앞 · 뒤는
 * 바로 옆 범주가 아니라 대상이 있는 가장 가까운 범주다 — 모든 계열이 빈 범주는 대상이 없어 (`connectNulls` 로 이어진
 * 선의 빈 자리) 옆 index 만 보면 구간이 사라진다. 끝 범주는 남은 한쪽만, 관측이 하나뿐이면 null.
 */
export function chartSpotlightClip(
  targets: readonly Pick<ChartTarget, "id" | "x" | "y">[],
  ci: number,
  horizontal: boolean,
  size: { width: number; height: number },
): Rect | null {
  const along = (t: { x: number; y: number }) => (horizontal ? t.y : t.x);
  let here: number | null = null;
  let before: { ci: number; at: number } | null = null;
  let after: { ci: number; at: number } | null = null;
  for (const target of targets) {
    const index = chartBandTargetIndex(target.id);
    if (index === null) continue;
    const at = along(target);
    if (index === ci) here = at;
    else if (index < ci) {
      if (!before || index > before.ci) before = { ci: index, at };
    } else if (!after || index < after.ci) after = { ci: index, at };
  }
  if (here === null) return null;
  const a = before?.at ?? here;
  const b = after?.at ?? here;
  const from = Math.min(a, b, here);
  const to = Math.max(a, b, here);
  if (!(to > from)) return null;
  return horizontal
    ? { x: 0, y: from, w: size.width, h: to - from }
    : { x: from, y: 0, w: to - from, h: size.height };
}

/** 가리킨 범주의 안내선 (`chartHoverGuide`). */
export interface ChartHoverGuide {
  /** 진행축 자리 px. */
  at: number;
  /** 안내선이 지나는 상자 — `point` 는 바닥선에서 가리킨 점까지. */
  plot: Rect;
  kind: "solid" | "plain" | "dashed" | "point";
  width: number;
  /** 봉의 방향 색 (candlestick). 없으면 축 색. */
  paint?: ChartPaintRole;
}

/**
 * 가리킨 범주의 안내선 — 두 DOM host 가 같이 읽는다 (`guideLine` · `guideWidth`, 없으면 가리킴 표시 방식). 범주 대상 (날짜로
 * 묶은 산점도 포함) 만. `point` 는 가리킨 점들 가운데 바닥선에서 가장 먼 점에서 끝난다.
 */
export function chartHoverGuide(
  props: ChartProps,
  target: ChartTarget | null,
  spotlight: boolean,
  plot: Rect,
): ChartHoverGuide | null {
  if (
    !target ||
    !props.showTooltip ||
    !CHART_GUIDE_TYPES.has(props.chartType) ||
    (!target.guide && chartBandTargetIndex(target.id) === null)
  )
    return null;
  // (제 안내선 구간을 실은 대상 — sparkline · candlestick: 그 구간 · 그 색.)
  const strip = target.guide;
  const kind = chartGuideOf(props, spotlight);
  if (kind === "none") return null;
  // (제 구간을 실은 종류는 늘 세로 — 종류를 바꾼 뒤 남은 방향 값을 읽지 않는다.)
  const horizontal = !strip && props.orientation === "horizontal";
  const own = props.guideWidth;
  const guide = {
    at: horizontal ? target.y : target.x,
    width:
      typeof own === "number" && Number.isFinite(own)
        ? Math.min(40, Math.max(1, own))
        : 1,
    ...(strip?.paint ? { paint: strip.paint } : {}),
  };
  if (strip) {
    const y = kind === "point" ? target.y : strip.y0;
    return {
      ...guide,
      kind,
      plot: { ...plot, y, h: Math.max(0, strip.y1 - y) },
    };
  }
  if (kind !== "point" || !target.points?.length)
    return { ...guide, plot, kind: kind === "point" ? "solid" : kind };
  if (horizontal) {
    const end = Math.max(...target.points.map((p) => p.x));
    return { ...guide, kind, plot: { ...plot, w: Math.max(0, end - plot.x) } };
  }
  const top = Math.min(...target.points.map((p) => p.y));
  return {
    ...guide,
    kind,
    plot: { ...plot, y: top, h: Math.max(0, plot.y + plot.h - top) },
  };
}

/**
 * 범주 배지가 설 세로 자리 — 가로로 놓인 범주 축 (아래 · 위) 눈금 글자 첫 줄의 가운데. 배지는 가린 눈금 글자를 그 자리에서
 * 대신한다 (참조 — 배지와 날짜 글자의 가운데가 같다). 눈금 글자를 내지 않거나 돌려 놓았으면 null — 호출부가 그림 영역
 * 바깥 (`spotlight.pillGap`) 에 세운다.
 */
export function chartPillCenter(
  axes: readonly AxisScene[],
  fontSize: number,
): number | null {
  const axis = axes.find((own) => own.axis === "x" && !own.secondary);
  let center: number | null = null;
  for (const tick of axis?.ticks ?? []) {
    if (tick.angle || tick.baseline === "middle") return null;
    const below = tick.baseline === "top";
    const own = tick.y + (below ? fontSize / 2 : -fontSize / 2);
    // 첫 줄 = 축선에 가장 가까운 줄 (시간축의 큰 단위 줄은 그 바깥이다).
    if (center === null || (below ? own < center : own > center)) center = own;
  }
  return center;
}
