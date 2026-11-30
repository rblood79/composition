import React from "react";
import {
  CHART_GLOW_SIGMA,
  CHART_OTHERS_COLOR_INDEX,
  CHART_STRIPE_SPACING,
  CHART_STRIPE_WIDTH,
  barRectPath,
  chartInkCss,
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

/** 칠 위 글자색 — 시리즈 자리 → 렌더 뒤 실제 계산값으로 고른 색 (`useChartInks`). 없으면 CSS 상대 색. */
export type ChartInkOf = (seriesIndex: number) => string | undefined;

export function renderText(
  mark: TextMark,
  key: string,
  inkOf?: ChartInkOf,
): React.ReactElement {
  return (
    <text
      key={key}
      x={mark.x}
      y={mark.y}
      textAnchor={ANCHOR_MAP[mark.anchor]}
      dominantBaseline={BASELINE_MAP[mark.baseline]}
      fill={
        // 칠 위 글자 — 그 칠의 실제 색에서 검정 · 흰색 (Skia 와 같은 식, `chartInkCss`).
        mark.inkOn !== undefined
          ? (inkOf?.(mark.inkOn) ?? chartInkCss(seriesVar(mark.inkOn)))
          : mark.paint !== undefined
            ? paintVar(mark.paint)
            : ROLE_FILL[mark.role]
      }
      // fontScale 은 부모 svg 의 font-size 기준 배율 — em 이라야 Skia 의
      //   metrics.fontSize 곱과 같은 값이 된다.
      fontSize={mark.fontScale ? `${mark.fontScale}em` : "inherit"}
      // 세어 올리는 숫자 (`TextMark.count`) — 진입 animation 이 이 표시로 찾는다 (`useChartCount`).
      {...(mark.count
        ? {
            "data-chart-count-from": mark.count.from,
            "data-chart-count-to": mark.count.to,
            // 마지막 글자 — 세기가 끝나거나 멈출 때 돌아갈 글자 (React 가 값이 바뀌면 같이 고친다).
            "data-chart-count-text": mark.text,
          }
        : {})}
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
  const stops = gradient.stops.map((stop, i) => (
    <stop
      key={i}
      offset={stop.offset}
      // 색은 CSS 변수라 속성이 아니라 style 로 준다 (속성은 `var()` 를 읽지 않는다). stop 이 팔레트 자리를 들면
      //   (sankey 흐름 — 출발 → 도착 색) 그 색.
      style={{
        stopColor: stop.series !== undefined ? seriesVar(stop.series) : color,
        stopOpacity: stop.opacity,
      }}
    />
  ));
  // 둥근 gradient (radar 채우기 — 2026-11-30): (`x1`,`y1`) 중심, 반지름 = (`x2`,`y2`) 까지 (Skia `MakeRadialGradient`).
  if (gradient.shape === "radial")
    return (
      <radialGradient
        id={id}
        gradientUnits="userSpaceOnUse"
        cx={gradient.x1}
        cy={gradient.y1}
        r={Math.hypot(gradient.x2 - gradient.x1, gradient.y2 - gradient.y1)}
      >
        {stops}
      </radialGradient>
    );
  return (
    <linearGradient
      id={id}
      gradientUnits="userSpaceOnUse"
      x1={gradient.x1}
      y1={gradient.y1}
      x2={gradient.x2}
      y2={gradient.y2}
    >
      {stops}
    </linearGradient>
  );
}

/** 자라는 막대의 표시 + 기준점 (요소 자기 상자의 왼쪽 가운데 — `transform-box: fill-box`). */
function growProps(grow: "x" | undefined): {
  "data-chart-grow"?: "x";
  style?: React.CSSProperties;
} {
  return grow === "x"
    ? {
        "data-chart-grow": "x",
        style: { transformBox: "fill-box", transformOrigin: "left center" },
      }
    : {};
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
  stripesMask,
  glow,
  barMark,
  grow,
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
  /** 빗금 mask id (`ChartStripesDefs` — `fillPattern: "stripes"`) */
  stripesMask?: string;
  /** 둘레 번짐 (`glow`) */
  glow?: boolean;
  /**
   * 막대 표시 (`data-chart-bar` — `chartBarMark`: 차트 고유 id + 범주 자리). hover 한 범주의 막대를 밝히는 규칙이
   * 가리킨다 (`ChartActiveBars`) — 차트 id 가 들어 있어 같은 문서의 다른 차트 막대는 맞지 않는다.
   */
  barMark?: string;
  /** 진입 때 왼쪽 끝부터 자란다 (`RectMark.grow` — `FamilySceneHost` 가 `data-chart-grow` 를 찾아 움직인다). */
  grow?: "x";
}): React.ReactElement {
  const id = `chart-fill-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <>
      <defs>
        <AreaGradient id={id} gradient={gradient} color={fill} />
        {glow ? (
          <ChartGlowDefs
            id={`${id}-glow`}
            color={fill}
            region={{
              x: Math.min(x, x + width),
              y: Math.min(y, y + height),
              w: Math.abs(width),
              h: Math.abs(height),
            }}
          />
        ) : null}
      </defs>
      <path
        className={className}
        d={barRectPath(x, y, width, height)}
        fill={`url(#${id})`}
        stroke={stroke}
        strokeWidth={strokeWidth}
        mask={stripesMask ? `url(#${stripesMask})` : undefined}
        filter={glow ? `url(#${id}-glow)` : undefined}
        {...(barMark !== undefined ? { "data-chart-bar": barMark } : {})}
        {...growProps(grow)}
      />
    </>
  );
}

/**
 * 번짐 filter (`<filter id>`) — SVG `feDropShadow` (σ `CHART_GLOW_SIGMA`, 색 = 칠의 색, sRGB — Skia `withGlow` 의
 * 흐린 사본과 같은 단면). CSS `filter: drop-shadow()` 를 쓰지 않는다 — WebKit 은 SVG 요소에 그것을 그리지 않는다.
 * 영역은 `region` (scene px) 을 3σ 넓힌 상자 (`userSpaceOnUse` — 기본 영역은 bbox 의 10 % 라 납작한 선의 번짐이 잘린다).
 */
export function ChartGlowDefs({
  id,
  color,
  region,
}: {
  id: string;
  color: string;
  region: { x: number; y: number; w: number; h: number };
}): React.ReactElement {
  const pad = CHART_GLOW_SIGMA * 3;
  return (
    <filter
      id={id}
      filterUnits="userSpaceOnUse"
      x={region.x - pad}
      y={region.y - pad}
      width={region.w + pad * 2}
      height={region.h + pad * 2}
      colorInterpolationFilters="sRGB"
    >
      <feDropShadow
        dx={0}
        dy={0}
        stdDeviation={CHART_GLOW_SIGMA}
        // 색은 CSS 변수라 속성이 아니라 style 로 준다 (`AreaGradient` 의 stop 색과 같은 이유).
        style={{ floodColor: color }}
      />
    </filter>
  );
}

/**
 * 빗금 mask (`<mask id="{id}">`) — 원점 기준 45° 로 기운 1px 흰 띠가 4px 마다 (reaviz `Stripes` 와 같은 pattern:
 * 4 × 4 tile · `rotate(45)` · 폭 1 rect). 칠한 요소에 `mask="url(#id)"` 를 주면 빗금에만 칠이 남는다 — Skia 는
 * 같은 줄을 `chartStripeLines` 로 긋는다. mask 영역은 좌표 전체 (`userSpaceOnUse`, 큰 상자).
 */
export function ChartStripesDefs({ id }: { id: string }): React.ReactElement {
  const big = 100000;
  return (
    <>
      <pattern
        id={`${id}-pattern`}
        width={CHART_STRIPE_SPACING}
        height={CHART_STRIPE_SPACING}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect
          width={CHART_STRIPE_WIDTH}
          height={CHART_STRIPE_SPACING}
          fill="white"
        />
      </pattern>
      <mask
        id={id}
        maskUnits="userSpaceOnUse"
        x={-big}
        y={-big}
        width={big * 2}
        height={big * 2}
      >
        <rect
          x={-big}
          y={-big}
          width={big * 2}
          height={big * 2}
          fill={`url(#${id}-pattern)`}
        />
      </mask>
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
  // 빗금 (`fillPattern` — 2026-11-30) 은 채우기에만 — 선은 따로 긋는다 (mask 가 선까지 자르지 않게, Skia 도
  //   채우기 그리기에만 빗금). 번짐 (`glow`) 은 선을 긋는 요소에 (Skia `withGlow` 와 같다).
  const stripes = gradient !== undefined && mark.fillPattern === "stripes";
  const strokeD =
    mark.strokeD ?? (stripes && stroke !== "none" ? mark.d : undefined);
  const glow = mark.glow && stroke !== "none" ? `url(#${id}-glow)` : undefined;
  const half = (mark.strokeWidth ?? 1) / 2;
  return (
    <>
      {gradient || glow ? (
        <defs>
          {gradient ? (
            <AreaGradient id={id} gradient={gradient} color={fill} />
          ) : null}
          {stripes ? <ChartStripesDefs id={`${id}-mask`} /> : null}
          {glow ? (
            <ChartGlowDefs
              id={`${id}-glow`}
              color={stroke}
              region={{
                x: mark.bbox.x - half,
                y: mark.bbox.y - half,
                w: mark.bbox.w + half * 2,
                h: mark.bbox.h + half * 2,
              }}
            />
          ) : null}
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
        stroke={strokeD === undefined ? stroke : "none"}
        strokeWidth={mark.strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={mark.dash ? mark.dash.join(" ") : undefined}
        mask={stripes ? `url(#${id}-mask)` : undefined}
        filter={strokeD === undefined ? glow : undefined}
      />
      {strokeD !== undefined && stroke !== "none" ? (
        <path
          d={strokeD}
          fill="none"
          stroke={stroke}
          strokeWidth={mark.strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray={mark.dash ? mark.dash.join(" ") : undefined}
          filter={glow}
        />
      ) : null}
    </>
  );
}

export function renderMark(
  mark: Mark,
  key: string,
  inkOf?: ChartInkOf,
): React.ReactElement | null {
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
            grow={mark.grow}
          />
        );
      return (
        <rect
          {...growProps(mark.grow)}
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
      //   색 우선순위는 아래 일반 path 와 같다. 번짐 (`glow`) 을 실은 선 (나눠 칠한 시리즈) 도 같은 컴포넌트.
      const path =
        mark.fillGradient || mark.strokeD !== undefined || mark.glow ? (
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
                    : mark.role === "reference"
                      ? "var(--chart-reference, currentColor)"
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
      return renderText(mark, key, inkOf);
    default:
      return null;
  }
}

/** scene → SVG 자식 목록. Skia primitive 와 **같은 순서** 로 그린다 (겹침 순서 대칭). */
export function renderChartScene(
  scene: ChartScene,
  inkOf?: ChartInkOf,
): React.ReactElement[] {
  const nodes: React.ReactElement[] = [];

  for (const axis of scene.axes) {
    axis.grid.forEach((line, i) => {
      const node = renderMark(line, `grid-${axis.axis}-${i}`);
      if (node) nodes.push(node);
    });
  }
  scene.marks.forEach((mark, i) => {
    const node = renderMark(mark, `mark-${i}`, inkOf);
    if (node) nodes.push(node);
  });
  for (const axis of scene.axes) {
    if (axis.line) {
      const node = renderMark(axis.line, `axis-${axis.axis}`);
      if (node) nodes.push(node);
    }
    (axis.tickMarks ?? []).forEach((mark, i) => {
      const node = renderMark(mark, `tick-mark-${axis.axis}-${i}`);
      if (node) nodes.push(node);
    });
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
