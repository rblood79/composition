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
import { polarPoint } from "../../polar";
import { approxTextWidth, r2 } from "../../scales";
import { fitText } from "../shapes";
import type {
  ChartTarget,
  LineMark,
  Mark,
  PathMark,
  Rect,
  TextMark,
} from "../../types";
import { fieldKey, readLabel, readNumber, requireField } from "../fields";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  seriesLegend,
  type CategoryContext,
} from "./common";
import { columnsMode, seriesTable } from "./lines";
import { chartSeriesItems, chartSeriesLookup } from "../../seriesItems";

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
  const angleOf = (k: number) => (360 * k) / Math.max(1, n);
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
  return { cx, cy, outer, angleOf, marks };
}

// ── Radial Area ─────────────────────────────────────────────────────────

export function radialAreaScene(ctx: CategoryContext) {
  const { props, input } = ctx;
  requireField(input, "Category", props.dimension);
  if (!columnsMode(ctx)) requireField(input, "Value", props.metric);
  if (!input.ok) return invalidScene(ctx);
  // 곡선 점 (시리즈 × 범주) 은 점 예산 안 — 범주는 원 둘레에 맞춰 구간 평균, 시리즈는 묶은 뒤 범주 수로 예산을
  //   나눠 자른다. 둘 다 격자를 펼치기 전에 (행마다 다른 범주 · 시리즈면 N × N — Codex 판독).
  const { outer: box } = ctx.frame;
  const table = seriesTable(ctx, props.metric, {
    pointBudget: ctx.metrics.pointBudget,
    categoryBudget: Math.max(24, Math.round(Math.min(box.w, box.h))),
    preferValues: true,
  });
  if (table.total > table.values.length)
    input.warning(
      "budget.tooManySeries",
      `only the first ${table.values.length} series are drawn (${table.total})`,
      String(table.total),
    );
  const categories = table.categories.map(String);
  if (!table.hasValues || categories.length === 0 || table.values.length === 0)
    return noDataScene(ctx);
  // 범례는 시리즈가 둘 이상일 때 (radar 와 같은 자리 규칙).
  const placed = seriesLegend(
    ctx,
    table.names.map((label, s) => ({ label, seriesIndex: table.colors[s] })),
  );
  const full = ctx.frame.outer;
  ctx = placed.ctx;
  const frame = radialFrame(ctx, categories, full);
  if (frame === null) return sceneOf(ctx, { marks: [], legend: placed.legend });
  const { cx, cy, outer, angleOf } = frame;
  const y = radialValueScale(
    radialDomain(table.values.flat()),
    RADIAL_INNER,
    outer,
  );
  const marks: Mark[] = [...frame.marks];
  table.values.forEach((vals, s) => {
    const pts = vals.map((v, k) =>
      polarPoint(cx, cy, y(Number.isFinite(v) ? v : 0), angleOf(k)),
    );
    // reaviz `interpolation` 은 smooth · linear 둘 — Step 은 꺾은선으로 (닫힌 원 둘레에 계단 뜻이 없다).
    const curve = radarCurve(
      pts,
      props.curve !== "linear" && props.curve !== "step",
    );
    marks.push({
      kind: "path",
      d: `${curve.d} Z`,
      bbox: curve.bbox,
      fillSeries: table.colors[s],
      fillGradient: {
        shape: "radial",
        x1: r2(cx),
        y1: r2(cy),
        x2: r2(cx + outer),
        y2: r2(cy),
        stops: [
          { offset: 0, opacity: 0.2 },
          { offset: 0.8, opacity: 0.7 },
        ],
      },
      strokeSeries: table.colors[s],
      strokeWidth: 2,
      colorKey: table.colors[s],
    });
  });
  // 툴팁 = 범주마다 칸 (그 각도 앞뒤 반 칸의 부채꼴).
  const n = categories.length;
  const half = 180 / n;
  const targets: ChartTarget[] = categories.map((c, k) => {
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
      rows: [],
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
  return sceneOf(ctx, { marks, legend: placed.legend, targets });
}

// ── Radial Scatter ──────────────────────────────────────────────────────

export interface RadialScatterPoint {
  row: number;
  category: string;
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
  const categories: string[] = [];
  const categoryIndex = new Map<string, number>();
  const seriesNames: string[] = [];
  const seen = new Set<string>();
  const points: RadialScatterPoint[] = [];
  let excluded = 0;
  rows.forEach((row, i) => {
    const value = readNumber(row, metric);
    if (!Number.isFinite(value)) {
      excluded++;
      return;
    }
    const category = readLabel(row, dimension);
    const series = color ? readLabel(row, color) : "";
    let k = categoryIndex.get(category);
    if (k === undefined) {
      k = categories.length;
      categoryIndex.set(category, k);
      categories.push(category);
    }
    if (!seen.has(series)) {
      seen.add(series);
      seriesNames.push(series);
    }
    points.push({ row: i, category, categoryIndex: k, series, value });
  });
  if (excluded > 0)
    input.warning(
      "values.excluded",
      `${excluded} rows have no value`,
      String(excluded),
    );
  if (points.length === 0) return noDataScene(ctx);
  const palette = Math.max(1, ctx.metrics.seriesCount);
  // 시리즈 순서 · 이름 · 색은 시리즈 표시 표 (`seriesConfig` — marimekko · 시리즈 경로와 같은 규칙).
  const lookup = chartSeriesLookup(
    chartSeriesItems(props, rows, ctx.metrics.seriesCount, {
      diagnostics: input.diagnostics,
    }),
  );
  seriesNames.sort(lookup.compare);
  const rank = new Map(seriesNames.map((name, i) => [name, i]));
  const colorOf = (series: string) =>
    lookup.get(series)?.seriesIndex ?? (rank.get(series) ?? 0) % palette;
  const placed = seriesLegend(
    ctx,
    color
      ? seriesNames.map((name) => ({
          label: lookup.nameOf(name),
          seriesIndex: colorOf(name),
        }))
      : [],
  );
  const full = ctx.frame.outer;
  ctx = placed.ctx;
  const frame = radialFrame(ctx, categories, full);
  if (frame === null) return sceneOf(ctx, { marks: [], legend: placed.legend });
  const { cx, cy, outer, angleOf } = frame;
  const y = radialValueScale(
    radialDomain(points.map((p) => p.value)),
    RADIAL_INNER,
    outer,
  );
  const marks: Mark[] = [...frame.marks];
  const targets: ChartTarget[] = [];
  points.forEach((p, i) => {
    const at = polarPoint(cx, cy, y(p.value), angleOf(p.categoryIndex));
    const id = `pt-${i}`;
    const d = circlePath(at.x, at.y, RADIAL_POINT_RADIUS);
    marks.push({
      kind: "path",
      brighten: [id],
      d,
      bbox: {
        x: r2(at.x - RADIAL_POINT_RADIUS),
        y: r2(at.y - RADIAL_POINT_RADIUS),
        w: RADIAL_POINT_RADIUS * 2,
        h: RADIAL_POINT_RADIUS * 2,
      },
      fillSeries: colorOf(p.series),
      fillOpacity: 1,
      colorKey: colorOf(p.series),
    });
    targets.push({
      id,
      x: at.x,
      y: at.y,
      // 히트 = 그린 점 (반지름 3) — 점이 겹치면 위 (뒤에 그린) 점.
      dotR: RADIAL_POINT_RADIUS,
      z: i,
      rows: [p.row],
      title: p.category,
      entries: [
        {
          label: p.series ? lookup.nameOf(p.series) : "Value",
          text: input.formatValue(p.value),
          series: colorOf(p.series),
        },
      ],
    });
  });
  return sceneOf(ctx, { marks, legend: placed.legend, targets });
}
