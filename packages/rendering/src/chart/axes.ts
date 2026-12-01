/**
 * ADR-194 — 축·grid·tick 레이블.
 *
 * **회전 없음** (Skia 가 shape 레벨 텍스트 회전을 지원하지 않는다 — breakdown §2).
 * 범주 레이블이 밴드 폭을 넘으면 every-nth 로 솎아낸다 (R3): 겹쳐 그리는 대신
 * 일부를 안 그린다 — 두 consumer 가 같은 판정을 하도록 솎아내기도 기하가 정한다.
 *
 * 격자선은 두 방향 (값 눈금 · 범주 눈금 — reaviz `Gridline direction="all"`), 눈금 자리마다 축선 바깥으로
 * 눈금 표시 (`tickSize`), 축선 · 눈금 표시는 연하게 (`axisOpacity`) — 사용자 결정 2026-11-30.
 */
import {
  approxTextWidth,
  clampLabelCenter,
  formatTick,
  r2,
  tickFractionDigits,
} from "./scales";
import type { BandScale, LinearScale, TickResult } from "./scales";
import { bandCenter } from "./marks/line";
import type { TimeTickLabel } from "./timeAxis";
import type {
  AxisScene,
  ChartOrientation,
  LineMark,
  Rect,
  TextMark,
} from "./types";

export interface AxesInput {
  categories: readonly string[];
  band: BandScale;
  value: LinearScale;
  ticks: TickResult;
  plot: Rect;
  orientation: ChartOrientation;
  fontSize: number;
  showAxis: boolean;
  showGrid: boolean;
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
  /** 격자선 점선 (`ChartMetrics.gridDash` — 빈 배열 · 미지정 = 실선) */
  gridDash?: readonly number[];
  /**
   * 눈금 표시 길이 (`ChartMetrics.tickSize` — 0 · 미지정 = 없음). 축선 바깥으로 긋고 눈금 글자는 그만큼
   * 더 바깥에 둔다 (reaviz `LinearAxisTickLine` size 5). 축 여백 (`layout.ts`) 도 같은 값을 더한다.
   */
  tickSize?: number;
  /** 축선 · 눈금 표시의 투명도 (`ChartMetrics.axisOpacity` — 미지정 = 1). 눈금 글자는 그대로다. */
  axisOpacity?: number;
}

/** 축이 붙는 그림 영역 변 — 왼쪽 (세로 축) · 아래 (가로 축). */
type AxisSide = "left" | "bottom";

/** 축선 · 눈금 표시 공통 — 투명도 (1 이면 싣지 않는다). */
function axisLineStyle(input: AxesInput): { opacity?: number } {
  const o = input.axisOpacity;
  return o !== undefined && o < 1 ? { opacity: o } : {};
}

/** 축 글자와 그림 영역 변 사이 — 눈금 표시 + 글자 0.4 자. */
function tickGap(input: AxesInput): number {
  return (input.tickSize ?? 0) + input.fontSize * 0.4;
}

/** 그림 영역 변 하나의 축선. */
function edgeLine(input: AxesInput, side: AxisSide): LineMark | null {
  if (!input.showAxis) return null;
  const { plot } = input;
  return side === "left"
    ? {
        kind: "line",
        x1: r2(plot.x),
        y1: r2(plot.y),
        x2: r2(plot.x),
        y2: r2(plot.y + plot.h),
        role: "axis",
        ...axisLineStyle(input),
      }
    : {
        kind: "line",
        x1: r2(plot.x),
        y1: r2(plot.y + plot.h),
        x2: r2(plot.x + plot.w),
        y2: r2(plot.y + plot.h),
        role: "axis",
        ...axisLineStyle(input),
      };
}

/**
 * 눈금 자리 하나의 격자선 · 눈금 표시. 격자선은 그림 영역을 가로지르고 (`showGrid`), 눈금 표시는 축선
 * 바깥으로 `tickSize` 만큼 (`showAxis`). `side` 는 눈금이 놓이는 축의 변 — 왼쪽 축이면 가로선, 아래 축이면 세로선.
 */
function pushGuides(
  input: AxesInput,
  side: AxisSide,
  pos: number,
  grid: LineMark[],
  tickMarks: LineMark[],
): void {
  const { plot, showGrid, showAxis } = input;
  const size = input.tickSize ?? 0;
  if (showGrid) {
    const dash =
      input.gridDash && input.gridDash.length > 0
        ? { dash: [...input.gridDash] }
        : {};
    grid.push(
      side === "left"
        ? {
            kind: "line",
            x1: r2(plot.x),
            y1: pos,
            x2: r2(plot.x + plot.w),
            y2: pos,
            role: "grid",
            ...dash,
          }
        : {
            kind: "line",
            x1: pos,
            y1: r2(plot.y),
            x2: pos,
            y2: r2(plot.y + plot.h),
            role: "grid",
            ...dash,
          },
    );
  }
  if (showAxis && size > 0)
    tickMarks.push(
      side === "left"
        ? {
            kind: "line",
            x1: r2(plot.x - size),
            y1: pos,
            x2: r2(plot.x),
            y2: pos,
            role: "axis",
            ...axisLineStyle(input),
          }
        : {
            kind: "line",
            x1: pos,
            y1: r2(plot.y + plot.h),
            x2: pos,
            y2: r2(plot.y + plot.h + size),
            role: "axis",
            ...axisLineStyle(input),
          },
    );
}

/** 눈금 글자 하나 — 왼쪽 축은 변 왼쪽에 끝 정렬, 아래 축은 변 아래에 가운데 정렬. */
function tickLabel(
  input: AxesInput,
  side: AxisSide,
  pos: number,
  text: string,
  /** 아래 축의 줄 (0 = 첫 줄, 시간축 큰 단위는 1). */
  row = 0,
): TextMark {
  const { plot, fontSize } = input;
  return side === "left"
    ? {
        kind: "text",
        x: r2(plot.x - tickGap(input)),
        y: pos,
        text,
        anchor: "end",
        baseline: "middle",
        role: "tick",
      }
    : {
        kind: "text",
        x: pos,
        y: r2(plot.y + plot.h + tickGap(input) + row * fontSize * 1.3),
        text,
        anchor: "middle",
        baseline: "top",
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

function categoryAxis(input: AxesInput): AxisScene {
  const { categories, band, plot, orientation, fontSize, showAxis } = input;
  const horizontal = orientation === "horizontal";
  const side: AxisSide = horizontal ? "left" : "bottom";
  const ticks: TextMark[] = [];
  const grid: LineMark[] = [];
  const tickMarks: LineMark[] = [];

  const stride = horizontal
    ? // 가로 막대는 레이블이 세로로 쌓이므로 폭이 아니라 높이가 제약이다.
      band.step >= fontSize * 1.2
      ? 1
      : Math.ceil((fontSize * 1.2) / Math.max(band.step, 0.01))
    : labelStride(categories, band.step, fontSize);

  for (let ci = 0; ci < categories.length; ci++) {
    if (ci % stride !== 0) continue;
    const center = r2(bandCenter(band, ci));
    // 격자선 · 눈금 표시는 글자가 놓이는 범주에만 (솎아낸 범주는 선도 없다 — 촘촘한 축에서 선이 면이 된다).
    pushGuides(input, side, center, grid, tickMarks);
    if (!showAxis) continue;
    // 점이 축 끝에 놓이는 band (bandwidth 0 — `edgeBand`) 만 글자를 축 안으로 민다. 막대는 칸 가운데라
    //   넘지 않고, 밀면 막대와 어긋난다. 눈금 표시 · 격자선은 점 자리 그대로다.
    const labelPos =
      !horizontal && band.bandwidth === 0
        ? r2(
            clampLabelCenter(
              center,
              categories[ci],
              fontSize,
              plot.x,
              plot.x + plot.w,
            ),
          )
        : center;
    ticks.push(tickLabel(input, side, labelPos, categories[ci]));
  }

  return {
    axis: horizontal ? "y" : "x",
    line: edgeLine(input, side),
    grid,
    ticks,
    tickMarks,
  };
}

/**
 * ADR-216 — 시간축. 눈금마다 secondary 라벨 (첫 줄), 큰 단위 경계에만 primary 라벨 (둘째 줄,
 * `fontSize × 1.3` 아래). 가로 방향은 한 줄 (secondary 만 — 왼쪽 여백은 8 글자 폭). 눈금이 plot
 * 밖 (nice 로 넓힌 domain 은 plot 안이지만 방어) 이면 건너뛴다.
 */
function timeAxis(
  input: AxesInput,
  time: NonNullable<AxesInput["time"]>,
): AxisScene {
  const { plot, orientation, showAxis } = input;
  const horizontal = orientation === "horizontal";
  const side: AxisSide = horizontal ? "left" : "bottom";
  const ticks: TextMark[] = [];
  const grid: LineMark[] = [];
  const tickMarks: LineMark[] = [];
  const [lo, hi] = horizontal
    ? [plot.y, plot.y + plot.h]
    : [plot.x, plot.x + plot.w];
  for (const label of time.labels) {
    const pos = r2(time.scale(label.t));
    if (pos < lo - 0.01 || pos > hi + 0.01) continue;
    pushGuides(input, side, pos, grid, tickMarks);
    if (!showAxis) continue;
    ticks.push(tickLabel(input, side, pos, label.tick));
    if (!horizontal && label.boundary !== null)
      ticks.push(tickLabel(input, side, pos, label.boundary, 1));
  }
  return {
    axis: horizontal ? "y" : "x",
    line: edgeLine(input, side),
    grid,
    ticks,
    tickMarks,
  };
}

function valueAxis(input: AxesInput): AxisScene {
  const { value, ticks, orientation, showAxis } = input;
  const tickText = input.tickText ?? formatTick;
  const horizontal = orientation === "horizontal";
  const side: AxisSide = horizontal ? "bottom" : "left";
  const labels: TextMark[] = [];
  const grid: LineMark[] = [];
  const tickMarks: LineMark[] = [];

  for (const tick of ticks.ticks) {
    const pos = r2(value(tick));
    pushGuides(input, side, pos, grid, tickMarks);
    if (showAxis) labels.push(tickLabel(input, side, pos, tickText(tick)));
  }

  return {
    axis: horizontal ? "x" : "y",
    line: edgeLine(input, side),
    grid,
    ticks: labels,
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

/** [범주 축, 값 축] 순. 축 배열 순서는 scene 계약이라 orientation 과 무관하게 고정. */
export function buildAxes(input: AxesInput): AxisScene[] {
  return [
    input.time
      ? timeAxis(input, input.time)
      : input.linear
        ? linearAxis(input, input.linear)
        : categoryAxis(input),
    valueAxis(input),
  ];
}
