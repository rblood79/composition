/**
 * ADR-306 Phase 4 — 그룹별 분포 종류 3: box · beeswarm · ridgeline (breakdown §2.2 #26 ~ #28).
 * 뜻은 ztd-charts 0.5.0 (`3c4376c`, MIT — `src/charts/{box,beeswarm,ridgeline}.tsx`) 을 따른다: 강조는
 * 중앙값이 가장 큰 그룹 (그룹이 없는 beeswarm 은 가장 큰 점), 통계는 원본 전체 (잘린 표본으로 분위를
 * 내지 않는다 — breakdown §4.2), 그리는 요소만 줄인다. 배치 비율은 ztd 값, 글자 크기만 rule metric.
 */
import { hasHighlight, highlightIndex } from "../../highlight";
import { circlePath } from "../../marks/dots";
import { AREA_FILL_BASE_OPACITY } from "../../marks/gradientStops";
import { chartItemLooks, withItemLook } from "../../marks/itemLook";
import { approxTextWidth, linearScale, r2 } from "../../scales";
import {
  chartSeriesItems,
  chartSeriesLookup,
  type ChartSeriesItem,
} from "../../seriesItems";
import type {
  AxisScene,
  ChartTarget,
  ChartRow,
  Mark,
  PathMark,
  TextMark,
} from "../../types";
import {
  bandLayout,
  categoryLabels,
  finiteExtent,
  invalidScene,
  noDataScene,
  sceneOf,
  seriesLegend,
  truncated,
  valueAxisX,
  type CategoryContext,
  withLayerExtent,
} from "../category/common";
import { chartLayerParts } from "../registry";
import type { FamilyLayerPlan } from "../category/familyLayers";
import {
  fieldKey,
  numberList,
  numberOption,
  readLabel,
  readNumber,
  requireField,
} from "../fields";
import { fitDomain } from "../niceScale";
import { moreByAxis, polygonPathOf, roundRectPath } from "../shapes";
import {
  beeswarm,
  boxStats,
  kde,
  quantileSorted,
  type BoxStats,
} from "../stats";
import {
  colorGroups,
  groupPlane,
  nameColumn,
  nameText,
  rolePaint,
  roundRect,
  toneColor,
  toneFill,
  toneStroke,
  type ColorGroups,
  type Tone,
} from "./plane";

export interface ValueGroup {
  name: string;
  values: number[];
  rows: number[];
  /** Box 레이어의 자리에는 기본 측정값이 없는 행도 들어간다. */
  layerRows?: number[];
}

/** 그룹 (dimension, 없으면 하나) 마다 숫자 값 — 데이터에 처음 나온 순서. */
export function groupValues(
  ctx: CategoryContext,
  groupRequired: boolean,
  hasLayerValue?: (row: ChartRow) => boolean,
): ValueGroup[] | null {
  const { props, rows, input } = ctx;
  const metric = requireField(input, "Value", props.metric);
  const group = groupRequired
    ? requireField(input, "Group", props.dimension)
    : fieldKey(props.dimension);
  if (!input.ok || metric === null) return null;
  const by = new Map<string, ValueGroup>();
  rows.forEach((row, i) => {
    const v = readNumber(row, metric);
    const hasSample = Number.isFinite(v);
    if (!hasSample && !hasLayerValue?.(row)) return;
    const name = group === null ? "" : readLabel(row, group);
    let g = by.get(name);
    if (!g) {
      g = {
        name,
        values: [],
        rows: [],
        ...(hasLayerValue ? { layerRows: [] } : {}),
      };
      by.set(name, g);
    }
    g.layerRows?.push(i);
    if (hasSample) {
      g.values.push(v);
      g.rows.push(i);
    }
  });
  return [...by.values()];
}

const medianOf = (values: readonly number[]) =>
  quantileSorted(Float64Array.from(values).sort(), 0.5);

function argMaxOf(values: readonly number[]): number {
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

// ── box ────────────────────────────────────────────────────────────────────

/** 상자 하나 — 범주 전체, `color` 를 적었으면 그 범주의 묶음 하나. */
export interface BoxPart {
  item?: ChartSeriesItem;
  stats: BoxStats;
  dens: number[];
  /** 가장 넓은 자리의 밀도 — 묶음마다의 분포는 자기 폭을 다 쓰고, 묶음이 없으면 모두 같은 눈금이다. */
  peak: number;
}

export interface BoxModel {
  groups: {
    name: string;
    stats: BoxStats;
    rows: number[];
    layerRows?: number[];
    boxes: BoxPart[];
  }[];
  domain: [number, number];
  /** 밀도 표본 위치 (violin) */
  ys: number[];
  hi: number;
  /** 수염이 백분위면 [낮은, 높은] */
  whiskers: [number, number] | null;
  colors: ColorGroups | null;
}

const VS = 48;

export function boxModel(
  ctx: CategoryContext,
  /** ADR-328 — 레이어 값도 값 축에 담는다 (없으면 지금 그대로). */
  layers: FamilyLayerPlan | null = null,
): BoxModel | null {
  const groups = groupValues(ctx, true, layers?.hasLayerValue);
  if (groups === null) return null;
  const { props } = ctx;
  const colors = colorGroups(ctx);
  const [wa = NaN, wb = NaN] = numberList(props.whiskers);
  const isPct = wa >= 0 && wa <= 100 && wb >= 0 && wb <= 100;
  const whiskers: [number, number] | null = isPct
    ? [Math.min(wa, wb), Math.max(wa, wb)]
    : null;
  const stats = groups.map((g) => boxStats(g.values, whiskers ?? undefined));
  const medians = stats.map((s) => s.median);
  const samples = groups.flatMap((g) => g.values);
  const baseExtent: [number, number] = samples.length
    ? finiteExtent(samples)
    : [Infinity, -Infinity];
  const [mn, mx] = withLayerExtent(
    layers,
    ...baseExtent,
    groups.map((g) => g.layerRows ?? g.rows),
  );
  const domain = fitDomain(mn, mx, 4, {
    zero: props.includeZero === true,
    pad: 0.06,
  });
  const ys = Array.from(
    { length: VS },
    (_, k) => domain[0] + ((domain[1] - domain[0]) * k) / (VS - 1),
  );
  const curved = props.shape === "violin" || props.shape === "both";
  const densOf = (values: readonly number[]) => (curved ? kde(values, ys) : []);
  // 펼치기 (`Math.max(...)`) 는 그룹이 수천이면 인자 상한을 넘는다 — 접어서 구한다.
  const top = (dens: readonly number[], least = 1e-9) =>
    dens.reduce((a, v) => (v > a ? v : a), least);
  const boxesOf = (g: ValueGroup, k: number): BoxPart[] => {
    if (!colors) return [{ stats: stats[k], dens: dens[k], peak }];
    const by = new Map<ChartSeriesItem, number[]>();
    g.rows.forEach((row, i) => {
      const item = colors.of(row);
      const own = by.get(item);
      if (own) own.push(g.values[i]);
      else by.set(item, [g.values[i]]);
    });
    return colors.items.flatMap((item) => {
      const values = by.get(item);
      if (!values) return [];
      const own = densOf(values);
      return [
        {
          item,
          stats: boxStats(values, whiskers ?? undefined),
          dens: own,
          peak: top(own),
        },
      ];
    });
  };
  const dens = colors ? [] : groups.map((g) => densOf(g.values));
  const peak = dens.reduce((m, row) => top(row, m), 1e-9);
  const drawn = groups.map((g, k) => ({
    name: g.name,
    stats: stats[k],
    rows: g.rows,
    ...(g.layerRows ? { layerRows: g.layerRows } : {}),
    boxes: boxesOf(g, k),
  }));
  return {
    groups: drawn,
    domain,
    ys,
    // (묶음 색이 있으면 적은 강조만 — 기본 강조는 역할 칠의 것이다.)
    hi: highlightIndex(
      props.highlight,
      groups.map((g) => g.name),
      medians,
      colors ? -1 : argMaxOf(medians),
    ),
    whiskers,
    colors,
  };
}

/** 묶음을 나란히 놓을 때 범주 사이의 틈 (칸 대비) 과 묶음 칸을 채우는 폭 — 상자는 여유 있게, 분포는 넓게. */
const LANE_GROUP_GAP = 0.12;
const LANE_FILL = { box: 0.6, curve: 0.92 };

export function boxScene(given: CategoryContext) {
  // ADR-328 Phase 4 — 레이어 (선 = 묶음의 평균 · 점 = 행마다). 없으면 지금 그대로.
  const layers =
    chartLayerParts()?.planFamilyLayers?.(
      given,
      "mean",
      given.props.layers?.length ? colorGroups(given)?.legend : undefined,
    ) ?? null;
  const model = boxModel(layers?.ctx ?? given, layers);
  if (model === null) return invalidScene(layers?.ctx ?? given);
  const { colors } = model;
  const placed = seriesLegend(
    layers?.ctx ?? given,
    layers?.legend ? [] : (colors?.legend ?? []),
  );
  const { ctx } = placed;
  const { outer, fontSize } = ctx.frame;
  if (model.groups.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  const shape =
    props.shape === "violin" || props.shape === "both" ? props.shape : "box";
  const horizontal = props.orientation === "horizontal";
  const lanes = model.groups.reduce((m, g) => Math.max(m, g.boxes.length), 1);
  const plane = groupPlane(ctx, {
    domain: model.domain,
    names: model.groups.map((g) => g.name),
    rows: horizontal,
    least: Math.max(horizontal ? fontSize * 1.6 : 0, 8 * lanes),
    named: true,
    legend: placed.legend?.position,
    clearEnd: true,
  });
  if (plane === null) return sceneOf(ctx, { marks: [] });
  const { value: y, at, near, length } = plane;
  const groups = model.groups.slice(0, plane.shown);
  const [inner, edge] =
    lanes > 1 ? [LANE_GROUP_GAP, LANE_GROUP_GAP / 2] : [0.35, 0.15];
  const band = bandLayout(groups.length, plane.from, plane.to, inner, edge);
  const lane = band.bandwidth / lanes;
  const room =
    lanes > 1 ? lane * LANE_FILL[shape === "box" ? "box" : "curve"] : lane;
  const bw = Math.min(room, 64);
  const wmax = Math.min(room / 2, 40);
  // 사분위 상자 · 수염은 box · both 만 — violin 은 분포와 중앙값만 (both 와 같은 그림이었다, 사용자 결정 2026-12-26).
  const boxed = shape !== "violin";
  // violin 안 상자는 분포를 가리지 않는 폭 — 분포 폭의 1/5 까지.
  const half = shape === "box" ? bw / 2 : Math.min(bw * 0.1, wmax * 0.2);
  const marks: Mark[] = [];
  const targets: ChartTarget[] = [];
  const centers: number[] = [];
  const axes: AxisScene[] = [plane.axis];
  const drawBox = (g: BoxPart, cx: number, id: string, hi: boolean) => {
    const st = g.stats;
    const off = model.hi >= 0 && !hi;
    const tone = g.item && colors ? colors.tone(g.item, off) : rolePaint(hi);
    const look = g.item && colors?.look(g.item, off);
    // 가리킨 묶음의 상자 · 수염 · 끝선 · 중앙값 · 바이올린 · 이상값이 밝아진다 (사용자 2026-12-01). 묶음 색이 아닌 표식도
    //   범례의 자기 항목을 안다.
    const own = {
      brighten: [id],
      ...(g.item ? { colorKey: g.item.seriesIndex } : {}),
    };
    const segment = (
      c1: number,
      v1: number,
      c2: number,
      v2: number,
      width: number,
      ink?: Tone,
    ): Mark => {
      const [x1, y1] = at(c1, v1).map(r2) as [number, number];
      const [x2, y2] = at(c2, v2).map(r2) as [number, number];
      // (선 표식은 역할 색만 받는다 — 팔레트 색 선은 path.)
      return ink && "series" in ink
        ? {
            kind: "path",
            ...own,
            d: `M${x1},${y1}L${x2},${y2}`,
            bbox: roundRect({
              x: Math.min(x1, x2),
              y: Math.min(y1, y2),
              w: Math.abs(x2 - x1),
              h: Math.abs(y2 - y1),
            }),
            ...toneStroke(ink),
            strokeWidth: width,
            strokeCap: "butt",
          }
        : { kind: "line", ...own, x1, y1, x2, y2, role: "axis", width, ...ink };
    };
    const [q1, q3, lo, hiY, med] = [
      y(st.q1),
      y(st.q3),
      y(st.lo),
      y(st.hi),
      y(st.median),
    ];
    if (shape !== "box") {
      const sides = model.ys.map((v, j) => ({
        along: cx + (g.dens[j] / g.peak) * wmax,
        across: y(v),
      }));
      marks.push(
        withItemLook<PathMark>(
          {
            kind: "path",
            ...own,
            d: polygonPathOf([
              ...sides.map((p) => at(p.along, p.across)),
              ...[...sides]
                .reverse()
                .map((p) => at(cx - (p.along - cx), p.across)),
            ]),
            bbox: roundRect(plane.box(cx - wmax, near, wmax * 2, length)),
            ...toneFill(tone),
            fillOpacity: g.item ? 1 : hi ? 0.85 : 0.9,
          },
          look,
          toneColor(tone),
          at(cx, lo),
          at(cx, hiY),
        ),
      );
    }
    const whisker = g.item
      ? shape === "box"
        ? tone
        : ({ paint: "on-fill" } as const)
      : hi && shape === "box"
        ? tone
        : undefined;
    if (boxed)
      marks.push(
        segment(cx, hiY, cx, q3, 1.4, whisker),
        segment(cx, q1, cx, lo, 1.4, whisker),
      );
    if (shape === "box") {
      const cap = g.item ? tone : undefined;
      marks.push(
        segment(cx - bw * 0.22, hiY, cx + bw * 0.22, hiY, 1.4, cap),
        segment(cx - bw * 0.22, lo, cx + bw * 0.22, lo, 1.4, cap),
      );
    }
    if (boxed) {
      const rect = plane.box(
        cx - half,
        Math.min(q1, q3),
        half * 2,
        Math.abs(q1 - q3),
      );
      const mark: PathMark = {
        kind: "path",
        ...own,
        d: roundRectPath(rect.x, rect.y, rect.w, rect.h, Math.min(4, half / 2)),
        bbox: roundRect(rect),
        // violin 안 상자는 분포 칠 위 대비색 — 분포와 같은 계열 색이면 안 보인다 (ADR-352 G-Visual).
        ...(shape === "box"
          ? { ...toneFill(tone), ...(g.item ? { fillOpacity: 1 } : {}) }
          : { fillPaint: "on-fill" as const }),
      };
      marks.push(
        shape === "box"
          ? withItemLook(mark, look, toneColor(tone), at(cx, q1), at(cx, q3))
          : mark,
      );
    }
    // 중앙값 선 — 상자 · 분포 칠 위의 선은 대비색 (축 색은 중립 상자에 묻혔다, ADR-352 G-Visual), 대비색 상자 위에서는
    //   분포의 색.
    marks.push(
      segment(
        cx - half,
        med,
        cx + half,
        med,
        2.2,
        shape === "both" ? tone : { paint: "on-fill" },
      ),
    );
    if (props.outliers !== false)
      for (const v of st.outliers) {
        const [ox, oy] = at(cx, y(v));
        marks.push({
          kind: "path",
          ...own,
          d: circlePath(ox, oy, 2.6),
          bbox: { x: r2(ox - 2.6), y: r2(oy - 2.6), w: 5.2, h: 5.2 },
          ...toneStroke(tone),
          strokeWidth: 1.3,
        });
      }
  };
  groups.forEach((g, k) => {
    const st = g.stats;
    const hi = k === model.hi;
    const cx = band.at(k) + band.bandwidth / 2;
    const id = `group-${k}`;
    centers.push(r2(cx));
    // (빈 묶음이 있는 범주는 있는 묶음만 가운데로 모은다.)
    if (st.n > 0)
      g.boxes.forEach((part, i) =>
        drawBox(part, cx + (i - (g.boxes.length - 1) / 2) * lane, id, hi),
      );
    const [tx, ty] = at(
      cx,
      st.n > 0
        ? y(g.boxes.reduce((m, b) => Math.max(m, b.stats.hi), -Infinity))
        : plane.floor,
    );
    const wLabel = (p: number | undefined, fallback: string) =>
      p === undefined ? fallback : `P${p}`;
    targets.push({
      id,
      x: r2(tx),
      y: r2(ty),
      rect: roundRect(plane.box(cx - band.step / 2, near, band.step, length)),
      rows: g.rows,
      title: g.name,
      entries:
        st.n === 0
          ? []
          : colors
            ? g.boxes.map(({ item, stats }) => ({
                label: `${colors.nameOf(item!)} median`,
                text: fx(stats.median),
                series: item!.seriesIndex,
              }))
            : [
                { label: wLabel(model.whiskers?.[1], "Max"), text: fx(st.hi) },
                { label: "Q3", text: fx(st.q3) },
                {
                  label: "Median",
                  text: fx(st.median),
                  ...rolePaint(hi),
                },
                { label: "Q1", text: fx(st.q1) },
                { label: wLabel(model.whiskers?.[0], "Min"), text: fx(st.lo) },
                {
                  label: "Samples",
                  text: `${st.n}${st.outliers.length ? ` · ${st.outliers.length} outliers` : ""}`,
                },
              ],
    });
  });
  const names: TextMark[] = [];
  if (horizontal)
    names.push(
      ...groups.map((g, k) =>
        nameText(
          g.name,
          outer.x + plane.labelW,
          centers[k]!,
          plane.nameW,
          fontSize,
        ),
      ),
      ...moreByAxis(
        model.groups.length - groups.length,
        plane.axis.ticks,
        [outer.x, outer.x + plane.labelW],
        fontSize,
      ),
    );
  else
    axes.push(
      categoryLabels(
        ctx,
        groups.map((g) => g.name),
        centers,
        plane.floor + fontSize * 0.5 + 5,
      ),
    );
  const over = layers?.draw({
    orientation: horizontal ? "horizontal" : "vertical",
    slots: groups.map((g, k) => ({
      rows: g.layerRows ?? g.rows,
      center: centers[k]!,
    })),
    value: y,
    targets,
  });
  return sceneOf(ctx, {
    marks: [...marks, ...(over?.marks ?? []), ...names],
    axes,
    targets: over ? over.targets.filter((t) => t.entries?.length) : targets,
    legend: layers?.legend ?? placed.legend,
  });
}

// ── beeswarm ───────────────────────────────────────────────────────────────

/** 그리는 점 상한 (ztd 는 2,000 을 넘으면 canvas 로 — 여기서는 앞 점만 그리고 중앙값은 전체). */
export const BEESWARM_MAX_DOTS = 2000;
/** 자리에서 정하는 점 반지름의 상한 (px). */
const DOT_MOST = 5.5;

export interface BeeswarmModel {
  grouped: boolean;
  groups: ValueGroup[];
  medians: number[];
  domain: [number, number];
  /** 그룹이 있으면 강조 그룹, 없으면 강조 점의 원본 행 */
  hi: number;
  labels: Map<number, string>;
  colors: ColorGroups | null;
}

export function beeswarmModel(ctx: CategoryContext): BeeswarmModel | null {
  const groups = groupValues(ctx, false);
  if (groups === null) return null;
  const { props, rows } = ctx;
  const colors = colorGroups(ctx);
  const grouped = fieldKey(props.dimension) !== null;
  const labelKey = fieldKey(props.labelField);
  const labels = new Map<number, string>();
  if (labelKey !== null)
    for (const g of groups)
      for (const i of g.rows) labels.set(i, readLabel(rows[i], labelKey));
  const medians = groups.map((g) => medianOf(g.values));
  const all = groups.flatMap((g) => g.values);
  const [mn, mx] = finiteExtent(all);
  // ADR-306 Phase 6 — `highlight`: 그룹이면 그룹 이름 · 중앙값, 아니면 점 이름 (`labelField`) · 값 (ztd 기본 max).
  //   묶음 색 (`color`) 이 있으면 적은 강조만 — 기본 강조는 역할 칠의 것이다.
  let hi = -1;
  if (grouped)
    hi = highlightIndex(
      props.highlight,
      groups.map((g) => g.name),
      medians,
      colors ? -1 : argMaxOf(medians),
    );
  else if (groups[0]) {
    const g0 = groups[0];
    const k = highlightIndex(
      props.highlight,
      g0.rows.map((i) => labels.get(i) ?? ""),
      g0.values,
      colors ? -1 : argMaxOf(g0.values),
    );
    hi = k >= 0 ? (g0.rows[k] ?? -1) : -1;
  }
  return {
    grouped,
    groups,
    medians,
    domain: fitDomain(mn, mx, 4, { zero: false, pad: 0.04 }),
    hi,
    labels,
    colors,
  };
}

export function beeswarmScene(given: CategoryContext) {
  const model = beeswarmModel(given);
  if (model === null) return invalidScene(given);
  const { grouped, colors } = model;
  const { legend, ctx } = seriesLegend(given, colors?.legend ?? []);
  const { outer, fontSize } = ctx.frame;
  if (model.groups.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  const columns = props.itemLayout === "columns";
  const showMedian = grouped && props.showMedian !== false;
  // 중앙값 글자의 줄 — 줄마다 위에, 세로로 늘어놓으면 그림 위에 한 줄 (좁은 칸의 점과 겹치지 않게).
  const strip = showMedian ? fontSize * 1.3 : 0;
  // (맨 위 점이 글자에 닿지 않게 점의 반지름만큼 더 비운다.)
  const head =
    strip && strip + numberOption(props.dotRadius, DOT_MOST, 0.5, 20);
  const plane = groupPlane(ctx, {
    domain: model.domain,
    names: model.groups.map((g) => g.name),
    rows: !columns,
    least: fontSize * 1.6,
    named: grouped,
    head,
    legend: legend?.position,
  });
  if (plane === null) return sceneOf(ctx, { marks: [] });
  const { value: x, at, labelW } = plane;
  const groups = model.groups.slice(0, plane.shown);
  const total = groups.reduce((s, g) => s + g.values.length, 0);
  const most = props.everyTarget ? total : BEESWARM_MAX_DOTS;
  if (total > most)
    input.warning(
      "budget.rowsTruncated",
      `showing ${most} of ${total} dots`,
      String(total),
    );
  const top = plane.from;
  const gap = columns ? 0 : strip;
  const band = (plane.to - top) / Math.max(1, groups.length);
  const perGroup = Math.min(total, most) / Math.max(1, groups.length);
  const r = numberOption(
    props.dotRadius,
    Math.max(
      1.4,
      Math.min(
        DOT_MOST,
        Math.sqrt(
          ((columns ? plane.length : outer.w - labelW) * band * 0.5) /
            Math.max(1, perGroup),
        ) / 2.4,
      ),
    ),
    0.5,
    20,
  );
  // 중앙값 글자는 모든 묶음에 자리가 있을 때만.
  const medianText = (gi: number) => `Median ${fx(model.medians[gi])}`;
  const noted = columns
    ? groups.every((_, gi) => approxTextWidth(medianText(gi), fontSize) <= band)
    : band >= fontSize * 3;
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  const axes: AxisScene[] = [plane.axis];
  let budget = most;
  groups.forEach((g, gi) => {
    const take = Math.max(0, Math.min(g.values.length, budget));
    budget -= take;
    const xs = g.values.slice(0, take).map((v) => x(v));
    const ys = beeswarm(xs, r, {
      maxSpread: Math.max(r, (band - gap) / 2 - r - 1),
    });
    const mid = top + band * gi + gap + (band - gap) / 2;
    const hiGroup = grouped && gi === model.hi;
    xs.forEach((value, j) => {
      const row = g.rows[j];
      const hi = grouped ? hiGroup : row === model.hi;
      const off = model.hi >= 0 && !hi;
      const item = colors?.of(row);
      const tone = item ? colors!.tone(item, off) : rolePaint(hi);
      const [cx, cy] = at(mid + ys[j], value);
      const [low, high] = [at(mid, value - r), at(mid, value + r)];
      marks.push(
        withItemLook<PathMark>(
          {
            kind: "path",
            brighten: [`dot-${row}`],
            d: circlePath(cx, cy, r),
            bbox: {
              x: r2(cx - r),
              y: r2(cy - r),
              w: r2(r * 2),
              h: r2(r * 2),
            },
            ...toneFill(tone),
            ...(item ? { colorKey: item.seriesIndex } : {}),
            fillOpacity: item ? 1 : hi ? 0.95 : 0.72,
          },
          item && colors!.look(item, off),
          toneColor(tone),
          low,
          high,
        ),
      );
      targets.push({
        id: `dot-${row}`,
        // 기준점 = 점 가운데 — 가장 가까운 기준점 판정이 그린 점과 같다 (겹치지 않는 같은 크기 점이면 점 안의 자리는
        //   그 점의 가운데가 가장 가깝다). 점 위끝이면 점 아래쪽 가리킴이 아래 이웃 점에게 갔다 (사용자 2026-12-01).
        x: r2(cx),
        y: r2(cy),
        r: r2(r + 4),
        // 그린 반지름 — 촘촘한 묶음에서 겹친 점 안을 가리키면 위에 그린 점이 맞는다.
        dotR: r2(r),
        rows: [row],
        title:
          model.labels.get(row) || `${g.name ? `${g.name} ` : ""}#${row + 1}`,
        entries: [
          ...(g.name ? [{ label: "Group", text: g.name }] : []),
          {
            label: item ? colors!.nameOf(item) : "Value",
            text: fx(g.values[j]),
            ...(item ? { series: item.seriesIndex } : rolePaint(hi)),
          },
        ],
      });
    });
    if (grouped && !columns) {
      if (gi > 0)
        marks.push({
          kind: "line",
          x1: r2(outer.x + labelW),
          y1: r2(top + band * gi),
          x2: r2(outer.x + outer.w),
          y2: r2(top + band * gi),
          role: "grid",
          dash: [2, 3],
        });
      texts.push(
        nameText(
          g.name,
          outer.x + labelW,
          top + band * gi + band / 2,
          plane.nameW,
          fontSize,
        ),
      );
    }
    if (showMedian) {
      const mx = x(model.medians[gi]);
      const y0 = top + band * gi + 2;
      const [x1, y1] = at(y0 + gap, mx);
      const [x2, y2] = at(y0 + band - 6, mx);
      marks.push({
        kind: "line",
        x1: r2(x1),
        y1: r2(y1),
        x2: r2(x2),
        y2: r2(y2),
        role: "axis",
        width: 1.6,
        dash: [3, 2],
      });
      if (noted)
        texts.push({
          kind: "text",
          x: r2(columns ? mid : mx),
          y: r2(columns ? plane.near - head + strip / 2 : y0 + strip / 2),
          text: medianText(gi),
          anchor: "middle",
          baseline: "middle",
          role: "value",
        });
    }
  });
  if (!columns)
    texts.push(
      ...moreByAxis(
        model.groups.length - groups.length,
        plane.axis.ticks,
        [outer.x, outer.x + labelW],
        fontSize,
      ),
    );
  else if (grouped)
    axes.push(
      categoryLabels(
        ctx,
        groups.map((g) => g.name),
        groups.map((_, gi) => top + band * (gi + 0.5)),
        plane.floor + fontSize * 0.5 + 5,
      ),
    );
  return sceneOf(ctx, { marks: [...marks, ...texts], axes, targets, legend });
}

// ── ridgeline ──────────────────────────────────────────────────────────────

export interface RidgelineModel {
  ridges: {
    name: string;
    dens: number[];
    median: number;
    n: number;
    rows: number[];
  }[];
  domain: [number, number];
  xs: number[];
  peak: number;
  hi: number;
}

const RIDGE_SAMPLES = 72;

export function ridgelineModel(ctx: CategoryContext): RidgelineModel | null {
  const groups = groupValues(ctx, true);
  if (groups === null) return null;
  const { props } = ctx;
  const [mn, mx] = finiteExtent(groups.flatMap((g) => g.values));
  const domain = fitDomain(mn, mx, 4, { zero: false, pad: 0.06 });
  const xs = Array.from(
    { length: RIDGE_SAMPLES },
    (_, k) => domain[0] + ((domain[1] - domain[0]) * k) / (RIDGE_SAMPLES - 1),
  );
  const bandwidth =
    typeof props.bandwidth === "number" &&
    Number.isFinite(props.bandwidth) &&
    props.bandwidth > 0
      ? props.bandwidth
      : undefined;
  let ridges = groups.map((g) => ({
    name: g.name,
    dens: kde(g.values, xs, bandwidth),
    median: medianOf(g.values),
    n: g.values.length,
    rows: g.rows,
  }));
  // ztd `sort: "median"` = 중앙값 오름차순 (위 → 아래). descending 은 그 반대.
  if (props.sort === "ascending")
    ridges = [...ridges].sort((a, b) => a.median - b.median);
  else if (props.sort === "descending")
    ridges = [...ridges].sort((a, b) => b.median - a.median);
  const medians = ridges.map((r) => r.median);
  return {
    ridges,
    domain,
    xs,
    peak: ridges.reduce(
      (m, r) => r.dens.reduce((a, v) => (v > a ? v : a), m),
      1e-9,
    ),
    hi: highlightIndex(
      props.highlight,
      ridges.map((r) => r.name),
      medians,
      argMaxOf(medians),
    ),
  };
}

export function ridgelineScene(ctx: CategoryContext) {
  const model = ridgelineModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (model.ridges.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  const top = outer.y + 8;
  const bottom = outer.y + outer.h - (fontSize + 10);
  if (bottom - top < 8) return sceneOf(ctx, { marks: [] });
  const overlap = numberOption(props.overlap, 1.5, 0.5, 4);
  const fitRidges = Math.max(
    1,
    Math.floor((bottom - top) / (fontSize * 0.9) - overlap + 1),
  );
  const ridges = model.ridges.slice(0, fitRidges);
  truncated(ctx, ridges.length, model.ridges.length);
  const nG = ridges.length;
  const labelW = nameColumn(
    ridges.map((r) => r.name),
    outer.w,
    fontSize,
  );
  const step = (bottom - top) / (nG - 1 + overlap);
  const amp = step * overlap;
  const x0 = outer.x + labelW + 8;
  const x1 = outer.x + outer.w - 8;
  const x = linearScale(model.domain, [x0, x1]);
  const baseY = (k: number) => top + amp + step * k;
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  const axes: AxisScene[] = [
    valueAxisX(
      ctx,
      model.domain,
      x,
      top,
      bottom,
      Math.max(2, Math.round(outer.w / 110)),
    ),
  ];
  // 행의 색 · 무늬 (`seriesConfig`) 와 행마다 팔레트 차례 (`colorBy: category` — 데이터에 나온 순서라 정렬해도 그대로).
  const lookup = chartSeriesLookup(
    chartSeriesItems(props, ctx.rows, ctx.metrics.seriesCount, {
      diagnostics: input.diagnostics,
    }),
  );
  const looks = chartItemLooks(props, ctx.metrics.seriesCount);
  const picked = hasHighlight(props.highlight);
  ridges.forEach((r, k) => {
    const item = lookup.get(r.name)!;
    const own = props.colorBy === "category" || item.colored;
    // 적은 강조는 행의 색보다 앞선다. 적지 않은 기본 강조는 색이 없는 행에만.
    const hi = model.ridges.indexOf(r) === model.hi && (picked || !own);
    const tone = own && !hi ? { series: item.seriesIndex } : rolePaint(hi);
    const tinted = "series" in tone;
    const b = baseY(k);
    const pts = r.dens.map(
      (d, j) =>
        [r2(x(model.xs[j])), r2(b - (d / model.peak) * amp)] as [
          number,
          number,
        ],
    );
    const bbox = { x: r2(x0), y: r2(b - amp), w: r2(x1 - x0), h: r2(amp) };
    // 가리킨 줄의 면 · 윤곽 · 중앙값 눈금이 밝아진다 (사용자 2026-12-01).
    const brighten = [`ridge-${k}`];
    const areaD = polygonPathOf([
      [r2(x(model.xs[0])), r2(b)],
      ...pts,
      [r2(x(model.xs[RIDGE_SAMPLES - 1])), r2(b)],
    ]);
    marks.push(
      withItemLook<PathMark>(
        {
          kind: "path",
          brighten,
          d: areaD,
          bbox,
          ...toneFill(tone),
          // (행마다 색이 다르면 옅은 면 + 진한 윤곽 — 겹친 뒤 행이 비친다.)
          fillOpacity: tinted ? AREA_FILL_BASE_OPACITY : hi ? 0.88 : 0.92,
        },
        hi && picked ? undefined : looks.get(item.id),
        toneColor(tone),
        [bbox.x, bbox.y],
        [r2(x1), bbox.y],
      ),
      {
        kind: "path",
        brighten,
        d: pts.map(([px, py], j) => `${j ? "L" : "M"}${px},${py}`).join(""),
        bbox,
        strokeWidth: hi || tinted ? 1.8 : 1.2,
        ...(hi || tinted ? toneStroke(tone) : { role: "axis" as const }),
      },
      {
        kind: "line",
        x1: r2(x0),
        y1: r2(b),
        x2: r2(x1),
        y2: r2(b),
        role: "grid",
      },
      {
        kind: "line",
        brighten,
        x1: r2(x(r.median)),
        y1: r2(b - 5),
        x2: r2(x(r.median)),
        y2: r2(b),
        role: "axis",
        width: 1.6,
        ...(hi ? { paint: "neutral" as const } : {}),
      },
    );
    // 이름표는 줄 간격이 글자보다 넓을 때만 (좁으면 이웃 이름과 겹친다).
    if (step >= fontSize * 1.1)
      texts.push(
        nameText(r.name, outer.x + labelW, b - 6, labelW - 4, fontSize),
      );
    // 히트 = 줄 띠 + 그린 면 (사용자 2026-12-01) — 봉우리는 윗 줄 띠까지 솟는다 (amp > step). 뒤 줄이 위에 그려지고
    //   히트도 뒤 대상이 이기므로 솟은 봉우리를 가리키면 그 봉우리의 줄이 맞는다. 두 모양 모두 시계 방향이라 nonzero
    //   로 합쳐진다.
    const band = {
      x: r2(outer.x),
      y: r2(b - step),
      w: r2(outer.w),
      h: r2(step),
    };
    targets.push({
      id: `ridge-${k}`,
      x: r2(x(r.median)),
      y: r2(b - amp * 0.6),
      rect: band,
      path: `M${band.x},${band.y}H${r2(band.x + band.w)}V${r2(band.y + band.h)}H${band.x}Z${areaD}`,
      rows: r.rows,
      title: r.name,
      entries: [
        {
          label: "Median",
          text: fx(r.median),
          ...tone,
        },
        { label: "Samples", text: String(r.n) },
      ],
    });
  });
  texts.push(
    ...moreByAxis(
      model.ridges.length - ridges.length,
      axes[0].ticks,
      [outer.x, outer.x + labelW],
      fontSize,
    ),
  );
  return sceneOf(ctx, { marks: [...marks, ...texts], axes, targets });
}
