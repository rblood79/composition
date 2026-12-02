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
import { radarCurve } from "../../marks/radar";
import { circlePath } from "../../marks/dots";
import { CHART_REFERENCE_DASH } from "../../marks/referenceLine";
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
import { shapeFillGradient } from "../../marks/gradientStops";
import { markSelectKeys } from "../../selectionPaint";
import { chartRowKeys, chartSelecting } from "../../selection";
import {
  planRadialLayers,
  thinEvenly,
  type RadialLayerGrid,
} from "./radialLayers";

/** 축 고리 수 · 안쪽 반지름 · 눈금 선 길이 · 이름 거리 (reaviz `RadialAxis` 기본). */
export const RADIAL_AXIS_RINGS = 12;
export const RADIAL_AXIS_INNER = 10;
export const RADIAL_TICK_SIZE = 10;
export const RADIAL_LABEL_PADDING = 15;
/** 그림 안 반지름 (reaviz `RadialAreaChart` `innerRadius` 0.1). */
export const RADIAL_INNER = 0.1;
/** 점 반지름 (reaviz `RadialScatterPoint` `size`). */
export const RADIAL_POINT_RADIUS = 3;

/** 넓이 비례 반지름 척도 — reaviz `getRadialYScale`. */
export function radialValueScale(
  domain: [number, number],
  inner: number,
  outer: number,
): (v: number) => number {
  const [d0, d1] = domain[0] === 0 && domain[1] === 0 ? [0, 1] : domain;
  const a = inner * inner;
  const b = outer * outer;
  return (v) => {
    const t = d1 === d0 ? 0 : (v - d0) / (d1 - d0);
    return Math.sqrt(Math.max(0, a + (b - a) * t));
  };
}

/** 값 범위 (reaviz `getYDomain` scaled false — 음수가 있으면 0 을 가운데로). */
export function radialDomain(values: readonly number[]): [number, number] {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length === 0) return [0, 1];
  const lo = Math.min(...finite);
  const hi = Math.max(...finite);
  if (lo < 0) {
    const m = Math.max(-lo, hi);
    return [-m, m];
  }
  return [0, hi];
}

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
    for (const r of radialAxisRings(outer))
      marks.push({
        kind: "path",
        d: circlePath(cx, cy, r),
        bbox: { x: r2(cx - r), y: r2(cy - r), w: r2(r * 2), h: r2(r * 2) },
        role: "grid",
        dash: [1, 4],
      } satisfies PathMark);
    categories.forEach((_, k) => {
      const a = polarPoint(cx, cy, outer - RADIAL_TICK_SIZE, angleOf(k));
      const b = polarPoint(cx, cy, outer, angleOf(k));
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
      d: circlePath(cx, cy, r),
      bbox: { x: r2(cx - r), y: r2(cy - r), w: r2(r * 2), h: r2(r * 2) },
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
    categoryMarks: table.values.length * categories.length,
    pointBase: false,
  };
}

// ── Radial Area ─────────────────────────────────────────────────────────

/** 면 · 선 · 점 표식의 시리즈 하나 (radial area 의 시리즈 · ADR-328 레이어). */
export interface RadialAreaSeries {
  /** 범주 자리마다 값 (없으면 NaN — 0 자리에 놓는다). */
  values: readonly number[];
  color: number;
  /** 범주 k 의 선택 key (선택을 켠 Chart 만). */
  keyOf: (k: number) => string | undefined;
}

/**
 * Radial Area 의 표식 — 좌표 (`cx` · `cy` · `outer` · 값 척도 `y` · 범주 각도) 는 받는다 (ADR-328 — base scene 과 레이어가
 * 같은 함수로 그린다). 면 · 선은 시리즈 순서, 점은 그 뒤에 그린다.
 */
export function radialAreaMarks(
  props: ChartProps,
  at: { cx: number; cy: number; outer: number; y: (v: number) => number },
  angleOf: (k: number) => number,
  series: readonly RadialAreaSeries[],
): { areas: Mark[]; dots: Mark[] } {
  const { cx, cy, outer, y } = at;
  const marks: Mark[] = [];
  // reaviz `RadialAreaSeries` 의 `area` · `line` · `symbols` 부품 (4단계 D4c): 면 끄기 = 기존 `fillArea` (radar 와 같은
  //   칸), 선 끄기 = `showLine`, 선 두께 = `lineWidth` (기본 2 — `RadialLine` `strokeWidth`), 점 = `showDots` · `dotPosition`
  //   (reaviz `RadialPointSeries` `show` — true · first · last. 기본 hover 점은 옮기지 않았다).
  const fill = props.fillArea !== false;
  const line = props.showLine !== false;
  const width =
    typeof props.lineWidth === "number" && Number.isFinite(props.lineWidth)
      ? Math.max(0, props.lineWidth)
      : 2;
  const dots: Mark[] = [];
  series.forEach(({ values: vals, color, keyOf }) => {
    const pts = vals.map((v, k) =>
      polarPoint(cx, cy, y(Number.isFinite(v) ? v : 0), angleOf(k)),
    );
    // reaviz `interpolation` 은 smooth · linear 둘 — Step 은 꺾은선으로 (닫힌 원 둘레에 계단 뜻이 없다).
    const curve = radarCurve(
      pts,
      props.curve !== "linear" && props.curve !== "step",
    );
    if (fill || (line && width > 0))
      marks.push({
        kind: "path",
        d: `${curve.d} Z`,
        bbox: curve.bbox,
        // (ADR-327 Phase 2-e — 면 · 선은 시리즈의 모든 칸을 잇는다.)
        ...markSelectKeys(
          props,
          vals.map((_, k) => keyOf(k)),
        ),
        ...(fill
          ? {
              fillSeries: color,
              fillGradient: {
                shape: "radial" as const,
                x1: r2(cx),
                y1: r2(cy),
                x2: r2(cx + outer),
                y2: r2(cy),
                stops: [
                  { offset: 0, opacity: 0.2 },
                  { offset: 0.8, opacity: 0.7 },
                ],
              },
            }
          : {}),
        ...(line && width > 0
          ? { strokeSeries: color, strokeWidth: width }
          : {}),
        colorKey: color,
      });
    if (props.showDots === true) {
      const last = vals.length - 1;
      vals.forEach((v, k) => {
        if (!Number.isFinite(v)) return;
        if (props.dotPosition === "first" && k !== 0) return;
        if (props.dotPosition === "last" && k !== last) return;
        const p = pts[k];
        dots.push({
          kind: "path",
          d: circlePath(p.x, p.y, RADIAL_POINT_RADIUS),
          bbox: {
            x: r2(p.x - RADIAL_POINT_RADIUS),
            y: r2(p.y - RADIAL_POINT_RADIUS),
            w: RADIAL_POINT_RADIUS * 2,
            h: RADIAL_POINT_RADIUS * 2,
          },
          ...markSelectKeys(props, [keyOf(k)]),
          fillSeries: color,
          fillOpacity: 1,
          colorKey: color,
        });
      });
    }
  });
  return { areas: marks, dots };
}

export function radialAreaScene(ctx: CategoryContext) {
  const { props, input } = ctx;
  requireField(input, "Category", props.dimension);
  if (!columnsMode(ctx)) requireField(input, "Value", props.metric);
  if (!input.ok) return invalidScene(ctx);
  // 곡선 점 (시리즈 × 범주) 은 점 예산 안 — 범주는 원 둘레에 맞춰 구간 평균, 시리즈는 묶은 뒤 범주 수로 예산을
  //   나눠 자른다. 둘 다 격자를 펼치기 전에 (행마다 다른 범주 · 시리즈면 N × N — Codex 판독).
  const { outer: box } = ctx.frame;
  // ADR-328 — 레이어 (없으면 null — 아래 `layers` 갈래를 지나지 않는다, HC1).
  const plan = planRadialLayers(ctx);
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
  // 범례는 시리즈가 둘 이상일 때 (radar 와 같은 자리 규칙).
  const placed = seriesLegend(ctx, legendItems);
  const full = ctx.frame.outer;
  ctx = placed.ctx;
  const frame = radialFrame(ctx, categories, full, radialAngleProps(props));
  if (frame === null) return sceneOf(ctx, { marks: [], legend: placed.legend });
  const { cx, cy, outer, angleOf } = frame;
  const refs = radialReferenceLines(props);
  const domain = radialDomain([
    ...table.values.flat(),
    ...(layers?.values ?? []),
    ...refs.map((r) => r.value),
  ]);
  const inner = radialInner(props, outer);
  const y = radialValueScale(domain, inner, outer);
  const fontSize = ctx.frame.fontSize;
  const marks: Mark[] = [
    ...frame.marks,
    ...radialReferenceMarks(refs, "back", cx, cy, y, domain, fontSize),
  ];
  const drawn = radialAreaMarks(
    props,
    { cx, cy, outer, y },
    angleOf,
    table.values.map((values, s) => ({
      values,
      color: table.colors[s]!,
      keyOf: (k: number) => table.keyOf?.(k, s),
    })),
  );
  marks.push(...drawn.areas, ...drawn.dots);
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
        r0: 0,
        r1: r2(outer),
        // `ChartTarget.arc` 는 라디안 (12 시 0 · 시계 방향) — 그리기 각도 (도) 를 바꿔 싣는다.
        a0: ((angleOf(k) - half) * Math.PI) / 180,
        a1: ((angleOf(k) + half) * Math.PI) / 180,
      },
      rows: table.rowsOf(k),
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
      entries: table.values.map((vals, s) => ({
        label: table.names[s],
        text: Number.isFinite(vals[k]) ? input.formatValue(vals[k]) : "–",
        series: table.colors[s],
      })),
    };
  });
  const layered = layers?.draw({
    cx,
    cy,
    outer,
    y,
    inner,
    angleOf,
    windowOf: (k) => [angleOf(k) - half, angleOf(k) + half],
    targets: base,
    categoryTargets: true,
  });
  if (layered) marks.push(...layered.marks);
  marks.push(
    ...radialReferenceMarks(refs, "front", cx, cy, y, domain, fontSize),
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

/** 점 하나 (radial scatter 의 점 · ADR-328 레이어의 점) — 가리키면 그 대상 (`id`) 이 밝아진다. */
export function radialPointMark(
  at: { x: number; y: number },
  dotR: number,
  id: string,
  color: number,
): PathMark {
  return {
    kind: "path",
    brighten: [id],
    d: circlePath(at.x, at.y, dotR),
    bbox: {
      x: r2(at.x - dotR),
      y: r2(at.y - dotR),
      w: r2(dotR * 2),
      h: r2(dotR * 2),
    },
    fillSeries: color,
    fillOpacity: 1,
    colorKey: color,
  };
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
  const plan = planRadialLayers(ctx);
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
  if (layered) marks.push(...layered.marks);
  marks.push(
    ...radialReferenceMarks(refs, "front", cx, cy, y, domain, fontSize),
  );
  return sceneOf(ctx, {
    marks,
    legend: placed.legend,
    targets: layered?.targets ?? targets,
  });
}

// ── Radial Column ───────────────────────────────────────────────────────
//
// reaviz `RadialBarChart` (5단계 D6 — 사용자 「Radial Bar 새 종류」): 범주 = 원 둘레의 칸, 값 = 안 반지름에서 바깥으로
//   뻗는 막대. 우리 `radial` (Recharts `RadialBar` — 범주 = 고리, 값 = 호 길이) 과 축이 반대라 새 종류다.
//
// reaviz 그대로 옮긴 것:
// - 칸 각도 = `scaleBand().range([startAngle, endAngle])` (기본 축 `RadialAxis` 의 `type: 'value'` 갈래 — 한 바퀴가
//   아니어도 band), 축 눈금 · 이름은 칸의 시작 (`RadialAxisTick` `scale(data)`).
// - 막대 (`curved` 끔, 기본): 안 호 = 칸 전체, 바깥 호 각도 = 안 호 길이 / 바깥 반지름 — 폭이 일정한 바큇살.
//   켜면 d3 `arc()` 고리 조각 (`padAngle` 0.01 · `padRadius` = 안 반지름).
// - 시리즈가 둘 이상이면 `grouped` — 칸을 범주 각도 가운데로 옮기고 (`rotateMid` 반 칸) 시리즈 수로 나눈다.
// - 반지름 = 넓이 비례 (`getRadialYScale`), 안 반지름 기본 10px (`innerRadius`), 막대는 늘 안 반지름에서 시작 (음수가
//   있어 값 범위가 [−m, m] 이어도).
// - 칠 = 막대 상자의 세로 gradient (`gradient` 기본 true — `<Gradient />` 0.3 → 80 % 1), 가리키면 그 칸의 막대가
//   밝아지고 (`brighten(0.5)`) 값 끝까지의 안내 막대 (`RadialGuideBar` 격자 색 0.2) 가 뒤에 보인다.
//
// 다르게 둔 것: `curved` 막대도 시리즈 수로 나눈다 (reaviz 는 나누지 않아 grouped 에서 겹친다). 한 바퀴가 아닌
//   grouped 는 칸을 옮기지 않는다 — reaviz `getArc` 의 첫 · 끝 갈래를 band 자리에 그대로 쓰면 첫 묶음이 반 칸으로
//   줄고 끝 묶음 앞에 한 칸 빈자리가 생긴다 (가운데로 옮기면 첫 묶음이 범위 밖으로 나간다).

/** radial column 안 반지름 기본 (reaviz `RadialBarChart` `innerRadius` 10). */
export const RADIAL_COLUMN_INNER = 10;
/** 고리 조각 막대의 칸 사이 각 (라디안 — reaviz `RadialBar` `padAngle` 0.01). */
export const RADIAL_COLUMN_PAD_ANGLE = 0.01;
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

const DEG = Math.PI / 180;

/** 원 위 점 (라디안 — 12 시 0, 시계 방향), 반올림 없음. */
function onCircle(cx: number, cy: number, r: number, a: number) {
  return { x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) };
}

/** 호 명령 — 반 바퀴씩 나눠 큰 호 깃발이 필요 없게 (한 칸이 한 바퀴여도 그린다). */
function arcCommands(
  cx: number,
  cy: number,
  r: number,
  from: number,
  to: number,
): string {
  const parts = Math.max(1, Math.ceil(Math.abs(to - from) / Math.PI - 1e-9));
  const sweep = to >= from ? 1 : 0;
  const rr = r2(r);
  let d = "";
  for (let i = 1; i <= parts; i++) {
    const p = onCircle(cx, cy, r, from + ((to - from) * i) / parts);
    d += ` A ${rr} ${rr} 0 0 ${sweep} ${r2(p.x)} ${r2(p.y)}`;
  }
  return d;
}

/** 호들의 상자 — 끝점과 범위 안의 3 · 6 · 9 · 12 시 점. */
function arcsBounds(
  cx: number,
  cy: number,
  arcs: readonly [r: number, a0: number, a1: number][],
): Rect {
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (r: number, a: number) => {
    const p = onCircle(cx, cy, r, a);
    xs.push(p.x);
    ys.push(p.y);
  };
  for (const [r, a0, a1] of arcs) {
    const lo = Math.min(a0, a1);
    const hi = Math.max(a0, a1);
    add(r, lo);
    add(r, hi);
    for (let k = Math.ceil(lo / (Math.PI / 2)); k * (Math.PI / 2) <= hi; k++)
      add(r, k * (Math.PI / 2));
  }
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x: r2(x),
    y: r2(y),
    w: r2(Math.max(...xs) - x),
    h: r2(Math.max(...ys) - y),
  };
}

/**
 * 막대 하나 — 각도 [a0, a1] (도), 안 반지름 `inner` → 바깥 `outer`. 바큇살 (기본): 안 호 전체 → 바깥 호는 안 호 길이
 * 만큼 가운데 (reaviz `getArc` 의 `path().arc` 둘). 고리 조각 (`curved`): d3 `arc()` 의 `padAngle` · `padRadius` 처리.
 */
export function radialColumnPath(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  a0deg: number,
  a1deg: number,
  curved: boolean,
): { d: string; bbox: Rect } {
  const a0 = a0deg * DEG;
  const a1 = a1deg * DEG;
  if (!curved) {
    const span = a1 - a0;
    const half = outer > 0 ? (span - (inner * span) / outer) / 2 : 0;
    const p = onCircle(cx, cy, inner, a0);
    const q = onCircle(cx, cy, outer, a1 - half);
    const d =
      `M ${r2(p.x)} ${r2(p.y)}` +
      arcCommands(cx, cy, inner, a0, a1) +
      ` L ${r2(q.x)} ${r2(q.y)}` +
      arcCommands(cx, cy, outer, a1 - half, a0 + half) +
      " Z";
    return {
      d,
      bbox: arcsBounds(cx, cy, [
        [inner, a0, a1],
        [outer, a0 + half, a1 - half],
      ]),
    };
  }
  // d3 `arc()` — 반지름마다 칸 사이 각을 `asin(padRadius / r · sin(padAngle / 2))` 만큼 양쪽에서 뺀다.
  const ap = RADIAL_COLUMN_PAD_ANGLE / 2;
  const inset = (r: number): [number, number] => {
    if (!(r > 0)) return [(a0 + a1) / 2, (a0 + a1) / 2];
    const p = Math.asin(Math.min(1, (inner / r) * Math.sin(ap)));
    return a1 - a0 - p * 2 > 1e-12
      ? [a0 + p, a1 - p]
      : [(a0 + a1) / 2, (a0 + a1) / 2];
  };
  const [o0, o1] = inset(outer);
  const [i0, i1] = inset(inner);
  const start = onCircle(cx, cy, outer, o0);
  const corner = onCircle(cx, cy, inner, i1);
  const d =
    `M ${r2(start.x)} ${r2(start.y)}` +
    arcCommands(cx, cy, outer, o0, o1) +
    ` L ${r2(corner.x)} ${r2(corner.y)}` +
    arcCommands(cx, cy, inner, i1, i0) +
    " Z";
  return {
    d,
    bbox: arcsBounds(cx, cy, [
      [outer, o0, o1],
      [inner, i0, i1],
    ]),
  };
}

/** 막대 하나 (radial column 의 막대 · ADR-328 레이어의 막대) — 가리키면 그 범주 대상 (`id`) 의 막대가 밝아진다. */
export function radialColumnBarMark(
  center: { cx: number; cy: number },
  inner: number,
  radius: number,
  a0: number,
  a1: number,
  curved: boolean,
  gradient: boolean,
  color: number,
  id: string,
): PathMark {
  const bar = radialColumnPath(
    center.cx,
    center.cy,
    inner,
    radius,
    a0,
    a1,
    curved,
  );
  return {
    kind: "path",
    brighten: [id],
    d: bar.d,
    bbox: bar.bbox,
    fillSeries: color,
    ...(gradient ? { fillGradient: shapeFillGradient(bar.bbox) } : {}),
    colorKey: color,
  };
}

export function radialColumnScene(ctx: CategoryContext) {
  const { props, input } = ctx;
  requireField(input, "Category", props.dimension);
  if (!columnsMode(ctx)) requireField(input, "Value", props.metric);
  if (!input.ok) return invalidScene(ctx);
  // 막대 수 (범주 × 시리즈) 는 점 예산 안 — radial area 와 같은 규칙 (범주는 원 둘레에 맞춰 구간 평균).
  // ADR-328 — 레이어 (없으면 null — 아래 `layers` 갈래를 지나지 않는다, HC1).
  const plan = planRadialLayers(ctx);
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
  const m = table.values.length;
  const grouped = m > 1;
  // 범례 — radial area 와 같은 규칙 (켜면 시리즈마다). reaviz 는 범례가 없어 기본은 끔 (descriptor).
  const placed = seriesLegend(ctx, legendItems);
  const full = ctx.frame.outer;
  ctx = placed.ctx;
  const angles = radialAngleProps(props);
  const frame = radialFrame(
    ctx,
    categories,
    full,
    angles,
    radialColumnAngles(categories.length, angles),
  );
  if (frame === null) return sceneOf(ctx, { marks: [], legend: placed.legend });
  const { cx, cy, outer } = frame;
  const refs = radialReferenceLines(props);
  const domain = radialDomain([
    ...table.values.flat(),
    ...(layers?.values ?? []),
    ...refs.map((r) => r.value),
  ]);
  const inner = radialInner(props, outer, RADIAL_COLUMN_INNER);
  const y = radialValueScale(domain, inner, outer);
  const fontSize = ctx.frame.fontSize;
  // reaviz `RadialBar` 기본 — gradient · guide 켬, curved 끔 (binding `defaultWhen` 이 패널에 같은 값을 보인다).
  const gradient = props.shapeGradient !== false;
  const guide = props.guideBar !== false;
  const curved = props.curvedBars === true;
  const windows = radialColumnWindows(categories.length, angles, grouped);
  const top = y(domain[1]);
  const marks: Mark[] = [
    ...frame.marks,
    ...radialReferenceMarks(refs, "back", cx, cy, y, domain, fontSize),
  ];
  const targets: ChartTarget[] = [];
  windows.forEach(([w0, w1], k) => {
    const id = `cat-${k}`;
    const part = (w1 - w0) / m;
    const guides: string[] = [];
    const guideBoxes: Rect[] = [];
    table.values.forEach((vals, s) => {
      const a0 = w0 + part * s;
      const a1 = a0 + part;
      if (guide) {
        const g = radialColumnPath(cx, cy, inner, top, a0, a1, curved);
        guides.push(g.d);
        guideBoxes.push(g.bbox);
      }
      const v = vals[k];
      if (!Number.isFinite(v)) return;
      marks.push(
        radialColumnBarMark(
          { cx, cy },
          inner,
          y(v),
          a0,
          a1,
          curved,
          gradient,
          table.colors[s]!,
          id,
        ),
      );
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
        r0: 0,
        r1: r2(outer),
        a0: w0 * DEG,
        a1: w1 * DEG,
      },
      ...partsOf(
        tableParts(table, k, (s) => {
          const v = table.values[s]?.[k];
          if (v === undefined || !Number.isFinite(v)) return null;
          const a0 = w0 + part * s;
          return {
            arc: {
              cx: r2(cx),
              cy: r2(cy),
              r0: r2(inner),
              r1: r2(y(v)),
              a0: a0 * DEG,
              a1: (a0 + part) * DEG,
            },
          };
        }),
      ),
      ...(guides.length > 0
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
      entries: table.values.map((vals, s) => ({
        label: table.names[s],
        text: Number.isFinite(vals[k]) ? input.formatValue(vals[k]) : "–",
        series: table.colors[s],
      })),
    });
  });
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
  if (layered) marks.push(...layered.marks);
  marks.push(
    ...radialReferenceMarks(refs, "front", cx, cy, y, domain, fontSize),
  );
  return sceneOf(ctx, {
    marks,
    legend: placed.legend,
    targets: layered?.targets ?? targets,
  });
}

function unionRect(boxes: readonly Rect[]): Rect {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    w: r2(Math.max(...boxes.map((b) => b.x + b.w)) - x),
    h: r2(Math.max(...boxes.map((b) => b.y + b.h)) - y),
  };
}
