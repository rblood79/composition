/**
 * ADR-352 Phase 7-B — 항목마다의 모양 (`seriesConfig[]` 의 색 · 이어지는 색 · 무늬 · 선 두께). 계열 · 범주 · 노드 · 경로 · 부호 ·
 * 단계가 모두 같은 표를 읽는다 — key 만 다르다 (`seriesIdentity` · `chartCategoryIdentity` · `chartPathIdentity` ·
 * `chartSignIdentity` · `chartLevelIdentity`).
 */
import {
  resolveSeriesConfig,
  type ResolvedSeriesConfig,
} from "../presentation";
import type {
  ChartPaintRole,
  ChartProps,
  PathFillGradient,
  PathMark,
  RectMark,
} from "../types";

export type ChartItemLook = ResolvedSeriesConfig;

/** 항목 identity → 모양. 적은 항목만 있다. */
export function chartItemLooks(
  props: Pick<ChartProps, "seriesConfig">,
  palette: number,
): ReadonlyMap<string, ChartItemLook> {
  return new Map(
    resolveSeriesConfig(props.seriesConfig, Math.max(1, palette)).map(
      (entry) => [entry.key, entry],
    ),
  );
}

/**
 * 색 여럿을 고르게 잇는 gradient — `from` 은 첫 색, `to` 는 마지막 색의 자리 (scene px). `opacity` 는 두 끝의 불투명도
 * (사이는 그 사이 값). 원형이면 `from` 이 중심이고 `to` 까지가 반지름이다.
 */
export function rampGradient(
  colors: readonly (number | ChartPaintRole)[],
  from: readonly [number, number],
  to: readonly [number, number],
  opacity: readonly [number, number] = [1, 1],
  shape?: "radial",
): PathFillGradient {
  const last = Math.max(1, colors.length - 1);
  return {
    ...(shape ? { shape } : {}),
    x1: from[0],
    y1: from[1],
    x2: to[0],
    y2: to[1],
    stops: colors.map((color, i) => ({
      offset: i / last,
      opacity: opacity[0] + ((opacity[1] - opacity[0]) * i) / last,
      ...(typeof color === "number" ? { series: color } : { paint: color }),
    })),
  };
}

/**
 * 채운 표식에 항목의 모양을 싣는다 — 이어지는 색은 `from` → `to` 로, 무늬는 그대로. 색 하나는 부르는 쪽이 이미 칠했다.
 * 적은 것이 없으면 같은 표식이다.
 */
export function withItemLook<M extends RectMark | PathMark>(
  mark: M,
  look: ChartItemLook | undefined,
  /** 이어지는 색의 첫 색 — 항목의 지금 칠 (팔레트 자리 · 역할). */
  color: number | ChartPaintRole,
  from: readonly [number, number],
  to: readonly [number, number],
  shape?: "radial",
): M {
  if (!look?.ramp && !look?.pattern) return mark;
  const opacity = mark.fillOpacity ?? 1;
  return {
    ...mark,
    ...(look.pattern ? { fillPattern: look.pattern } : {}),
    ...(look.ramp
      ? {
          fillGradient: rampGradient(
            [color, ...look.ramp],
            from,
            to,
            [opacity, opacity],
            shape,
          ),
        }
      : {}),
  };
}
