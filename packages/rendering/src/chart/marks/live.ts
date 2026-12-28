/**
 * ADR-352 Phase 4 — 실시간 화면의 모양: 마지막 값 (`currentValue`) · 증감 색 (`trendColor`) · 바탕 무늬 (`plotPattern`).
 * 두 consumer 가 같은 함수를 지난다 (`buildSeriesDecor` · `buildSeriesExtraMarks`). 수집 방식과는 무관하다 — 정지한 데이터에도
 * 같은 그림이다.
 */
import type { SeriesExtraInput } from "./seriesExtras";
import type { SeriesGrid, StackMode } from "../series";
import type {
  ChartPaintRole,
  ChartProps,
  ChartTarget,
  LineMark,
  Mark,
  PathMark,
  Rect,
  TextMark,
} from "../types";

// (아래 둘은 `scales` · `dots` 와 같은 식이다. 그 모듈을 가져오면 이 chunk 와 나눠 쓰느라 모든 차트가 받는 파일이 하나 더
//  쪼개진다 — `adr352LiveScene.test.ts` 가 가져오는 것이 없음을 지킨다.)
const r2 = (value: number): number => Math.round(value * 100) / 100;
const circlePath = (cx: number, cy: number, radius: number): string => {
  const r = r2(radius);
  const [left, right, y] = [r2(cx - radius), r2(cx + radius), r2(cy)];
  return `M ${left} ${y} A ${r} ${r} 0 1 1 ${right} ${y} A ${r} ${r} 0 1 1 ${left} ${y} Z`;
};

/** 마지막 두 값의 방향 — 값이 하나뿐이거나 같으면 보합. 비면 (끔 · 누적) null. */
export function chartTrendPaint(
  props: Pick<ChartProps, "chartType" | "trendColor" | "betterWhen">,
  grid: Pick<SeriesGrid, "categories" | "series">,
  si: number | undefined,
  stackMode: StackMode,
): ChartPaintRole | null {
  if (
    props.trendColor !== true ||
    stackMode !== "none" ||
    si === undefined ||
    (props.chartType !== "line" && props.chartType !== "area")
  )
    return null;
  const values = grid.series[si]?.values;
  const last: number[] = [];
  for (let ci = grid.categories.length - 1; ci >= 0 && last.length < 2; ci--) {
    const v = values?.get(ci);
    if (v !== undefined) last.push(v);
  }
  const by = last.length < 2 ? 0 : last[0]! - last[1]!;
  const good = props.betterWhen === "lower" ? -by : by;
  return good > 0 ? "positive" : good < 0 ? "negative" : "neutral";
}

/** 가리킨 점 · 툴팁 줄도 그린 선과 같은 색으로. */
export function paintTrendTargets(
  props: Pick<ChartProps, "chartType" | "trendColor" | "betterWhen">,
  grid: Pick<SeriesGrid, "categories" | "series">,
  own: number | undefined,
  stackMode: StackMode,
  targets: readonly ChartTarget[] | undefined,
  /** 툴팁 줄의 이름 (`seriesLabel`). */
  name: string,
): void {
  const paint = chartTrendPaint(props, grid, own, stackMode);
  if (!paint || own === undefined) return;
  for (const target of targets ?? []) {
    if (target.points)
      target.points = target.points.map((point) =>
        point.si === own ? { ...point, paint } : point,
      );
    target.entries = target.entries.map((entry) =>
      entry.label === name ? { ...entry, paint } : entry,
    );
  }
}

/** 시리즈 표식의 색을 역할 색으로 — 선 · 채움 모두, 모양 · gradient 는 그대로. */
export function withTrendPaint(
  mark: PathMark,
  paint: ChartPaintRole,
): PathMark {
  const { strokeSeries, fillSeries, ...rest } = mark;
  return {
    ...rest,
    ...(strokeSeries !== undefined ? { strokePaint: paint } : {}),
    ...(fillSeries !== undefined
      ? {
          fillPaint: paint,
          ...(mark.fillGradient
            ? {}
            : { fillOpacity: mark.fillOpacity ?? 0.85 }),
        }
      : {}),
  };
}

export const chartCurrentOn = (
  props: Pick<ChartProps, "chartType" | "currentValue" | "orientation">,
): boolean =>
  props.currentValue === true &&
  props.orientation !== "horizontal" &&
  (props.chartType === "line" || props.chartType === "area");

/** 끝 이름표 옆에 설 숫자의 자리 — 가장 넓은 값으로 잡아, 값이 바뀔 때마다 그림 폭이 흔들리지 않는다. */
export function widestValueText(
  values: Iterable<number>,
  formatValue: (raw: number) => string,
): string {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  if (hi < lo) return "";
  const [a, b] = [formatValue(lo), formatValue(hi)];
  return a.length > b.length ? a : b;
}

/** 끝 점의 바깥 원 — 점 반지름의 배수 · 불투명도. 숫자는 그 바깥에 선다. */
const HALO = 2.5;
export const currentValueGap = (radius: number): number => radius * HALO + 4;
const HALO_OPACITY = 0.18;

/** 마지막 값 하나 — 가로선 · 바깥 원 · 점 · 숫자 (숫자는 그림 오른쪽 밖). */
function currentValueMarks(at: {
  x: number;
  y: number;
  /** 숫자의 자리 (겹치면 벌린다). */
  textX: number;
  textY: number;
  text: string;
  plot: Rect;
  radius: number;
  series: number;
  paint: ChartPaintRole | null;
}): (LineMark | PathMark | TextMark)[] {
  const { x, y, plot, radius, paint } = at;
  const color = paint ? { fillPaint: paint } : { fillSeries: at.series };
  const disc = (r: number, fillOpacity: number): PathMark => ({
    kind: "path",
    d: circlePath(r2(x), r2(y), r),
    bbox: { x: r2(x - r), y: r2(y - r), w: r * 2, h: r * 2 },
    ...color,
    fillOpacity,
  });
  return [
    {
      kind: "line",
      x1: plot.x,
      y1: r2(y),
      x2: r2(plot.x + plot.w),
      y2: r2(y),
      role: "grid",
      dash: [4, 4],
    },
    disc(r2(radius * HALO), HALO_OPACITY),
    disc(radius, 1),
    {
      kind: "text",
      x: r2(at.textX),
      y: r2(at.textY),
      text: at.text,
      anchor: "start",
      baseline: "middle",
      role: "value",
    },
  ];
}

/** 시리즈마다의 마지막 값 — 끝 이름표를 켰으면 이름 뒤에 숫자가 선다. */
export const currentEndMarks = (
  ends: readonly {
    si: number;
    x: number;
    y: number;
    raw: number;
    textX: number;
    textY: number;
    text: string;
  }[],
  { props, grid, stackMode, plot, dotRadius, formatValue }: SeriesExtraInput,
  primary: ReadonlySet<number>,
): Mark[] => {
  const trend = chartTrendPaint(props, grid, [...primary][0], stackMode);
  return ends.flatMap((end) =>
    currentValueMarks({
      ...end,
      text: `${props.endLabels === true ? `${end.text} ` : ""}${formatValue(end.raw)}`,
      plot,
      radius: dotRadius,
      series: grid.series[end.si]!.seriesIndex,
      paint: primary.has(end.si) ? trend : null,
    }),
  );
};

/** 게이지 값의 색 — 좋은 끝 구간은 positive, 나쁜 끝은 negative, 사이는 accent. 경계 값은 위 구간에 든다. */
export function gaugeBandPaint(
  mode: ChartProps["bandColors"],
  value: number,
  bands: readonly number[],
): ChartPaintRole {
  if ((mode !== "rising" && mode !== "falling") || bands.length === 0)
    return "accent";
  const over = bands.filter((band) => value >= band).length;
  const bad = mode === "rising" ? over : bands.length - over;
  return bad === 0 ? "positive" : bad === bands.length ? "negative" : "accent";
}

/** 네 변의 흐림 — 단계 수와, 짧은 변에 대한 구간의 비율. */
const FADE_STEPS = 6;
const FADE_ZONE = 0.16;
const PATTERN_OPACITY = 0.3;
const DOT_GAP = 8;
const DOT_R = 0.75;

/**
 * 바탕 무늬 — 바깥 고리부터 안쪽으로 짙어진다. 흐림이 두 축에 걸려 gradient 하나로 적을 수 없어, 같은 모양을 고리마다 다른
 * 불투명도로 칠한다 (두 consumer 가 이미 그리는 표식만 쓴다).
 */
export function plotPatternMarks(
  props: Pick<ChartProps, "plotPattern">,
  plot: Rect,
): Mark[] {
  const kind = props.plotPattern;
  if ((kind !== "lines" && kind !== "dots") || plot.w <= 0 || plot.h <= 0)
    return [];
  const zone = Math.min(plot.w, plot.h) * FADE_ZONE;
  const opacity = (k: number) => r2((PATTERN_OPACITY * (k + 1)) / FADE_STEPS);
  const inset = (k: number): Rect => {
    const d = (zone * k) / (FADE_STEPS - 1);
    return {
      x: r2(plot.x + d),
      y: r2(plot.y + d),
      w: r2(plot.w - d * 2),
      h: r2(plot.h - d * 2),
    };
  };
  if (kind === "lines") {
    const box = ({ x, y, w, h }: Rect) =>
      `M${x},${y} H${r2(x + w)} V${r2(y + h)} H${x} Z`;
    return Array.from({ length: FADE_STEPS }, (_, k): PathMark => {
      const own = inset(k);
      return {
        kind: "path",
        d: k < FADE_STEPS - 1 ? `${box(own)} ${box(inset(k + 1))}` : box(own),
        bbox: own,
        fillRule: "evenodd",
        fillPaint: "neutral",
        fillOpacity: opacity(k),
        fillPattern: "stripes",
      };
    });
  }
  const rings: string[] = Array.from({ length: FADE_STEPS }, () => "");
  for (let y = plot.y + DOT_GAP / 2; y < plot.y + plot.h; y += DOT_GAP)
    for (let x = plot.x + DOT_GAP / 2; x < plot.x + plot.w; x += DOT_GAP) {
      const edge = Math.min(
        x - plot.x,
        plot.x + plot.w - x,
        y - plot.y,
        plot.y + plot.h - y,
      );
      const k = Math.min(
        FADE_STEPS - 1,
        Math.floor((edge / zone) * (FADE_STEPS - 1)),
      );
      rings[k] += circlePath(r2(x), r2(y), DOT_R);
    }
  return rings.flatMap((d, k): PathMark[] =>
    d
      ? [
          {
            kind: "path",
            d,
            bbox: { ...plot },
            fillPaint: "neutral",
            fillOpacity: opacity(k),
          },
        ]
      : [],
  );
}

/** 값 구간의 빗금 채움 (`annotations[].pattern`) — 구간 상자를 따라. */
export function bandPatternMark(box: Rect): PathMark {
  const { x, y, w, h } = box;
  return {
    kind: "path",
    d: `M${x},${y} H${r2(x + w)} V${r2(y + h)} H${x} Z`,
    bbox: { ...box },
    fillPaint: "neutral",
    fillOpacity: 0.5,
    fillPattern: "stripes",
  };
}
