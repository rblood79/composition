/**
 * ADR-306 Phase 4 — 칸 종류 2: heatmap · calendar (breakdown §2.2 #29 · #30). 뜻은 ztd-charts 0.5.0
 * (`3c4376c`, MIT — `src/charts/{heatmap,calendar}.tsx`) 을 따른다: 같은 칸 (열 × 행 · 날짜) 은 합산,
 * 진하기는 최솟값 ~ 95 번째 백분위 (`robustMax`) 의 비율, 고른 칸 (`highlight`) 은 테두리.
 *
 * 색: 연속 불투명도 대신 5 단계 paint 역할 (breakdown §5.1 — 두 소비자가 같은 토큰을 푼다) —
 * `step-0` 은 값 0 · 빈 날, `step-1` ~ `step-4` 는 비율의 4 등분. 칸 안 숫자 (heatmap) 는 글자 색이
 * 역할 색이라 진한 칸 위에서 읽기 어려워 기본은 끈다 (`showValueLabels`).
 *
 * calendar 의 날짜는 UTC 로 읽는다 (`2024-02-29` 가 어느 timezone 에서나 같은 칸 — breakdown §7.1).
 */
import {
  hasHighlight,
  highlightIndex,
  isRecordingHighlight,
} from "../../highlight";
import { chartEmphasisOn } from "../../hoverKinds";
import { approxTextWidth, r2 } from "../../scales";
import { chartEdgeFade } from "../../marks/gradientStops";
import {
  chartItemLooks,
  rampGradient,
  withItemLook,
  type ChartItemLook,
} from "../../marks/itemLook";
import { chartLevelIdentity } from "../../presentation";
import type {
  ChartLegendPosition,
  ChartPaintRole,
  ChartProps,
  ChartTarget,
  LineMark,
  Mark,
  MarkSelection,
  PathMark,
  Rect,
  RectMark,
  TextMark,
} from "../../types";
import {
  categoryLabels,
  invalidScene,
  noDataScene,
  sceneOf,
  seriesLegend,
  truncated,
  withPlot,
  type CategoryContext,
} from "../category/common";
import { carveLegend, LEGEND_CHART_GAP, legendPositionOf } from "../../legend";
import { numberOption, readLabel, readNumber, requireField } from "../fields";
import { fitText, roundRectPath } from "../shapes";
import { chartTimeParser } from "../../series";

/** 값 목록의 「거의 최대」 — 24 개 이상이면 95 번째 백분위 (튀는 칸 하나가 나머지를 흐리게 하지 않게). */
export function robustMax(values: ArrayLike<number>): number {
  const v: number[] = [];
  for (let i = 0; i < values.length; i++)
    if (Number.isFinite(values[i])) v.push(values[i]);
  if (!v.length) return 1;
  v.sort((a, b) => a - b);
  if (v.length < 24) return v[v.length - 1];
  return (
    v[Math.min(v.length - 1, Math.floor(v.length * 0.95))] || v[v.length - 1]
  );
}

/**
 * 칸의 가리킴 (참조 `heatmap-*` 실측 2026-12-28) — 강조면 `stay` (칸의 글자 · 테두리 · 빈 칸도 같이 흐린다), 칸이 커지는 방식
 * (`grow`) 이면 `focus` 로 나머지를 흐린다.
 */
function cellHover(
  props: ChartProps,
): (id?: string) => MarkSelection & { focus?: readonly string[] } {
  const on = chartEmphasisOn(props);
  const grow = props.hoverStyle === "grow" && props.showTooltip === true;
  return (id) => {
    const own = id === undefined ? [] : [id];
    return on ? { stay: own } : grow ? { focus: own, rest: "restCell" } : {};
  };
}

/** 비율 (0 ~ 1) → 값 단계 1 ~ 4. */
export function stepOf(t: number): ChartPaintRole {
  const k = Math.min(4, 1 + Math.floor(Math.max(0, Math.min(1, t)) * 4));
  return `step-${k}` as ChartPaintRole;
}

/** 색 범례 띠의 굵기 — 세로 띠 폭 (reaviz `SequentialLegend` `.vertical .gradient` 25px) · 모서리 (2px). */
const LEGEND_BAND = 25;
const LEGEND_BAND_RADIUS = 2;
/** 띠 ↔ 양 끝 글자 (reaviz `.start` · `.end` padding 5px). */
const LEGEND_BAND_GAP = 5;

/**
 * 색 범례 — 색 단계 1 → 4 를 잇는 gradient 띠 하나 + 양 끝 글자 (reaviz `SequentialLegend`, 사용자 결정
 * 2026-12-01 — 그전 끊어진 견본 4 칸). 세로 (왼쪽 · 오른쪽) 는 범례 자리 높이 전체, 위가 많음. 가로 (위 · 아래) 는
 * 자리 폭 전체, 오른쪽이 많음.
 */
function bandLegend(
  ctx: CategoryContext,
  labels: readonly [string, string],
  box: Rect,
  position: ChartLegendPosition,
): Mark[] {
  const { fontSize } = ctx.frame;
  const out: Mark[] = [];
  const band = (
    x: number,
    y: number,
    w: number,
    h: number,
    vertical: boolean,
  ) => {
    if (w <= 0 || h <= 0) return;
    out.push({
      kind: "path",
      d: roundRectPath(x, y, w, h, Math.min(LEGEND_BAND_RADIUS, w / 2, h / 2)),
      bbox: { x: r2(x), y: r2(y), w: r2(w), h: r2(h) },
      fillPaint: "step-4",
      // 많음 (단계 4) 쪽이 offset 0 — 세로는 위, 가로는 오른쪽.
      fillGradient: {
        x1: r2(vertical ? x : x + w),
        y1: r2(y),
        x2: r2(x),
        y2: r2(vertical ? y + h : y),
        stops: [4, 3, 2, 1].map((k, i) => ({
          offset: r2(i / 3),
          opacity: 1,
          paint: `step-${k}` as ChartPaintRole,
        })),
      },
    });
  };
  const text = (
    value: string,
    x: number,
    y: number,
    anchor: TextMark["anchor"],
  ) =>
    out.push({
      kind: "text",
      x: r2(x),
      y: r2(y),
      text: value,
      anchor,
      baseline: "middle",
      role: "legend",
    });
  if (position === "left" || position === "right") {
    // 띠 열 (글자 · 띠 중 넓은 폭) 은 격자 반대쪽에 붙고 격자 쪽에 `LEGEND_CHART_GAP` 이 남는다.
    const colW = Math.max(
      LEGEND_BAND,
      ...labels.map((l) => approxTextWidth(l, fontSize)),
    );
    const cx =
      position === "right"
        ? box.x + LEGEND_CHART_GAP + colW / 2
        : box.x + colW / 2;
    const lineH = fontSize + LEGEND_BAND_GAP * 2;
    text(labels[1], cx, box.y + lineH / 2, "middle");
    band(
      cx - LEGEND_BAND / 2,
      box.y + lineH,
      LEGEND_BAND,
      box.h - lineH * 2,
      true,
    );
    text(labels[0], cx, box.y + box.h - lineH / 2, "middle");
    return out;
  }
  // 가로 띠 — 띠 줄 (글자 한 줄 높이) 은 격자 반대쪽에 붙고 격자 쪽에 `LEGEND_CHART_GAP` 이 남는다. 양 끝 글자는
  //   자리 폭의 20 % 까지 (reaviz `.horizontal .start` · `.end` max-width).
  const y =
    box.y + (position === "bottom" ? LEGEND_CHART_GAP : 0) + fontSize / 2;
  const cap = box.w * 0.2;
  const lo = fitText(labels[0], cap, fontSize);
  const hi = fitText(labels[1], cap, fontSize);
  const loW = approxTextWidth(lo, fontSize);
  const hiW = approxTextWidth(hi, fontSize);
  const right = box.x + box.w;
  text(lo, box.x, y, "start");
  band(
    box.x + loW + LEGEND_BAND_GAP,
    y - fontSize / 2,
    box.w - loW - hiW - LEGEND_BAND_GAP * 2,
    fontSize,
    false,
  );
  text(hi, right, y, "end");
  return out;
}

/**
 * 범례 양 끝 글자 — 작성한 `legendLabels` 둘, 없으면 색 범위의 양 끝 값 (reaviz `SequentialLegend` 는 데이터의
 * 최솟값 · 최댓값 — 여기서는 칸 색이 실제로 닿는 범위: 최솟값 ~ `robustMax`. 그전 「Low」 · 「High」).
 */
function legendLabels(
  ctx: CategoryContext,
  model: Pick<HeatmapModel, "min" | "top">,
): [string, string] {
  const given = ctx.props.legendLabels;
  return Array.isArray(given) &&
    typeof given[0] === "string" &&
    typeof given[1] === "string"
    ? [given[0], given[1]]
    : [ctx.input.formatValue(model.min), ctx.input.formatValue(model.top)];
}

// ── heatmap ────────────────────────────────────────────────────────────────

export interface HeatmapModel {
  xs: string[];
  ys: string[];
  /** 값이 있는 좌표만 보관한다. 키는 전체 격자의 행 우선 번호 (`row * xs.length + col`). */
  cells: Map<number, { value: number; rows: number[] }>;
  min: number;
  max: number;
  top: number;
}

export function heatmapModel(ctx: CategoryContext): HeatmapModel | null {
  const { props, rows, input } = ctx;
  const dimension = requireField(input, "Column", props.dimension);
  const rowField = requireField(input, "Row", props.rowField);
  const metric = requireField(input, "Value", props.metric);
  if (!input.ok || dimension === null || rowField === null || metric === null)
    return null;
  const xi = new Map<string, number>();
  const yi = new Map<string, number>();
  for (const row of rows) {
    const x = readLabel(row, dimension);
    const y = readLabel(row, rowField);
    if (!xi.has(x)) xi.set(x, xi.size);
    if (!yi.has(y)) yi.set(y, yi.size);
  }
  const xs = [...xi.keys()];
  const ys = [...yi.keys()];
  const cells: HeatmapModel["cells"] = new Map();
  rows.forEach((row, i) => {
    const idx =
      yi.get(readLabel(row, rowField))! * xs.length +
      xi.get(readLabel(row, dimension))!;
    let cell = cells.get(idx);
    if (!cell) {
      cell = { value: NaN, rows: [] };
      cells.set(idx, cell);
    }
    const v = readNumber(row, metric);
    if (Number.isFinite(v))
      cell.value = Number.isFinite(cell.value) ? cell.value + v : v;
    cell.rows.push(i);
  });
  const values: number[] = [];
  let min = Infinity;
  let max = -Infinity;
  for (const [i, { value }] of cells) {
    // 같은 칸의 결측 행도 원본에 연결하되, 전부 결측인 칸은 대상에서 뺀다.
    if (!Number.isFinite(value)) {
      cells.delete(i);
      continue;
    }
    values.push(value);
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return {
    xs,
    ys,
    cells,
    min: Number.isFinite(min) ? min : 0,
    max: Number.isFinite(max) ? max : 0,
    top: robustMax(values),
  };
}

/** 값 칸이 적어도 빈 칸을 그리는 최소 상한 — 이 수까지는 늘 그린다. */
const HEATMAP_EMPTY_MIN = 400;

export function heatmapScene(ctx: CategoryContext) {
  const model = heatmapModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { fontSize } = ctx.frame;
  let { outer } = ctx.frame;
  const { cells } = model;
  if (cells.size === 0 || outer.w <= 0 || outer.h <= 0) return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  // 색 단계 범례 — 범례 자리 (`legendPosition`) 에서 떼고 남은 영역에 격자를 그린다.
  const legendPos = legendPositionOf(props.legendPosition);
  const legendText = legendLabels(ctx, model);
  const legendSide = legendPos === "left" || legendPos === "right";
  const legendExtent =
    props.showLegend === false
      ? 0
      : legendSide
        ? Math.max(
            LEGEND_BAND,
            ...legendText.map((label) => approxTextWidth(label, fontSize)),
          ) + LEGEND_CHART_GAP
        : fontSize + LEGEND_CHART_GAP;
  const legendCarve =
    legendExtent > 0 && legendExtent <= (legendSide ? outer.w : outer.h) / 3
      ? carveLegend(outer, legendExtent, legendPos)
      : null;
  if (legendCarve) {
    ctx = withPlot(ctx, legendCarve.plot);
    outer = ctx.frame.outer;
  }
  // 행 이름 칸 — 왼쪽 범례면 앞 여백 8 없이 (가장 긴 이름의 왼끝 = 영역 경계).
  const leftW = Math.min(
    outer.w * 0.3,
    model.ys.reduce((m, l) => Math.max(m, approxTextWidth(l, fontSize)), 10) +
      (legendCarve && legendPos === "left" ? 0 : 8),
  );
  // 아래 범례면 열 이름 아래끝이 영역 경계 (범례 ↔ 격자 = `LEGEND_CHART_GAP`).
  const bottom = fontSize + (legendCarve && legendPos === "bottom" ? 5 : 10);
  const x0 = outer.x + leftW + 4;
  const y0 = outer.y;
  const plotW = outer.x + outer.w - x0;
  // ADR-352 Phase 3 — 칸 폭을 고정했고 열이 넘치면 보이는 열만 그리고 아래에 창 트랙을 둔다 (행 이름은 제자리).
  const cellW = numberOption(props.cellWidth, 0, 0, 400);
  const fitting = cellW > 0 ? Math.max(1, Math.floor(plotW / cellW)) : 0;
  const scrolls = fitting > 0 && fitting < model.xs.length;
  const trackH = scrolls ? ctx.metrics.windowTrackHeight : 0;
  const x1 = scrolls
    ? Math.max(
        0,
        Math.min(
          model.xs.length - fitting,
          Math.floor(numberOption(props.firstColumn, 0, 0, 1e6)),
        ),
      )
    : 0;
  const plotH = outer.y + outer.h - bottom - y0 - trackH;
  if (plotW < 4 || plotH < 4) return sceneOf(ctx, { marks: [] });
  // 칸이 2px 보다 좁아지면 앞 열 · 앞 행만 (합계는 원본 전체로 이미 냈다).
  const nx = scrolls
    ? fitting
    : Math.min(model.xs.length, Math.floor(plotW / 2));
  const ny = Math.min(model.ys.length, Math.floor(plotH / 2));
  const fullW = model.xs.length;
  // 입력 순서와 관계없이 행 우선으로 강조 동률을 깨고, 방향키 순서를 유지한다.
  const indices = [...cells.keys()].sort((a, b) => a - b);
  const visible = indices.filter(
    (i) => i < ny * fullW && i % fullW >= x1 && i % fullW < x1 + nx,
  );
  if (!scrolls && visible.length < cells.size)
    input.warning(
      "budget.cellsTruncated",
      `showing ${visible.length} of ${cells.size} populated cells`,
      String(cells.size),
    );
  const cw = cellW > 0 && fitting >= nx ? cellW : plotW / Math.max(1, nx);
  const ch = plotH / Math.max(1, ny);
  // 칸 모양 = reaviz `Heatmap` (8차 1번 → 2026-12-01 기본 그리기 대조): 간격 = 짧은 변의 30 % (`Heatmap` 이 기본
  //   series 에 주는 `<HeatmapSeries padding={0.3} />` — 가로 · 세로 같은 값. 8차의 10 % 는 series 자체 기본값이라
  //   차트로 쓸 때의 그림과 달랐다) · 모서리 2. 5px 이하 칸은 간격 없이 (틈이 화소보다 얇아 번진다).
  //   간격 · 모서리는 고를 수 있다 (reaviz `HeatmapSeries` `padding` · `HeatmapCell` `rx` → `cellPadding` (%) ·
  //   `cellRadius` (px) — 2026-12-01).
  const short = Math.min(cw, ch);
  const pad =
    numberOption(props.cellPadding, HEATMAP_CELL_PADDING, 0, 50) / 100;
  const gap = short > 5 ? short * pad : 0;
  const rad = Math.min(numberOption(props.cellRadius, 2, 0, 20), short / 4);
  const span = Math.max(1e-9, model.top - model.min) || 1;
  // 강조 대상은 표시 영역 밖까지 포함한 전체 값 칸이다.
  let hi = -1;
  if (hasHighlight(props.highlight) || isRecordingHighlight())
    hi = highlightIndex(
      props.highlight,
      indices.map(
        (i) => `${model.xs[i % fullW]}|${model.ys[Math.floor(i / fullW)]}`,
      ),
      indices.map((i) => cells.get(i)!.value),
      hi,
    );
  const hiIdx = indices[hi] ?? -1;
  // 위 범례면 첫 줄 칸 위의 반 간격만큼 격자를 올리고, 오른쪽 범례면 마지막 열 칸 끝의 반 간격만큼 오른쪽으로 — 범례 ↔
  //   칸 = `LEGEND_CHART_GAP`. 강조 칸의 테두리 (칸 밖 1) 가 그 끝 줄 · 열에 있으면 테두리가 끝이다.
  const hiOnEdge = (edge: "top" | "right") =>
    hiIdx >= 0 &&
    (edge === "top"
      ? Math.floor(hiIdx / fullW) === 0
      : hiIdx % fullW === x1 + nx - 1)
      ? 1
      : 0;
  const lift =
    legendCarve && legendPos === "top" ? gap / 2 - hiOnEdge("top") : 0;
  const shiftX =
    legendCarve && legendPos === "right" ? gap / 2 - hiOnEdge("right") : 0;
  const valuesOn =
    props.showValueLabels === true &&
    cw >= approxTextWidth(fx(model.max), fontSize) + 8 &&
    ch >= fontSize * 1.4;
  // 빈 칸은 값 칸 수 (최소 400) 를 넘지 않을 때만 — 희소한 표 (이름 수백 × 수백, 값 몇 개) 에서 빈 칸마다
  //   path 를 만들면 그림이 수만 개가 된다 (Codex 판독). 넘으면 전처럼 비워 둔다.
  const filled = visible.length;
  const drawEmpty = nx * ny - filled <= Math.max(filled, HEATMAP_EMPTY_MIN);
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  const count = drawEmpty ? nx * ny : filled;
  const hover = cellHover(props);
  for (let k = 0; k < count; k++) {
    const i = drawEmpty
      ? Math.floor(k / nx) * fullW + x1 + (k % nx)
      : visible[k];
    const row = Math.floor(i / fullW);
    const col = i % fullW;
    const cell = cells.get(i);
    const x = x0 + shiftX + (col - x1) * cw + gap / 2;
    const y = y0 - lift + row * ch + gap / 2;
    const w = Math.max(0.5, cw - gap);
    const h = Math.max(0.5, ch - gap);
    const bbox = { x: r2(x), y: r2(y), w: r2(w), h: r2(h) };
    // 빈 칸 — reaviz `emptyColor` 처럼 옅은 칠로 자리를 남긴다 (값 · 대상 없음 — 가리키기 · 방향키는 건너뛴다).
    if (!cell) {
      marks.push({
        kind: "path",
        d: roundRectPath(x, y, w, h, rad),
        bbox,
        fillPaint: "step-0",
        ...hover(),
      });
      continue;
    }
    const v = cell.value;
    const id = `cell-${i}`;
    marks.push({
      kind: "path",
      brighten: [id],
      ...hover(id),
      d: roundRectPath(x, y, w, h, rad),
      bbox,
      fillPaint: stepOf((v - model.min) / span),
    });
    if (i === hiIdx)
      marks.push({
        kind: "path",
        d: roundRectPath(x - 1, y - 1, w + 2, h + 2, rad + 1),
        bbox: { x: r2(x - 1), y: r2(y - 1), w: r2(w + 2), h: r2(h + 2) },
        role: "axis",
        strokeWidth: 1.5,
        ...hover(id),
      });
    if (valuesOn)
      texts.push({
        kind: "text",
        x: r2(x + w / 2),
        y: r2(y + h / 2),
        text: fx(v),
        anchor: "middle",
        baseline: "middle",
        role: "value",
        inkOnPaint: stepOf((v - model.min) / span),
        ...hover(id),
      });
    targets.push({
      id,
      x: r2(x + w / 2),
      y: r2(y),
      rect: bbox,
      rows: cell.rows,
      title: `${model.ys[row]} · ${model.xs[col]}`,
      entries: [
        {
          label: "Value",
          text: fx(v),
          paint: stepOf((v - model.min) / span),
        },
      ],
    });
  }
  if (legendCarve)
    marks.push(...bandLegend(ctx, legendText, legendCarve.box, legendPos));
  const every =
    ch >= fontSize ? 1 : Math.ceil((fontSize + 1) / Math.max(1, ch));
  for (let row = 0; row < ny; row += every)
    texts.push({
      kind: "text",
      x: r2(outer.x + leftW),
      y: r2(y0 - lift + row * ch + ch / 2),
      text: fitText(
        model.ys[row],
        leftW - (legendCarve && legendPos === "left" ? 0 : 2),
        fontSize,
      ),
      anchor: "end",
      baseline: "middle",
      role: "tick",
    });
  const axes = [
    categoryLabels(
      ctx,
      model.xs.slice(x1, x1 + nx),
      model.xs
        .slice(x1, x1 + nx)
        .map((_, col) => x0 + shiftX + col * cw + cw / 2),
      outer.y + outer.h - trackH - bottom + fontSize * 0.5 + 5,
    ),
  ];
  const scene = sceneOf(ctx, { marks: [...marks, ...texts], axes, targets });
  return scrolls
    ? {
        ...scene,
        windowTrack: {
          x: r2(x0),
          y: r2(outer.y + outer.h - trackH),
          w: r2(plotW),
          h: trackH,
        },
        windowRange: { start: x1, end: x1 + nx, n: fullW },
      }
    : scene;
}

/** heatmap 칸 간격 기본 (짧은 변의 %, reaviz `Heatmap` 기본 series `padding 0.3`). */
export const HEATMAP_CELL_PADDING = 30;
/** calendar 칸 간격 (칸 자리의 %) — reaviz `CalendarHeatmap` `padding={0.3}`. */
export const CALENDAR_CELL_PADDING = 30;

// ── calendar ───────────────────────────────────────────────────────────────

const DAY = 86_400_000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** 월요일 시작 보기의 주말 칸 불투명도 (ADR-352 G-Visual). */
const CALENDAR_WEEKEND_OPACITY = 0.4;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
/** 월 보기의 달 이름 — reaviz `CalendarHeatmap` 은 `toLocaleString(…, { month: "long" })`. 여기는 해 보기 (`MONTHS`) 처럼 영어 고정. */
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * 날짜 값 → 그날 0 시 (UTC). ADR-312 Decision 9 — 해석은 시간 축과 같은 `chartTimeParser` (`dimensionFormat` ·
 * 엄격 ISO · epoch ms) 이고 여기서는 날로 자를 뿐이다. 없는 날 (2023-02-29) 은 null.
 */
export function utcDay(
  value: unknown,
  parse: (value: unknown) => number | null = chartTimeParser({}),
): number | null {
  const t = parse(value);
  if (t === null) return null;
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export interface CalendarDay {
  t: number;
  week: number;
  /** 주 시작 기준 요일 (0 ~ 6) */
  wd: number;
  /** 연도 줄 (여러 해면 해마다 한 줄) */
  year: number;
  value: number;
  rows: number[];
}

export interface CalendarModel {
  /** 해 보기 (기본) · 월 보기 (reaviz `CalendarHeatmap` `view`, 7단계 D7). */
  view: "year" | "month";
  days: CalendarDay[];
  weeks: number;
  years: number[];
  min: number;
  top: number;
  weekStart: number;
}

/**
 * 날을 주 (열) × 요일 (행) 칸으로 놓는다. `calendarView: "month"` (reaviz `CalendarHeatmap` `view="month"`, 7단계 D7) 는
 * 같은 칸 배치 (주 = 열) 에 가장 이른 날의 달 하나만 둔다 — reaviz `buildDataScales` 의 `getFirstOfMonth(min)`. reaviz 와
 * 다르게 둔 것:
 * - 주 수 = 그 달을 덮는 만큼 (4 ~ 6). reaviz 는 늘 5 주라 6 주에 걸치는 달 (일요일 시작의 2025-03 · 2025-08) 의 끝 날이
 *   빠진다.
 * - 앞뒤 달의 날은 그리지도 가리키지도 않는다. reaviz 는 날짜 거르기가 `||` 라 아무것도 거르지 않아 5 주 칸에 든 이웃
 *   달 날의 값까지 칠한다.
 * - 색 단계의 폭은 보이는 날 (그 달) 의 값으로 — reaviz 도 넘겨받은 칸 (그 달) 으로 잰다. 전체 데이터로 재면 조용한 달이
 *   해 전체에 견주어 옅어진다.
 * - `weekStart` 를 따른다 (reaviz 는 일요일 고정).
 */
export function calendarModel(ctx: CategoryContext): CalendarModel | null {
  const { props, rows, input } = ctx;
  const dimension = requireField(input, "Date", props.dimension);
  const metric = requireField(input, "Value", props.metric);
  if (!input.ok || dimension === null || metric === null) return null;
  const ws = Math.round(numberOption(props.weekStart, 0, 0, 1));
  const view = props.calendarView === "month" ? "month" : "year";
  const byDay = new Map<number, { v: number; rows: number[] }>();
  const parse = chartTimeParser(props);
  rows.forEach((row, i) => {
    const t = utcDay(row[dimension], parse);
    if (t === null) return;
    const v = readNumber(row, metric);
    const prev = byDay.get(t);
    if (!prev) {
      byDay.set(t, { v, rows: [i] });
      return;
    }
    // 같은 날은 합산 (값이 없는 행은 더하지 않는다) — 행 목록은 늘리기만 (복사하면 행 수의 제곱).
    if (Number.isFinite(v)) prev.v = (Number.isFinite(prev.v) ? prev.v : 0) + v;
    prev.rows.push(i);
  });
  const keys = [...byDay.keys()].sort((a, b) => a - b);
  const first = keys.length ? new Date(keys[0]) : null;
  // 해를 넘어도 1년 (53 주) 안이면 한 줄로 잇는다 — 해마다 나누면 두 줄이 되어 칸이 반으로 작아지고 대부분 빈다
  //   (최근 1년 기록, 참조 `heatmap-default` 와 같은 데이터 비교 — ADR-352).
  const rolling =
    keys.length > 0 && keys[keys.length - 1] - keys[0] < 53 * 7 * DAY;
  const years =
    view === "month" || rolling
      ? first
        ? [first.getUTCFullYear()]
        : []
      : [...new Set(keys.map((k) => new Date(k).getUTCFullYear()))].sort(
          (a, b) => a - b,
        );
  const multi = years.length > 1;
  const days: CalendarDay[] = [];
  if (first) {
    const ranges: [number, number][] =
      view === "month"
        ? [
            [
              Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1),
              Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
            ],
          ]
        : multi
          ? years.map((y) => [Date.UTC(y, 0, 1), Date.UTC(y, 11, 31)])
          : [[keys[0], keys[keys.length - 1]]];
    ranges.forEach(([a, b], yi) => {
      const start = a - ((new Date(a).getUTCDay() - ws + 7) % 7) * DAY;
      for (let t = a; t <= b; t += DAY) {
        const hit = byDay.get(t);
        days.push({
          t,
          week: Math.floor((t - start) / (7 * DAY)),
          wd: (new Date(t).getUTCDay() - ws + 7) % 7,
          year: yi,
          value: hit ? hit.v : 0,
          rows: hit?.rows ?? [],
        });
      }
    });
  }
  let weeks = 1;
  for (const d of days) weeks = Math.max(weeks, d.week + 1);
  const vals = days.map((d) => d.value).filter(Number.isFinite);
  return {
    view,
    days,
    weeks,
    years,
    min: vals.reduce((m, v) => (v < m ? v : m), vals.length ? Infinity : 0),
    top: robustMax(vals.filter((v) => v > 0)),
    weekStart: ws,
  };
}

/** 날의 단계 — 0 · 빈 날은 `step-0`, 나머지는 (값 − min(0, 최솟값)) / 폭 의 4 등분. */
export function calendarStep(model: CalendarModel, v: number): ChartPaintRole {
  if (!v || !Number.isFinite(v)) return "step-0";
  const lo = Math.min(0, model.min);
  const span = Math.max(1e-9, model.top - lo) || 1;
  return stepOf((v - lo) / span);
}

const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);

/** 단계 k (0 ~ 4) 의 값 범위 글자 — `calendarStep` 의 4 등분을 거꾸로. */
function calendarStepLabel(
  model: CalendarModel,
  k: number,
  format: (value: number) => string,
): string {
  if (k === 0) return format(0);
  const lo = Math.min(0, model.min);
  const span = Math.max(1e-9, model.top - lo) || 1;
  const at = (step: number) => format(lo + (span * step) / 4);
  return k === 4 ? `${at(3)}+` : `${at(k - 1)} – ${at(k)}`;
}

const rangeEnds = (labels: unknown): readonly [string, string] | null =>
  Array.isArray(labels) &&
  typeof labels[0] === "string" &&
  typeof labels[1] === "string"
    ? [labels[0], labels[1]]
    : null;

const LEVELS = [0, 1, 2, 3, 4] as const;
const levelPaint = (k: number) => `step-${k}` as ChartPaintRole;
type LevelLook = (k: number) => ChartItemLook | undefined;
/** key 만 있는 항목은 적지 않은 것이다. */
const hasShape = (look: ChartItemLook | undefined): look is ChartItemLook =>
  !!(look?.pattern || look?.ramp || look?.paletteIndex !== undefined);

/**
 * ADR-352 Phase 7-B — 단계에 적은 색 · 무늬를 칸 (날 · 범례) 에 싣는다. 무늬의 틈에는 한 단계 옅은 칠을 깔아 칸의 모양이
 * 남는다 (참조 `heatmap-patterns`).
 */
function levelMarks<M extends RectMark | PathMark>(
  mark: M,
  look: ChartItemLook | undefined,
): M[] {
  if (!hasShape(look)) return [mark];
  const { fillPaint, ...bare } = mark;
  const color = look.paletteIndex;
  const shape: RectMark | PathMark = mark;
  const box = shape.kind === "rect" ? shape : shape.bbox;
  const painted = withItemLook(
    color === undefined
      ? mark
      : ({
          ...bare,
          ...(mark.kind === "rect"
            ? { seriesIndex: color }
            : { fillSeries: color, fillOpacity: mark.fillOpacity ?? 1 }),
        } as M),
    look,
    color ?? fillPaint!,
    [box.x, box.y],
    [box.x, r2(box.y + box.h)],
  );
  const under = Number(fillPaint!.slice(5)) - 1;
  return look.pattern && under >= 0
    ? [{ ...mark, fillPaint: levelPaint(under) }, painted]
    : [painted];
}

/**
 * 「Less ▢▢▢▢▢ More」 — 그림 아래 (자리를 위로 두면 위) 오른쪽 끝에 붙는다. 상자가 낮으면 그리지 않는다.
 * `legendStyle: "gradient"` 는 다섯 칸 자리를 잇는 띠 하나다.
 */
function calendarRange(
  given: CategoryContext,
  [less, more]: readonly [string, string],
  lookOf: LevelLook,
): { ctx: CategoryContext; marks: Mark[] } | null {
  const { outer, fontSize } = given.frame;
  const height = fontSize + LEGEND_CHART_GAP;
  if (height > outer.h / 3) return null;
  const top = given.props.legendPosition === "top";
  const { box, plot } = carveLegend(outer, height, top ? "top" : "bottom");
  const cell = r2(fontSize * 0.85);
  const gap = r2(fontSize * 0.25);
  const moreW = approxTextWidth(more, fontSize);
  const cellsW = 5 * cell + 4 * gap;
  const y = r2(box.y + (top ? fontSize / 2 : height - fontSize / 2));
  const x0 = box.x + box.w - moreW - gap * 2 - cellsW;
  const swatch = (x: number, w: number, k: number): RectMark => ({
    kind: "rect",
    x: r2(x),
    y: r2(y - cell / 2),
    w: r2(w),
    h: cell,
    seriesIndex: 0,
    fillPaint: levelPaint(k),
    radius: r2(cell / 5),
  });
  const word = (text: string, x: number, anchor: "start" | "end"): Mark => ({
    kind: "text",
    x: r2(x),
    y,
    text,
    anchor,
    baseline: "middle",
    role: "legend",
  });
  return {
    ctx: withPlot(given, plot),
    marks: [
      word(less, x0 - gap * 2, "end"),
      ...(given.props.legendStyle === "gradient"
        ? [
            {
              ...swatch(x0, cellsW, 4),
              fillGradient: rampGradient(
                LEVELS.map((k) => lookOf(k)?.paletteIndex ?? levelPaint(k)),
                [r2(x0), y],
                [r2(x0 + cellsW), y],
              ),
            },
          ]
        : LEVELS.flatMap((k) =>
            levelMarks(swatch(x0 + k * (cell + gap), cell, k), lookOf(k)),
          )),
      word(more, box.x + box.w, "end"),
    ],
  };
}

/** 분기 사이에 더 두는 간격 — 칸 자리 (한 주) 의 배수. 선은 그 가운데에 선다. */
const QUARTER_GAP = { gap: 0.5, solid: 1, dashed: 1 } as const;
const QUARTER_DASH = [4, 4] as const;

interface CalendarQuarter {
  year: number;
  /** 첫 주. */
  week: number;
  /** 연속 번호 (연도 × 4 + 분기) — 해를 넘기는 한 줄에서 같은 분기 이름이 두 번 나온다. */
  id: number;
  /** 같은 줄에서 앞에 있는 분기 수. */
  before: number;
}

/** 해 줄마다의 분기 — 주는 쪼개지 않는다: 새 분기의 첫날이 든 주부터 그 분기다. */
function calendarQuarters(days: readonly CalendarDay[]): CalendarQuarter[] {
  const out: CalendarQuarter[] = [];
  for (const { t, year, week } of days) {
    const date = new Date(t);
    const id = date.getUTCFullYear() * 4 + Math.floor(date.getUTCMonth() / 3);
    const last = out[out.length - 1];
    if (last?.year === year && last.id === id) continue;
    // 자료의 첫 주에 두 분기가 들면 뒤의 분기다.
    if (last?.year === year && last.week === week) last.id = id;
    else
      out.push({
        year,
        week,
        id,
        before: last?.year === year ? last.before + 1 : 0,
      });
  }
  return out;
}

export function calendarScene(given: CategoryContext) {
  const model = calendarModel(given);
  if (model === null) return invalidScene(given);
  // ADR-352 Phase 7 — 양 끝 이름 (`legendLabels`) 을 적으면 단계 다섯 칸을 두 이름 사이에 잇는 범위 범례다.
  const looks = chartItemLooks(given.props, given.metrics.seriesCount);
  const lookOf: LevelLook = (k) => looks.get(chartLevelIdentity(k));
  const ends =
    given.props.showLegend === true && model.days.length > 0
      ? (rangeEnds(given.props.legendLabels) ??
        // 이어진 띠는 양 끝이 있어야 읽힌다 — 이름을 적지 않으면 색 범위의 두 값.
        (given.props.legendStyle === "gradient"
          ? ([
              given.input.formatValue(Math.min(0, model.min)),
              given.input.formatValue(model.top),
            ] as const)
          : null))
      : null;
  const range = ends ? calendarRange(given, ends, lookOf) : null;
  // ADR-352 Phase 2 — 색 단계 범례: 항목 = 단계, 가리킨 날의 단계가 남는다.
  const { legend: steps, ctx } = seriesLegend(
    range?.ctx ?? given,
    model.days.length === 0 || range
      ? []
      : [1, 2, 3, 4].map((k) => ({
          label: calendarStepLabel(model, k, given.input.formatValue),
          seriesIndex: 0,
          focusKey: k,
          fillPaint: levelPaint(k),
        })),
  );
  const legend = steps && {
    ...steps,
    items: steps.items.map((item) => ({
      ...item,
      swatch: levelMarks(item.swatch, lookOf(item.focusKey!)).at(-1)!,
    })),
  };
  const { outer, fontSize } = ctx.frame;
  if (model.days.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  const ws = model.weekStart;
  const month = model.view === "month";
  // ADR-352 Phase 7-B — 분기 나누기 (해 보기만): 사이를 벌리고 달 이름 줄에 제목 줄을 더한다.
  const split =
    !month &&
    (props.quarterSplit === "gap" ||
      props.quarterSplit === "solid" ||
      props.quarterSplit === "dashed")
      ? props.quarterSplit
      : null;
  const lineH = fontSize * 1.5;
  const topH = split ? lineH * 2 : lineH;
  // 한 해 줄이 칸 2px 도 못 담으면 뒤의 해만 (최근 해부터 남긴다).
  const perYear = topH + 4 + 7 * 2;
  const fitYears = Math.max(1, Math.floor(outer.h / perYear));
  const firstYear = Math.max(0, model.years.length - fitYears);
  const yearsShown = model.years.length - firstYear;
  truncated(ctx, yearsShown, Math.max(1, model.years.length));
  const multi = model.years.length > 1;
  const days = model.days.filter((d) => d.year >= firstYear);
  const nYears = Math.max(1, yearsShown);
  const weekdays = props.weekdayLabels;
  /** 요일 줄의 글자 — `narrow` 는 첫 글자, `none` 은 없음. */
  const dayName = (row: number) =>
    WEEKDAYS[(row + ws) % 7]!.slice(0, weekdays === "narrow" ? 1 : 3);
  const nameW = (rows: readonly number[], room: number) =>
    weekdays === "none"
      ? 0
      : Math.max(...rows.map((r) => approxTextWidth(dayName(r), fontSize))) +
        room;
  const yearW = multi ? approxTextWidth("2025", fontSize) + 6 : 0;
  const leftW = Math.max(
    weekdays === "narrow" || weekdays === "none" ? 0 : 22,
    nameW([0, 1, 2, 3, 4, 5, 6], 10) + yearW,
  );
  // 월요일 시작 = 주말이 아래 두 줄 — 칸 · 요일 이름을 함께 옅게 한다.
  const weekend = (row: number) => ws === 1 && row > 4;
  const blockH = (outer.h - (multi ? 4 : 0)) / nYears;
  const quarters = split ? calendarQuarters(days) : [];
  const apart = split ? QUARTER_GAP[split] : 0;
  /** 그 주의 왼쪽 끝 — 칸 자리 단위 (앞의 분기 사이를 더한다). */
  const columnOf = (d: Pick<CalendarDay, "year" | "week">) =>
    d.week +
    apart *
      Math.max(
        0,
        quarters.filter((q) => q.year === d.year && q.week <= d.week).length -
          1,
      );
  const columns =
    model.weeks + apart * Math.max(0, ...quarters.map((q) => q.before));
  const room = Math.max(
    0,
    Math.min((outer.w - leftW - 2) / columns, (blockH - topH - 4) / 7),
  );
  // 칸 간격 — reaviz `CalendarHeatmap` 의 `HeatmapSeries padding={0.3}` (칸 자리의 30 %, 2026-12-01 기본값 맞추기 —
  //   그전 2.5px). `cellPadding` (%) 가 바꾼다. 그전 px 간격 (`cellGap`) 은 읽지 않는다 (사용자 결정 — 칸을 붙이려면
  //   `cellPadding` 0).
  const gap =
    (room * numberOption(props.cellPadding, CALENDAR_CELL_PADDING, 0, 50)) /
    100;
  const cell = room - gap;
  if (cell <= 0.5) return sceneOf(ctx, { marks: [] });
  const step = cell + gap;
  const gridW = columns * step;
  // (범례가 있으면 칸 묶음을 그쪽에 붙인다 — 범례 ↔ 그림 = `LEGEND_CHART_GAP`, 원형 차트와 같은 규칙.)
  const side = legend?.position;
  // (마지막 달 이름이 칸 묶음보다 오른쪽으로 나가면 그 글자까지가 그림이다.)
  const monthEnd = days.reduce((end, d) => {
    const dt = new Date(d.t);
    return dt.getUTCDate() > 7
      ? end
      : Math.max(
          end,
          columnOf(d) * step +
            approxTextWidth(
              (month ? MONTHS_LONG : MONTHS)[dt.getUTCMonth()]!,
              fontSize,
            ),
        );
  }, 0);
  const x0 =
    side === "left"
      ? outer.x + nameW([1, 3, 5], 6) + yearW
      : side === "right"
        ? outer.x + outer.w - Math.max(gridW - gap, monthEnd)
        : outer.x + leftW + Math.max(0, (outer.w - leftW - gridW) / 2);
  // 해 줄마다 남는 높이는 위아래로 나눈다 (ztd 는 높이를 내용에 맞춰 정해 남는 칸이 없다 — 여기서는
  //   상자 크기를 Layout 이 정하므로 칸 묶음을 가운데에 둔다).
  const top0 =
    side === "top"
      ? outer.y - (lineH - fontSize) / 2
      : side === "bottom"
        ? outer.y + outer.h - (nYears - 1) * blockH - (topH + 7 * step - gap)
        : outer.y + Math.max(0, (blockH - (topH + 7 * step + 4)) / 2);
  // 모서리 = `cellRadius` (reaviz `HeatmapCell` `rx` 2 — 2026-12-01 기본값 맞추기, 그전 2.5).
  const rad = Math.min(numberOption(props.cellRadius, 2, 0, 20), cell / 3);
  let hiDay: CalendarDay | null = null;
  // ADR-306 Phase 6 — `highlight`: 날짜 (YYYY-MM-DD, UTC) · 값.
  if (hasHighlight(props.highlight)) {
    const k = highlightIndex(
      props.highlight,
      days.map((d) => new Date(d.t).toISOString().slice(0, 10)),
      days.map((d) => d.value),
      -1,
    );
    hiDay = k >= 0 ? days[k] : null;
  }
  const pos = (d: Pick<CalendarDay, "year" | "week" | "wd">) => ({
    x: x0 + columnOf(d) * step,
    y: top0 + (d.year - firstYear) * blockH + topH + d.wd * step,
  });
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  const hover = cellHover(props);
  for (const d of days) {
    const q = pos(d);
    const id = `day-${isoDay(d.t)}`;
    const bbox = { x: r2(q.x), y: r2(q.y), w: r2(cell), h: r2(cell) };
    const paint = calendarStep(model, d.value);
    const look = lookOf(Number(paint.slice(5)));
    // 0 · 빈 날은 칠하지 않는다 — reaviz `CalendarHeatmap` `emptyColor="transparent"` (2026-12-01 기본값 맞추기,
    //   그전 `step-0` 옅은 칠). 가리키기 대상은 남는다. 범위 범례가 있으면 그 첫 칸과 같은 칠로 그린다 (참조 `heatmap`).
    if (paint !== "step-0" || range || hasShape(look))
      marks.push(
        ...levelMarks<PathMark>(
          {
            kind: "path",
            brighten: [id],
            ...hover(id),
            d: roundRectPath(q.x, q.y, cell, cell, rad),
            bbox,
            fillPaint: paint,
            ...(legend ? { legendKey: Number(paint.slice(5)) } : {}),
            ...(weekend(d.wd) ? { fillOpacity: CALENDAR_WEEKEND_OPACITY } : {}),
          },
          look,
        ),
      );
    targets.push({
      id,
      x: r2(q.x + cell / 2),
      y: r2(q.y),
      rect: bbox,
      rows: d.rows,
      ...(legend ? { legendKeys: [Number(paint.slice(5))] } : {}),
      title: isoDay(d.t),
      entries: [
        {
          label: "Value",
          text: Number.isFinite(d.value) ? fx(d.value) : "-",
          ...(look?.paletteIndex !== undefined
            ? { series: look.paletteIndex }
            : { paint }),
        },
      ],
    });
  }
  if (hiDay && hiDay.value > 0) {
    const q = pos(hiDay);
    marks.push({
      kind: "path",
      d: roundRectPath(q.x, q.y, cell, cell, rad),
      bbox: { x: r2(q.x), y: r2(q.y), w: r2(cell), h: r2(cell) },
      role: "axis",
      strokeWidth: 1.2,
      ...hover(`day-${isoDay(hiDay.t)}`),
    });
  }
  // 달 이름 — 그 달의 첫 주 (1 ~ 7 일) 자리, 앞 이름과 겹치면 뺀다.
  const monthW = approxTextWidth("Mmm", fontSize) + 6;
  let last = "";
  let prev: { x: number; y: number } | null = null;
  for (const d of days) {
    const dt = new Date(d.t);
    const key = `${d.year}-${dt.getUTCMonth()}`;
    if (key === last || dt.getUTCDate() > 7) continue;
    last = key;
    const x = x0 + columnOf(d) * step;
    // (선으로 나누면 분기 제목이 달 이름 위, 간격만이면 아래 — 참조 `heatmap-separators` · `heatmap-quarters`.)
    const y =
      top0 +
      (d.year - firstYear) * blockH +
      (split && split !== "gap" ? lineH * 1.5 : lineH / 2);
    if (prev && prev.y === y && x - prev.x < monthW) continue;
    prev = { x, y };
    // 월 보기 = 긴 이름 하나 (reaviz 는 x 축 눈금 1 개 · `month: "long"`). 자리는 해 보기처럼 위 줄 — reaviz 는 아래 축.
    texts.push({
      kind: "text",
      x: r2(x),
      y: r2(y),
      text: (month ? MONTHS_LONG : MONTHS)[dt.getUTCMonth()],
      anchor: "start",
      baseline: "middle",
      role: "tick",
    });
  }
  const rules: LineMark[] = [];
  let titled = -Infinity;
  for (const q of quarters) {
    const top = top0 + (q.year - firstYear) * blockH;
    const { x } = pos({ ...q, wd: 0 });
    if (q.before > 0 && split !== "gap") {
      const at = r2(x - (apart * step + gap) / 2);
      const plot = { x: at, y: r2(top), w: 0, h: r2(topH + 7 * step - gap) };
      const dashed = split === "dashed";
      rules.push({
        kind: "line",
        x1: at,
        y1: plot.y,
        x2: at,
        y2: r2(plot.y + plot.h),
        // (끝이 옅은 점선은 격자 색으로는 보이지 않는다.)
        role: dashed ? "reference" : "grid",
        ...(dashed
          ? {
              dash: QUARTER_DASH,
              fade: chartEdgeFade({
                edgeFade: "both",
                plot,
                orientation: "horizontal",
                points: Infinity,
                span: ctx.metrics.edgeFade,
                minZone: 0,
              }),
            }
          : {}),
      });
    }
    const text = `Q${(q.id % 4) + 1}`;
    // 겹치는 것은 앞 분기가 자료 첫머리의 짧은 조각일 때다 — 그 제목을 뺀다.
    if (q.before > 0 && x < titled) texts.pop();
    titled = x + approxTextWidth(text, fontSize) + 2;
    texts.push({
      kind: "text",
      x: r2(x),
      y: r2(top + (split === "gap" ? lineH * 1.5 : lineH / 2)),
      text,
      anchor: "start",
      baseline: "middle",
      role: split === "solid" ? "legend" : "tick",
    });
  }
  for (let yi = 0; yi < nYears; yi++) {
    const blockTop = top0 + yi * blockH;
    // 월요일 시작은 일곱 줄 모두 — 줄이 글자보다 낮으면 한 줄 건너 셋.
    if (step >= fontSize * 0.55 && weekdays !== "none")
      for (const r of ws === 1 && step >= fontSize
        ? [0, 1, 2, 3, 4, 5, 6]
        : [1, 3, 5])
        texts.push({
          kind: "text",
          x: r2(x0 - 6),
          y: r2(blockTop + topH + r * step + cell / 2),
          text: dayName(r),
          anchor: "end",
          baseline: "middle",
          role: "tick",
          ...(weekend(r) ? { paint: "neutral" as const } : {}),
        });
    if (multi)
      texts.push({
        kind: "text",
        x: r2(outer.x),
        y: r2(blockTop + lineH / 2),
        text: String(model.years[firstYear + yi]),
        anchor: "start",
        baseline: "middle",
        role: "legend",
      });
  }
  return sceneOf(ctx, {
    marks: [...rules, ...marks, ...texts, ...(range?.marks ?? [])],
    targets,
    legend,
  });
}
