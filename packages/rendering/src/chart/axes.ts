/**
 * ADR-194 — 축·grid·tick 레이블.
 *
 * 범주 레이블이 밴드 폭을 넘으면 every-nth 로 솎아낸다 (R3): 겹쳐 그리는 대신
 * 일부를 안 그린다 — 두 consumer 가 같은 판정을 하도록 솎아내기도 기하가 정한다.
 *
 * 범주 X 축 글자 회전 (2단계 D2b 2026-12-01 — breakdown §2 · §7 의 「회전 없음 · v1 비스코프」 를 뒤집는다): 가장 넓은
 * 글자가 칸을 넘으면 reaviz 처럼 -30° 씩 돌린다. 각도는 `layout.ts` 가 한 번 정해 (`ChartLayout.tickAngle`) 여백과
 * 축이 같이 읽는다. 글자는 `TextMark.angle` — DOM `rotate`, Skia 는 문단을 같은 점에서 돌린다.
 *
 * 격자선은 두 방향 (값 눈금 · 범주 눈금 — reaviz `Gridline direction="all"`), 눈금 자리마다 축선 바깥으로
 * 눈금 표시 (`tickSize`), 축선 · 눈금 표시는 연하게 (`axisOpacity`) — 사용자 결정 2026-11-30.
 *
 * 2단계 D2a (2026-12-01, reaviz `LinearAxis` · `GridlineSeries`): 눈금 글자 말줄임 (18 자), 축선 · 눈금선 · 눈금
 * 글자 따로 끄기, 격자 방향 · 줄무늬, 축 자리 (start · end · center) — `AxisOptions`. 여백은 `layout.ts`
 * `axisGutters` 가 같은 옵션으로 잡는다.
 */
import {
  approxTextWidth,
  clampLabelCenter,
  formatTick,
  graphemeList,
  r2,
  tickFractionDigits,
} from "./scales";
import type { BandScale, LinearScale, TickResult } from "./scales";
import { bandCenter } from "./marks/line";
import type { TimeTickLabel } from "./timeAxis";
import { gridLineStroke } from "./gridLine";
import type {
  AxisScene,
  ChartAxisPosition,
  ChartGridDirection,
  ChartGridLine,
  ChartOrientation,
  ChartProps,
  LineMark,
  Rect,
  TextMark,
} from "./types";

export interface AxesInput {
  categories: readonly string[];
  band: BandScale;
  /**
   * 차트 상자 안쪽 (`ChartLayout.outer` — 여백 안). 막대 범주 글자가 상자 밖으로 나가면 상자 끝까지 민다 (2단계
   * D2a 크기 훑기 — 좁은 차트의 첫 · 끝 범주 글자가 잘렸다).
   */
  box: Rect;
  value: LinearScale;
  ticks: TickResult;
  plot: Rect;
  orientation: ChartOrientation;
  fontSize: number;
  showAxis: boolean;
  /** 격자선 모양 (`ChartProps.gridLine`) — none 이면 격자선이 없다. */
  gridLine: ChartGridLine;
  /** 값 눈금 문자열 (ADR-210). 미지정이면 기존 `formatTick`. */
  tickText?: (tick: number, digits?: number) => string;
  /**
   * ADR-216 — 시간 스케일이면 범주 축을 눈금 (epoch → `scale`) + 2단 라벨로 그린다.
   * `categories` 는 읽지 않는다 (라벨은 눈금에서 나온다).
   */
  time?: { scale: LinearScale; labels: readonly TimeTickLabel[] };
  /**
   * ADR-217 — 산점도 linear x: 범주 축을 값 축과 같은 규칙의 숫자 눈금으로 그린다 (`niceTicks` ·
   * `tickText`). `categories` 는 읽지 않는다.
   */
  linear?: { scale: LinearScale; ticks: TickResult };
  /** 격자선이 점선일 때의 패턴 (`ChartMetrics.gridDash`) */
  gridDash?: readonly number[];
  /**
   * 눈금 표시 길이 (`ChartMetrics.tickSize` — 0 · 미지정 = 없음). 축선 바깥으로 긋고 눈금 글자는 그만큼
   * 더 바깥에 둔다 (reaviz `LinearAxisTickLine` size 5). 축 여백 (`layout.ts`) 도 같은 값을 더한다.
   */
  tickSize?: number;
  /** 축선 · 눈금 표시의 투명도 (`ChartMetrics.axisOpacity` — 미지정 = 1). 눈금 글자는 그대로다. */
  axisOpacity?: number;
  /**
   * 축 부품 · 격자 · 자리 (2단계 D2a — `resolveAxisOptions(props)`). 필수다 — scene (`computeChartScene`) 과 DOM
   * (`RechartsChart`) 이 이 입력을 따로 만들므로 한쪽이 빠뜨리면 컴파일이 막는다.
   */
  options: AxisOptions;
  /**
   * 범주 X 축 글자 회전 각도의 크기 (도, 0 = 수평 — `ChartLayout.tickAngle`). 여백을 잡은 layout 이 정한 값을 그대로
   * 받는다 — 축이 따로 정하면 여백과 갈린다. 필수다 (scene · DOM 이 축 입력을 따로 만든다).
   */
  tickAngle: number;
}

/**
 * 직교 축 옵션 (reaviz `LinearAxis` · `LinearAxisTickSeries` · `GridlineSeries` — 2단계 D2a 2026-12-01). scene 의
 * 축 (`buildAxes`) 과 여백 (`layout.ts`) 이 같은 해석을 읽는다.
 */
export interface AxisOptions {
  /** 눈금 글자 최대 글자 수 (0 = 줄이지 않음). */
  ellipsisLength: number;
  axisLine: boolean;
  tickLines: boolean;
  /** 눈금 글자를 그리는 화면 축 (`tickLabels` 가 끄면 둘 다 false, `tickLabelAxis` 가 한쪽만 남긴다). */
  labels: { x: boolean; y: boolean };
  gridDirection: ChartGridDirection;
  /**
   * 격자 끝 흐림의 한쪽 구간 비율 (`ChartProps.gridFade` 를 켰을 때 rule `chart.gridFade` — 0 = 흐리지 않음). 가로로 그은
   * 격자선의 좌우 끝에 건다 (`buildAxes`).
   */
  gridFade: number;
  gridStripes: boolean;
  /** 가로 축 자리 (start 위 · end 아래 · center 그림 가운데). */
  xPosition: ChartAxisPosition;
  /** 세로 축 자리 (start 왼쪽 · end 오른쪽 · center 그림 가운데). */
  yPosition: ChartAxisPosition;
  /** 범주 X 축 글자 회전 — auto (reaviz `rotation` true) · 각도 크기 (0 = 돌리지 않음). */
  tickRotation: "auto" | number;
  /**
   * 보조 축 (reaviz `secondaryAxis` — 2단계 D2c) — 가로 (x) · 세로 (y) 축을 반대쪽 변에 하나 더. 자리가 center 면
   * 반대쪽이 없어 false 로 푼다 (여백 · 축 둘 다 이 값을 읽는다).
   */
  secondary: { x: boolean; y: boolean };
}

/** reaviz `LINEAR_AXIS_TICK_SERIES_DEFAULT_PROPS.ellipsisLength`. */
export const CHART_TICK_ELLIPSIS_LENGTH = 18;
/**
 * 격자 줄무늬 칠의 불투명도 — reaviz `GRID_STRIPE_DEFAULT_PROPS.fill` (#393c3e, 어두운 바탕 위 옅은 회색) 을 테마 두
 * 축 (accent · tone) 결정대로 고정 색 대신 중립 역할 색 (`neutral`) 의 옅은 칠로.
 */
export const CHART_GRID_STRIPE_OPACITY = 0.08;

const POSITIONS = new Set(["start", "end", "center"]);
const DIRECTIONS = new Set(["all", "x", "y"]);

/** 저장 값 → 축 옵션 (잘못된 값 · 없음 = reaviz 기본). */
export function resolveAxisOptions(
  props: Pick<
    ChartProps,
    | "ellipsisLength"
    | "axisLine"
    | "tickLines"
    | "tickLabels"
    | "tickLabelAxis"
    | "gridDirection"
    | "gridFade"
    | "gridStripes"
    | "xAxisPosition"
    | "yAxisPosition"
    | "tickRotation"
    | "secondaryAxis"
  >,
  /** 격자 끝 흐림의 구간 비율 (`ChartMetrics.gridFade`) — 양끝 구간이 맞닿는 값 (0.5 이상) 은 흐리지 않는다. */
  gridFadeSpan = 0,
): AxisOptions {
  const len = props.ellipsisLength;
  const rotation = props.tickRotation as unknown;
  const fixed =
    typeof rotation === "number" || typeof rotation === "string"
      ? Number(rotation)
      : NaN;
  return {
    ellipsisLength:
      typeof len === "number" && Number.isFinite(len) && len >= 0
        ? Math.floor(len)
        : CHART_TICK_ELLIPSIS_LENGTH,
    axisLine: props.axisLine !== false,
    tickLines: props.tickLines !== false,
    labels: {
      x: props.tickLabels !== false && props.tickLabelAxis !== "y",
      y: props.tickLabels !== false && props.tickLabelAxis !== "x",
    },
    gridDirection: DIRECTIONS.has(props.gridDirection as string)
      ? (props.gridDirection as ChartGridDirection)
      : "all",
    gridFade:
      props.gridFade === true && gridFadeSpan > 0 && gridFadeSpan < 0.5
        ? gridFadeSpan
        : 0,
    gridStripes: props.gridStripes === true,
    xPosition: POSITIONS.has(props.xAxisPosition as string)
      ? (props.xAxisPosition as ChartAxisPosition)
      : "end",
    yPosition: POSITIONS.has(props.yAxisPosition as string)
      ? (props.yAxisPosition as ChartAxisPosition)
      : "start",
    tickRotation:
      rotation === "none"
        ? 0
        : Number.isFinite(fixed) && fixed !== 0
          ? Math.min(90, Math.abs(fixed))
          : "auto",
    secondary: {
      x:
        (props.secondaryAxis === "x" || props.secondaryAxis === "both") &&
        props.xAxisPosition !== "center",
      y:
        (props.secondaryAxis === "y" || props.secondaryAxis === "both") &&
        props.yAxisPosition !== "center",
    },
  };
}

/**
 * reaviz 눈금 글자 말줄임 — `ellipsize` 0.7.0 (`ellipsize(str, max)` · 끊는 자리 공백 · `-` · 표시 `…`) 의 규칙.
 * `max` 를 넘으면 앞 `max - 1` 자 안의 마지막 끊는 자리 (없으면 `max - 1` 자) 에서 자르고 `…` 를 붙인다.
 * `max` 0 = 줄이지 않음 (우리 칸의 「끔」 — 원본은 빈 글자). 글자 수는 보이는 글자 (grapheme) 로 센다 — 원본은
 * UTF-16 단위라 이모지를 반으로 잘라 깨진 글자를 냈다 (`1234567890123456🚀Q4` → `…6�…`, Codex 판독 2026-12-01).
 */
export function ellipsizeTick(text: string, max: number): string {
  if (max <= 0 || text.length <= max) return text;
  const chars = graphemeList(text);
  if (chars.length <= max) return text;
  const maxLen = max - 1;
  let end = maxLen;
  for (let i = 0; i <= maxLen; i++) {
    const ch = chars[i];
    if (ch === " " || ch === "-") end = i;
  }
  return chars.slice(0, end).join("") + "…";
}

/**
 * 축 하나의 자리 — 축선이 놓이는 좌표 (`at`) 와 글자 · 눈금이 뻗는 쪽 (`out` — 세로 축 -1 왼쪽 · +1 오른쪽, 가로 축
 * -1 위 · +1 아래). start · end 는 그림 바깥쪽, center 는 reaviz 기본 글자 쪽 (세로 축 왼쪽 · 가로 축 아래).
 */
interface AxisPlace {
  vertical: boolean;
  at: number;
  out: -1 | 1;
}

function axisPlace(input: AxesInput, vertical: boolean): AxisPlace {
  const { plot } = input;
  const o = input.options;
  if (vertical) {
    const pos = o.yPosition;
    return pos === "end"
      ? { vertical, at: plot.x + plot.w, out: 1 }
      : pos === "center"
        ? { vertical, at: plot.x + plot.w / 2, out: -1 }
        : { vertical, at: plot.x, out: -1 };
  }
  const pos = o.xPosition;
  return pos === "start"
    ? { vertical, at: plot.y, out: -1 }
    : pos === "center"
      ? { vertical, at: plot.y + plot.h / 2, out: 1 }
      : { vertical, at: plot.y + plot.h, out: 1 };
}

/** 축선 · 눈금 표시 공통 — 투명도 (1 이면 싣지 않는다). */
function axisLineStyle(input: AxesInput): { opacity?: number } {
  const o = input.axisOpacity;
  return o !== undefined && o < 1 ? { opacity: o } : {};
}

/** 눈금 표시 길이 — 눈금선을 끄면 0 (reaviz `getTickLineSpacing` 은 `line` 이 없으면 [0, 0]). */
function tickLength(input: AxesInput): number {
  return input.options.tickLines ? (input.tickSize ?? 0) : 0;
}

/** 축 글자와 축선 사이 — 눈금 표시 + 글자 0.4 자. 여백 (`layout.ts` `axisGutters`) 과 같은 식. */
function tickGap(input: AxesInput): number {
  return tickLength(input) + input.fontSize * 0.4;
}

/** 축선 하나. */
function edgeLine(input: AxesInput, place: AxisPlace): LineMark | null {
  if (!input.showAxis || !input.options.axisLine) return null;
  const { plot } = input;
  const at = r2(place.at);
  return place.vertical
    ? {
        kind: "line",
        x1: at,
        y1: r2(plot.y),
        x2: at,
        y2: r2(plot.y + plot.h),
        role: "axis",
        ...axisLineStyle(input),
      }
    : {
        kind: "line",
        x1: r2(plot.x),
        y1: at,
        x2: r2(plot.x + plot.w),
        y2: at,
        role: "axis",
        ...axisLineStyle(input),
      };
}

/**
 * 눈금 자리 하나의 격자선 · 눈금 표시. 격자선은 그림 영역을 가로지르고 (`gridLine` · 방향 — 세로 축 눈금 = 가로선
 * `y`, 가로 축 눈금 = 세로선 `x`), 눈금 표시는 축선에서 바깥으로 `tickSize` 만큼 (`showAxis` · `tickLines`).
 */
function pushGuides(
  input: AxesInput,
  place: AxisPlace,
  pos: number,
  grid: AxisScene["grid"],
  tickMarks: LineMark[],
): void {
  const { plot, showAxis } = input;
  const direction = input.options.gridDirection;
  const size = tickLength(input);
  const stroke = gridLineStroke(input.gridLine, input.gridDash);
  if (stroke && direction !== (place.vertical ? "x" : "y")) {
    grid.push(
      place.vertical
        ? {
            kind: "line",
            x1: r2(plot.x),
            y1: pos,
            x2: r2(plot.x + plot.w),
            y2: pos,
            role: "grid",
            ...stroke,
          }
        : {
            kind: "line",
            x1: pos,
            y1: r2(plot.y),
            x2: pos,
            y2: r2(plot.y + plot.h),
            role: "grid",
            ...stroke,
          },
    );
  }
  if (showAxis && size > 0) {
    const a = r2(place.at);
    const b = r2(place.at + place.out * size);
    tickMarks.push(
      place.vertical
        ? {
            kind: "line",
            x1: Math.min(a, b),
            y1: pos,
            x2: Math.max(a, b),
            y2: pos,
            role: "axis",
            ...axisLineStyle(input),
          }
        : {
            kind: "line",
            x1: pos,
            y1: Math.min(a, b),
            x2: pos,
            y2: Math.max(a, b),
            role: "axis",
            ...axisLineStyle(input),
          },
    );
  }
}

/** 눈금 글자를 그리는가 — 축이 켜져 있고 그 화면 축의 글자를 끄지 않았을 때. */
function drawsLabels(input: AxesInput, place: AxisPlace): boolean {
  return input.showAxis && input.options.labels[place.vertical ? "y" : "x"];
}

/** 가로 축 글자의 가운데 — 차트 상자 밖으로 나가는 끝 글자만 안으로 민다 (눈금 표시 · 격자선은 제자리). */
function insideBox(input: AxesInput, pos: number, text: string): number {
  const { box, fontSize } = input;
  return r2(clampLabelCenter(pos, text, fontSize, box.x, box.x + box.w));
}

/**
 * 가로로 놓인 숫자 · 시간 눈금 글자가 이웃과 겹치면 뺀다 — 끝 글자를 상자 안으로 밀면 큰 숫자가 앞 글자를 덮는다. 양 끝
 * (축의 범위) 을 먼저 남기고 사이는 뒤에서부터 넣는다. 격자선 · 눈금 표시는 그대로다.
 */
function dropOverlaps(ticks: TextMark[], fontSize: number): TextMark[] {
  const right = [...ticks].sort((a, b) => b.x - a.x);
  const kept: TextMark[] = [];
  for (const t of [right[0], right.at(-1), ...right.slice(1, -1)]) {
    if (!t || kept.includes(t)) continue;
    const half = (o: TextMark) => approxTextWidth(o.text, fontSize) / 2;
    const clear = kept.every(
      (o) =>
        o.y !== t.y ||
        Math.abs(o.x - t.x) >= half(o) + half(t) + fontSize * 0.25,
    );
    if (clear) kept.push(t);
  }
  return ticks.filter((t) => kept.includes(t));
}

/** 줄인 범주 글자 (`ellipsisLength`). */
function tickTextOf(input: AxesInput, text: string): string {
  return ellipsizeTick(text, input.options.ellipsisLength);
}

/**
 * 눈금 글자 하나 — 세로 축은 축선 바깥쪽 (왼쪽 끝 정렬 · 오른쪽 시작 정렬), 가로 축은 축선 아래 (위면 위) 가운데 정렬.
 * 범주 글자 (`shown` 을 넘긴 것) 는 줄인 글자를 싣고, 줄였으면 전체 글자를 `title` 에. 숫자 · 시간 눈금은 줄이지
 * 않는다 — reaviz 는 모든 눈금을 줄이지만 숫자를 자르면 다른 값이 된다 (`5e-17` 의 두 눈금이 같은 글자가 됐다).
 */
function tickLabel(
  input: AxesInput,
  place: AxisPlace,
  pos: number,
  full: string,
  /** 가로 축의 줄 (0 = 첫 줄, 시간축 큰 단위는 1). */
  row = 0,
  /** 줄인 범주 글자 (`tickTextOf`) — 없으면 `full` 그대로. */
  shown = full,
): TextMark {
  const { fontSize } = input;
  const text = shown;
  const title = text === full ? {} : { title: full };
  return place.vertical
    ? {
        kind: "text",
        x: r2(place.at + place.out * tickGap(input)),
        y: pos,
        text,
        ...title,
        anchor: place.out < 0 ? "end" : "start",
        baseline: "middle",
        role: "tick",
      }
    : {
        kind: "text",
        x: pos,
        y: r2(place.at + place.out * (tickGap(input) + row * fontSize * 1.3)),
        text,
        ...title,
        anchor: "middle",
        baseline: place.out > 0 ? "top" : "bottom",
        role: "tick",
      };
}

/**
 * 레이블을 몇 개 걸러 그릴지. 밴드 step 에 레이블 폭 + 최소 간격이 안 들어가면
 * 2개, 3개… 로 늘린다.
 */
export function labelStride(
  labels: readonly string[],
  slot: number,
  fontSize: number,
): number {
  if (labels.length === 0 || slot <= 0) return 1;
  let widest = 0;
  for (const label of labels) {
    const w = approxTextWidth(label, fontSize);
    if (w > widest) widest = w;
  }
  const needed = widest + fontSize * 0.5;
  if (needed <= slot) return 1;
  return Math.min(labels.length, Math.ceil(needed / slot));
}

/**
 * 가로 범주 축의 솎는 간격 — `labelStride` (가장 넓은 글자 + 0.5 자가 칸에 들어갈 때까지) 에서 시작해, 상자 안으로
 * 민 글자 (`labelAt`) 까지 이웃과 0.5 자 띄워지지 않으면 늘린다. 첫 · 끝 글자를 밀면 이웃과 겹쳤다 (2단계 D2a
 * 크기 훑기).
 */
function clampedStride(
  shown: readonly string[],
  labelAt: (ci: number) => number,
  start: number,
  fontSize: number,
): number {
  const fits = (stride: number): boolean => {
    let prevEnd = -Infinity;
    for (let ci = 0; ci < shown.length; ci += stride) {
      const half = approxTextWidth(shown[ci], fontSize) / 2;
      const at = labelAt(ci);
      if (at - half < prevEnd + fontSize * 0.5 - 0.01) return false;
      prevEnd = at + half;
    }
    return true;
  };
  let stride = Math.max(1, start);
  while (stride < shown.length && !fits(stride)) stride++;
  return stride;
}

function categoryAxis(input: AxesInput): AxisScene {
  const { categories, band, plot, orientation, fontSize } = input;
  const horizontal = orientation === "horizontal";
  const place = axisPlace(input, horizontal);
  const ticks: TextMark[] = [];
  const grid: AxisScene["grid"] = [];
  const tickMarks: LineMark[] = [];
  const shown = categories.map((c) => tickTextOf(input, c));

  // 줄무늬 (reaviz `GridStripe`) — 범주 칸 하나 걸러 (0 · 2 · 4 …) 칸 폭 (`bandwidth`) 의 띠. 점 band (선 · 면 —
  //   bandwidth 0) 는 띠가 없다 (reaviz 도 `scale.bandwidth()` 0 폭). 격자선보다 먼저 (뒤에) 깐다.
  if (input.options.gridStripes && band.bandwidth > 0)
    for (let ci = 0; ci < categories.length; ci += 2) {
      const start = r2(band.at(ci));
      grid.push(
        horizontal
          ? {
              kind: "rect",
              x: r2(plot.x),
              y: start,
              w: r2(plot.w),
              h: r2(band.bandwidth),
              seriesIndex: 0,
              fillPaint: "neutral",
              fillOpacity: CHART_GRID_STRIPE_OPACITY,
            }
          : {
              kind: "rect",
              x: start,
              y: r2(plot.y),
              w: r2(band.bandwidth),
              h: r2(plot.h),
              seriesIndex: 0,
              fillPaint: "neutral",
              fillOpacity: CHART_GRID_STRIPE_OPACITY,
            },
      );
    }

  // 점이 축 끝에 놓이는 band (bandwidth 0 — `edgeBand`) 는 글자를 그림 안으로, 막대 칸은 차트 상자 안으로
  //   민다 — 막대 글자는 칸 가운데라 보통 넘지 않고, 상자 밖이면 잘리므로 그때만 민다. 눈금 표시 · 격자선은
  //   제자리다.
  const [lo, hi] =
    band.bandwidth === 0
      ? [plot.x, plot.x + plot.w]
      : [input.box.x, input.box.x + input.box.w];
  const labelAt = (ci: number): number => {
    const center = r2(bandCenter(band, ci));
    return horizontal
      ? center
      : r2(clampLabelCenter(center, shown[ci], fontSize, lo, hi));
  };
  // 회전 (2단계 D2b) — 글자 오른쪽 끝 · 가운데 줄이 눈금 자리, 아래 축은 아래 왼쪽 (-각도) · 위 축은 위 왼쪽 (+각도).
  //   기준점을 축 바깥으로 반 줄 × cos 만큼 더 밀어 돈 글자의 축 쪽 끝이 눈금 + 0.4 자 자리에 닿는다. 이웃 글자는
  //   나란한 띠라 수직 거리 (간격 × sin) 가 1.2 줄이 될 때까지 솎는다. 상자 안으로 밀지 않는다 (여백은 layout 이 잡았다).
  const angle = !horizontal && input.tickAngle > 0 ? input.tickAngle : 0;
  if (angle > 0) {
    const rad = (angle * Math.PI) / 180;
    const stride = Math.max(
      1,
      Math.ceil((fontSize * 1.2) / Math.max(band.step * Math.sin(rad), 0.01)),
    );
    const y = r2(
      place.at + place.out * (tickGap(input) + (fontSize / 2) * Math.cos(rad)),
    );
    for (let ci = 0; ci < categories.length; ci += stride) {
      const center = r2(bandCenter(band, ci));
      pushGuides(input, place, center, grid, tickMarks);
      if (!drawsLabels(input, place)) continue;
      const full = categories[ci];
      ticks.push({
        kind: "text",
        x: center,
        y,
        text: shown[ci],
        ...(shown[ci] === full ? {} : { title: full }),
        angle: place.out > 0 ? -angle : angle,
        anchor: "end",
        baseline: "middle",
        role: "tick",
      });
    }
    return {
      axis: "x",
      line: edgeLine(input, place),
      grid,
      ticks,
      tickMarks,
    };
  }

  const stride = horizontal
    ? // 가로 막대는 레이블이 세로로 쌓이므로 폭이 아니라 높이가 제약이다.
      band.step >= fontSize * 1.2
      ? 1
      : Math.ceil((fontSize * 1.2) / Math.max(band.step, 0.01))
    : clampedStride(
        shown,
        labelAt,
        labelStride(shown, band.step, fontSize),
        fontSize,
      );

  for (let ci = 0; ci < categories.length; ci++) {
    if (ci % stride !== 0) continue;
    const center = r2(bandCenter(band, ci));
    // 격자선 · 눈금 표시는 글자가 놓이는 범주에만 (솎아낸 범주는 선도 없다 — 촘촘한 축에서 선이 면이 된다).
    pushGuides(input, place, center, grid, tickMarks);
    if (!drawsLabels(input, place)) continue;
    ticks.push(
      tickLabel(input, place, labelAt(ci), categories[ci], 0, shown[ci]),
    );
  }

  return {
    axis: horizontal ? "y" : "x",
    line: edgeLine(input, place),
    grid,
    ticks,
    tickMarks,
  };
}

/**
 * ADR-216 — 시간축. 눈금마다 secondary 라벨 (첫 줄), 큰 단위 경계에만 primary 라벨 (둘째 줄,
 * `fontSize × 1.3` 바깥). 가로 방향은 한 줄 (secondary 만 — 왼쪽 여백은 8 글자 폭). 눈금이 plot
 * 밖 (nice 로 넓힌 domain 은 plot 안이지만 방어) 이면 건너뛴다.
 */
function timeAxis(
  input: AxesInput,
  time: NonNullable<AxesInput["time"]>,
): AxisScene {
  const { plot, orientation } = input;
  const horizontal = orientation === "horizontal";
  const place = axisPlace(input, horizontal);
  const ticks: TextMark[] = [];
  const grid: AxisScene["grid"] = [];
  const tickMarks: LineMark[] = [];
  const [lo, hi] = horizontal
    ? [plot.y, plot.y + plot.h]
    : [plot.x, plot.x + plot.w];
  for (const label of time.labels) {
    const pos = r2(time.scale(label.t));
    if (pos < lo - 0.01 || pos > hi + 0.01) continue;
    pushGuides(input, place, pos, grid, tickMarks);
    if (!drawsLabels(input, place)) continue;
    const at = (text: string) =>
      horizontal ? pos : insideBox(input, pos, text);
    ticks.push(tickLabel(input, place, at(label.tick), label.tick));
    if (!horizontal && label.boundary !== null)
      ticks.push(
        tickLabel(input, place, at(label.boundary), label.boundary, 1),
      );
  }
  return {
    axis: horizontal ? "y" : "x",
    line: edgeLine(input, place),
    grid,
    ticks: horizontal ? ticks : dropOverlaps(ticks, input.fontSize),
    tickMarks,
  };
}

function valueAxis(input: AxesInput): AxisScene {
  const { value, ticks, orientation } = input;
  const tickText = input.tickText ?? formatTick;
  const horizontal = orientation === "horizontal";
  const place = axisPlace(input, !horizontal);
  const labels: TextMark[] = [];
  const grid: AxisScene["grid"] = [];
  const tickMarks: LineMark[] = [];

  for (const tick of ticks.ticks) {
    const pos = r2(value(tick));
    pushGuides(input, place, pos, grid, tickMarks);
    if (!drawsLabels(input, place)) continue;
    const text = tickText(tick);
    labels.push(
      tickLabel(
        input,
        place,
        horizontal ? insideBox(input, pos, text) : pos,
        text,
      ),
    );
  }

  return {
    axis: horizontal ? "x" : "y",
    line: edgeLine(input, place),
    grid,
    ticks: horizontal ? dropOverlaps(labels, input.fontSize) : labels,
    tickMarks,
  };
}

/** ADR-217 — linear x 축: 눈금 = `ticks.ticks` 를 `scale` 로, 문자열은 값 축과 같은 `tickText`. */
function linearAxis(
  input: AxesInput,
  linear: NonNullable<AxesInput["linear"]>,
): AxisScene {
  const tickText = input.tickText ?? formatTick;
  // 이 축의 눈금 자리 — 값 축과 단계가 다르다 (x 값이 아주 작은 산점도에서 글자가 겹치지 않게).
  const digits = tickFractionDigits(linear.ticks.ticks);
  const labels: TimeTickLabel[] = linear.ticks.ticks.map((t) => ({
    t,
    tick: tickText(t, digits),
    boundary: null,
  }));
  return timeAxis(input, { scale: linear.scale, labels });
}

/** [범주 축, 값 축] — 범주 축은 시간 · 숫자 · 범주 중 하나. */
function axisPair(input: AxesInput): [AxisScene, AxisScene] {
  return [
    input.time
      ? timeAxis(input, input.time)
      : input.linear
        ? linearAxis(input, input.linear)
        : categoryAxis(input),
    valueAxis(input),
  ];
}

const OPPOSITE: Record<ChartAxisPosition, ChartAxisPosition> = {
  start: "end",
  end: "start",
  center: "center",
};

/**
 * [범주 축, 값 축] 순 (+ 보조 축 — 가로, 세로 순). 축 배열 순서는 scene 계약이라 orientation 과 무관하게 고정.
 *
 * 보조 축 (2단계 D2c — reaviz `secondaryAxis`): 주 축 자리를 반대쪽 (start ↔ end) 으로 바꾼 같은 축을 하나 더
 * 만들고 격자 (선 · 줄무늬) 는 뺀다 — 격자는 주 축이 이미 깔았다. 눈금 · 솎기 · 글자 회전은 같은 입력이라 같다.
 */
export function buildAxes(input: AxesInput): AxisScene[] {
  const axes: AxisScene[] = axisPair(input);
  const { secondary, xPosition, yPosition } = input.options;
  if (secondary.x || secondary.y) {
    const mirrored = axisPair({
      ...input,
      options: {
        ...input.options,
        xPosition: OPPOSITE[xPosition],
        yPosition: OPPOSITE[yPosition],
      },
    });
    for (const kind of ["x", "y"] as const) {
      if (!secondary[kind]) continue;
      const axis = mirrored.find((a) => a.axis === kind)!;
      axes.push({ ...axis, grid: [], secondary: true });
    }
  }
  return fadeGridRows(axes, input.options.gridFade, input.plot);
}

/**
 * 격자 끝 흐림 (ADR-352 Phase 1-C — `ChartProps.gridFade`, 참조 `.ts-chart__grid` 의 mask 0 / 10 / 90 / 100 %): 가로로
 * 그은 격자선마다 그림 영역 좌우 두 끝에서 불투명도 0 → 1 로 풀리는 `fade` 를 싣는다. 세로 격자선 · 줄무늬 · 축선 ·
 * 눈금 표시는 그대로다 (참조는 세로선을 따로 켜야 흐린다). `span` 0 이면 축을 그대로 돌려준다.
 */
export function fadeGridRows(
  axes: AxisScene[],
  span: number,
  /** 흐림의 가로 범위 — 없으면 격자선 자신의 두 끝 (family 는 격자 상자가 그림 영역과 다르다). */
  plot?: Rect,
): AxisScene[] {
  if (!(span > 0 && span < 0.5)) return axes;
  const stops = [
    { offset: 0, opacity: 0 },
    { offset: span, opacity: 1 },
    { offset: 1 - span, opacity: 1 },
    { offset: 1, opacity: 0 },
  ];
  return axes.map((axis) => ({
    ...axis,
    grid: axis.grid.map((mark) =>
      mark.kind === "line" && mark.y1 === mark.y2
        ? {
            ...mark,
            fade: {
              x1: plot ? plot.x : mark.x1,
              y1: mark.y1,
              x2: plot ? plot.x + plot.w : mark.x2,
              y2: mark.y1,
              stops,
            },
          }
        : mark,
    ),
  }));
}
