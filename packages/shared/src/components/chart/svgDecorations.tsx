import React from "react";
import { useLocale } from "react-aria-components/I18nProvider";
import { chartStateText } from "../../i18n/chartStateText";
import {
  CHART_OTHERS_COLOR_INDEX,
  chartToneOfColor,
  CHART_PATTERN_TILES,
  CHART_STRIPE_SPACING,
  CHART_STRIPE_WIDTH,
  activeDotGlyphPath,
  barRectPath,
  type BarCorners,
  chartGlow,
  chartBandTargetIndex,
  legendItemKey,
  chartGlowPad,
  chartInkCss,
  chartPaintVar,
} from "@composition/rendering";
import type {
  ChartActivePoint,
  ChartGlowSpec,
  ChartMetrics,
  ChartHint,
  ChartMarkPattern,
  ChartPaintRole,
  ChartScene,
  ChartSpotlight,
  ChartTarget,
  ChartType,
  LegendItem,
  LegendScene,
  LineMark,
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
  const tone = chartToneOfColor(index);
  if (tone) return paintVar(tone);
  return `var(--chart-series-${index + 1}, currentColor)`;
}

/**
 * 가리킴 강조에서 막대 값 끝 점의 테두리 색 — 차트 바탕색 (rule `chart.spotlightRing` → `--chart-spotlight-ring`). 변수가
 * 없는 문서에서는 점 고리 색으로 물러난다.
 */
export const CHART_SPOTLIGHT_RING = `var(--chart-spotlight-ring, ${chartPaintVar("halo")})`;

/**
 * ADR-352 Phase 0R — 가리킨 대상의 활성점 (직교 선 · 면). 두 DOM host 가 같은 층으로 그린다: 자리 · 색은 scene 이 대상에 실은
 * 값 (`ChartTarget.points`) 이라 대상 hook 이 정한 범주 하나에서 안내선 · 툴팁과 같이 움직이고, 선을 나눠 칠해도 계열색이
 * 남는다. 모양은 지금 그대로 — 반지름 = 점 반지름 · 고리 = halo 색에 표식 선 굵기 (rule `chart.metrics` · paint 토큰).
 */
const pointVar = (point: ChartActivePoint) =>
  point.paint ? paintVar(point.paint) : seriesVar(point.series);

export function ChartActivePoints({
  points,
  radius,
  ringWidth,
  ringColor,
  halo,
  glyph,
  hollow = false,
  focus = null,
}: {
  points: readonly ChartActivePoint[];
  /**
   * 키보드로 가리킨 부분의 점 (`points` 의 index — `chartPartPoint`). 있으면 점 둘레의 표식 (`glyph` · `halo`) 을 이
   * 점에만 그린다 — 한 날짜 · 범주의 점들 가운데 Space · Enter 가 고를 점이 보인다. 없으면 모든 점에 (지금 모양).
   */
  focus?: number | null;
  radius: number;
  ringWidth: number;
  /** 테두리 색 (CSS) — 없으면 점 고리 색 (`halo`). 가리킴 강조의 막대 · 산점도 점은 차트 바탕색 (`CHART_SPOTLIGHT_RING`). */
  ringColor?: string;
  /**
   * 점 아래에 다시 그리는 표식 (가리킴 강조의 산점도 — 그린 점 + 고리를 키운 것, `activeDotGlyphPath`). 흐려진 점 구름
   * 위에서 가리킨 점만 또렷하다.
   */
  glyph?: (point: ChartActivePoint) => string;
  /**
   * 점 둘레의 옅은 원 (ADR-352 Phase 1-C — 가리킴 강조 `hoverStyle: spotlight`, rule `chart.spotlight`). 계열색에 이
   * 불투명도로 점 아래에 그린다. 없으면 점만 (지금 모양).
   */
  halo?: { radius: number; opacity: number };
  /** 속이 빈 고리 (`hoverPoint: ring`) — 테두리가 계열색, 안은 차트 바탕색. */
  hollow?: boolean;
}) {
  const marked = (i: number) => focus === null || focus === i;
  return (
    <g data-chart-active-points="">
      {halo
        ? points.map((point, i) =>
            marked(i) ? (
              <circle
                key={`halo-${i}`}
                data-chart-active-halo={point.series}
                cx={point.x}
                cy={point.y}
                r={halo.radius}
                fill={pointVar(point)}
                fillOpacity={halo.opacity}
              />
            ) : null,
          )
        : null}
      {glyph
        ? points.map((point, i) =>
            marked(i) ? (
              <path
                key={`glyph-${i}`}
                data-chart-active-glyph={point.series}
                d={glyph(point)}
                fill={pointVar(point)}
                stroke="none"
              />
            ) : null,
          )
        : null}
      {points.map((point, i) => (
        <circle
          key={i}
          data-chart-active-point={point.series}
          cx={point.x}
          cy={point.y}
          r={radius}
          fill={hollow ? CHART_SPOTLIGHT_RING : pointVar(point)}
          {...(ringWidth > 0
            ? {
                stroke: hollow
                  ? pointVar(point)
                  : (ringColor ?? paintVar("halo")),
                strokeWidth: ringWidth,
              }
            : {})}
        />
      ))}
    </g>
  );
}

/**
 * 활성점의 모양 — 두 DOM host 가 같이 읽는다 (한쪽만 고치면 레이어를 얹은 차트의 점이 달라진다). 가리킴 강조가 아니면 지금
 * 모양 (점 반지름 · halo 고리). 가리킴 강조: 선 · 면은 테두리 없이 둘레의 옅은 원, 막대 · 산점도는 바탕색 테두리 (둘레 원
 * 없음), 산점도는 그 아래에 키운 표식.
 */
export function chartActivePointLook(
  chartType: ChartType,
  spotlight: ChartSpotlight | null,
  metrics: Pick<
    ChartMetrics,
    "pointRadius" | "pointRing" | "strokeWidth" | "spotlight"
  >,
  /** 고른 모양 (`hoverPoint` — `chartHoverPointOf`). 없으면 가리킴 표시 방식의 모양. */
  own?: "none" | "dot" | "ring" | "look",
): Omit<Parameters<typeof ChartActivePoints>[0], "points"> {
  if (own === "dot" || own === "ring")
    return {
      radius: metrics.spotlight.pointRadius,
      ringWidth: own === "ring" ? metrics.strokeWidth : 0,
      hollow: own === "ring",
    };
  if (!spotlight)
    return { radius: metrics.pointRadius, ringWidth: metrics.strokeWidth };
  if (chartType === "bar" || chartType === "scatter")
    return {
      radius: spotlight.pointRadius,
      ringWidth: spotlight.barRing,
      ringColor: CHART_SPOTLIGHT_RING,
      ...(chartType === "scatter"
        ? {
            glyph: (point) =>
              activeDotGlyphPath(point, metrics, spotlight.pointScale),
          }
        : {}),
    };
  return {
    radius: spotlight.pointRadius,
    ringWidth: 0,
    halo: { radius: spotlight.haloRadius, opacity: spotlight.haloOpacity },
  };
}

/**
 * ADR-352 Phase 1-C — 가리킴 강조의 안내선: 가리킨 범주를 지나는 1px 실선이 그림 영역의 양 끝에서 흐려진다 (rule
 * `chart.spotlight.guideFade` — 참조 0 / 10 / 90 / 100 %). 색은 축 색. 두 DOM host 가 같은 층으로 그린다.
 */
export function ChartSpotlightGuide({
  id,
  at,
  plot,
  horizontal,
  fade,
  width = 1,
  point = false,
  paint,
}: {
  /** 선 색 역할 (봉의 방향) — 없으면 축 색. */
  paint?: ChartPaintRole;
  /** gradient 의 id — 차트마다 고유해야 한다. */
  id: string;
  /** 가리킨 범주의 진행축 자리 px. */
  at: number;
  plot: { x: number; y: number; w: number; h: number };
  /** 범주가 세로로 놓인 차트 — 안내선이 가로로 눕는다. */
  horizontal: boolean;
  fade: number;
  /** 두께 px (`guideWidth`). */
  width?: number;
  /** 바닥선에서 가리킨 점까지 (`guideLine: point`) — `plot` 은 그 구간이고, 점 쪽 끝은 또렷하고 바닥 쪽으로 풀린다. */
  point?: boolean;
}) {
  const edge = Math.min(0.5, Math.max(0, fade)) * 100;
  const end = edge > 0 ? 0 : 1;
  return (
    <g data-chart-spotlight-guide="">
      <linearGradient
        id={id}
        gradientUnits="objectBoundingBox"
        x1="0"
        y1="0"
        x2={horizontal ? "1" : "0"}
        y2={horizontal ? "0" : "1"}
      >
        {(point
          ? [
              [0, horizontal ? 0 : 1],
              [100, horizontal ? 1 : 0],
            ]
          : [
              [0, end],
              [edge, 1],
              [100 - edge, 1],
              [100, end],
            ]
        ).map(([offset, opacity], i) => (
          <stop
            key={i}
            offset={`${offset}%`}
            style={{
              stopColor: paint
                ? paintVar(paint)
                : "var(--chart-axis, currentColor)",
              stopOpacity: opacity,
            }}
          />
        ))}
      </linearGradient>
      {horizontal ? (
        <rect
          x={plot.x}
          y={at - width / 2}
          width={plot.w}
          height={width}
          fill={`url(#${id})`}
        />
      ) : (
        <rect
          x={at - width / 2}
          y={plot.y}
          width={width}
          height={plot.h}
          fill={`url(#${id})`}
        />
      )}
    </g>
  );
}

/**
 * ADR-352 Phase 1-C — 가리킴 강조의 선 · 면: 흐려진 계열 선 위에, 가리킨 범주의 앞 · 뒤 관측 사이만 같은 선을 다시 긋는다
 * (`clip` — 그 구간의 상자). 새 선을 만들지 않고 그린 선 표식 (`ChartScene.hoverLines` — 나눠 칠한 조각이면 파선 ·
 * neutral · 자르기 상자 그대로) 을 자른다 — 결측으로 끊긴 자리는 끊긴 그대로다. 끝 흐림 mask 는 걸지 않는다 (가리킨
 * 구간은 양끝에서도 선명하다). 두 DOM host 가 같은 층으로 그린다.
 */
export function ChartSpotlightLines({
  id,
  lines,
  clip,
}: {
  /** clipPath 의 id — 차트마다 고유해야 한다. */
  id: string;
  lines: readonly PathMark[];
  clip: { x: number; y: number; w: number; h: number };
}) {
  return (
    <g data-chart-spotlight-lines="">
      <clipPath id={id}>
        <rect x={clip.x} y={clip.y} width={clip.w} height={clip.h} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        {lines.map((line, i) => (
          <g
            key={i}
            data-chart-spotlight-line={line.strokeSeries ?? line.strokePaint}
          >
            {renderMark(line, `spotlight-line-${i}`)}
          </g>
        ))}
      </g>
    </g>
  );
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

/**
 * 차트 hover 흐리기의 표시 (sankey — `Mark.focus`): 흐릴 수 있는 mark 에 `data-chart-focus`, 지금 흐린 mark 에
 * `data-chart-dim`. 규칙은 `ChartFocusStyle`.
 */
export type ChartFocusAttrs = {
  "data-chart-focus"?: "";
  "data-chart-dim"?: "";
};

/** 가리킨 대상 (`active` — target id) 이 mark 의 `focus` 목록에 없으면 흐린다. `focus` 가 없으면 표시 없음. */
export function chartFocusAttrs(
  focus: readonly string[] | undefined,
  active: string | null | undefined,
): ChartFocusAttrs | undefined {
  if (!focus) return undefined;
  return active && !focus.includes(active)
    ? { "data-chart-focus": "", "data-chart-dim": "" }
    : { "data-chart-focus": "" };
}

/**
 * 차트 hover 강조의 표시 (`Mark.brighten` — reaviz 대조, 사용자 2026-11-30): 가리킨 대상이 목록에 있으면 Recharts
 * 막대 · 호와 같은 밝기 filter (`ChartBrightenFilter`) 를 걸고 `data-chart-hot` 을 단다. filter 는 요소의 다른
 * filter 를 대신하므로, 번짐을 실은 mark 는 `renderMark` 가 묶음 요소에 건다.
 */
export type ChartHotAttrs = { filter: string; "data-chart-hot": "" };

/** 가리킨 대상 (`active`) 이 mark 의 `brighten` 목록에 있고 filter id 가 있으면 강조 표시. */
export function chartHotAttrs(
  brighten: readonly string[] | undefined,
  active: string | null | undefined,
  filterId: string | undefined,
): ChartHotAttrs | undefined {
  if (!brighten || !active || !filterId || !brighten.includes(active))
    return undefined;
  return { filter: `url(#${filterId})`, "data-chart-hot": "" };
}

/** 칠 위 글자색 — 시리즈 자리 → 렌더 뒤 실제 계산값으로 고른 색 (`useChartInks`). 없으면 CSS 상대 색. */
export type ChartInkOf = (
  seriesIndex: number,
  alpha?: number,
) => string | undefined;

/** 그림 대신 적는 글자 (role `empty`) — 방문자의 말로. */
export function ChartStateText({ text }: { text: string }) {
  return chartStateText(text, useLocale().locale);
}

export function renderText(
  mark: TextMark,
  key: string,
  inkOf?: ChartInkOf,
  focus?: ChartFocusAttrs,
): React.ReactElement {
  return (
    <text
      {...focus}
      key={key}
      // (글자의 역할 — 범주 배지가 가린 눈금 글자를 찾는다, ADR-352 Phase 1-C.)
      data-chart-text={mark.role}
      x={mark.x}
      y={mark.y}
      // 돌린 눈금 글자 (2단계 D2b) — 앵커 점에서 돈다 (Skia 는 같은 점에서 문단을 돌린다).
      {...(mark.angle
        ? { transform: `rotate(${mark.angle} ${mark.x} ${mark.y})` }
        : {})}
      textAnchor={ANCHOR_MAP[mark.anchor]}
      dominantBaseline={BASELINE_MAP[mark.baseline]}
      fill={
        // 칠 위 글자 — 그 칠의 실제 색에서 검정 · 흰색 (Skia 와 같은 식, `chartInkCss`).
        mark.inkOn !== undefined
          ? (inkOf?.(mark.inkOn, mark.inkAlpha) ??
            chartInkCss(seriesVar(mark.inkOn)))
          : mark.inkOnPaint !== undefined
            ? chartInkCss(paintVar(mark.inkOnPaint))
            : mark.fillSeries !== undefined
              ? seriesVar(mark.fillSeries)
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
      {/* 줄인 눈금 글자의 전체 글자 (reaviz `LinearAxisTickLabel` 의 `<title>{fullText}</title>`, 2단계 D2a). */}
      {mark.title !== undefined ? <title>{mark.title}</title> : null}
      {mark.role === "empty" ? <ChartStateText text={mark.text} /> : mark.text}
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
      //   (sankey 흐름 — 출발 → 도착 색) 그 색, 역할 색을 들면 (heatmap 범례 띠) 그 색.
      style={{
        stopColor:
          stop.paint !== undefined
            ? paintVar(stop.paint)
            : stop.series !== undefined
              ? seriesVar(stop.series)
              : color,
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
  fillOpacity,
  stripes,
  stripesMask,
  glow,
  barMark,
  grow,
  focus,
  hot,
  radius,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  /** 없으면 단색 (`fillOpacity`). */
  gradient?: PathFillGradient;
  fillOpacity?: number;
  /** 모서리 반지름 (막대 `barRadius` — scene `RectMark.radius`, 같은 `barRectPath`). */
  radius?: BarCorners;
  className?: string;
  stroke?: string;
  strokeWidth?: number | string;
  /** 무늬 — mask 를 여기서 만든다 (scene 의 막대). */
  stripes?: ChartMarkPattern;
  /** 빗금 mask id (`ChartStripesDefs` — `fillPattern: "stripes"`) — 막대들이 하나를 같이 쓴다 (Recharts). */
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
  /** hover 흐리기 표시 (`chartFocusAttrs`). */
  focus?: ChartFocusAttrs;
  /** hover 강조 표시 (`chartHotAttrs`) — 번짐 filter 를 대신한다. */
  hot?: ChartHotAttrs;
}): React.ReactElement {
  const id = `chart-fill-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const mask = stripes ? `${id}-mask` : stripesMask;
  return (
    <>
      <defs>
        {gradient ? (
          <AreaGradient id={id} gradient={gradient} color={fill} />
        ) : null}
        {stripes ? (
          <ChartStripesDefs id={`${id}-mask`} pattern={stripes} />
        ) : null}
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
        d={barRectPath(x, y, width, height, radius)}
        fill={gradient ? `url(#${id})` : fill}
        fillOpacity={gradient ? undefined : fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
        mask={mask ? `url(#${mask})` : undefined}
        filter={glow ? `url(#${id}-glow)` : undefined}
        {...(barMark !== undefined ? { "data-chart-bar": barMark } : {})}
        {...growProps(grow)}
        {...focus}
        {...hot}
      />
    </>
  );
}

/**
 * 차트의 번짐 값 (5단계 D5b — `chartGlow(props)`). 차트 host (`RechartsChart`) 가 차트마다 준다 — 마크의 `glow` 는
 * 켜짐만 싣고, 세기 · 자리 · 불투명도는 차트 하나에 한 벌이다 (Skia `chartScene` 이 같은 함수를 부른다).
 */
export const ChartGlowContext = React.createContext<ChartGlowSpec>(
  chartGlow({}),
);

/**
 * 번짐 filter (`<filter id>`) — SVG `feDropShadow` (σ · `dx` · `dy` · `flood-opacity` = `ChartGlowContext`, 색 = 칠의
 * 색, sRGB — Skia `withGlow` 의 흐린 사본과 같은 단면). CSS `filter: drop-shadow()` 를 쓰지 않는다 — WebKit 은 SVG
 * 요소에 그것을 그리지 않는다. 영역은 `region` (scene px) 을 3σ + 자리 이동만큼 넓힌 상자 (`userSpaceOnUse` —
 * 기본 영역은 bbox 의 10 % 라 납작한 선의 번짐이 잘린다).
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
  const glow = React.useContext(ChartGlowContext);
  const pad = chartGlowPad(glow);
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
      {glow.sigma > 0 ? (
        <feDropShadow
          dx={glow.dx}
          dy={glow.dy}
          stdDeviation={glow.sigma}
          // 색은 CSS 변수라 속성이 아니라 style 로 준다 (`AreaGradient` 의 stop 색과 같은 이유).
          style={{ floodColor: color, floodOpacity: glow.opacity }}
        />
      ) : (
        // σ 0 = 번짐 없음 (reaviz — `blur` 가 0 이면 filter 를 걸지 않는다) — 원래 그림 그대로.
        <feOffset dx={0} dy={0} />
      )}
    </filter>
  );
}

/**
 * 빗금 mask (`<mask id="{id}">`) — 원점 기준 45° 로 기운 1px 흰 띠가 4px 마다 (reaviz `Stripes` 와 같은 pattern:
 * 4 × 4 tile · `rotate(45)` · 폭 1 rect). 칠한 요소에 `mask="url(#id)"` 를 주면 빗금에만 칠이 남는다 — Skia 는
 * 같은 줄을 `chartStripeLines` 로 긋는다. mask 영역은 좌표 전체 (`userSpaceOnUse`, 큰 상자).
 */
export function ChartStripesDefs({
  id,
  pattern = "stripes",
}: {
  id: string;
  /** 다른 무늬 (ADR-352 Phase 7-B) — Skia 가 되풀이하는 것과 같은 칸 (`CHART_PATTERN_TILES`). */
  pattern?: ChartMarkPattern;
}): React.ReactElement {
  const big = 100000;
  const tile = pattern === "stripes" ? null : CHART_PATTERN_TILES[pattern];
  return (
    <>
      {tile ? (
        <pattern
          id={`${id}-pattern`}
          width={tile.w}
          height={tile.h}
          patternUnits="userSpaceOnUse"
        >
          <path d={tile.d} fill="white" />
        </pattern>
      ) : (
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
      )}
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

/**
 * 끝 흐림 mask (`<mask id="{id}">` — ADR-352 Phase 1-C, `PathMark.fade` · `chartEdgeFade`). 흰 칠에 stop 의 불투명도를
 * 실은 linear gradient 로 좌표 전체를 덮는다 — 씌운 요소의 채움 · 선이 그 불투명도만큼 남는다. Skia 는 같은 두 점 ·
 * 같은 stop 을 칠 shader 에 곱한다 (`fadedShader`). `stripes` 를 주면 그 빗금 pattern 을 흐림과 같이 싣는다 — 요소의
 * `mask` 는 하나뿐이라 빗금 면의 흐림은 이 한 mask 로 씌운다.
 */
export function ChartFadeDefs({
  id,
  fade,
  stripes,
}: {
  id: string;
  fade: PathFillGradient;
  /** 빗금 pattern 의 id (`ChartStripesDefs` 의 `{id}-pattern`) — 있으면 빗금 × 흐림. */
  stripes?: string;
}): React.ReactElement {
  const big = 100000;
  const box = { x: -big, y: -big, width: big * 2, height: big * 2 };
  return (
    <>
      <AreaGradient id={`${id}-stops`} gradient={fade} color="white" />
      <mask id={id} maskUnits="userSpaceOnUse" {...box}>
        <rect {...box} fill={`url(#${id}-stops)`} />
      </mask>
      {stripes ? (
        <mask id={`${id}-stripes`} maskUnits="userSpaceOnUse" {...box}>
          <rect {...box} fill={`url(#${stripes})`} mask={`url(#${id})`} />
        </mask>
      ) : null}
    </>
  );
}

/**
 * 끝 흐림을 실은 선 (가로 격자선 — `LineMark.fade`, ADR-352 Phase 1-C). 선 색에 stop 의 불투명도를 실은 linear gradient
 * (`userSpaceOnUse` — 가로선은 상자 높이가 0 이라 상자 기준 gradient 는 그려지지 않는다) 로 긋는다. Skia 는 같은 두 점 ·
 * 같은 stop 을 선 shader 에 곱한다 (`renderLine`). gradient id 는 요소마다 `useId`.
 */
function FadedLineMark({
  mark,
  fade,
  stroke,
  hot,
}: {
  mark: LineMark;
  fade: PathFillGradient;
  stroke: string;
  hot?: object;
}): React.ReactElement {
  const id = `chart-line-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <>
      {/* (`defs` 안 — scene 표식과 DOM 요소를 하나씩 맞추는 대조가 정의를 표식으로 세지 않는다.) */}
      <defs>
        <AreaGradient id={id} gradient={fade} color={stroke} />
      </defs>
      <line
        {...hot}
        data-chart-line-fade=""
        x1={mark.x1}
        y1={mark.y1}
        x2={mark.x2}
        y2={mark.y2}
        stroke={`url(#${id})`}
        strokeWidth={mark.width ?? 1}
        strokeOpacity={mark.opacity}
        strokeLinecap={mark.width !== undefined ? "round" : undefined}
        strokeDasharray={mark.dash ? mark.dash.join(" ") : undefined}
      />
    </>
  );
}

/** gradient 채우기 · 따로 긋는 선을 실은 path mark (면) — gradient id 는 요소마다 `useId`. */
function GradientPathMark({
  mark,
  fill,
  stroke,
  focus,
  hot,
}: {
  mark: PathMark;
  fill: string;
  stroke: string;
  focus?: ChartFocusAttrs;
  hot?: ChartHotAttrs;
}): React.ReactElement {
  const id = `chart-fill-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // 채우기 색이 없으면 gradient 도 없다 — 색 없는 stop 은 검정으로 칠해진다 (Skia 도 색이 있을 때만).
  const gradient = fill === "none" ? undefined : mark.fillGradient;
  // 빗금 (`fillPattern` — 2026-11-30) 은 채우기에만 — 선은 따로 긋는다 (mask 가 선까지 자르지 않게, Skia 도
  //   채우기 그리기에만 빗금). gradient 없는 단색 칠도 같다 (bubble 원 — 2026-12-01, Skia `withinStripes` 는 칠마다).
  //   번짐 (`glow`) 은 선을 긋는 요소에, 선이 없으면 칠에 (Skia `withGlow` 는 칠 · 선 그리기 둘 다 — 선 없는
  //   bubble 원 · funnel 조각이 DOM 에서만 번짐이 빠졌다, Codex 판독 2026-12-01).
  const stripes = fill !== "none" ? mark.fillPattern : undefined;
  const strokeD =
    mark.strokeD ?? (stripes && stroke !== "none" ? mark.d : undefined);
  const glowColor = stroke !== "none" ? stroke : fill;
  const glow =
    mark.glow && glowColor !== "none" ? `url(#${id}-glow)` : undefined;
  const half = (mark.strokeWidth ?? 1) / 2;
  // 선 gradient (5단계 D5c) — 선 색에 stop 의 불투명도 (Skia 의 선 shader 와 같은 두 점).
  const lineFade = stroke === "none" ? undefined : mark.strokeGradient;
  const strokeFill = lineFade ? `url(#${id}-stroke)` : stroke;
  // 끝 흐림 (ADR-352 Phase 1-C) — 채움 · 선 요소를 묶어 같은 mask 하나를 씌운다 (빗금 mask 는 채움 요소 자신의 것).
  const edgeFade = mark.fade;
  const paths = (
    <>
      <path
        {...focus}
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
        stroke={strokeD === undefined ? strokeFill : "none"}
        strokeWidth={mark.strokeWidth}
        strokeLinejoin="round"
        strokeLinecap={mark.strokeCap ?? "round"}
        strokeDasharray={mark.dash ? mark.dash.join(" ") : undefined}
        mask={stripes ? `url(#${id}-mask)` : undefined}
        filter={strokeD === undefined ? glow : undefined}
        {...hot}
      />
      {strokeD !== undefined && stroke !== "none" ? (
        <path
          {...focus}
          d={strokeD}
          fill="none"
          stroke={strokeFill}
          strokeWidth={mark.strokeWidth}
          strokeLinejoin="round"
          strokeLinecap={mark.strokeCap ?? "round"}
          strokeDasharray={mark.dash ? mark.dash.join(" ") : undefined}
          filter={glow}
          {...hot}
        />
      ) : null}
    </>
  );
  return (
    <>
      {gradient || glow || stripes || lineFade || edgeFade ? (
        <defs>
          {edgeFade ? (
            <ChartFadeDefs id={`${id}-fade`} fade={edgeFade} />
          ) : null}
          {gradient ? (
            <AreaGradient id={id} gradient={gradient} color={fill} />
          ) : null}
          {lineFade ? (
            <AreaGradient
              id={`${id}-stroke`}
              gradient={lineFade}
              color={stroke}
            />
          ) : null}
          {stripes ? (
            <ChartStripesDefs id={`${id}-mask`} pattern={stripes} />
          ) : null}
          {glow ? (
            <ChartGlowDefs
              id={`${id}-glow`}
              color={glowColor}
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
      {edgeFade ? (
        <g data-chart-edge-fade="" mask={`url(#${id}-fade)`}>
          {paths}
        </g>
      ) : (
        paths
      )}
    </>
  );
}

export function renderMark(
  mark: Mark,
  key: string,
  inkOf?: ChartInkOf,
  /** 가리킨 대상 (target id) — hover 흐리기 (`Mark.focus`) · 강조 (`Mark.brighten`). */
  active?: string | null,
  /** hover 강조의 밝기 filter id (`ChartBrightenFilter`) — 없으면 강조하지 않는다. */
  brightenFilter?: string,
): React.ReactElement | null {
  const focus =
    mark.kind === "line" ? undefined : chartFocusAttrs(mark.focus, active);
  const hot =
    mark.kind === "text"
      ? undefined
      : chartHotAttrs(mark.brighten, active, brightenFilter);
  if (hot && mark.kind !== "text" && mark.kind !== "line" && mark.glow)
    return (
      <g key={key} {...hot}>
        {renderMark(mark, key, inkOf, active)}
      </g>
    );
  switch (mark.kind) {
    case "rect": {
      const fill =
        mark.fillPaint !== undefined
          ? paintVar(mark.fillPaint)
          : seriesVar(mark.seriesIndex);
      const fillOpacity =
        // 가리킨 대상이 이 mark 의 focus 목록에 있으면 그때의 불투명도 (sankey 노드 0.9 → 1 — reaviz `SankeyNode`
        //   `opacity(active)`, 5단계 D5d). Canvas 는 hover 가 없어 쉬는 값.
        mark.activeFillOpacity !== undefined &&
        active &&
        mark.focus?.includes(active)
          ? mark.activeFillOpacity
          : mark.fillOpacity;
      // 빗금 · 번짐 (`withChartEffects`) 도 여기서 — 레이어를 얹은 막대와 내려받은 파일이 이 길로 그린다.
      if (mark.fillGradient || mark.fillPattern || mark.glow)
        return (
          <GradientRect
            key={key}
            x={mark.x}
            y={mark.y}
            width={mark.w}
            height={mark.h}
            fill={fill}
            gradient={mark.fillGradient}
            fillOpacity={fillOpacity}
            stripes={mark.fillPattern}
            glow={mark.glow}
            grow={mark.grow}
            focus={focus}
            hot={hot}
            radius={mark.radius}
          />
        );
      return (
        <rect
          {...growProps(mark.grow)}
          {...focus}
          {...hot}
          key={key}
          x={mark.x}
          y={mark.y}
          width={mark.w}
          height={mark.h}
          rx={typeof mark.radius === "number" ? mark.radius : undefined}
          fill={fill}
          fillOpacity={fillOpacity}
        />
      );
    }
    case "path": {
      // 면 (gradient 채우기 · 위 경계선만 긋기 — 2026-11-29) 은 요소 둘 + gradient 정의라 컴포넌트로 그린다.
      //   색 우선순위는 아래 일반 path 와 같다. 번짐 (`glow`) 을 실은 선 (나눠 칠한 시리즈) 도 같은 컴포넌트.
      const path =
        mark.fillGradient ||
        mark.strokeGradient ||
        mark.fade ||
        mark.strokeD !== undefined ||
        mark.glow ||
        mark.fillPattern ? (
          <GradientPathMark
            key={key}
            focus={focus}
            hot={hot}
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
            {...focus}
            {...hot}
            key={key}
            {...(mark.pulse ? { "data-chart-pulse": "" } : {})}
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
            strokeOpacity={mark.strokeOpacity}
            strokeLinejoin="round"
            strokeLinecap={mark.strokeCap ?? "round"}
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
    case "line": {
      const stroke =
        mark.paint !== undefined
          ? paintVar(mark.paint)
          : mark.role === "grid"
            ? "var(--chart-grid, currentColor)"
            : mark.role === "reference"
              ? "var(--chart-reference, currentColor)"
              : "var(--chart-axis, currentColor)";
      // 끝 흐림 (ADR-352 Phase 1-C — 가로 격자선 `LineMark.fade`): 선 색에 stop 의 불투명도를 실은 gradient 로 긋는다.
      if (mark.fade)
        return (
          <FadedLineMark
            key={key}
            mark={mark}
            fade={mark.fade}
            stroke={stroke}
            hot={hot}
          />
        );
      return (
        <line
          {...hot}
          key={key}
          x1={mark.x1}
          y1={mark.y1}
          x2={mark.x2}
          y2={mark.y2}
          stroke={stroke}
          strokeWidth={mark.width ?? 1}
          strokeOpacity={mark.opacity}
          strokeLinecap={mark.width !== undefined ? "round" : undefined}
          // ADR-217 — 기준선 파선 (Skia `strokeDasharray` 와 같은 배열).
          strokeDasharray={mark.dash ? mark.dash.join(" ") : undefined}
        />
      );
    }
    case "text":
      return renderText(mark, key, inkOf, focus);
    default:
      return null;
  }
}

// ── 범례 hover 흐리기 (reaviz 대조 6차 9번 — 사용자 2026-11-30) ─────────────────────────────────────────
//   범례 항목을 가리키면 그 색이 아닌 시리즈 · 조각과 다른 범례 항목을 흐리게 한다. 열쇠 = 팔레트 색 번호
//   (`LegendItem.seriesIndex` = 범례 띠의 색) — 범례가 보여 주는 것이 색이라 같은 색은 같이 남는다. 상태는
//   두지 않는다 — CSS `svg:has([data-chart-legend-key="k"]:hover)` 가 「지금 가리키는 중」 일 때만 맞는다. JS 로 svg
//   에 속성을 달던 첫 판은 범례를 끄면 (항목이 pointerleave 없이 사라져) 속성이 남아, 다시 켜면 가리키지 않아도
//   흐렸다 (Codex 판독 2026-11-30). React 상태도 아니라 Recharts 를 다시 그리지 않는다.
//   DOM 만의 동작이다 — Canvas (Builder) 에는 hover 가 없다.

/** 흐린 쪽의 불투명도. */
export const CHART_LEGEND_DIM_OPACITY = 0.3;
/** 흐려지고 돌아오는 시간 (reaviz `DiscreteLegendEntry` 의 `transition: opacity 150ms ease-in`). */
export const CHART_LEGEND_FADE_MS = 150;
/** 범례에 마지막으로 들어온 포인터가 터치였다는 표시 (svg 속성) — 있으면 흐리기 규칙이 맞지 않는다. */
const LEGEND_TOUCH = "data-chart-legend-touch";

/**
 * 범례 항목에 들어온 포인터 종류를 svg 에 남긴다 — 터치면 표시, 마우스 · 펜이면 지운다. 들어올 때 · 누를 때 ·
 * 움직일 때 모두 본다: 마우스를 항목 위에 둔 채 같은 항목을 터치하면 그 뒤 마우스는 항목 안에서만 움직여
 * pointerenter 가 다시 오지 않는다 (Codex 판독 2026-11-30). 바뀔 때만 속성을 쓴다.
 */
function notePointerType(event: React.PointerEvent<SVGGElement>): void {
  const svg = event.currentTarget.ownerSVGElement;
  if (!svg) return;
  const touch = event.pointerType === "touch";
  if (touch === svg.hasAttribute(LEGEND_TOUCH)) return;
  if (touch) svg.setAttribute(LEGEND_TOUCH, "");
  else svg.removeAttribute(LEGEND_TOUCH);
}

/**
 * ADR-327 Phase 4 — 범례 토글 버튼 (`legendToggles.tsx`) 이 포인터를 받는 Chart 의 흐리기 범위 (Chart 그림 상자 — 버튼과
 * SVG 의 공통 조상). 버튼은 SVG 밖이라 `ownerSVGElement` 가 없다 — 포인터 종류 표시를 범위에 단다.
 */
export const LEGEND_SCOPE = "data-chart-legend-scope";

export function noteLegendScopePointerType(
  target: Element,
  pointerType: string,
): void {
  const scope = target.closest(`[${LEGEND_SCOPE}]`);
  if (!scope) return;
  const touch = pointerType === "touch";
  if (touch === scope.hasAttribute(LEGEND_TOUCH)) return;
  if (touch) scope.setAttribute(LEGEND_TOUCH, "");
  else scope.removeAttribute(LEGEND_TOUCH);
}

/** 흐리기 대상 표시 — 그 색으로 칠한 층 (시리즈 layer · 조각 · family mark 묶음) 의 class. */
export function chartKeyClass(key: number): string {
  return `chart-key chart-key-${key}`;
}

/**
 * 범례 흐리기 대상으로 감싼다 (색 번호가 없으면 그대로). 값 라벨은 Recharts 3 가 시리즈 층 밖 z 층에 그려 층의
 * 표시가 닿지 않아 (사용자 2026-12-01) 라벨마다 감싼다. 층 안에 있어도 `:not(.chart-key *)` 가 두 번 흐리지 않는다.
 */
export function keyedNode(
  key: number | undefined,
  node: React.ReactElement | null,
  reactKey?: string,
): React.ReactElement | null {
  if (key === undefined || node === null) return node;
  return (
    <g key={reactKey} className={chartKeyClass(key)}>
      {node}
    </g>
  );
}

/**
 * 시리즈 팔레트로 칠한 mark 의 색 번호 — 역할 · 축 토큰으로 칠한 mark 는 없음 (흐리지 않는다). 글자 · 이름표 선은
 * 실은 색 번호 (`colorKey` — 값 라벨 · 원형 이름표).
 */
export function markColorKey(mark: Mark): number | undefined {
  if (mark.legendKey !== undefined) return mark.legendKey;
  if (mark.kind === "rect")
    return mark.colorKey !== undefined
      ? mark.colorKey
      : mark.fillPaint === undefined
        ? mark.seriesIndex
        : undefined;
  if (mark.kind === "line") return mark.colorKey;
  if (mark.kind === "text") return mark.colorKey;
  if (mark.kind !== "path") return undefined;
  if (mark.colorKey !== undefined) return mark.colorKey;
  if (
    mark.fillPaint !== undefined ||
    mark.strokePaint !== undefined ||
    mark.fillRole !== undefined ||
    mark.role !== undefined
  )
    return undefined;
  return mark.fillSeries ?? mark.strokeSeries;
}

/** hover 로 흐릴 수 있는 범례 색 번호 — 역할 색 항목 (dumbbell 이전 · 이후) 은 빼고, 둘 이상일 때만. */
export function legendFocusKeys(
  legend: LegendScene | null | undefined,
): number[] {
  if (!legend) return [];
  const keys = [
    ...new Set(
      legend.items.flatMap((item) => {
        const key = legendItemKey(item);
        return key === undefined ? [] : [key];
      }),
    ),
  ];
  return keys.length >= 2 ? keys : [];
}

/**
 * 흐리기 규칙 — 색 번호마다 「그 번호 항목을 가리키는 중이면 다른 번호를 흐린다」. 차트 안 `<style>`.
 * 흐리는 것은 표시가 달린 가장 바깥 요소뿐이다 (`:not(.chart-key *)`) — Recharts 는 Bar 의 className 을 막대
 * 하나하나에도 넘겨 층과 막대가 둘 다 흐려지면 0.3 × 0.3 이 됐다 (Codex 판독 2026-11-30).
 * 터치로 들어온 범례에는 적용하지 않는다 (`svg:not([data-chart-legend-touch])`) — 터치 브라우저는 탭한 요소에 `:hover`
 * 를 남겨 손을 떼도 흐린 채였다. 기기 단위 media (`hover: hover`) 로 막으면 터치가 주 입력인 기기에 연결한 마우스도
 * 막힌다 (Codex 판독 2026-11-30 두 건). 그래서 들어온 포인터 종류로 가른다 (`renderLegendItem`). 이 표시가 남아도
 * 흐림이 꺼진 쪽이라 화면이 흐린 채 남지 않는다. 터치에서는 툴팁이 값을 알려 준다.
 */
export function ChartLegendFocusStyle({
  keys,
}: {
  keys: readonly number[];
}): React.ReactElement | null {
  if (keys.length === 0) return null;
  const moving = ".chart-key,[data-chart-legend-key]";
  // (범례 토글 — 버튼이 SVG 밖에서 포인터를 받는다: 범위 (`LEGEND_SCOPE`) 가 가리킨 버튼을 읽고 SVG 의 범례 항목만 흐린다.)
  const dim = keys
    .map(
      (k) =>
        `svg:not([${LEGEND_TOUCH}]):has([data-chart-legend-key="${k}"]:hover) .chart-key:not(.chart-key-${k}):not(.chart-key *),svg:not([${LEGEND_TOUCH}]):has([data-chart-legend-key="${k}"]:hover) [data-chart-legend-key]:not([data-chart-legend-key="${k}"]),[${LEGEND_SCOPE}]:not([${LEGEND_TOUCH}]):has(button[data-chart-legend-key="${k}"]:hover) .chart-key:not(.chart-key-${k}):not(.chart-key *),[${LEGEND_SCOPE}]:not([${LEGEND_TOUCH}]):has(button[data-chart-legend-key="${k}"]:hover) g[data-chart-legend-key]:not([data-chart-legend-key="${k}"])`,
    )
    .join(",");
  return (
    <style data-chart-legend-focus="">
      {`${moving}{transition:opacity ${CHART_LEGEND_FADE_MS}ms ease-in}@media (prefers-reduced-motion:reduce){${moving}{transition:none}}${dim}{opacity:${CHART_LEGEND_DIM_OPACITY}}`}
    </style>
  );
}

/** 차트 hover 흐리기에서 흐려지고 돌아오는 시간 (reaviz `SankeyNode` · `SankeyLink` 의 100ms ease-in-out). */
export const CHART_FOCUS_FADE_MS = 100;

/** 차트 hover 흐리기 규칙 (`data-chart-focus` · `data-chart-dim`) — 흐릴 수 있는 mark 가 있는 차트 안 `<style>`. */
export function ChartFocusStyle(): React.ReactElement {
  return (
    <style data-chart-focus-style="">
      {`[data-chart-focus]{transition:opacity ${CHART_FOCUS_FADE_MS}ms ease-in-out}@media (prefers-reduced-motion:reduce){[data-chart-focus]{transition:none}}[data-chart-dim]{opacity:${CHART_LEGEND_DIM_OPACITY}}`}
    </style>
  );
}

/**
 * ADR-352 Phase 2 — 그림 → 범례 방향의 강조: 가리킨 대상이 범례 항목 일부의 것이면 (원형 조각 · 고리 · waffle 칸) 나머지 항목을
 * 흐린다. 범례 → 그림 방향은 `ChartLegendFocusStyle` 이 맡는다. 대상이 모든 항목을 담으면 (범주 띠) 흐릴 것이 없다.
 */
export function ChartLegendEcho({
  scope,
  legend,
  target,
  grouped = false,
}: {
  /** 그림 상자의 `data-chart-echo`. */
  scope: string;
  legend: LegendScene | null | undefined;
  target: ChartTarget | null;
  /** 그림의 다른 무리도 흐린다 (`chartGroupFocusOn`). */
  grouped?: boolean;
}): React.ReactElement | null {
  if (!target) return null;
  const keys = legendFocusKeys(legend);
  const own = target.legendKeys ?? [
    ...new Set(target.entries.flatMap((entry) => entry.series ?? [])),
  ];
  const rest = keys.filter((key) => !own.includes(key));
  const at = `[data-chart-echo="${scope}"]`;
  const dimmed = [
    ...(rest.length < keys.length
      ? rest.map((key) => `${at} g[data-chart-legend-key="${key}"]`)
      : []),
    // (한 무리만 가리킨 대상 — 범주 띠처럼 여러 계열을 담은 대상은 흐릴 것이 없다.)
    ...(grouped && own.length === 1
      ? [`${at} .chart-key:not(.chart-key-${own[0]}):not(.chart-key *)`]
      : []),
  ];
  return dimmed.length > 0 ? (
    <style data-chart-legend-echo="">
      {`${dimmed.join(",")}{opacity:${CHART_LEGEND_DIM_OPACITY}}`}
    </style>
  ) : null;
}

/**
 * radar 의 도형 하나를 가리키면 그 계열만 남기고 조금 키운다 (`hoverStyle: spotlight` — 참조 `radar-hover`). 대상은 범주 (축)
 * 단위라 어느 계열인지는 포인터 밑의 도형이 정한다 — 키보드로는 범주의 모든 계열이 그대로 보인다.
 */
export function ChartShapeFocus({
  scope,
  keys,
  cx,
  cy,
}: {
  /** 그림 상자의 `data-chart-echo` — 규칙이 다른 차트에 닿지 않게 모든 선택자 앞에 붙는다. */
  scope: string;
  keys: readonly number[];
  cx: number;
  cy: number;
}) {
  const at = `[data-chart-echo="${scope}"]`;
  const over = (k: number) =>
    `${at} svg:has(.chart-key-${k} .recharts-polygon:hover)`;
  const own = keys.map((k) => `${over(k)} .chart-key-${k} .recharts-polygon`);
  return (
    <style data-chart-shape-focus="">
      {`${at} .recharts-polygon{transform-origin:${cx}px ${cy}px}@media (prefers-reduced-motion:no-preference){${at} .recharts-polygon{transition:transform ${CHART_LEGEND_FADE_MS}ms ease-out}}${own.join(",")}{transform:scale(1.04);filter:drop-shadow(0 0 4px var(--chart-axis))}${keys.map((k) => `${over(k)} .chart-key:not(.chart-key-${k}):not(.chart-key *)`).join(",")}{opacity:${CHART_LEGEND_DIM_OPACITY}}`}
    </style>
  );
}

/** 이 차트의 안내문 자리 — 상세 chunk 가 가리킨 값을 같은 자리에 적는다. */
export const ChartHintContext = React.createContext<ChartHint | null>(null);

/** 차트 아래 안내문 한 줄 (`hintText`) — 쉬는 글자는 host 밖, 가리킨 값은 상세 chunk 가 같은 자리에 그린다. */
export function ChartHintLine({
  state,
  mark,
  size,
}: {
  state: "idle" | "active";
  mark: TextMark;
  size: { width: number; height: number };
}) {
  return (
    <svg
      data-chart-hint={state}
      aria-hidden={state === "active" ? "true" : undefined}
      width={size.width}
      height={size.height}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        pointerEvents: "none",
        overflow: "visible",
      }}
    >
      {renderText(mark, "hint")}
    </svg>
  );
}

/** 가리킨 칸이 커진다 (`hoverStyle: grow` — calendar · heatmap). 동작 줄이기에서는 바로 바뀐다. */
export function ChartCellGrow({ scope }: { scope: string }) {
  const at = `[data-chart-echo="${scope}"] [data-chart-family]`;
  return (
    <style data-chart-cell-grow="">
      {`${at} path{transform-box:fill-box;transform-origin:center}${at} [data-chart-hot]{transform:scale(1.3)}@media (prefers-reduced-motion:no-preference){${at} path{transition:transform ${CHART_LEGEND_FADE_MS}ms ease-out}}`}
    </style>
  );
}

/** 범례 항목 하나 — 띠 · 글자, 흐리기 대상이면 색 번호 · 가리키는 투명 상자 (`hit`) · 포인터 종류 표시. */
export function renderLegendItem(
  item: LegendItem,
  key: string,
  focus: boolean,
): React.ReactElement {
  const swatch = renderMark(item.swatch, `${key}-swatch`);
  const text = (
    <>
      {renderText(item.text, `${key}-text`)}
      {item.value ? renderText(item.value, `${key}-value`) : null}
      {item.bar?.map((mark, i) => renderMark(mark, `${key}-bar-${i}`))}
    </>
  );
  if (!focus)
    return (
      <g key={key}>
        {swatch}
        {text}
      </g>
    );
  return (
    <g
      key={key}
      data-chart-legend-key={legendItemKey(item)}
      onPointerEnter={notePointerType}
      onPointerDown={notePointerType}
      onPointerMove={notePointerType}
    >
      <rect
        data-chart-legend-hit=""
        x={item.hit.x}
        y={item.hit.y}
        width={item.hit.w}
        height={item.hit.h}
        fill="none"
        pointerEvents="all"
      />
      {swatch}
      {text}
    </g>
  );
}

/** scene → SVG 자식 목록. Skia primitive 와 **같은 순서** 로 그린다 (겹침 순서 대칭). */
/**
 * ADR-352 Phase 1-C — scene host (레이어를 얹은 직교 차트) 의 가리킴 강조. 시리즈 host 는 Recharts 요소에 CSS 규칙으로
 * 같은 흐림을 건다 (`ChartSpotlightRules`) — 여기서는 scene 이 표시한 base 계열 표식 (`ChartScene.hoverDim`) 에 건다:
 * 선 · 면은 통째로, 막대 (· 값 끝 선) 는 가리킨 범주가 아닌 것만.
 */
export interface ChartSceneSpotlight {
  /** 가리킨 범주 대상 — 없으면 아무것도 흐리지 않는다 (감싸는 묶음은 그대로 둔다 — 전환이 끊기지 않는다). */
  target: ChartTarget | null;
  /** 가리킨 점이 있는가 (범주 대상이 아닌 점 대상도 — 산점도의 점 흐림이 읽는다). */
  pointing?: boolean;
  /** 산점도 흐림 filter 의 id (`ChartPointBlurFilter` — host 가 같은 svg 에 둔다). */
  pointBlur?: string;
  values: ChartSpotlight;
}

function spotlightDim(
  scene: ChartScene,
  spotlight: ChartSceneSpotlight,
): (index: number) => { opacity: number; blur?: true } | undefined {
  const dims = new Map((scene.hoverDim ?? []).map((dim) => [dim.mark, dim]));
  const { target, values } = spotlight;
  // (선 · 면은 어느 대상이든 가리키면 흐린다 — sparkline 의 대상은 범주 띠가 아니라 점이다.)
  const active = target ? (chartBandTargetIndex(target.id) ?? -1) : null;
  return (index) => {
    const dim = dims.get(index);
    if (!dim) return undefined;
    // 산점도의 점은 가리킨 대상이 있으면 (날짜 묶음 · 점 하나 모두) 통째로 옅게 흐려진다 — 가리킨 점은 위 층이 다시 그린다.
    if (dim.kind === "point")
      return spotlight.pointing
        ? { opacity: values.point, blur: true }
        : { opacity: 1 };
    if (active === null) return { opacity: 1 };
    if (dim.kind === "bar")
      return { opacity: dim.ci === active ? 1 : values.bar };
    return { opacity: dim.kind === "area" ? values.area : values.line };
  };
}

export function renderChartScene(
  scene: ChartScene,
  inkOf?: ChartInkOf,
  /** 가리킨 대상 (target id) — hover 흐리기 (`Mark.focus`, sankey · chord) · 강조 (`Mark.brighten`). */
  active?: string | null,
  /** hover 강조의 밝기 filter id (`ChartBrightenFilter`). */
  brightenFilter?: string,
  /** 가리킴 강조 (`hoverStyle: spotlight`) — 없으면 지금 표시. */
  spotlight?: ChartSceneSpotlight,
  /** 가리킨 항목의 무리만 남기는 차트 (`chartGroupFocusOn`) — 범례가 없어도 표식에 번호를 단다. */
  grouped = false,
): React.ReactElement[] {
  const nodes: React.ReactElement[] = [];
  const focusKeys = legendFocusKeys(scene.legend);
  const focus = new Set(focusKeys);
  const dimOf = spotlight ? spotlightDim(scene, spotlight) : undefined;
  if (spotlight)
    nodes.push(
      <style key="spotlight-dim" data-chart-spotlight-rules="">
        {`@media (prefers-reduced-motion:no-preference){[data-chart-spotlight-dim]{transition:opacity ${spotlight.values.duration}ms}}`}
      </style>,
    );

  scene.axes.forEach((axis, ai) => {
    axis.grid.forEach((line, i) => {
      const node = renderMark(line, `grid-${ai}-${i}`);
      if (node) nodes.push(node);
    });
  });
  scene.marks.forEach((mark, i) => {
    const drawn = renderMark(mark, `mark-${i}`, inkOf, active, brightenFilter);
    if (!drawn) return;
    const dim = dimOf?.(i);
    // 흐릴 수 있는 표식은 늘 묶음으로 감싼다 (가리킨 것이 없으면 불투명도 1).
    const node =
      dim !== undefined ? (
        <g
          key={`mark-${i}`}
          data-chart-spotlight-dim=""
          style={{
            opacity: dim.opacity,
            ...(dim.blur && spotlight?.pointBlur
              ? { filter: `url(#${spotlight.pointBlur})` }
              : {}),
          }}
        >
          {drawn}
        </g>
      ) : (
        drawn
      );
    const k = focus.size > 0 || grouped ? markColorKey(mark) : undefined;
    nodes.push(
      k !== undefined &&
        (grouped || focus.has(k) || mark.legendKey !== undefined) ? (
        <g key={`mark-${i}`} className={chartKeyClass(k)}>
          {node}
        </g>
      ) : (
        node
      ),
    );
  });
  // (key 는 축의 자리로 — 보조 축 · 레이어의 둘째 값 축은 주 축과 같은 종류 (`x` · `y`) 라 종류로 만들면 겹친다.)
  scene.axes.forEach((axis, ai) => {
    if (axis.line) {
      const node = renderMark(axis.line, `axis-${ai}`);
      if (node) nodes.push(node);
    }
    (axis.tickMarks ?? []).forEach((mark, i) => {
      const node = renderMark(mark, `tick-mark-${ai}-${i}`);
      if (node) nodes.push(node);
    });
    axis.ticks.forEach((tick, i) => {
      nodes.push(renderText(tick, `tick-${ai}-${i}`));
    });
  });
  if (scene.legend) {
    scene.legend.items.forEach((item, i) => {
      const own = legendItemKey(item);
      if (own !== undefined && focus.has(own))
        nodes.push(renderLegendItem(item, `legend-${i}`, true));
      else {
        const swatch = renderMark(item.swatch, `legend-swatch-${i}`);
        if (swatch) nodes.push(swatch);
        nodes.push(renderText(item.text, `legend-text-${i}`));
        if (item.value) nodes.push(renderText(item.value, `legend-value-${i}`));
        item.bar?.forEach((mark, k) => {
          const node = renderMark(mark, `legend-bar-${i}-${k}`);
          if (node) nodes.push(node);
        });
      }
    });
    if (scene.legend.overflow)
      nodes.push(renderText(scene.legend.overflow.text, "legend-more"));
    if (focusKeys.length > 0)
      nodes.push(<ChartLegendFocusStyle key="legend-focus" keys={focusKeys} />);
  }

  return nodes;
}
