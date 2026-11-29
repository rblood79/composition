import React from "react";
import {
  CHART_OTHERS_COLOR_INDEX,
  barRectPath,
  chartPaintVar,
} from "@composition/rendering";
import type {
  ChartPaintRole,
  ChartScene,
  Mark,
  PathFillGradient,
  PathMark,
  TextMark,
} from "@composition/rendering";

/** ADR-306 — paint 역할 → 생성 CSS 변수 (`--chart-paint-<role>`, Skia 는 같은 rule 토큰). */
export function paintVar(role: ChartPaintRole): string {
  return chartPaintVar(role);
}
/** scene 의 series 인덱스 → CSS 변수. 1-based (shadcn `--chart-1..N` 관례). */
export function seriesVar(index: number): string {
  // ADR-211 others 범주 (`CHART_OTHERS_COLOR_INDEX` −1) — 팔레트가 아니라 `--chart-others`.
  if (index === CHART_OTHERS_COLOR_INDEX)
    return "var(--chart-others, currentColor)";
  return `var(--chart-series-${index + 1}, currentColor)`;
}

const ROLE_FILL: Record<TextMark["role"], string> = {
  tick: "var(--chart-axis, currentColor)",
  legend: "currentColor",
  empty: "var(--chart-axis, currentColor)",
  // 값 레이블은 데이터를 읽는 글자다 — 축 보조색이 아니라 본문 전경색.
  value: "currentColor",
  // ADR-217 — 기준선 라벨은 선과 같은 토큰.
  reference: "var(--chart-reference, currentColor)",
};

const ANCHOR_MAP = {
  start: "start",
  middle: "middle",
  end: "end",
} as const;

const BASELINE_MAP = {
  top: "hanging",
  middle: "central",
  bottom: "alphabetic",
} as const;

export function renderText(mark: TextMark, key: string): React.ReactElement {
  return (
    <text
      key={key}
      x={mark.x}
      y={mark.y}
      textAnchor={ANCHOR_MAP[mark.anchor]}
      dominantBaseline={BASELINE_MAP[mark.baseline]}
      fill={
        mark.paint !== undefined ? paintVar(mark.paint) : ROLE_FILL[mark.role]
      }
      // fontScale 은 부모 svg 의 font-size 기준 배율 — em 이라야 Skia 의
      //   metrics.fontSize 곱과 같은 값이 된다.
      fontSize={mark.fontScale ? `${mark.fontScale}em` : "inherit"}
    >
      {mark.text}
    </text>
  );
}

/** scene 의 채우기 gradient → SVG `linearGradient` (좌표는 scene px 그대로 — Skia shader 와 같은 두 점). */
export function AreaGradient({
  id,
  gradient,
  color,
}: {
  id: string;
  gradient: PathFillGradient;
  color: string;
}): React.ReactElement {
  return (
    <linearGradient
      id={id}
      gradientUnits="userSpaceOnUse"
      x1={gradient.x1}
      y1={gradient.y1}
      x2={gradient.x2}
      y2={gradient.y2}
    >
      {gradient.stops.map((stop, i) => (
        <stop
          key={i}
          offset={stop.offset}
          // 색은 CSS 변수라 속성이 아니라 style 로 준다 (속성은 `var()` 를 읽지 않는다).
          style={{ stopColor: color, stopOpacity: stop.opacity }}
        />
      ))}
    </linearGradient>
  );
}

/**
 * gradient 로 채운 사각형 (막대 — 2026-11-29). scene `RectMark.fillGradient` 와 Recharts 막대 shape 가 같이
 * 쓴다 — gradient id 는 요소마다 `useId`. 채우기 색이 없으면 gradient 도 없다.
 */
export function GradientRect({
  x,
  y,
  width,
  height,
  fill,
  gradient,
  className,
  stroke,
  strokeWidth,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  gradient: PathFillGradient;
  className?: string;
  stroke?: string;
  strokeWidth?: number | string;
}): React.ReactElement {
  const id = `chart-fill-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <>
      <defs>
        <AreaGradient id={id} gradient={gradient} color={fill} />
      </defs>
      <path
        className={className}
        d={barRectPath(x, y, width, height)}
        fill={`url(#${id})`}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    </>
  );
}

/** gradient 채우기 · 따로 긋는 선을 실은 path mark (면) — gradient id 는 요소마다 `useId`. */
function GradientPathMark({
  mark,
  fill,
  stroke,
}: {
  mark: PathMark;
  fill: string;
  stroke: string;
}): React.ReactElement {
  const id = `chart-fill-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // 채우기 색이 없으면 gradient 도 없다 — 색 없는 stop 은 검정으로 칠해진다 (Skia 도 색이 있을 때만).
  const gradient = fill === "none" ? undefined : mark.fillGradient;
  return (
    <>
      {gradient ? (
        <defs>
          <AreaGradient id={id} gradient={gradient} color={fill} />
        </defs>
      ) : null}
      <path
        d={mark.d}
        fill={gradient ? `url(#${id})` : fill}
        fillOpacity={
          gradient
            ? undefined
            : mark.fillPaint !== undefined
              ? (mark.fillOpacity ?? 1)
              : (mark.fillOpacity ?? 0.85)
        }
        fillRule={mark.fillRule}
        stroke={mark.strokeD === undefined ? stroke : "none"}
        strokeWidth={mark.strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={mark.dash ? mark.dash.join(" ") : undefined}
      />
      {mark.strokeD !== undefined && stroke !== "none" ? (
        <path
          d={mark.strokeD}
          fill="none"
          stroke={stroke}
          strokeWidth={mark.strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray={mark.dash ? mark.dash.join(" ") : undefined}
        />
      ) : null}
    </>
  );
}

export function renderMark(mark: Mark, key: string): React.ReactElement | null {
  switch (mark.kind) {
    case "rect":
      if (mark.fillGradient)
        return (
          <GradientRect
            key={key}
            x={mark.x}
            y={mark.y}
            width={mark.w}
            height={mark.h}
            fill={
              mark.fillPaint !== undefined
                ? paintVar(mark.fillPaint)
                : seriesVar(mark.seriesIndex)
            }
            gradient={mark.fillGradient}
          />
        );
      return (
        <rect
          key={key}
          x={mark.x}
          y={mark.y}
          width={mark.w}
          height={mark.h}
          fill={
            mark.fillPaint !== undefined
              ? paintVar(mark.fillPaint)
              : seriesVar(mark.seriesIndex)
          }
          fillOpacity={mark.fillOpacity}
        />
      );
    case "path": {
      // 면 (gradient 채우기 · 위 경계선만 긋기 — 2026-11-29) 은 요소 둘 + gradient 정의라 컴포넌트로 그린다.
      //   색 우선순위는 아래 일반 path 와 같다.
      const path =
        mark.fillGradient || mark.strokeD !== undefined ? (
          <GradientPathMark
            key={key}
            mark={mark}
            fill={
              mark.fillPaint !== undefined
                ? paintVar(mark.fillPaint)
                : mark.fillSeries !== undefined
                  ? seriesVar(mark.fillSeries)
                  : "none"
            }
            stroke={
              mark.strokePaint !== undefined
                ? paintVar(mark.strokePaint)
                : mark.strokeSeries !== undefined
                  ? seriesVar(mark.strokeSeries)
                  : "none"
            }
          />
        ) : (
          <path
            key={key}
            d={mark.d}
            fill={
              // ADR-306 — paint 역할 칠 (Skia `paintToken` 과 같은 우선순위 — 마지막에 덮는다).
              mark.fillPaint !== undefined
                ? paintVar(mark.fillPaint)
                : // 축 토큰 채우기 (ADR-207 radial 트랙) — Skia 의 fillRole 분기와 같은 규약.
                  mark.fillRole !== undefined
                  ? mark.fillRole === "grid"
                    ? "var(--chart-grid, currentColor)"
                    : "var(--chart-axis, currentColor)"
                  : mark.fillSeries !== undefined
                    ? seriesVar(mark.fillSeries)
                    : "none"
            }
            fillOpacity={
              mark.fillPaint !== undefined
                ? (mark.fillOpacity ?? 1)
                : mark.fillRole !== undefined
                  ? 0.35
                  : mark.fillSeries !== undefined
                    ? // ADR-217 — 산점도 점은 1 (Skia `fillAlpha` 와 같은 기본값 규약).
                      (mark.fillOpacity ?? 0.85)
                    : undefined
            }
            fillRule={mark.fillRule}
            stroke={
              mark.strokePaint !== undefined
                ? paintVar(mark.strokePaint)
                : // 격자·축 path (ADR-207 극좌표) 는 축 토큰 — Skia 쪽 `pushMark` 와 같은 규약.
                  mark.role !== undefined
                  ? mark.role === "grid"
                    ? "var(--chart-grid, currentColor)"
                    : "var(--chart-axis, currentColor)"
                  : mark.strokeSeries !== undefined
                    ? seriesVar(mark.strokeSeries)
                    : "none"
            }
            strokeWidth={
              mark.role !== undefined && mark.strokePaint === undefined
                ? (mark.strokeWidth ?? 1)
                : mark.strokeWidth
            }
            strokeLinejoin="round"
            strokeLinecap="round"
            // ADR-306 Phase 6 — 파선 (Skia `strokeDasharray` 와 같은 값).
            strokeDasharray={mark.dash ? mark.dash.join(" ") : undefined}
          />
        );
      // ADR-306 Phase 6 — 자르기 상자: 상자 크기의 중첩 svg (viewBox = 상자 → 좌표 그대로, 밖은 잘린다).
      //   clipPath id 를 만들지 않아 같은 페이지의 여러 차트가 id 로 부딪히지 않는다. Skia 는 `clipRect`.
      if (!mark.clip) return path;
      const c = mark.clip;
      return (
        <svg
          key={key}
          x={c.x}
          y={c.y}
          width={Math.max(0, c.w)}
          height={Math.max(0, c.h)}
          viewBox={`${c.x} ${c.y} ${Math.max(0, c.w)} ${Math.max(0, c.h)}`}
          overflow="hidden"
        >
          {path}
        </svg>
      );
    }
    case "line":
      return (
        <line
          key={key}
          x1={mark.x1}
          y1={mark.y1}
          x2={mark.x2}
          y2={mark.y2}
          stroke={
            mark.paint !== undefined
              ? paintVar(mark.paint)
              : mark.role === "grid"
                ? "var(--chart-grid, currentColor)"
                : mark.role === "reference"
                  ? "var(--chart-reference, currentColor)"
                  : "var(--chart-axis, currentColor)"
          }
          strokeWidth={mark.width ?? 1}
          strokeOpacity={mark.opacity}
          strokeLinecap={mark.width !== undefined ? "round" : undefined}
          // ADR-217 — 기준선 파선 (Skia `strokeDasharray` 와 같은 배열).
          strokeDasharray={mark.dash ? mark.dash.join(" ") : undefined}
        />
      );
    case "text":
      return renderText(mark, key);
    default:
      return null;
  }
}

/** scene → SVG 자식 목록. Skia primitive 와 **같은 순서** 로 그린다 (겹침 순서 대칭). */
export function renderChartScene(scene: ChartScene): React.ReactElement[] {
  const nodes: React.ReactElement[] = [];

  for (const axis of scene.axes) {
    axis.grid.forEach((line, i) => {
      const node = renderMark(line, `grid-${axis.axis}-${i}`);
      if (node) nodes.push(node);
    });
  }
  scene.marks.forEach((mark, i) => {
    const node = renderMark(mark, `mark-${i}`);
    if (node) nodes.push(node);
  });
  for (const axis of scene.axes) {
    if (axis.line) {
      const node = renderMark(axis.line, `axis-${axis.axis}`);
      if (node) nodes.push(node);
    }
    axis.ticks.forEach((tick, i) => {
      nodes.push(renderText(tick, `tick-${axis.axis}-${i}`));
    });
  }
  if (scene.legend) {
    scene.legend.items.forEach((item, i) => {
      const swatch = renderMark(item.swatch, `legend-swatch-${i}`);
      if (swatch) nodes.push(swatch);
      nodes.push(renderText(item.text, `legend-text-${i}`));
    });
  }

  return nodes;
}
