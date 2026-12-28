/**
 * Radial Area · Radial Scatter — 원 둘레가 범주 축, 반지름이 값인 종류 (reaviz `RadialAreaChart` · `RadialScatterPlot` —
 * 사용자 「새 종류 추가」 2026-12-01). radar 와 달리 축이 범주마다의 바큇살이 아니라 시간처럼 도는 원 둘레다.
 *
 * reaviz 그대로 옮긴 것:
 * - 각도 = 범주 band (`scaleBand().range([0, 2π])` — 칸의 시작, 12 시 0 · 시계 방향 = d3 `radialArea` 의 angle).
 * - 반지름 = 넓이 비례 (`getRadialYScale` — `sqrt(scaleLinear().range([inner², outer²]))`), 값 범위 [0, 가장 큰 값]
 *   (음수가 있으면 [−m, m] — `getYDomain`).
 * - 축 (`RadialAxis`): 고리 = `scaleLinear().domain([0, 12]).range([10, outer]).ticks(12)` 자리의 점선 원 (`1,4`),
 *   눈금 = 범주 각도의 안쪽 10px 선 (`RadialAxisTickLine` `position: inside`), 이름 = 바깥 15px.
 * - Radial Area: 닫힌 cardinal 곡선 (`interpolation: smooth` → `curveCardinalClosed`) 의 면 (안 반지름 0.1 — 거의
 *   중심) + 선 2px, 칠 = 중심 0.2 → 반지름 80 % 0.7 둥근 gradient (`RadialGradient` — radar 와 같은 값).
 * - Radial Scatter: 행마다 점 반지름 3 (`RadialScatterPoint` `size`), 시리즈 색.
 *
 * 다르게 둔 것: 이름은 돌리지 않고 가로로 쓴다 (`autoRotate` 대신 각도별 정렬 — Canvas 글자 회전 없음), 이름이 12 개를
 * 넘으면 고르게 12 개만 (`RadialAxisTickSeries` `count: 12`).
 */

import { circleShape } from "../../marks/dots";
import {
  centerLabels,
  chartCenterLive,
  chartTotalCaption,
} from "../../marks/pie";
import { CHART_REFERENCE_DASH } from "../../marks/referenceLine";
import { isChartMarkPattern } from "../../markPatterns";
import { chartItemLooks, withItemLook } from "../../marks/itemLook";
import { chartDetailOn, chartEmphasisOn } from "../../hoverKinds";
import { markSelectTargets } from "../../selectionPaint";
import { CHART_OTHERS_COLOR_INDEX } from "../../budget";
import {
  CHART_REFERENCE_LINES_MAX,
  resolveReferenceLineItem,
  type ResolvedReferenceLine,
} from "../../presentation";
import { polarPoint } from "../../polar";
import { approxTextWidth, r2 } from "../../scales";
import { fitText } from "../shapes";
import type {
  ChartProps,
  ChartTarget,
  LineMark,
  Mark,
  PathMark,
  Rect,
  TextMark,
} from "../../types";
import { fieldKey, readLabel, readNumber, requireField } from "../fields";
import {
  hiddenEmptyScene,
  invalidScene,
  noDataScene,
  sceneOf,
  seriesLegend,
  type CategoryContext,
  type FamilyLegendItem,
} from "./common";
import { chartLayerParts } from "../registry";
import { chartHiddenSet } from "../../hiddenSeries";
import { seriesIdentity } from "../../presentation";
import {
  columnsMode,
  partsOf,
  seriesTable,
  tableParts,
  type SeriesTable,
  type SeriesTableLimit,
} from "./lines";
import { chartSeriesItems, chartSeriesLookup } from "../../seriesItems";

import { chartRowKeys, chartSelecting } from "../../selection";
import type { RadialLayerGrid } from "./radialLayers";
import { thinEvenly } from "./layerValues";
import {
  RADIAL_POINT_RADIUS,
  radialValueScale,
  radialDomain,
  radialAreaMarks,
  radialPointMark,
  RADIAL_COLUMN_INNER,
  DEG,
  radialColumnPath,
  radialColumnBarMark,
  radialColumnDotsMark,
  radialDotPitch,
  RADIAL_DOTS_INNER,
  unionRect,
} from "./radialMarks";
export {
  RADIAL_POINT_RADIUS,
  radialValueScale,
  radialDomain,
  type RadialAreaSeries,
  radialAreaMarks,
  radialPointMark,
  RADIAL_COLUMN_INNER,
  RADIAL_COLUMN_PAD_ANGLE,
  radialColumnPath,
  radialColumnBarMark,
} from "./radialMarks";

/** 축 고리 수 · 안쪽 반지름 · 눈금 선 길이 · 이름 거리 (reaviz `RadialAxis` 기본). */
export const RADIAL_AXIS_RINGS = 12;
export const RADIAL_AXIS_INNER = 10;
export const RADIAL_TICK_SIZE = 10;
export const RADIAL_LABEL_PADDING = 15;
/** 그림 안 반지름 (reaviz `RadialAreaChart` `innerRadius` 0.1). */
export const RADIAL_INNER = 0.1;

/** 축 고리의 반지름 — `scaleLinear().domain([0, 12]).range([10, outer]).ticks(12)`. */
export function radialAxisRings(outer: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= RADIAL_AXIS_RINGS; i++)
    out.push(
      RADIAL_AXIS_INNER + ((outer - RADIAL_AXIS_INNER) * i) / RADIAL_AXIS_RINGS,
    );
  return out;
}

interface RadialFrame {
  cx: number;
  cy: number;
  outer: number;
  /** 이웃 범주 사이 각도 (도) — 툴팁 칸의 폭. */
  step: number;
  /** 범주 k 의 각도 (도 — 12 시 0, 시계 방향) */
  angleOf: (k: number) => number;
  marks: Mark[];
}

/** 원 · 축 (고리 · 눈금 · 이름) — 두 종류 공용. 이름 자리를 남기고 남은 상자에 가장 큰 원. */
function radialFrame(
  ctx: CategoryContext,
  categories: readonly string[],
  /** 범례를 떼기 전 상자 — 좌우 범례여도 원은 이 상자의 가로 가운데 (원형 차트 범례 규칙 — 사용자 결정 2026-11-16). */
  full: Rect,
  /** 범주 각도 범위 (radial area — 비면 한 바퀴). */
  angles?: { start: number; end: number },
  /** 범주 각도를 직접 준다 (radial column — 각도 범위 안 `scaleBand`, 없으면 `radialAngles`). */
  layout?: { angleOf: (k: number) => number; step: number },
  /** 비워 두는 가운데 (중앙 합계 · 점열) 의 반지름 — 그 안에는 고리를 그리지 않는다. */
  holeOf?: (outer: number) => number,
  /** 점열 — 축은 안 고리 하나와 그 안쪽 눈금 (고리 여럿은 점과 섞인다). */
  dots = false,
): RadialFrame | null {
  const { outer: box, fontSize } = ctx.frame;
  const n = categories.length;
  const showAxis = ctx.props.showAxis !== false;
  // 이름이 12 개를 넘으면 고르게 12 개 (reaviz `count: 12`).
  const labelEvery = Math.max(1, Math.ceil(n / RADIAL_AXIS_RINGS));
  const raw = showAxis
    ? categories.map((c, k) => (k % labelEvery === 0 ? c : ""))
    : categories.map(() => "");
  const room = showAxis ? RADIAL_LABEL_PADDING + 2 : 0;
  // 위 · 아래로 원 밖에 나가는 이름 높이 (이름 거리 + 글자 반 줄).
  const overhang = raw.some(Boolean) ? RADIAL_LABEL_PADDING + fontSize / 2 : 0;
  const cx = full.x + full.w / 2;
  const halfW = Math.min(cx - box.x, box.x + box.w - cx);
  const halfH = box.h / 2 - overhang;
  // 원은 이름 없이 들어가는 반지름의 절반을 늘 남긴다 — 그보다 넓은 이름은 남는 폭에 맞춰 줄인다 (긴 이름 하나가
  //   그림 전체를 지우지 않게 — Codex 판독 2026-12-01).
  const labelRoom = Math.max(0, halfW - room - Math.min(halfW, halfH) / 2);
  const labeled = raw.map((c) => (c ? fitText(c, labelRoom, fontSize) : ""));
  const widest = Math.max(
    0,
    ...labeled.map((c) => (c ? approxTextWidth(c, fontSize) : 0)),
  );
  const outer = Math.min(halfW - (widest > 0 ? widest + room : 0), halfH);
  if (!(outer > RADIAL_AXIS_INNER + 4)) return null;
  // 위 · 아래 범례면 원 (이름 포함) 의 끝이 범례에서 `LEGEND_CHART_GAP` — 남는 높이는 반대쪽으로 (`polarCenterY`).
  const middle = box.y + box.h / 2;
  const slack = Math.max(0, box.h / 2 - outer - overhang);
  const side = ctx.props.showLegend ? ctx.props.legendPosition : undefined;
  const placed = box.h < full.h - 0.5;
  const cy =
    placed && side === "top"
      ? middle - slack
      : placed && side === "bottom"
        ? middle + slack
        : middle;
  const { angleOf, step } = layout ?? radialAngles(n, angles);
  const marks: Mark[] = [];
  if (showAxis) {
    const hole = holeOf?.(outer) ?? 0;
    const edge = dots ? hole : outer;
    for (const r of dots ? [hole] : radialAxisRings(outer)) {
      if (r < hole) continue;
      marks.push({
        kind: "path",
        ...circleShape(cx, cy, r),
        role: "grid",
        ...(dots ? {} : { dash: [1, 4] }),
      } satisfies PathMark);
    }
    categories.forEach((_, k) => {
      const a = polarPoint(
        cx,
        cy,
        edge - RADIAL_TICK_SIZE / (dots ? 2 : 1),
        angleOf(k),
      );
      const b = polarPoint(cx, cy, edge, angleOf(k));
      marks.push({
        kind: "line",
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        role: "grid",
      } satisfies LineMark);
      const text = labeled[k];
      if (!text) return;
      const deg = angleOf(k);
      const p = polarPoint(cx, cy, outer + RADIAL_LABEL_PADDING, deg);
      // 각도별 정렬 — 위 · 아래 (± 5°) 는 가운데, 오른쪽 반은 시작, 왼쪽 반은 끝 (reaviz `autoRotate` 의 정렬).
      const norm = ((deg % 360) + 360) % 360;
      const anchor: TextMark["anchor"] =
        norm < 5 || norm > 355 || Math.abs(norm - 180) < 5
          ? "middle"
          : norm < 180
            ? "start"
            : "end";
      marks.push({
        kind: "text",
        x: p.x,
        y: p.y,
        text,
        anchor,
        baseline: "middle",
        role: "tick",
      } satisfies TextMark);
    });
  }
  return { cx, cy, outer, step, angleOf, marks };
}

/**
 * 범주 각도 (reaviz `RadialAreaChart` `getXScale`): 한 바퀴면 `scaleBand().range([0, 2π])` (칸의 시작 — 시작 각도를
 * 읽지 않는다), 아니면 `scalePoint().range([start, end])` (양 끝 범주가 두 각도 위, 하나면 가운데). 도 — 12 시 0 · 시계 방향.
 */
export function radialAngles(
  n: number,
  angles: { start: number; end: number } = { start: 0, end: 360 },
): { angleOf: (k: number) => number; step: number } {
  const span = angles.end - angles.start;
  if (Math.abs(span) >= 360 || n <= 0) {
    const step = 360 / Math.max(1, n);
    return { angleOf: (k) => step * k, step };
  }
  if (n === 1) return { angleOf: () => angles.start + span / 2, step: span };
  const step = span / (n - 1);
  return { angleOf: (k) => angles.start + step * k, step };
}

/** 각도 범위 (radial area — 기존 `startAngle` · `endAngle` 칸, 비면 한 바퀴). */
function radialAngleProps(props: ChartProps): { start: number; end: number } {
  const num = (v: unknown, d: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : d;
  return { start: num(props.startAngle, 0), end: num(props.endAngle, 360) };
}

/**
 * 그림 안 반지름 — `innerRadius` (반지름의 %, 0 ~ 90) 와 reaviz 기본 (`floor` — radial area · scatter 0.1px, radial
 * column 10px) 중 큰 것.
 */
export function radialInner(
  props: ChartProps,
  outer: number,
  floor = RADIAL_INNER,
): number {
  const pct =
    typeof props.innerRadius === "number" && Number.isFinite(props.innerRadius)
      ? Math.min(90, Math.max(0, props.innerRadius))
      : 0;
  return Math.max(floor, (outer * pct) / 100);
}

/**
 * 기준선 (reaviz `RadialValueMarker` — `valueMarkers`, 4단계 D4c): 값 반지름의 원 (데이터와 같은 넓이 비례 척도),
 * 이름표는 원 안쪽 12 시 바로 아래 오른쪽 (radar 기준선과 같은 자리). 값 범위 밖은 그리지 않는다. 읽기 규칙은 직교 ·
 * radar 기준선과 같다 (`presentation.ts` — 값이 유한한 수, 최대 4 개, 선 모양 · 층 기본 solid · front).
 */
export function radialReferenceLines(
  props: ChartProps,
): ResolvedReferenceLine[] {
  const raw = Array.isArray(props.referenceLines) ? props.referenceLines : [];
  const out: ResolvedReferenceLine[] = [];
  raw.slice(0, CHART_REFERENCE_LINES_MAX).forEach((item, index) => {
    const resolved = resolveReferenceLineItem(item, index);
    // x 세로선은 scatter 만 — 원형 좌표는 값 축 원만 그린다.
    if ("line" in resolved && resolved.line.axis !== "x")
      out.push(resolved.line);
  });
  return out;
}

function radialReferenceMarks(
  lines: readonly ResolvedReferenceLine[],
  layer: "back" | "front",
  cx: number,
  cy: number,
  radius: (v: number) => number,
  domain: [number, number],
  fontSize: number,
): Mark[] {
  const out: Mark[] = [];
  const gap = r2(fontSize * 0.3);
  const eps = Math.abs(domain[1] - domain[0]) * 1e-9;
  for (const line of lines) {
    if (line.layer !== layer) continue;
    if (line.value < domain[0] - eps || line.value > domain[1] + eps) continue;
    const r = r2(radius(line.value));
    if (!(r > 0)) continue;
    const mark: PathMark = {
      kind: "path",
      ...circleShape(cx, cy, r),
      role: "reference",
    };
    if (line.thickness !== undefined) mark.strokeWidth = line.thickness;
    const dash = CHART_REFERENCE_DASH[line.lineType];
    if (dash) mark.dash = dash;
    out.push(mark);
    if (line.label !== undefined)
      out.push({
        kind: "text",
        x: r2(cx + gap),
        y: r2(cy - r + gap),
        text: line.label,
        anchor: "start",
        baseline: "top",
        role: "reference",
      } satisfies TextMark);
  }
  return out;
}

/** radial area · column 의 시리즈 표 한도 — 범주는 원 둘레 px 에 맞춰 구간 평균, 시리즈는 점 예산 안. */
function radialTableLimit(ctx: CategoryContext): SeriesTableLimit {
  const { outer: box } = ctx.frame;
  return {
    pointBudget: ctx.metrics.pointBudget,
    categoryBudget: Math.max(24, Math.round(Math.min(box.w, box.h))),
  };
}

/** ADR-328 — 시리즈 표 base 가 레이어에 알리는 범주 격자. */
function radialTableGrid(
  table: SeriesTable,
  categories: readonly string[],
): RadialLayerGrid {
  return {
    categories,
    indexOf: table.indexOf,
    ...(table.spans ? { spans: table.spans } : {}),
    colorsUsed: table.total,
    baseColors: table.legend.flatMap((item) => item.seriesIndex ?? []),
    categoryMarks: table.values.length * categories.length,
    pointBase: false,
  };
}

/**
 * 비교 값 (`previousField` — ADR-352 Phase 2) — 범주마다 그 행들의 합 (묶은 구간은 값과 같이 구간 평균). 계열이 여럿이면 막대를
 * 쌓은 차트에서만 뜻이 맞는다: 나란한 막대 · 겹친 면은 계열마다의 값인데 비교 값은 범주의 합이다. 그때는 알리고 그리지 않는다.
 */
function radialPrevious(
  ctx: CategoryContext,
  table: SeriesTable,
  whole: boolean,
): number[] | null {
  const key = fieldKey(ctx.props.previousField);
  if (key === null) return null;
  if (!whole) {
    ctx.input.warning(
      "previous.needsWhole",
      "a comparison value needs one series or stacked bars",
      String(table.values.length),
    );
    return null;
  }
  const dimension = fieldKey(ctx.props.dimension);
  return table.categories.map((_, k) => {
    const rows = table.rowsOf(k).map((i) => ctx.rows[i]!);
    const own = rows.map((row) => readNumber(row, key)).filter(Number.isFinite);
    if (own.length === 0) return NaN;
    const count = table.spans
      ? new Set(rows.map((row) => readLabel(row, dimension))).size
      : 1;
    return own.reduce((a, b) => a + b, 0) / Math.max(1, count);
  });
}

/** 이번 값이 있는 마지막 범주 — 그 뒤에 비교 값만 있는 범주가 있을 때만 (없으면 null: 바늘을 세울 「지금」 이 없다). */
function radialNow(
  table: SeriesTable,
  previous: readonly number[] | null,
): number | null {
  if (!previous) return null;
  let last = -1;
  previous.forEach((_, k) => {
    if (table.values.some((vals) => Number.isFinite(vals[k]))) last = k;
  });
  return last >= 0 && previous.slice(last + 1).some(Number.isFinite)
    ? last
    : null;
}

/** 가운데 글자 — 합계 (와 설명) 또는 적은 글자만. */
function radialCenterLabels(
  ctx: CategoryContext,
  table: SeriesTable,
  { cx, cy, inner }: { cx: number; cy: number; inner: number },
): TextMark[] {
  const { props, input } = ctx;
  const { fontSize } = ctx.frame;
  return centerLabels(
    cx,
    cy,
    inner,
    fontSize,
    {
      showTotal: props.showTotal,
      total: table.sum,
      totalCaption: chartTotalCaption(props),
      totalText: input.formatValue,
      caption: props.centerLabel,
    },
    chartCenterLive(props),
  );
}

/** 지금 자리의 바늘 — 안 고리에서 바깥까지의 선과 끝 점. */
function radialNeedle(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  deg: number,
  /** 가리키면 물러난다 (가리킨 각도에 새 바늘이 선다 — `ChartTarget.lift`). */
  yields = false,
): Mark[] {
  const stay = yields ? { stay: [] } : {};
  const a = polarPoint(cx, cy, inner, deg);
  const b = polarPoint(cx, cy, outer, deg);
  const r = 3;
  return [
    {
      kind: "line",
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      role: "reference",
      width: 1.5,
      ...stay,
    },
    {
      kind: "path",
      // (선과 같은 색의 점 — 반지름 절반의 원을 그 지름의 굵기로 긋는다.)
      ...circleShape(b.x, b.y, r / 2, r / 2),
      role: "reference",
      strokeWidth: r,
      ...stay,
    },
  ];
}

/** 대상의 값 줄 — 계열마다 하나. 상세를 켠 차트는 가운데 값이 더할 서식 전 값도 싣는다. */
const tableEntries = (
  ctx: CategoryContext,
  table: SeriesTable,
  k: number,
): ChartTarget["entries"] =>
  table.values.map((vals, s) => {
    const own = Number.isFinite(vals[k]);
    return {
      label: table.names[s]!,
      text: own ? ctx.input.formatValue(vals[k]!) : "–",
      series: table.colors[s]!,
      ...(own && chartDetailOn(ctx.props) ? { raw: vals[k]!, si: s } : {}),
    };
  });

/** 이전 값 줄 — 비교 필드의 이름, 색은 neutral. */
const previousEntry = (
  ctx: CategoryContext,
  value: number,
): ChartTarget["entries"] =>
  Number.isFinite(value)
    ? [
        {
          label: fieldKey(ctx.props.previousField) ?? "Previous",
          text: ctx.input.formatValue(value),
          paint: "neutral",
        },
      ]
    : [];

export function radialAreaScene(ctx: CategoryContext) {
  const { props, input } = ctx;
  requireField(input, "Category", props.dimension);
  if (!columnsMode(ctx)) requireField(input, "Value", props.metric);
  if (!input.ok) return invalidScene(ctx);
  // 곡선 점 (시리즈 × 범주) 은 점 예산 안 — 범주는 원 둘레에 맞춰 구간 평균, 시리즈는 묶은 뒤 범주 수로 예산을
  //   나눠 자른다. 둘 다 격자를 펼치기 전에 (행마다 다른 범주 · 시리즈면 N × N — Codex 판독).
  const { outer: box } = ctx.frame;
  // ADR-328 — 레이어 (없으면 null — 아래 `layers` 갈래를 지나지 않는다, HC1).
  const plan = chartLayerParts()?.planRadialLayers?.(ctx) ?? null;
  const table = seriesTable(
    ctx,
    props.metric,
    plan?.limit(box) ?? radialTableLimit(ctx),
  );
  if (table.total > table.values.length)
    input.warning(
      "budget.tooManySeries",
      `only the first ${table.values.length} series are drawn (${table.total})`,
      String(table.total),
    );
  const categories = table.categories.map(String);
  const layers = plan?.bind(radialTableGrid(table, categories));
  const legendItems = layers
    ? [...table.legend, ...layers.legend]
    : table.legend;
  if (
    categories.length === 0 ||
    ((!table.hasValues || table.values.length === 0) && !layers?.hasValues)
  )
    return hiddenEmptyScene(ctx, legendItems);
  const previous = radialPrevious(ctx, table, table.values.length <= 1);
  const now = radialNow(table, previous);
  // 범례는 시리즈가 둘 이상일 때 (radar 와 같은 자리 규칙).
  const placed = seriesLegend(ctx, legendItems);
  const full = ctx.frame.outer;
  ctx = placed.ctx;
  // 가운데 글자 (합계 · 설명) 는 가운데를 비운다 — radial column 과 같은 규칙.
  const open = props.showTotal === true || !!props.centerLabel;
  const live = open && chartCenterLive(props);
  const emphasis = chartEmphasisOn(props);
  const innerOf = (outer: number) =>
    open && !props.innerRadius
      ? outer * RADIAL_DOTS_INNER
      : radialInner(props, outer);
  const frame = radialFrame(
    ctx,
    categories,
    full,
    radialAngleProps(props),
    undefined,
    open ? innerOf : undefined,
  );
  if (frame === null) return sceneOf(ctx, { marks: [], legend: placed.legend });
  const { cx, cy, outer, angleOf } = frame;
  const refs = radialReferenceLines(props);
  const domain = radialDomain([
    ...table.values.flat(),
    ...(layers?.values ?? []),
    ...refs.map((r) => r.value),
    ...(previous ?? []).filter(Number.isFinite),
  ]);
  const inner = innerOf(outer);
  const y = radialValueScale(domain, inner, outer);
  const fontSize = ctx.frame.fontSize;
  const marks: Mark[] = [
    ...frame.marks,
    ...radialReferenceMarks(refs, "back", cx, cy, y, domain, fontSize),
  ];
  /** 바탕 표식이 시작하는 자리 — 레이어의 범위 띠는 그 아래에 깐다. */
  const floor = marks.length;
  const pierce = open ? { hole: inner } : {};
  const drawn = radialAreaMarks(
    props,
    { cx, cy, outer, y, ...pierce },
    angleOf,
    table.values.map((values, s) => ({
      values,
      color: table.colors[s]!,
      keyOf: (k: number) => table.keyOf?.(k, s),
    })),
  );
  // 비교 값은 이번 값이 끝난 자리부터 — 마지막 이번 범주도 이어 그려 두 면이 만난다.
  if (previous && now !== null) {
    const ghost = radialAreaMarks(
      { ...props, showDots: false },
      { cx, cy, outer, y, ...pierce },
      angleOf,
      [
        {
          values: previous.map((v, k) => (k < now ? NaN : v)),
          color: 0,
          keyOf: () => undefined,
        },
      ],
    );
    marks.push(
      ...ghost.areas.map((mark) =>
        mark.kind !== "path"
          ? mark
          : ({
              ...mark,
              colorKey: undefined,
              ...(mark.fillSeries !== undefined
                ? { fillSeries: undefined, fillPaint: "neutral" as const }
                : {}),
              ...(mark.strokeSeries !== undefined
                ? {
                    strokeSeries: undefined,
                    strokePaint: "neutral" as const,
                    dash: [3, 3],
                  }
                : {}),
            } satisfies PathMark),
      ),
    );
  }
  marks.push(...drawn.areas, ...drawn.dots);
  if (now !== null)
    marks.push(...radialNeedle(cx, cy, inner, outer, angleOf(now), emphasis));
  // 툴팁 = 범주마다 칸 (그 각도 앞뒤 반 칸의 부채꼴).
  const half = Math.abs(frame.step) / 2;
  const base: ChartTarget[] = categories.map((c, k) => {
    const p = polarPoint(cx, cy, outer, angleOf(k));
    return {
      id: `cat-${k}`,
      x: p.x,
      y: p.y,
      arc: {
        cx: r2(cx),
        cy: r2(cy),
        // (가운데 값이 서는 구멍은 대상이 아니다 — 그 자리는 합계다.)
        r0: live ? r2(inner) : 0,
        r1: r2(outer),
        // `ChartTarget.arc` 는 라디안 (12 시 0 · 시계 방향) — 그리기 각도 (도) 를 바꿔 싣는다.
        a0: ((angleOf(k) - half) * Math.PI) / 180,
        a1: ((angleOf(k) + half) * Math.PI) / 180,
      },
      rows: table.rowsOf(k),
      ...(emphasis
        ? {
            lift: radialNeedle(cx, cy, inner, outer, angleOf(k)),
            points: table.values.flatMap((vals, s) => {
              if (!Number.isFinite(vals[k])) return [];
              const at = polarPoint(cx, cy, y(vals[k]!), angleOf(k));
              return { x: at.x, y: at.y, series: table.colors[s]!, si: s };
            }),
          }
        : {}),
      ...partsOf(
        tableParts(table, k, (s) => {
          const v = table.values[s]?.[k];
          if (v === undefined || !Number.isFinite(v)) return null;
          const at = polarPoint(cx, cy, y(v), angleOf(k));
          return { x: r2(at.x), y: r2(at.y) };
        }),
      ),
      // 묶은 구간이면 제목이 그 범위 (값은 구간 평균 — 첫 범주의 값으로 읽히지 않게, Codex 수리 검증).
      title:
        table.spans && table.spans[k][0] !== table.spans[k][1]
          ? `${table.spans[k][0]} – ${table.spans[k][1]} (avg)`
          : c,
      entries: [
        ...tableEntries(ctx, table, k),
        ...(previous ? previousEntry(ctx, previous[k]!) : []),
      ],
    };
  });
  const layered = layers?.draw({
    cx,
    cy,
    outer,
    y,
    inner,
    ...pierce,
    angleOf,
    windowOf: (k) => [angleOf(k) - half, angleOf(k) + half],
    targets: base,
    categoryTargets: true,
  });
  if (layered) {
    marks.splice(floor, 0, ...layered.under);
    marks.push(...layered.marks);
  }
  marks.push(
    ...radialReferenceMarks(refs, "front", cx, cy, y, domain, fontSize),
    ...radialCenterLabels(ctx, table, { cx, cy, inner }),
  );
  return sceneOf(ctx, {
    marks,
    legend: placed.legend,
    targets: layered?.targets ?? base,
  });
}

// ── Radial Scatter ──────────────────────────────────────────────────────

export interface RadialScatterPoint {
  row: number;
  /** `categories` 안 자리 (수집 때 기록 — 그릴 때 다시 찾지 않는다). */
  categoryIndex: number;
  series: string;
  value: number;
}

export function radialScatterScene(ctx: CategoryContext) {
  const { props, rows, input } = ctx;
  const dimension = requireField(input, "Category", props.dimension);
  const metric = requireField(input, "Value", props.metric);
  if (!input.ok || dimension === null || metric === null)
    return invalidScene(ctx);
  const color = fieldKey(props.color);
  // 처음 본 순서 — Map · Set 이 순서를 지킨다.
  const categoryIndex = new Map<string, number>();
  const seen = new Set<string>();
  const points: RadialScatterPoint[] = [];
  let excluded = 0;
  // ADR-328 — 레이어 (없으면 null — 아래 `layers` 갈래를 지나지 않는다, HC1).
  const plan = chartLayerParts()?.planRadialLayers?.(ctx) ?? null;
  rows.forEach((row, i) => {
    const value = readNumber(row, metric);
    const own = Number.isFinite(value);
    if (!own) {
      excluded++;
      // ADR-328 §5.1 — 레이어에만 값이 있는 행도 범주 (각도) 를 남긴다 (행 순서 — A 는 레이어만 · B 는 양쪽 → A · B).
      if (!plan?.valueKeys.some((key) => Number.isFinite(readNumber(row, key))))
        return;
    }
    const category = readLabel(row, dimension);
    const series = color ? readLabel(row, color) : "";
    let k = categoryIndex.get(category);
    if (k === undefined) {
      k = categoryIndex.size;
      categoryIndex.set(category, k);
    }
    if (!own) return;
    seen.add(series);
    points.push({ row: i, categoryIndex: k, series, value });
  });
  if (excluded > 0)
    input.warning(
      "values.excluded",
      `${excluded} rows have no value`,
      String(excluded),
    );
  if (points.length === 0 && categoryIndex.size === 0) return noDataScene(ctx);
  const categories = [...categoryIndex.keys()];
  const palette = Math.max(1, ctx.metrics.seriesCount);
  // 시리즈 순서 · 이름 · 색은 시리즈 표시 표 (`seriesConfig` — marimekko · 시리즈 경로와 같은 규칙).
  const lookup = chartSeriesLookup(
    chartSeriesItems(props, rows, ctx.metrics.seriesCount, {
      diagnostics: input.diagnostics,
    }),
  );
  const seriesNames = [...seen].sort(lookup.compare);
  const rank = new Map(seriesNames.map((name, i) => [name, i]));
  const colorOf = (series: string) =>
    lookup.get(series)?.seriesIndex ?? (rank.get(series) ?? 0) % palette;
  // ADR-327 Phase 4 — 숨긴 시리즈 (`hiddenSeries`) 의 점은 그리지 않는다. 범례에는 흐리게 남고, 범주 (각도) 는 그대로다.
  const hidden = chartHiddenSet(props);
  const idOf = (name: string) =>
    lookup.get(name)?.id ?? seriesIdentity("group", name);
  // ADR-328 §6 — 레이어가 있으면 색 필드 없는 base 도 범례 항목 하나다 (base → 레이어 순서 · 숨길 수 있다 — 시리즈
  //   종류의 단일 시리즈와 같은 이름 「Value」). 레이어가 없으면 예전 그대로 항목이 없다 (HC1).
  const legendItems: FamilyLegendItem[] = color
    ? seriesNames.map((name) => ({
        label: lookup.nameOf(name),
        seriesIndex: colorOf(name),
        id: idOf(name),
        ...(hidden?.has(idOf(name)) ? { hidden: true } : {}),
      }))
    : plan
      ? [
          {
            label: lookup.nameOf("") || "Value",
            seriesIndex: colorOf(""),
            id: idOf(""),
            ...(hidden?.has(idOf("")) ? { hidden: true } : {}),
          },
        ]
      : [];
  const layers = plan?.bind({
    categories,
    indexOf: (category) => categoryIndex.get(category),
    colorsUsed: color ? seriesNames.length : 1,
    baseColors: (color ? seriesNames : [""]).map(colorOf),
    categoryMarks: 0,
    pointBase: true,
  });
  if (layers) legendItems.push(...layers.legend);
  if (hidden && (color || plan)) {
    const kept = points.filter((p) => !hidden.has(idOf(p.series)));
    if (kept.length === 0 && !layers?.hasValues)
      return hiddenEmptyScene(ctx, legendItems);
    points.splice(0, points.length, ...kept);
  }
  if (layers) {
    if (points.length === 0 && !layers.hasValues)
      return hiddenEmptyScene(ctx, legendItems);
    // ADR-328 §6 — 점 표식의 몫을 넘으면 행 순서에서 고르게 솎는다 (레이어 없는 Chart 는 그대로).
    if (points.length > layers.pointShare) {
      const all = points.length;
      points.splice(0, all, ...thinEvenly(points, layers.pointShare));
      input.warning(
        "budget.pointsThinned",
        `draws ${points.length} of ${all} points`,
        `${points.length}/${all}`,
      );
    }
  }
  const placed = seriesLegend(ctx, legendItems);
  const full = ctx.frame.outer;
  ctx = placed.ctx;
  const frame = radialFrame(ctx, categories, full);
  if (frame === null) return sceneOf(ctx, { marks: [], legend: placed.legend });
  const { cx, cy, outer, angleOf } = frame;
  // reaviz `RadialScatterPlot` `innerRadius` · `RadialScatterPoint` `size` · `valueMarkers` (4단계 D4c) → 기존
  //   `innerRadius` · `dotRadius` · `referenceLines`.
  const refs = radialReferenceLines(props);
  const domain = radialDomain([
    ...points.map((p) => p.value),
    ...(layers?.values ?? []),
    ...refs.map((r) => r.value),
  ]);
  const inner = radialInner(props, outer);
  const y = radialValueScale(domain, inner, outer);
  const fontSize = ctx.frame.fontSize;
  const dotR =
    typeof props.dotRadius === "number" &&
    Number.isFinite(props.dotRadius) &&
    props.dotRadius > 0
      ? props.dotRadius
      : RADIAL_POINT_RADIUS;
  const marks: Mark[] = [
    ...frame.marks,
    ...radialReferenceMarks(refs, "back", cx, cy, y, domain, fontSize),
  ];
  /** 바탕 표식이 시작하는 자리 — 레이어의 범위 띠는 그 아래에 깐다. */
  const floor = marks.length;
  const targets: ChartTarget[] = [];
  // ADR-328 §6.2 — 레이어 조합의 base 점: 선택 key 는 `[행 key, ["base"]]`, 원본 행 key 는 그 행의 점 전부.
  const rowKeys =
    layers && chartSelecting(props) ? chartRowKeys(props, rows) : null;
  points.forEach((p, i) => {
    const at = polarPoint(cx, cy, y(p.value), angleOf(p.categoryIndex));
    const id = `pt-${i}`;
    const rowKey = rowKeys?.[p.row];
    const key =
      rowKey === undefined ? undefined : JSON.stringify([rowKey, ["base"]]);
    marks.push({
      ...radialPointMark(at, dotR, id, colorOf(p.series)),
      ...(key !== undefined ? { selectKeys: [key, rowKey!] } : {}),
    });
    targets.push({
      id,
      ...(layers ? { layer: "" } : {}),
      // (원본 행 key 로도 고른 것이다 — 칠 · `aria-selected` · 다시 누르기가 같은 판정, 수리 검증 M-2 2026-12-03.)
      ...(key !== undefined ? { selectKey: key, selectedBy: [rowKey!] } : {}),
      x: at.x,
      y: at.y,
      // 히트 = 그린 점 — 점이 겹치면 위 (뒤에 그린) 점.
      dotR,
      z: i,
      rows: [p.row],
      title: categories[p.categoryIndex],
      entries: [
        {
          label: p.series ? lookup.nameOf(p.series) : "Value",
          text: input.formatValue(p.value),
          series: colorOf(p.series),
        },
      ],
    });
  });
  const half = Math.abs(frame.step) / 2;
  const layered = layers?.draw({
    cx,
    cy,
    outer,
    y,
    inner,
    angleOf,
    windowOf: (k) => [angleOf(k) - half, angleOf(k) + half],
    targets,
    categoryTargets: false,
  });
  if (layered) {
    marks.splice(floor, 0, ...layered.under);
    marks.push(...layered.marks);
  }
  marks.push(
    ...radialReferenceMarks(refs, "front", cx, cy, y, domain, fontSize),
  );
  return sceneOf(ctx, {
    marks,
    legend: placed.legend,
    targets: layered?.targets ?? targets,
  });
}
/** 안내 막대 불투명도 (reaviz `RadialGuideBar` `opacity`). */
export const RADIAL_GUIDE_OPACITY = 0.2;

/**
 * 범주 각도 (도) — `scaleBand().range([start, end])` 의 칸 시작 (작은 쪽 끝) · 칸 폭 (양수). 한 바퀴를 넘는 범위는
 * 한 바퀴. 끝이 시작보다 작으면 (180 → 0) d3 처럼 칸이 반시계로 놓이고 각 칸의 자리는 여전히 작은 쪽 끝이다 —
 * 축 눈금 (`RadialAxisTick` `scale(data)`) 도 그 자리. 폭이 음수면 고리 조각의 칸 사이 각을 뺄 자리가 없어 막대가
 * 사라지고 가리킴 부채꼴도 거꾸로라 맞지 않았다 (Codex 종료 판독 2026-12-02).
 */
export function radialColumnAngles(
  n: number,
  angles: { start: number; end: number },
): { angleOf: (k: number) => number; step: number } {
  const span = angles.end - angles.start;
  // 한 바퀴를 넘는 범위는 한 바퀴로 자르되 방향 (부호) 은 지킨다 — 360 → 0 도 반시계 (Codex 종료 판독 2026-12-02).
  const signed =
    (Math.sign(span) * Math.min(Math.abs(span), 360)) / Math.max(1, n);
  const step = Math.abs(signed);
  return {
    angleOf: (k) => angles.start + signed * k + Math.min(0, signed),
    step,
  };
}

/**
 * 범주 k 막대 칸의 각도 [a0, a1] (도 — 12 시 0, 시계 방향, a0 < a1). 한 바퀴의 `grouped` 는 범주 각도를 가운데로
 * (reaviz `rotateMid` — 시리즈가 나눠 쓴다).
 */
export function radialColumnWindows(
  n: number,
  angles: { start: number; end: number },
  grouped: boolean,
): [number, number][] {
  const { angleOf, step } = radialColumnAngles(n, angles);
  const full = Math.abs(angles.end - angles.start) >= 360;
  const mid = grouped && full ? step / 2 : 0;
  return Array.from({ length: n }, (_, k) => [
    angleOf(k) - mid,
    angleOf(k) - mid + step,
  ]);
}

export function radialColumnScene(ctx: CategoryContext) {
  const { props, input } = ctx;
  requireField(input, "Category", props.dimension);
  if (!columnsMode(ctx)) requireField(input, "Value", props.metric);
  if (!input.ok) return invalidScene(ctx);
  const dots = props.shape === "dots";
  // 막대 수 (범주 × 시리즈) 는 점 예산 안 — radial area 와 같은 규칙 (범주는 원 둘레에 맞춰 구간 평균).
  // ADR-328 — 레이어 (없으면 null — 아래 `layers` 갈래를 지나지 않는다, HC1).
  const plan = chartLayerParts()?.planRadialLayers?.(ctx) ?? null;
  const table = seriesTable(
    ctx,
    props.metric,
    plan?.limit(ctx.frame.outer) ?? radialTableLimit(ctx),
  );
  if (table.total > table.values.length)
    input.warning(
      "budget.tooManySeries",
      `only the first ${table.values.length} series are drawn (${table.total})`,
      String(table.total),
    );
  const categories = table.categories.map(String);
  const layers = plan?.bind(radialTableGrid(table, categories));
  const legendItems = layers
    ? [...table.legend, ...layers.legend]
    : table.legend;
  if (
    categories.length === 0 ||
    ((!table.hasValues || table.values.length === 0) && !layers?.hasValues)
  )
    return hiddenEmptyScene(ctx, legendItems);
  // ADR-352 Phase 7-B — 계열의 무늬 · 이어지는 색 (강조 밖 계열은 무늬만 — 색은 옅은 회색 하나), 비교 값의 무늬.
  const itemLooks = chartItemLooks(props, ctx.metrics.seriesCount);
  const looks = table.legend
    .filter((item) => !item.hidden)
    .map((item, s) => {
      const look = itemLooks.get(item.id!);
      return look && table.colors[s] === CHART_OTHERS_COLOR_INDEX
        ? { ...look, ramp: undefined }
        : look;
    });
  const ghostPattern = isChartMarkPattern(props.previousPattern)
    ? props.previousPattern
    : undefined;
  // 무늬가 있는 점열은 점이 커야 읽힌다 — 큰 점 한 줄로, 쌓기도 받는다. 무늬가 없으면 지금 점열 그대로 (HC1).
  const large = dots && (!!ghostPattern || looks.some((look) => look?.pattern));
  // ADR-352 Phase 2 — 쌓기 (`stackType: stacked`): 계열이 한 칸을 나눠 쓰지 않고 바깥으로 이어 쌓인다. 음수가 섞이면 쌓을 수
  //   없어 나란히 그린다.
  const stacked =
    props.stackType === "stacked" &&
    table.values.length > 1 &&
    (!dots || large) &&
    !layers &&
    table.values.every((vals) => vals.every((v) => !(v < 0)));
  const previous = radialPrevious(
    ctx,
    table,
    stacked || table.values.length <= 1,
  );
  const now = radialNow(table, previous);
  const sums = stacked
    ? categories.map((_, k) =>
        table.values.reduce(
          (a, vals) => a + (Number.isFinite(vals[k]) ? vals[k]! : 0),
          0,
        ),
      )
    : [];
  const m = stacked ? 1 : table.values.length;
  const grouped = m > 1;
  // 범례 — radial area 와 같은 규칙 (켜면 시리즈마다). reaviz 는 범례가 없어 기본은 끔 (descriptor).
  const placed = seriesLegend(ctx, legendItems);
  const full = ctx.frame.outer;
  ctx = placed.ctx;
  const angles = radialAngleProps(props);
  // 점열 · 중앙 글자 (합계 · 설명) 는 가운데를 비운다 — 안 반지름을 정하지 않았으면 (0) `RADIAL_DOTS_INNER`.
  const open = dots || props.showTotal === true || !!props.centerLabel;
  const live = open && chartCenterLive(props);
  // 점열은 흐리지 않고 바늘이 옮겨 간다 (참조 `radial-default`) — 막대는 가리킨 칸만 남는다 (`radial-population`).
  const swept = dots && chartEmphasisOn(props);
  const innerOf = (outer: number) =>
    open && !props.innerRadius
      ? outer * RADIAL_DOTS_INNER
      : radialInner(props, outer, RADIAL_COLUMN_INNER);
  const frame = radialFrame(
    ctx,
    categories,
    full,
    angles,
    radialColumnAngles(categories.length, angles),
    open ? innerOf : undefined,
    dots,
  );
  if (frame === null) return sceneOf(ctx, { marks: [], legend: placed.legend });
  const { cx, cy, outer } = frame;
  const refs = radialReferenceLines(props);
  const domain = radialDomain([
    ...table.values.flat(),
    ...sums,
    ...(layers?.values ?? []),
    ...refs.map((r) => r.value),
    ...(previous ?? []).filter(Number.isFinite),
  ]);
  const inner = innerOf(outer);
  const y = radialValueScale(domain, inner, outer);
  const fontSize = ctx.frame.fontSize;
  // reaviz `RadialBar` 기본 — gradient · guide 켬, curved 끔 (binding `defaultWhen` 이 패널에 같은 값을 보인다).
  const gradient = props.shapeGradient !== false;
  const guide = props.guideBar !== false;
  const curved = props.curvedBars === true && !dots;
  const windows = radialColumnWindows(categories.length, angles, grouped);
  const top = y(domain[1]);
  const pitch = large
    ? radialDotPitch(inner, outer, (windows[0]![1] - windows[0]![0]) / m)
    : 0;
  /** 반지름 `r` 까지의 큰 점 줄 수 — 앞 계열이 끝난 줄 `from` 뒤로 적어도 한 줄. */
  const rowsTo = (r: number, from: number) =>
    Math.min(
      Math.round((outer - inner) / pitch),
      Math.max(from + 1, Math.round((r - inner) / pitch)),
    );
  const marks: Mark[] = [
    ...frame.marks,
    ...radialReferenceMarks(refs, "back", cx, cy, y, domain, fontSize),
  ];
  /** 바탕 표식이 시작하는 자리 — 레이어의 범위 띠는 그 아래에 깐다. */
  const floor = marks.length;
  const targets: ChartTarget[] = [];
  windows.forEach(([w0, w1], k) => {
    const id = `cat-${k}`;
    const part = (w1 - w0) / m;
    const guides: string[] = [];
    const guideBoxes: Rect[] = [];
    // 비교 값 — 이번 값이 없는 범주에 흐린 막대 (이번 값 아래에 깔면 두 값의 경계를 읽을 수 없다).
    if (previous && Number.isFinite(previous[k]) && now !== null && k > now) {
      const end = y(previous[k]!);
      const ghost = large
        ? radialColumnDotsMark(frame, inner, end, w0, w1, false, 0, id, {
            pitch,
            from: 0,
            to: rowsTo(end, 0),
          })
        : radialColumnPath(cx, cy, inner, end, w0, w1, curved);
      if (ghost)
        marks.push({
          kind: "path",
          d: ghost.d,
          bbox: ghost.bbox,
          // (비교 값은 뒤에 있다 — 이번 값보다 흐리게. 참조 `radial-bar-clock` 의 옅은 회색.)
          fillPaint: "neutral",
          // (무늬는 사이가 비어 이미 옅다.)
          ...(ghostPattern
            ? { fillPattern: ghostPattern, fillOpacity: 1 }
            : { fillOpacity: 0.3 }),
          ...(swept ? {} : { brighten: [id] }),
        });
    }
    let base = 0;
    let row = 0;
    /** 큰 점이 덮은 반지름 — 고르는 자리가 그린 점과 같게. */
    const reach: [number, number][] = [];
    table.values.forEach((vals, s) => {
      const a0 = stacked ? w0 : w0 + part * s;
      const a1 = a0 + part;
      if (guide && !(stacked && s > 0)) {
        // 점열은 칸 (부채꼴) 전체를 채우니 안내 막대도 부채꼴.
        const g = radialColumnPath(cx, cy, inner, top, a0, a1, curved || dots);
        guides.push(g.d);
        guideBoxes.push(g.bbox);
      }
      const v = vals[k];
      if (!Number.isFinite(v)) return;
      const color = table.colors[s]!;
      const from = base;
      if (stacked) base += v!;
      const r0 = stacked && from > 0 ? y(from) : inner;
      const r1 = stacked ? y(from + v!) : y(v);
      let rows: { pitch: number; from: number; to: number } | undefined;
      if (large) {
        if (!(r1 > r0)) return;
        const start = stacked ? row : 0;
        row = rowsTo(r1, start);
        rows = { pitch, from: start, to: row };
        reach[s] = [inner + pitch * start, inner + pitch * row];
      }
      const bar = dots
        ? radialColumnDotsMark(
            frame,
            inner,
            r1,
            a0,
            a1,
            gradient,
            color,
            id,
            rows,
          )
        : radialColumnBarMark(
            frame,
            r0,
            r1,
            a0,
            a1,
            curved,
            // (쌓은 조각은 색으로 갈린다 — 조각마다 명암을 주면 경계가 흐려진다.)
            gradient && !stacked,
            color,
            id,
          );
      if (!bar) return;
      const look = looks[s];
      const end = (r: number): [number, number] => {
        const p = polarPoint(cx, cy, r, (a0 + a1) / 2);
        return [p.x, p.y];
      };
      marks.push({
        ...withItemLook(bar, look, color, end(r0), end(r1)),
        // (흐림은 `brighten` 에서 읽는다 — 점열은 선택만 잇는다.)
        ...(swept
          ? { brighten: undefined, ...markSelectTargets(props, [id]) }
          : {}),
        // 점의 무늬는 테가 있어야 점으로 읽힌다.
        ...(large && look?.pattern
          ? { strokeSeries: color, strokeWidth: 1 }
          : large && !bar.fillGradient && !look?.ramp
            ? { fillOpacity: 1 }
            : {}),
      });
    });
    const tip = polarPoint(cx, cy, outer, (w0 + w1) / 2);
    targets.push({
      id,
      x: tip.x,
      y: tip.y,
      // 히트 = 그 칸의 부채꼴 전체 (reaviz `TooltipArea` `isRadial` — 원 안 어디든 그 각도의 범주).
      arc: {
        cx: r2(cx),
        cy: r2(cy),
        r0: live ? r2(inner) : 0,
        r1: r2(outer),
        a0: w0 * DEG,
        a1: w1 * DEG,
      },
      ...partsOf(
        tableParts(table, k, (s) => {
          const v = table.values[s]?.[k];
          if (v === undefined || !Number.isFinite(v)) return null;
          const a0 = stacked ? w0 : w0 + part * s;
          const under = stacked
            ? table.values
                .slice(0, s)
                .reduce(
                  (a, own) => a + (Number.isFinite(own[k]) ? own[k]! : 0),
                  0,
                )
            : 0;
          return {
            arc: {
              cx: r2(cx),
              cy: r2(cy),
              r0: r2(reach[s]?.[0] ?? (under > 0 ? y(under) : inner)),
              r1: r2(reach[s]?.[1] ?? y(under + v)),
              a0: a0 * DEG,
              a1: (a0 + part) * DEG,
            },
          };
        }),
      ),
      ...(swept
        ? { lift: radialNeedle(cx, cy, inner, outer, (w0 + w1) / 2) }
        : {}),
      ...(guides.length > 0 && !swept
        ? {
            guideBar: {
              d: guides.join(" "),
              bbox: unionRect(guideBoxes),
              opacity: RADIAL_GUIDE_OPACITY,
            },
          }
        : {}),
      rows: table.rowsOf(k),
      title:
        table.spans && table.spans[k][0] !== table.spans[k][1]
          ? `${table.spans[k][0]} – ${table.spans[k][1]} (avg)`
          : categories[k],
      entries: [
        ...tableEntries(ctx, table, k),
        ...(previous ? previousEntry(ctx, previous[k]!) : []),
      ],
    });
  });
  if (now !== null)
    marks.push(...radialNeedle(cx, cy, inner, outer, windows[now]![1], swept));
  // ADR-328 §5 — 칸 base 위의 점 · 면 레이어는 칸 가운데에 놓는다 (막대 레이어는 칸 전체).
  const layered = layers?.draw({
    cx,
    cy,
    outer,
    y,
    inner,
    angleOf: (k) => (windows[k]![0] + windows[k]![1]) / 2,
    windowOf: (k) => windows[k]!,
    targets,
    categoryTargets: true,
  });
  if (layered) {
    marks.splice(floor, 0, ...layered.under);
    marks.push(...layered.marks);
  }
  marks.push(
    ...radialReferenceMarks(refs, "front", cx, cy, y, domain, fontSize),
    ...radialCenterLabels(ctx, table, { cx, cy, inner }),
  );
  return sceneOf(ctx, {
    marks,
    legend: placed.legend,
    targets: layered?.targets ?? targets,
  });
}
