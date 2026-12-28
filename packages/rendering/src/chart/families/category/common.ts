/**
 * ADR-306 Phase 3 — category family 공용 조각: 상태 scene · 행 예산 · 값 축 · 범주 라벨 · 범례.
 * family 마다 축 자리를 스스로 정하므로 (breakdown §4.2) 시리즈 경로의 `axes.ts` 를 쓰지 않는다.
 */
import type { FamilyLayerPlan } from "./familyLayers";
import { isChartMarkPattern } from "../../markPatterns";
import { chartPropsWantTargets } from "../../brushKinds";
import { chartEmphasisOn } from "../../hoverKinds";
import { chartFrame, type ChartFrame } from "../../frame";
import { gridLineStroke } from "../../gridLine";
import { approxTextWidth, linearScale, r2 } from "../../scales";
import {
  CHART_INVALID_SETTINGS_TEXT,
  CHART_NO_DATA_TEXT,
  chartEmptyScene,
} from "../../sceneStates";
import type { ChartMarkPattern } from "../../types";
import type {
  AxisScene,
  ChartActivePoint,
  ChartMetrics,
  ChartPaintRole,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartSize,
  ChartSort,
  ChartTarget,
  LegendScene,
  LineMark,
  Mark,
  Rect,
  TextMark,
} from "../../types";
import { placeLegend, withLegendValues } from "../../legend";
import { familyInput, type FamilyInput } from "../fields";
import { chartRowOrigin, type ChartRowOrigin } from "../rowPolicy";
import { thinCentered } from "../shapes";
import { ticksFor } from "../niceScale";
import { barRectPath, chartBarStyle, type BarCorners } from "../../marks/bar";

export interface CategoryContext {
  props: ChartProps;
  rows: readonly ChartRow[];
  /** `rows` 가 행 정책이 합친 것이면 그 출처 (ADR-328 — 레이어는 원본 행에서 읽는다). */
  origin?: ChartRowOrigin;
  frame: ChartFrame;
  metrics: ChartMetrics;
  input: FamilyInput;
}

/**
 * 프레임 + 입력 + 행 상한 (`rowCap` — 넘으면 앞 행만 + `budget.rowsTruncated`). `capRows: false` 는
 * 원본 전체를 모델에 넣는다 — 분포 통계 · 칸 합계는 잘린 표본으로 내지 않고 (breakdown §4.2) 그리는
 * 요소 수만 종류마다 줄인다 (ADR-306 Phase 4 — distribution · matrix family 도 이 공용 조각을 쓴다).
 */
export function categoryContext(
  props: ChartProps,
  rows: readonly ChartRow[],
  size: ChartSize,
  metrics: ChartMetrics,
  capRows = true,
): CategoryContext {
  const input = familyInput(props);
  let capped = rows;
  if (capRows && rows.length > metrics.rowCap) {
    capped = rows.slice(0, metrics.rowCap);
    input.warning(
      "budget.rowsTruncated",
      `showing the first ${metrics.rowCap} rows`,
      String(rows.length),
    );
  }
  const origin = chartRowOrigin(rows);
  return {
    props,
    rows: capped,
    ...(origin ? { origin } : {}),
    frame: chartFrame(size, metrics),
    metrics,
    input,
  };
}

export function invalidScene(ctx: CategoryContext): ChartScene {
  return chartEmptyScene(
    ctx.frame.size,
    ctx.frame.outer,
    CHART_INVALID_SETTINGS_TEXT,
    ctx.input.diagnostics,
  );
}

/**
 * ADR-327 Phase 4 — 범례 항목을 모두 숨겨 그릴 것이 없는 family Chart: 「No data」 와 흐린 범례 (시리즈 경로의
 * `chartHiddenEmptyScene` 과 같은 그림 — 범례가 사라지면 숨김을 풀 길이 없다). 숨긴 항목이 없으면 `noDataScene`.
 */
export function hiddenEmptyScene(
  ctx: CategoryContext,
  items: readonly FamilyLegendItem[],
): ChartScene {
  if (!items.some((item) => item.hidden)) return noDataScene(ctx);
  const placed = seriesLegend(ctx, items);
  return {
    ...chartEmptyScene(
      ctx.frame.size,
      placed.ctx.frame.outer,
      CHART_NO_DATA_TEXT,
      ctx.input.diagnostics,
    ),
    legend: placed.legend,
  };
}

export function noDataScene(ctx: CategoryContext): ChartScene {
  return chartEmptyScene(
    ctx.frame.size,
    ctx.frame.outer,
    CHART_NO_DATA_TEXT,
    ctx.input.diagnostics,
  );
}

/** 그려지는 줄이 모자라 앞 항목만 낼 때의 진단. */
export function truncated(ctx: CategoryContext, shown: number, total: number) {
  if (shown < total)
    ctx.input.warning(
      "budget.rowsTruncated",
      `showing ${shown} of ${total} rows`,
      String(total),
    );
}

export function sceneOf(
  ctx: CategoryContext,
  parts: {
    marks: Mark[];
    axes?: AxisScene[];
    legend?: LegendScene | null;
    targets?: ChartTarget[];
  },
): ChartScene {
  return {
    size: ctx.frame.size,
    plot: ctx.frame.outer,
    marks: parts.marks,
    axes: parts.axes ?? [],
    legend: parts.legend ?? null,
    tooltip: null,
    empty: false,
    // ADR-306 Phase 6 — 범위 선택 · 동기화도 targets 를 읽는다 (툴팁 상자는 host 가 `showTooltip` 으로 가른다).
    //   hover 흐리기 (`Mark.focus` — sankey) 도 가리킨 target 으로 정해 툴팁을 꺼도 남긴다 (Codex 판독 2026-11-30).
    targets:
      chartPropsWantTargets(ctx.props) ||
      parts.marks.some((m) => m.kind !== "line" && m.focus !== undefined)
        ? (parts.targets ?? [])
        : [],
    ...(ctx.input.diagnostics.length > 0
      ? { diagnostics: ctx.input.diagnostics }
      : {}),
  };
}

/** 가리킴 강조를 켠 차트에만 — 이 표식이 남는 대상 (글자 · 연결선은 `brighten` 이 없어 직접 싣는다). */
export const stayFor = (
  props: ChartProps,
  ...ids: string[]
): Pick<TextMark, "stay"> => (chartEmphasisOn(props) ? { stay: ids } : {});

/** 가리킴 강조를 켠 차트에만 — 대상의 축 배지 · 안내선 · 활성점. */
export const hoverFor = (
  props: ChartProps,
  parts: Pick<ChartTarget, "pill" | "guide"> & {
    points: Omit<ChartActivePoint, "si">[];
  },
): Partial<ChartTarget> =>
  chartEmphasisOn(props)
    ? { ...parts, points: parts.points.map((p, si) => ({ ...p, si })) }
    : {};

export const SORTS: readonly ChartSort[] = ["none", "ascending", "descending"];

export function sortOf(props: ChartProps, fallback: ChartSort): ChartSort {
  return SORTS.includes(props.sort as ChartSort)
    ? (props.sort as ChartSort)
    : fallback;
}

/** 값으로 정렬 (none 은 그대로 — 결측은 0 자리). */
export function sortByValue<T extends { value: number }>(
  items: readonly T[],
  sort: ChartSort,
): T[] {
  if (sort === "none") return [...items];
  return [...items].sort((a, b) =>
    sort === "descending"
      ? (b.value || 0) - (a.value || 0)
      : (a.value || 0) - (b.value || 0),
  );
}

export function argMax(values: readonly number[]): number {
  let best = -1;
  let bv = -Infinity;
  values.forEach((v, i) => {
    if (Number.isFinite(v) && v > bv) {
      bv = v;
      best = i;
    }
  });
  return best;
}

export function argMin(values: readonly number[]): number {
  let best = -1;
  let bv = Infinity;
  values.forEach((v, i) => {
    if (Number.isFinite(v) && v < bv) {
      bv = v;
      best = i;
    }
  });
  return best;
}

export function finiteExtent(values: readonly number[]): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return Number.isFinite(lo) ? [lo, hi] : [0, 1];
}

/** 값 축 눈금 글자 열의 폭 (왼쪽 축). */
export function tickColumnWidth(
  ticks: readonly number[],
  format: (v: number) => string,
  fontSize: number,
): number {
  return (
    Math.max(...ticks.map((t) => approxTextWidth(format(t), fontSize)), 8) + 8
  );
}

/**
 * 세로 값 축 — 가로 격자선 + 왼쪽 눈금 글자. `x0` 은 그림 영역 왼쪽, 글자는 그 왼쪽에 끝 정렬.
 */
export function valueAxisY(
  ctx: CategoryContext,
  domain: readonly [number, number],
  ticks: readonly number[],
  y: (v: number) => number,
  x0: number,
  x1: number,
  format: (v: number) => string = ctx.input.formatValue,
): AxisScene {
  const grid: LineMark[] = [];
  const marks: TextMark[] = [];
  const stroke = gridLineStroke(ctx.props.gridLine, ctx.metrics.gridDash);
  for (const t of ticks) {
    if (t < Math.min(domain[0], domain[1]) - 1e-9) continue;
    if (t > Math.max(domain[0], domain[1]) + 1e-9) continue;
    const ty = r2(y(t));
    if (stroke)
      grid.push({
        kind: "line",
        x1: r2(x0),
        y1: ty,
        x2: r2(x1),
        y2: ty,
        role: "grid",
        ...stroke,
      });
    marks.push({
      kind: "text",
      x: r2(x0 - 6),
      y: ty,
      text: format(t),
      anchor: "end",
      baseline: "middle",
      role: "tick",
    });
  }
  return { axis: "y", line: null, grid, ticks: marks };
}

/** 가로 값 축 — 세로 격자선 + 아래 눈금 글자. */
export function valueAxisX(
  ctx: CategoryContext,
  domain: readonly [number, number],
  x: (v: number) => number,
  y0: number,
  y1: number,
  count: number,
): AxisScene {
  const grid: LineMark[] = [];
  // 눈금 글자가 겹치면 솎는다 (격자선은 둔다) — 값 축이 좁으면 (가로 waterfall 의 값 글자 자리 · 좁은 차트) 눈금 수가
  //   그대로라 글자가 포개졌다. 양 끝 눈금을 먼저 두고 (서로 겹치면 처음 하나), 그 사이에서 앞 · 끝 글자와 겹치지 않는
  //   것만 고른다 — 앞에서부터 고르면 가운데 글자가 끝 글자를 밀어냈다 (Codex 판독 2026-12-01).
  const fontSize = ctx.frame.fontSize;
  const all = ticksFor(domain[0], domain[1], count).map((t) => {
    const tx = r2(x(t));
    const text = ctx.input.formatValue(t);
    const half = approxTextWidth(text, fontSize) / 2;
    return { tx, text, lo: tx - half, hi: tx + half };
  });
  const stroke = gridLineStroke(ctx.props.gridLine, ctx.metrics.gridDash);
  for (const { tx } of all)
    if (stroke)
      grid.push({
        kind: "line",
        x1: tx,
        y1: r2(y0),
        x2: tx,
        y2: r2(y1),
        role: "grid",
        ...stroke,
      });
  // 이웃 글자 사이 0.5 자 — 시리즈 막대 축의 솎기 (`axes.ts` `clampedStride`) 와 같은 규칙. 글자 폭은 어림
  //   (`approxTextWidth`) 이라 여유 없이 붙이면 실제 글자 (통화 기호 등) 가 겹쳤다 (Codex 판독 2026-12-01).
  const apart = (a: { hi: number }, b: { lo: number }) =>
    b.lo >= a.hi + fontSize * 0.5 - 0.01;
  const kept: typeof all = [];
  if (all.length > 0) {
    const first = all[0];
    const last = all.length > 1 ? all[all.length - 1] : null;
    const tail = last && apart(first, last) ? last : null;
    kept.push(first);
    for (const t of all.slice(1, -1))
      if (apart(kept[kept.length - 1], t) && (!tail || apart(t, tail)))
        kept.push(t);
    if (tail) kept.push(tail);
  }
  const marks: TextMark[] = kept.map(({ tx, text }) => ({
    kind: "text",
    x: tx,
    y: r2(y1 + ctx.frame.fontSize * 0.5 + 5),
    text,
    anchor: "middle",
    baseline: "middle",
    role: "tick",
  }));
  return { axis: "x", line: null, grid, ticks: marks };
}

/** 아래 범주 라벨 (가운데 정렬 · 겹치면 솎는다). */
export function categoryLabels(
  ctx: CategoryContext,
  labels: readonly string[],
  centers: readonly number[],
  y: number,
): AxisScene {
  const marks: TextMark[] = labels.map((text, i) => ({
    kind: "text",
    x: r2(centers[i]),
    y: r2(y),
    text,
    anchor: "middle",
    baseline: "middle",
    role: "tick",
  }));
  // 남는 라벨이 차트 상자를 넘을 때만 안으로 밀고 다시 솎는다 — 가운데 정렬 글자가 상자를 넘으면 DOM 이 자른다
  //   (ADR-352 G-Visual). 넘는 것이 없으면 솎기 결과 (어느 라벨이 남는가) 는 그대로다.
  const width = ctx.frame.size.width;
  const within = (mark: TextMark): TextMark => {
    const half =
      approxTextWidth(mark.text, ctx.frame.fontSize) / 2 +
      ctx.frame.fontSize / 4;
    if (width < half * 2) return mark;
    const x = r2(Math.min(Math.max(mark.x, half), width - half));
    return x === mark.x ? mark : { ...mark, x };
  };
  const thinned = thinCentered(marks, ctx.frame.fontSize);
  return {
    axis: "x",
    line: null,
    grid: [],
    ticks: thinned.every((mark) => within(mark) === mark)
      ? thinned
      : thinCentered(marks.map(within), ctx.frame.fontSize),
  };
}

/**
 * family 범례 항목 하나. ADR-327 Phase 4 — `id` 는 숨김 값 (`hiddenSeries`) 의 시리즈 identity (`seriesIdentity()` — 시리즈
 * 경로의 `SeriesData.id` 와 같다), `hidden` 은 숨긴 항목 (자리를 지키고 흐리게 — 다시 보이게 할 자리). `id` 가 없으면 토글
 * 대상이 아니다 (skyline 앞줄 값 열 · dumbbell 의 두 값 열).
 */
export interface FamilyLegendItem {
  label: string;
  seriesIndex: number;
  id?: string;
  hidden?: boolean;
  /** ADR-352 Phase 2 — 항목의 합 (`legendValues` 가 읽는다). */
  amount?: number;
  /** ADR-352 Phase 2 — 색이 아니라 항목으로 잇는 범례의 번호 (`LegendItem.focusKey`) · 역할 칠. */
  focusKey?: number;
  fillPaint?: ChartPaintRole;
}

/**
 * 시리즈 범례 — 팔레트 색 견본 + 이름을 범례 자리 (`legendPosition`) 에 놓고, 남은 그림 영역을 frame 으로 단
 * context 를 돌려준다 (시리즈 경로와 같은 배치 — `placeLegend`). 끄면 · 항목이 없으면 그대로.
 */
export function seriesLegend(
  ctx: CategoryContext,
  items: readonly FamilyLegendItem[],
  /** 비율의 분모 (`withLegendValues`). */
  whole?: number,
): { legend: LegendScene | null; ctx: CategoryContext } {
  if (!ctx.props.showLegend || items.length === 0) return { legend: null, ctx };
  const { legend, plot } = placeLegend({
    entries: withLegendValues(
      items.map((item) => ({
        label: item.label,
        colorIndex: item.seriesIndex,
        ...(item.id !== undefined ? { id: item.id } : {}),
        ...(item.hidden ? { hidden: true } : {}),
        ...(item.focusKey !== undefined ? { focusKey: item.focusKey } : {}),
        ...(item.fillPaint ? { fillPaint: item.fillPaint } : {}),
      })),
      items.map((item) => item.amount),
      ctx.props,
      ctx.input.formatValue,
      whole,
    ),
    outer: ctx.frame.outer,
    position: ctx.props.legendPosition,
    fontSize: ctx.frame.fontSize,
    legendFontSize: ctx.frame.legendFontSize,
  });
  return { legend, ctx: withPlot(ctx, plot) };
}

/** 범례를 뗀 뒤의 그림 영역을 frame 으로 단 context — scene 의 `plot` 도 이 영역이다. */
export function withPlot(ctx: CategoryContext, outer: Rect): CategoryContext {
  return outer === ctx.frame.outer
    ? ctx
    : { ...ctx, frame: { ...ctx.frame, outer } };
}

/** 범주 band — 칸 수 · 칸 안 막대 비율 (ztd `scaleBand(paddingInner, paddingOuter)`). */
/** family 막대 (pareto · waterfall) 의 범주 틈 비율 — reaviz `BarSeries` `padding` 0.1 (2026-12-01). */
export const FAMILY_BAR_PADDING = 0.1;

/**
 * family 막대 종류 (pareto · waterfall · histogram · marimekko) 의 공용 Bar 옵션 — reaviz 는 이 종류들도 같은 `Bar` 를
 * 쓴다 (`HistogramBarSeries` · `MarimekkoBarSeries`, 3단계 D3c — 전수 대조 항목 13). 값이 없으면 그전 그림 (모서리 = rule `chart.barRadius` ·
 * 틈 10 % · 최소 길이 0 · 효과 없음 · 배경 막대 없음). 시리즈 막대와 같은 해석 (`chartBarStyle`).
 */
export interface FamilyBarStyle {
  radius: number;
  /** 그리는 모서리 (`ChartBarStyle.corners`). */
  corners: BarCorners;
  /** 범주 틈 비율 (`barPadding` %). */
  padding: number;
  minHeight: number;
  guide: boolean;
  /** 막대 path 에 싣는 효과 (`fillPattern` 빗금 · `glow` 번짐 — family host · Skia 가 path 에서 읽는다). */
  effects: { fillPattern?: ChartMarkPattern; glow?: boolean };
}

export function familyBarStyle(
  props: ChartProps,
  metrics: Pick<ChartMetrics, "barRadius">,
): FamilyBarStyle {
  const style = chartBarStyle(props, metrics);
  return {
    radius: style.radius,
    corners: style.corners,
    padding:
      typeof props.barPadding === "number" && Number.isFinite(props.barPadding)
        ? Math.min(90, Math.max(0, props.barPadding)) / 100
        : FAMILY_BAR_PADDING,
    minHeight: style.minHeight,
    guide: style.guide,
    effects: {
      ...(isChartMarkPattern(props.fillPattern)
        ? { fillPattern: props.fillPattern }
        : {}),
      ...(props.glow === true ? { glow: true } : {}),
    },
  };
}

/** 가리킨 막대의 배경 막대 (`ChartTarget.guideBar`) — 막대 자리의 값 축 전체, 막대와 같은 모서리. */
export function familyGuideBar(
  box: Rect,
  radius: BarCorners,
): NonNullable<ChartTarget["guideBar"]> {
  const bbox = { x: r2(box.x), y: r2(box.y), w: r2(box.w), h: r2(box.h) };
  return { d: barRectPath(bbox.x, bbox.y, bbox.w, bbox.h, radius), bbox };
}

export function bandLayout(
  count: number,
  from: number,
  to: number,
  paddingInner: number,
  paddingOuter: number,
): { at: (i: number) => number; bandwidth: number; step: number } {
  const n = Math.max(1, count);
  const step = (to - from) / Math.max(1, n - paddingInner + paddingOuter * 2);
  const bandwidth = step * (1 - paddingInner);
  const start = from + step * paddingOuter;
  return {
    at: (i) => start + step * i,
    bandwidth,
    step,
  };
}

/** 균등 배치 x (점이 n 개 — 1 개면 가운데). */
export function evenX(
  n: number,
  x0: number,
  x1: number,
): (k: number) => number {
  return (k) => (n > 1 ? x0 + (k / (n - 1)) * (x1 - x0) : (x0 + x1) / 2);
}

export { linearScale };

/** 값 범위에 레이어 값을 합친다 (레이어가 없으면 그대로). */
export function withLayerExtent(
  plan: FamilyLayerPlan | null,
  min: number,
  max: number,
  slotRows?: readonly (readonly number[])[],
): [number, number] {
  const extent = plan?.extent(slotRows);
  return extent
    ? [Math.min(min, extent[0]), Math.max(max, extent[1])]
    : [min, max];
}
