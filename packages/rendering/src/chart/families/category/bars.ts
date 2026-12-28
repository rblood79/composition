/**
 * ADR-306 Phase 3 — category family 의 막대 · 칸 종류 6: lollipop · segmented · waffle · funnel ·
 * pareto · waterfall. 뜻 (정렬 · 강조 · 비율 · 누적) 은 ztd-charts 0.5.0 (`3c4376c`, MIT —
 * `src/charts/{lollipop,segmented,waffle,funnel,pareto,waterfall}.tsx`) 을 따르고, 배치 비율도 그
 * 값을 쓰되 글자 크기만 rule metric 에 맞춘다. 모델 함수 (`*Model`) 는 크기 독립이고 테스트가 직접 잰다.
 *
 * 색: 한 계열 종류 (lollipop · funnel · pareto · waterfall 의 총계) 는 모두 첫 계열 색 — `highlight` 를 정하면 고른 것만
 * 남고 나머지는 neutral (참조 전수 맞춤 2026-12-28). 증감은 positive / negative, 항목마다 색이 필요한 종류 (segmented ·
 * waffle) 는 시리즈 팔레트 (`seriesIndex`).
 */
import { CHART_GRID_STRIPE_OPACITY } from "../../axes";
import { chartFunnelOrientation } from "../../chartKinds";
import { chartEmphasisOn } from "../../hoverKinds";
import { gridLineStroke } from "../../gridLine";
import { applyBarMinLength, chartBarOptions } from "../../marks/bar";
import { circlePath, circleShape } from "../../marks/dots";
import {
  chartItemLooks,
  withItemLook,
  type ChartItemLook,
} from "../../marks/itemLook";
import { monotoneTangents } from "../../curves";
import {
  firstHighlight,
  hasHighlight,
  highlightColor,
  highlightIndex,
  highlightSet,
  isRecordingHighlight,
  recordHighlightCandidates,
} from "../../highlight";
import { LEGEND_CHART_GAP, legendPositionOf } from "../../legend";
import { seriesIdentity } from "../../presentation";
import { markSelectTargets } from "../../selectionPaint";
import { approxTextWidth, linearScale, r2 } from "../../scales";
import type {
  AxisScene,
  ChartProps,
  ChartRateBase,
  ChartTarget,
  LineMark,
  Mark,
  PathMark,
  Rect,
  TextMark,
} from "../../types";
import { fieldKey, readLabel, readNumber, requireField } from "../fields";
import type { FamilyLayerPlan } from "./familyLayers";
import { fitDomain, niceDomain, ticksFor } from "../niceScale";
import {
  allocateCells,
  fitText,
  moreByAxis,
  moreText,
  roomScale,
  roundRectPath,
  wrapWords,
} from "../shapes";
import {
  argMin,
  bandLayout,
  familyBarStyle,
  familyGuideBar,
  categoryLabels,
  finiteExtent,
  hoverFor,
  stayFor,
  invalidScene,
  noDataScene,
  sceneOf,
  seriesLegend,
  sortByValue,
  sortOf,
  tickColumnWidth,
  truncated,
  valueAxisX,
  valueAxisY,
  type CategoryContext,
  withLayerExtent,
  type FamilyLegendItem,
} from "./common";
import { chartLayerParts } from "../registry";
import { chartSeriesLookup, chartSeriesItems } from "../../seriesItems";

/** segmented 목록 줄의 색 견본 한 변 (범례 띠와 별개 — 목록은 이름 · 비율 · 값이 한 줄이다). */
const LIST_SWATCH = 10;

export const pct = (v: number) =>
  Number.isFinite(v) ? `${Math.round(v * 10) / 10}%` : "-";

export interface LabeledValue {
  /** 원본 행 */
  row: number;
  label: string;
  value: number;
}

/** dimension + metric 두 필수 역할을 읽는다 (null = 설정 오류). */
function labelValues(
  ctx: CategoryContext,
  clampNegative: boolean,
): LabeledValue[] | null {
  const { props, rows, input } = ctx;
  const dimension = requireField(input, "Category", props.dimension);
  const metric = requireField(input, "Value", props.metric);
  if (!input.ok || dimension === null || metric === null) return null;
  return rows.map((row, i) => {
    const raw = readNumber(row, metric);
    return {
      row: i,
      label: readLabel(row, dimension),
      value: clampNegative ? Math.max(0, Number.isFinite(raw) ? raw : 0) : raw,
    };
  });
}

// ── lollipop ───────────────────────────────────────────────────────────────

export interface LollipopModel {
  items: LabeledValue[];
  domain: [number, number];
  /** `highlight` 로 고른 항목 (items 안의 인덱스) — 정하지 않았으면 null (모두 계열 색). */
  picked: ReadonlySet<number> | null;
}

/** 막대선 · 점 (참조 lollipop 실측 — 선 2 · 0.45, 보이는 점 4, 둘레 2 는 바탕색 테두리라 선이 그 앞에서 끝난다). */
const STEM = { width: 2, opacity: 0.45, dot: 4, ring: 2, clear: 6 };

/** 레이어를 얹은 한 계열 base 의 범례 항목 — 레이어가 그 뒤의 색을 받는다. */
const baseLegend = ({ props }: CategoryContext): FamilyLegendItem[] =>
  props.layers?.length
    ? [{ label: fieldKey(props.metric) ?? "Value", seriesIndex: 0 }]
    : [];

export function lollipopModel(
  ctx: CategoryContext,
  /** ADR-328 — 레이어 값도 값 축에 담는다 (없으면 지금 그대로). */
  layers: FamilyLayerPlan | null = null,
): LollipopModel | null {
  const values = labelValues(ctx, false);
  if (values === null) return null;
  const items = sortByValue(values, sortOf(ctx.props, "descending"));
  const nums = items.map((r) => r.value);
  const hi = highlightIndex(
    ctx.props.highlight,
    items.map((r) => r.label),
    nums,
    -1,
  );
  const [mn, mx] = withLayerExtent(
    layers,
    ...finiteExtent(nums),
    items.map((r) => [r.row]),
  );
  return {
    items,
    domain: fitDomain(mn, mx, 4),
    picked: hasHighlight(ctx.props.highlight) ? new Set([hi]) : null,
  };
}

export function lollipopScene(given: CategoryContext) {
  // ADR-328 Phase 4 — 레이어 (선 · 점): 범례를 뗀 frame 에 그리고 값 축에 레이어 값을 합친다. 없으면 지금 그대로.
  const layers =
    chartLayerParts()?.planFamilyLayers?.(given, "sum", baseLegend(given)) ??
    null;
  const ctx = layers?.ctx ?? given;
  const model = lollipopModel(ctx, layers);
  if (model === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (model.items.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { input, props } = ctx;
  const vertical = props.orientation === "vertical";
  const fx = input.formatValue;
  const showValues = props.showValueLabels === true;
  const minStep = Math.max(12, fontSize * 1.3);
  const marks: Mark[] = [];
  const labels: TextMark[] = [];
  const targets: ChartTarget[] = [];
  const axes: AxisScene[] = [];
  /** 항목 하나의 막대선 + 점 — `along` 은 범주 축, `base` → `end` 는 값 축. */
  const draw = (r: LabeledValue, along: number, base: number, end: number) => {
    const brighten = [`row-${r.row}`];
    const color = highlightColor(model.picked, model.items.indexOf(r), 0);
    const tip = end - Math.sign(end - base) * STEM.clear;
    const from = r2(Math.min(base, tip));
    const long = r2(Math.abs(tip - base));
    const side = r2(along - STEM.width / 2);
    if (Math.abs(end - base) > STEM.clear)
      marks.push({
        kind: "rect",
        brighten,
        ...(vertical
          ? { x: side, y: from, w: STEM.width, h: long }
          : { x: from, y: side, w: long, h: STEM.width }),
        seriesIndex: color,
        fillOpacity: STEM.opacity,
        radius: STEM.width / 2,
      });
    const [x, y] = vertical ? [along, end] : [end, along];
    marks.push({
      kind: "path",
      brighten,
      ...circleShape(x, y, STEM.dot + STEM.ring / 2, STEM.ring / 2),
      fillSeries: color,
      fillOpacity: 1,
      strokePaint: "surface",
      strokeWidth: STEM.ring,
      colorKey: color,
    });
    return color;
  };

  if (!vertical) {
    const bottom = fontSize + 8;
    const fit = Math.max(0, Math.floor((outer.h - 4 - bottom) / minStep));
    const items = model.items.slice(0, fit);
    truncated(ctx, items.length, model.items.length);
    if (items.length === 0) return sceneOf(ctx, { marks: [] });
    const labelW = Math.min(
      outer.w * 0.32,
      Math.max(...items.map((r) => approxTextWidth(r.label, fontSize)), 24) +
        10,
    );
    const valPad = showValues
      ? Math.max(
          ...items.map((r) => approxTextWidth(fx(r.value), fontSize)),
          10,
        ) + 16
      : 8;
    const negPad =
      showValues && model.domain[0] < 0
        ? Math.max(
            ...items.map((r) =>
              r.value < 0 ? approxTextWidth(fx(r.value), fontSize) : 0,
            ),
          ) + 16
        : 0;
    const left = outer.x + labelW + 6;
    const right = outer.x + outer.w;
    const x = linearScale(model.domain, [left + negPad, right - valPad]);
    const base = x(Math.max(model.domain[0], 0));
    const band = bandLayout(
      items.length,
      outer.y + 4,
      outer.y + outer.h - bottom,
      0.4,
      0.1,
    );
    axes.push(
      valueAxisX(
        ctx,
        model.domain,
        x,
        outer.y + 4,
        outer.y + outer.h - bottom,
        Math.max(2, Math.round(outer.w / 120)),
      ),
    );
    items.forEach((r, k) => {
      const pos = r2(band.at(k) + band.bandwidth / 2);
      const end = r2(x(Number.isFinite(r.value) ? r.value : 0));
      const color = draw(r, pos, base, end);
      labels.push({
        kind: "text",
        x: r2(outer.x + labelW),
        y: pos,
        text: fitText(r.label, labelW - 4, fontSize),
        anchor: "end",
        baseline: "middle",
        role: "tick",
      });
      if (showValues) {
        const neg = r.value < 0;
        labels.push({
          kind: "text",
          x: r2(neg ? end - 12 : end + 12),
          y: pos,
          text: fx(r.value),
          anchor: neg ? "end" : "start",
          baseline: "middle",
          role: "tick",
          weight: 500,
          ...stayFor(props, `row-${r.row}`),
        });
      }
      targets.push({
        id: `row-${r.row}`,
        x: end,
        y: r2(pos - STEM.dot),
        rect: {
          x: outer.x,
          y: r2(pos - band.step / 2),
          w: outer.w,
          h: r2(band.step),
        },
        rows: [r.row],
        title: r.label,
        entries: [{ label: "Value", text: fx(r.value), series: color }],
      });
    });
    const over = layers?.draw({
      orientation: "horizontal",
      slots: items.map((r, k) => ({
        rows: [r.row],
        center: band.at(k) + band.bandwidth / 2,
      })),
      value: x,
      targets,
    });
    labels.push(
      ...moreByAxis(
        model.items.length - items.length,
        axes[0].ticks,
        [outer.x, outer.x + labelW],
        fontSize,
      ),
    );
    return sceneOf(ctx, {
      marks: [...marks, ...(over?.marks ?? []), ...labels],
      axes,
      targets: over?.targets ?? targets,
      legend: layers?.legend,
    });
  }

  // 세로 — 범주 아래, 값 축 왼쪽.
  const ticks = ticksFor(model.domain[0], model.domain[1], 4);
  const left = outer.x + tickColumnWidth(ticks, fx, fontSize);
  const top = outer.y + fontSize * 1.4;
  const bottom = outer.y + outer.h - (fontSize + 10);
  const fit = Math.max(0, Math.floor((outer.x + outer.w - left) / minStep));
  const items = model.items.slice(0, fit);
  truncated(ctx, items.length, model.items.length);
  if (items.length === 0) return sceneOf(ctx, { marks: [] });
  const negPad = model.domain[0] < 0 ? 16 : 0;
  const y = linearScale(model.domain, [bottom - negPad, top]);
  const base = y(Math.max(model.domain[0], 0));
  const band = bandLayout(
    items.length,
    left + 4,
    outer.x + outer.w - 4,
    0.4,
    0.1,
  );
  axes.push(valueAxisY(ctx, model.domain, ticks, y, left, outer.x + outer.w));
  const centers: number[] = [];
  const nameY = r2(bottom + fontSize * 0.5 + 6);
  items.forEach((r, k) => {
    const pos = r2(band.at(k) + band.bandwidth / 2);
    centers.push(pos);
    const end = r2(y(Number.isFinite(r.value) ? r.value : 0));
    const color = draw(r, pos, base, end);
    if (showValues) {
      const neg = r.value < 0;
      labels.push({
        kind: "text",
        x: pos,
        y: r2(neg ? end + 14 : end - 14),
        text: fx(r.value),
        anchor: "middle",
        baseline: "middle",
        role: "tick",
        weight: 500,
        ...stayFor(props, `row-${r.row}`),
      });
    }
    targets.push({
      id: `row-${r.row}`,
      ...hoverFor(props, {
        pill: nameY,
        guide: { y0: r2(top), y1: r2(bottom) },
        points: [{ x: pos, y: end, series: color }],
      }),
      x: pos,
      y: r2(end - STEM.dot),
      rect: {
        x: r2(pos - band.step / 2),
        y: outer.y,
        w: r2(band.step),
        h: outer.h,
      },
      rows: [r.row],
      title: r.label,
      entries: [{ label: "Value", text: fx(r.value), series: color }],
    });
  });
  axes.push(
    categoryLabels(
      ctx,
      items.map((r) => r.label),
      centers,
      nameY,
    ),
  );
  const over = layers?.draw({
    orientation: "vertical",
    slots: items.map((r, k) => ({ rows: [r.row], center: centers[k]! })),
    value: y,
    targets,
  });
  return sceneOf(ctx, {
    marks: [...marks, ...(over?.marks ?? []), ...labels],
    axes,
    targets: over?.targets ?? targets,
    legend: layers?.legend,
  });
}

/**
 * ADR-312 Phase 4 — 범주가 색 조각인 종류 (segmented · waffle) 의 시리즈 표시 표. 표의 항목이 앞 (표 순서),
 * 나머지는 출현 순서로 줄을 세우고 (그 뒤 정렬 옵션이 이긴다 — 안정 정렬), 이름 · 팔레트 자리를 준다.
 */
function categorySeries(ctx: CategoryContext, values: LabeledValue[]) {
  const items = chartSeriesItems(ctx.props, ctx.rows, ctx.metrics.seriesCount, {
    diagnostics: ctx.input.diagnostics,
  });
  const lookup = chartSeriesLookup(items);
  const n = Math.max(1, ctx.metrics.seriesCount);
  return {
    ordered: [...values].sort((a, b) => lookup.compare(a.label, b.label)),
    nameOf: lookup.nameOf,
    colorOf: (label: string, fallback: number) =>
      lookup.get(label)?.seriesIndex ?? fallback % n,
  };
}

// ── segmented ──────────────────────────────────────────────────────────────

export interface SegmentPart extends LabeledValue {
  share: number;
  /** 시리즈 팔레트 자리 (정렬 뒤 순서) */
  color: number;
}

export function segmentedModel(
  ctx: CategoryContext,
): { parts: SegmentPart[]; total: number } | null {
  const values = labelValues(ctx, true);
  if (values === null) return null;
  const series = categorySeries(ctx, values);
  const ordered = sortByValue(series.ordered, sortOf(ctx.props, "descending"));
  const total = ordered.reduce((s, r) => s + r.value, 0);
  // ADR-306 Phase 6 — `highlight` 를 주면 강조 밖 조각은 neutral (others 색 index — ztd segmented 기본 max).
  const picked = highlightSet(
    ctx.props.highlight,
    ordered.map((r) => r.label),
    ordered.map((r) => r.value),
  );
  return {
    parts: ordered.map((r, k) => ({
      ...r,
      label: series.nameOf(r.label),
      share: total > 0 ? r.value / total : 0,
      color: highlightColor(picked, k, series.colorOf(r.label, k)),
    })),
    total,
  };
}

export function segmentedScene(ctx: CategoryContext) {
  const model = segmentedModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer } = ctx.frame;
  // 큰 상자 = 막대 · 목록을 같은 배율로 (`roomScale`).
  const z = roomScale(outer);
  const fontSize = ctx.frame.fontSize * z;
  const swatch = LIST_SWATCH * z;
  const scaled = z > 1 ? { fontScale: r2(z) } : {};
  if (model.parts.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const tall = props.shape !== "thin";
  const barH = r2((tall ? 28 : 8) * z);
  const gap = 2;
  // 목록 (이름 · 값 · 비중) = 이 종류의 범례 — 자리 (`legendPosition`) 가 막대와 목록의 배치를 정한다:
  //   bottom (기본) 막대 아래 · top 막대 위 · left / right 막대 옆 한 열.
  const rowH = Math.max(22 * z, fontSize * 2.2);
  const position = props.showLegend
    ? legendPositionOf(props.legendPosition)
    : "bottom";
  const side = position === "left" || position === "right";
  const listW = side ? Math.min(outer.w * 0.45, 240 * z) : outer.w;
  const sideGap = side ? LEGEND_CHART_GAP : 0;
  const barX = position === "left" ? outer.x + listW + sideGap : outer.x;
  const barW = side ? Math.max(0, outer.w - listW - sideGap) : outer.w;
  const listX = position === "right" ? outer.x + outer.w - listW : outer.x;
  const cols = !side && outer.w >= 420 && model.parts.length >= 4 ? 2 : 1;
  const topRows =
    position === "top"
      ? Math.min(
          Math.ceil(model.parts.length / cols),
          Math.max(0, Math.floor((outer.h - barH - 12) / rowH)),
        )
      : 0;
  // 목록 줄 (견본 10 · 글자 한 줄) ↔ 막대 = `LEGEND_CHART_GAP` (사용자 결정 2026-11-16 — 위 · 아래 16px).
  const half = Math.max(swatch, fontSize) / 2;
  const top =
    topRows > 0
      ? outer.y + rowH / 2 + (topRows - 1) * rowH + half + LEGEND_CHART_GAP
      : outer.y + 2;
  const radius = tall ? 4 : barH / 2;
  const marks: Mark[] = [];
  const targets: ChartTarget[] = [];
  const drawn = model.parts.filter((q) => q.share > 0);
  const room = Math.max(0, barW - gap * Math.max(0, drawn.length - 1));
  let cursor = barX;
  const geo = new Map<SegmentPart, { x: number; w: number }>();
  if (drawn.length === 0)
    marks.push({
      kind: "path",
      d: roundRectPath(barX, top, barW, barH, radius),
      bbox: { x: barX, y: top, w: barW, h: barH },
      fillRole: "grid",
    });
  for (const q of drawn) {
    const w = room * q.share;
    geo.set(q, { x: cursor, w });
    if (w >= 0.5)
      marks.push({
        kind: "path",
        brighten: [`row-${q.row}`],
        d: roundRectPath(cursor, top, w, barH, Math.min(radius, w / 2)),
        bbox: { x: r2(cursor), y: r2(top), w: r2(w), h: barH },
        fillSeries: q.color,
        fillOpacity: 1,
      });
    cursor += w + gap;
  }
  // 목록 — showLegend 가 끄면 막대만.
  const colW = listW / cols;
  const listTop =
    position === "bottom"
      ? top + barH + LEGEND_CHART_GAP + half
      : outer.y + rowH / 2;
  const fitRows =
    position === "top"
      ? topRows
      : Math.max(
          0,
          Math.floor((outer.y + outer.h - listTop + rowH / 2) / rowH),
        );
  // 넘치면 「+N」 — 마지막 줄 아래에 글자 한 줄이 들어가면 거기, 아니면 (막대 위 목록은 늘) 끝 항목 자리.
  const cells = fitRows * cols;
  const over = props.showLegend && model.parts.length > cells;
  const moreBelow =
    position !== "top" &&
    listTop + fitRows * rowH + fontSize / 2 <= outer.y + outer.h;
  const listed = props.showLegend
    ? model.parts.slice(0, over && !moreBelow ? Math.max(0, cells - 1) : cells)
    : [];
  if (props.showLegend && !props.everyTarget)
    truncated(ctx, listed.length, model.parts.length);
  const listMarks: Mark[] = [];
  listed.forEach((q, k) => {
    const col = k % cols;
    const row = Math.floor(k / cols);
    const x = listX + col * colW;
    const y = r2(listTop + row * rowH);
    const right = x + colW - (cols > 1 && col === 0 ? 16 : 0);
    const shareText = pct(q.share * 100);
    const valueText = input.formatValue(q.value);
    const shareW = approxTextWidth(shareText, fontSize);
    const valueW = approxTextWidth(valueText, fontSize);
    listMarks.push(
      {
        kind: "rect",
        x: r2(x),
        y: r2(y - swatch / 2),
        w: swatch,
        h: swatch,
        seriesIndex: q.color,
      },
      {
        kind: "text",
        x: r2(x + 18 * z),
        y,
        text: fitText(
          q.label,
          Math.max(24, right - x - 36 * z - shareW - valueW),
          fontSize,
        ),
        anchor: "start",
        baseline: "middle",
        role: "legend",
        ...scaled,
      },
      {
        kind: "text",
        x: r2(right - shareW - 10 * z),
        y,
        text: valueText,
        anchor: "end",
        baseline: "middle",
        role: "value",
        ...scaled,
      },
      {
        kind: "text",
        x: r2(right),
        y,
        text: shareText,
        anchor: "end",
        baseline: "middle",
        role: "tick",
        ...scaled,
      },
    );
  });
  if (over && (moreBelow || cells > 0)) {
    const k = listed.length;
    listMarks.push(
      moreText(
        model.parts.length - k,
        listX + (k % cols) * colW + 18 * z,
        listTop + Math.floor(k / cols) * rowH,
        { fontScale: z },
      ),
    );
  }
  for (const q of model.parts) {
    const g = geo.get(q);
    if (!g) continue;
    targets.push({
      id: `row-${q.row}`,
      x: r2(g.x + g.w / 2),
      y: r2(top),
      rect: { x: r2(g.x), y: r2(top), w: r2(g.w), h: barH },
      rows: [q.row],
      title: q.label,
      entries: [
        { label: "Value", text: input.formatValue(q.value), series: q.color },
        { label: "Share", text: pct(q.share * 100) },
      ],
    });
  }
  return sceneOf(ctx, { marks: [...marks, ...listMarks], targets });
}

// ── waffle ─────────────────────────────────────────────────────────────────

export interface WaffleModel {
  items: (LabeledValue & { color: number })[];
  /** ADR-306 Phase 6 — 요약 숫자의 행 (`highlight`, 비면 첫 행). */
  hi: number;
  /** 항목마다 칸 수 (합 = 칸 수, `valueMax` 가 합보다 크면 비율만큼) */
  counts: number[];
  cells: number;
  columns: number;
  total: number;
}

export function waffleModel(ctx: CategoryContext): WaffleModel | null {
  const raw = labelValues(ctx, true);
  if (raw === null) return null;
  const series = categorySeries(ctx, raw);
  const values = series.ordered;
  const { props } = ctx;
  const finite = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;
  const cells = Math.max(
    1,
    Math.min(400, Math.round(finite(props.cells, 100))),
  );
  const columns = Math.max(
    1,
    Math.min(cells, Math.round(finite(props.columns, 10))),
  );
  const total =
    props.valueMax !== undefined && Number.isFinite(props.valueMax)
      ? props.valueMax
      : values.reduce((s, r) => s + r.value, 0);
  // ADR-306 Phase 6 — `highlight` 를 주면 강조 밖 칸은 neutral, 요약 숫자는 강조 행 (ztd waffle 기본 first).
  const picked = highlightSet(
    ctx.props.highlight,
    values.map((r) => r.label),
    values.map((r) => r.value),
  );
  return {
    hi: picked ? firstHighlight(picked) : 0,
    items: values.map((r, k) => ({
      ...r,
      label: series.nameOf(r.label),
      color: highlightColor(picked, k, series.colorOf(r.label, k)),
    })),
    counts: allocateCells(
      values.map((r) => r.value),
      cells,
      props.valueMax !== undefined && Number.isFinite(props.valueMax)
        ? props.valueMax
        : undefined,
    ),
    cells,
    columns,
    total,
  };
}

export function waffleScene(ctx: CategoryContext) {
  const model = waffleModel(ctx);
  if (model === null) return invalidScene(ctx);
  // 범례 — 칸 색이 어느 항목인지 (ADR-352).
  const placed = seriesLegend(
    ctx,
    model.items.map((r) => ({
      label: r.label,
      seriesIndex: r.color,
      amount: r.value,
    })),
  );
  ctx = placed.ctx;
  const { outer, fontSize } = ctx.frame;
  if (model.items.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const { cells, columns: cols } = model;
  const rowsN = Math.ceil(cells / cols);
  const summary = props.showTotal !== false && outer.w >= 260;
  const gap = outer.w < 360 ? 2.5 : 3.5;
  const gridMaxW = summary ? outer.w * 0.58 : outer.w;
  const cell = Math.max(
    3,
    Math.min(
      (gridMaxW - (cols - 1) * gap) / cols,
      (outer.h - (rowsN - 1) * gap) / rowsN,
    ),
  );
  const gridW = cols * cell + (cols - 1) * gap;
  const gridH = rowsN * cell + (rowsN - 1) * gap;
  // 남는 자리는 범례 반대쪽으로 — 범례와 그림 사이는 늘 `LEGEND_CHART_GAP`.
  const side = placed.legend ? legendPositionOf(props.legendPosition) : null;
  const toward = (before: string, after: string) =>
    side === before ? 0 : side === after ? 1 : 0.5;
  const gy = outer.y + (outer.h - gridH) * toward("top", "bottom");
  const hiRow = model.items[Math.max(0, model.hi)];
  const share = model.total > 0 ? (hiRow.value / model.total) * 100 : 0;
  const gapS = Math.max(14, (outer.w - gridW) * 0.12);
  const room = outer.w - gridW - gapS;
  const others = fitText(
    model.items
      .filter((r) => r !== hiRow)
      .map((r) => `${r.label} ${input.formatValue(r.value)}`)
      .join(" · "),
    room - 2,
    fontSize,
  );
  const big = Math.max(24, Math.min(46, room * 0.32, outer.h * 0.24));
  const label = props.centerLabel || hiRow.label;
  const sumW = summary
    ? Math.min(
        room,
        Math.max(
          approxTextWidth(pct(share), big),
          approxTextWidth(label, fontSize),
          approxTextWidth(others, fontSize),
        ),
      )
    : 0;
  const gx = summary
    ? outer.x +
      Math.max(0, outer.w - (gridW + gapS + sumW)) * toward("left", "right")
    : outer.x + (outer.w - gridW) * toward("left", "right");
  const owner: number[] = [];
  model.counts.forEach((n, k) => {
    for (let j = 0; j < n; j++) owner.push(k);
  });
  const marks: Mark[] = [];
  const boxes = model.items.map(() => ({
    x0: Infinity,
    y0: Infinity,
    x1: -Infinity,
    y1: -Infinity,
  }));
  const cellPath = (x: number, y: number) =>
    props.cellShape === "circle"
      ? circlePath(x + cell / 2, y + cell / 2, cell / 2)
      : roundRectPath(x, y, cell, cell, Math.min(cell * 0.22, 4));
  // 항목마다 칸 사각형을 모은 히트 영역 — 칸이 줄을 넘어 이어지면 둘레 상자가 다른 항목 칸을 덮는다 (Codex 판독).
  const hits = model.items.map(() => "");
  for (let idx = 0; idx < cells; idx++) {
    const k = owner[idx] ?? -1;
    const x = gx + (idx % cols) * (cell + gap);
    const y = gy + Math.floor(idx / cols) * (cell + gap);
    const bbox = { x: r2(x), y: r2(y), w: r2(cell), h: r2(cell) };
    // 칸 모양 — 그림과 히트 영역이 같은 문자열 (둥근 모서리 밖은 가리키지 않는다 — Codex 판독).
    const d = cellPath(x, y);
    marks.push(
      k >= 0
        ? {
            kind: "path",
            brighten: [`row-${model.items[k].row}`],
            d,
            bbox,
            fillSeries: model.items[k].color,
            fillOpacity: 1,
          }
        : {
            kind: "path",
            d,
            bbox,
            fillRole: "grid",
          },
    );
    if (k >= 0) {
      hits[k] += d;
      const b = boxes[k];
      b.x0 = Math.min(b.x0, x);
      b.y0 = Math.min(b.y0, y);
      b.x1 = Math.max(b.x1, x + cell);
      b.y1 = Math.max(b.y1, y + cell);
    }
  }
  if (summary) {
    const sx = r2(gx + gridW + gapS);
    const cy = gy + gridH / 2;
    marks.push(
      {
        kind: "text",
        x: sx,
        y: r2(cy - big * 0.32),
        text: pct(share),
        anchor: "start",
        baseline: "middle",
        role: "value",
        fontScale: r2(big / fontSize),
      },
      {
        kind: "text",
        x: sx,
        y: r2(cy + big * 0.42),
        text: fitText(label, outer.x + outer.w - sx - 2, fontSize),
        anchor: "start",
        baseline: "middle",
        role: "legend",
      },
    );
    if (others)
      marks.push({
        kind: "text",
        x: sx,
        y: r2(cy + big * 0.42 + fontSize * 1.5),
        text: others,
        anchor: "start",
        baseline: "middle",
        role: "tick",
      });
  }
  const targets: ChartTarget[] = model.items.flatMap((r, k) => {
    // (칸을 받지 못한 작은 항목 — 표에는 있다.)
    const drawn = Number.isFinite(boxes[k].x0);
    if (!drawn && !props.everyTarget) return [];
    const b = drawn ? boxes[k] : { x0: 0, y0: 0, x1: 0, y1: 0 };
    return [
      {
        id: `row-${r.row}`,
        x: r2(b.x0 + cell / 2),
        y: r2(b.y0),
        path: hits[k],
        rect: {
          x: r2(b.x0),
          y: r2(b.y0),
          w: r2(b.x1 - b.x0),
          h: r2(b.y1 - b.y0),
        },
        rows: [r.row],
        title: r.label,
        entries: [
          { label: "Value", text: input.formatValue(r.value), series: r.color },
          {
            label: "Share",
            text: pct(model.total ? (r.value / model.total) * 100 : 0),
          },
          { label: "Cells", text: String(model.counts[k]) },
        ],
      },
    ];
  });
  return sceneOf(ctx, { marks, targets, legend: placed.legend });
}

// ── funnel ─────────────────────────────────────────────────────────────────

export interface FunnelModel {
  stages: (LabeledValue & { rate: number | null })[];
  /** 전환율이 가장 낮은 단계 (강조) */
  hi: number;
  base: ChartRateBase;
}

export function funnelModel(ctx: CategoryContext): FunnelModel | null {
  const values = labelValues(ctx, true);
  if (values === null) return null;
  const base: ChartRateBase =
    ctx.props.rateBase === "first" ? "first" : "previous";
  const stages = values.map((r, i) => {
    const ref = base === "first" ? values[0].value : values[i - 1]?.value;
    return {
      ...r,
      rate: i === 0 ? null : ref ? (r.value / ref) * 100 : 0,
    };
  });
  return {
    stages,
    // ADR-306 Phase 6 — 비면 전환율이 가장 낮은 단계, 지정하면 값으로 (ztd funnel 과 같다).
    hi: highlightIndex(
      ctx.props.highlight,
      stages.map((s) => s.label),
      stages.map((s) => s.value),
      argMin(stages.map((s) => (s.rate === null ? NaN : s.rate))),
    ),
    base,
  };
}

export function funnelScene(ctx: CategoryContext) {
  const model = funnelModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer } = ctx.frame;
  if (model.stages.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  // ADR-352 Phase 2 — 단계 범례 (기본 꺼짐): 색이 하나라 항목은 단계 번호로 잇는다.
  const looks = funnelStageLooks(ctx, model);
  const { legend, ctx: inner } = seriesLegend(
    ctx,
    model.stages.map((s, i) => ({
      label: s.label,
      seriesIndex: looks[i].color ?? 0,
      amount: s.value,
      focusKey: i,
    })),
    model.stages[0].value,
  );
  const scene = funnelFlowScene(inner, model, looks, legend !== null);
  return legend ? { ...scene, legend } : scene;
}

/** 깔때기 칠의 흐름 방향 gradient (reaviz `FunnelArc` 기본 — 첫 단계 1 → 80 % 지점 0.5, 그 뒤 0.5). */
export const FUNNEL_AREA_STOPS = [
  { offset: 0, opacity: 1 },
  { offset: 0.8, opacity: 0.5 },
] as const;
/** 단계 칸 안 글자의 안쪽 여백 (reaviz `FunnelAxisLabel` `padding` 10). */
const FUNNEL_LABEL_PAD = 10;
/** 띠에 놓인 값 글자의 크기 (참조 funnel — 이름 12 에 값 14). */
const FUNNEL_VALUE_SCALE = 14 / 12;
/** 점선 경계의 굵기 (reaviz `FunnelAxisLine` `strokeWidth` 2). */
const FUNNEL_LINE_WIDTH = 2;
/** 실선 경계 대신 비우는 단계 사이 (참조 funnel 실측). */
const FUNNEL_STAGE_GAP = 4;

/** gradient 상자 [u0, u1] (흐름 방향) 안 u 자리의 칠 불투명도 (`FUNNEL_AREA_STOPS`). */
function funnelAlphaAt(u: number, u0: number, u1: number): number {
  const t = u1 > u0 ? (u - u0) / (u1 - u0) : 0;
  const [a, b] = FUNNEL_AREA_STOPS;
  if (t <= a.offset) return a.opacity;
  if (t >= b.offset) return b.opacity;
  return (
    a.opacity +
    ((b.opacity - a.opacity) * (t - a.offset)) / (b.offset - a.offset)
  );
}

/** 겹친 깔때기 (`shape: "layered"`) 의 층 — 높이 배율 (참조 funnel 실측 2026-12-28, 그전 reaviz 의 1 · ¾ · ½). */
const FUNNEL_LAYERS = [1, 0.94, 0.86] as const;
/** 겹친 층의 불투명도 — 바깥 후광은 옅고 가운데 몸통이 진하다 (참조 funnel 실측). 한 면은 1. */
const FUNNEL_HALO_OPACITY = [0.18, 0.51, 0.83] as const;
/** 가리킨 단계의 층이 단면 방향으로 커지는 배율 (참조 funnel 의 가리킴 실측). */
const FUNNEL_ACTIVE_SCALE = [1, 1.06, 1.12] as const;

const funnelLayers = (props: ChartProps): readonly number[] =>
  props.shape === "layered" ? FUNNEL_LAYERS : FUNNEL_LAYERS.slice(0, 1);

/** 단계마다의 모양 (ADR-352 Phase 7-B). `color` 가 있으면 모든 층이 그 색이고 흐름을 따라 옅어지지 않는다. */
interface FunnelStageLook {
  look?: ChartItemLook;
  color?: number;
}

function funnelStageLooks(
  { props, metrics }: CategoryContext,
  model: FunnelModel,
): FunnelStageLook[] {
  const looks = chartItemLooks(props, metrics.seriesCount);
  const layered = funnelLayers(props).length > 1;
  return model.stages.map((s) => {
    const look = looks.get(seriesIdentity("group", s.label));
    // 겹친 모양은 한 색의 겹이다. 이어지는 색만 적었으면 첫 색은 몸통의 지금 색.
    const color = look?.paletteIndex ?? (layered || look?.ramp ? 0 : undefined);
    return { look, color };
  });
}

/**
 * 깔때기 = reaviz `FunnelChart` (사용자 결정 2026-12-01 — 그전 11-30 의 세로 한 면을 대신한다). 방향 (`orientation`) 과
 * 모양 (`shape` — Area · Layered) 은 따로 고른다 (사용자 2026-12-01 「layered 도 분리해서 양쪽 다」): 가로 = reaviz 의
 * 왼쪽 → 오른쪽, 세로 = 같은 면을 돌린 역삼각형 (「area 를 그대로 역삼각형으로 방향 바꾸는 것이 더 간단」 — 그전
 * 막대 + 이음 모양은 칠 · 강조 · 글자가 Area 와 달랐다). 방향 칸은 `funnelOrientation` (새 차트 horizontal) — 값이
 * 없는 저장본은 모양으로 정한다 (Area · Layered 가로, 그전 막대 깔때기 세로).
 *
 * 흐름 축 (u) = 단계가 같은 길이로 이어지는 방향 (Area 가로 · Bar 세로), 단면 축 = 가운데 선에 대칭인 면의 높이 — 단계
 * 시작 경계의 반높이 = 그 단계 값, 마지막 단계는 평평하다 (reaviz 가 마지막 점을 한 번 더 잇는다). 높이 범위 = [−max,
 * max] 를 nice 로 넓힌 것. 칠 = 팔레트 색 + 흐름 방향 gradient (1 → 80 % 0.5), 단계 경계마다 선 2px, 단계마다 값
 * (글자 두 배) · 이름 · 전환율 줄.
 *
 * reaviz 프로퍼티 → 우리 prop (2026-12-01): `FunnelArc.interpolation` (smooth · linear · step) → `curve` (monotone ·
 * linear · step, 기본 monotone) · `variant: "layered"` → `shape: "layered"` (높이가 조금씩 낮은 셋을 가운데에 겹친다 —
 * 한 색, 바깥일수록 옅다) · `glow` → `glow` · `FunnelAxis` 의 선 (`line={null}`) → `gridLine` · `FunnelAxisLabel.showValue`
 * → `showValueLabels` · `position` (top · middle · bottom) → `stageLabelPosition` (세로 깔때기는 단계 줄 안의
 * 위 · 가운데 · 아래).
 *
 * reaviz 와 다른 것: 면을 단계마다 조각으로 낸다 (같은 gradient 상자라 한 면으로 보인다) — 가리킨 단계 조각만
 * 밝아지고 히트 = 그 조각 (겹친 모양은 바깥 층 — 화면에 보이는 그림, 2026-12-01 규칙). 전환율 (`showRates`) 은 이름
 * 아래 한 줄, `highlight` 가 단계를 고르면 그 밖은 옅다 (treemap · bubble 과 같은 0.35) — 고른 단계가 없으면 (지정
 * 없음 · `none` · 없는 이름) 강조하지 않는다 (reaviz).
 */
function funnelFlowScene(
  ctx: CategoryContext,
  model: FunnelModel,
  looks: readonly FunnelStageLook[],
  keyed: boolean,
) {
  const { outer, fontSize } = ctx.frame;
  const { props, input } = ctx;
  const vertical = chartFunnelOrientation(props) === "vertical";
  const showRates = props.showRates !== false;
  const showValue = props.showValueLabels !== false;
  /** Split 의 값 글자 크기. */
  const bold = fontSize * FUNNEL_VALUE_SCALE;
  const curve =
    props.curve === "linear" || props.curve === "step"
      ? props.curve
      : "monotone";
  const layers = funnelLayers(props);
  const body = layers.length - 1;
  const position =
    props.stageLabelPosition === "top" ||
    props.stageLabelPosition === "bottom" ||
    props.stageLabelPosition === "split" ||
    props.stageLabelPosition === "center"
      ? props.stageLabelPosition
      : "middle";
  // Split (참조 funnel) — 값 · 이름은 면 밖 두 띠, 면 위에는 전환율 알약만.
  const split = position === "split";
  // Center (참조 `funnel-grouped`) — 값 · 전환율 알약 · 이름을 단계 가운데에 모은다.
  const center = position === "center";
  // 흐름 축 · 단면 축 — 가로 깔때기는 (x, y), 세로는 (y, x).
  const flow0 = vertical ? outer.y : outer.x;
  const flowLen = vertical ? outer.h : outer.w;
  const crossAll = vertical ? outer.w : outer.h;
  const crossAt = vertical ? outer.x : outer.y;
  /** Split 의 글자 띠 — 세로 깔때기는 가장 긴 글자 폭 (전체의 35 % 까지), 가로는 글자 두 줄. */
  const band = (texts: string[]) =>
    !split
      ? 0
      : vertical
        ? Math.min(
            crossAll * 0.35,
            Math.max(0, ...texts.map((t) => approxTextWidth(t, fontSize))) *
              FUNNEL_VALUE_SCALE +
              FUNNEL_LABEL_PAD,
          )
        : fontSize * 2;
  const pre = band(model.stages.map((s) => input.formatValue(s.value)));
  const post = band(model.stages.map((s) => s.label));
  const crossLen = crossAll - pre - post;
  const mid = crossAt + pre + crossLen / 2;
  const minStep = vertical
    ? Math.max(24, fontSize * 2.6)
    : Math.max(40, fontSize * 3.5);
  const fit = Math.max(0, Math.floor(flowLen / minStep));
  const stages = model.stages.slice(0, fit);
  truncated(ctx, stages.length, model.stages.length);
  if (stages.length === 0) return sceneOf(ctx, { marks: [] });
  const n = stages.length;
  const step = flowLen / n;
  const top = Math.max(0, ...stages.map((s) => s.value));
  const [, niceMax] = niceDomain(-top, top, 10);
  const scale = niceMax > 0 ? crossLen / 2 / niceMax : 0;
  // 경계 n + 1 개의 반높이 — 마지막 경계는 마지막 단계 값 그대로 (평평한 끝).
  const along = Array.from({ length: n + 1 }, (_, i) => flow0 + step * i);
  const half = [...stages.map((s) => s.value), stages[n - 1].value].map(
    (v) => Math.max(0, v) * scale,
  );
  // 겹친 모양은 단계마다 평평하게 들고 난다 (참조 funnel), 한 면은 경계를 매끄럽게 지난다.
  const m =
    curve === "monotone" && body === 0
      ? monotoneTangents(along, half)
      : half.map(() => 0);
  const picked =
    hasHighlight(props.highlight) && model.hi >= 0 ? model.hi : null;
  /** (흐름 u, 단면 c — 가운데 선에서 부호 있는 거리) → 화면 좌표 글자. */
  const pt = (u: number, c: number) =>
    vertical ? `${r2(mid + c)} ${r2(u)}` : `${r2(u)} ${r2(mid + c)}`;
  /** 흐름 [u0, u0 + du] × 단면 [−h, h] 상자. */
  const rectOf = (u0: number, du: number, h: number): Rect =>
    vertical
      ? { x: r2(mid - h), y: r2(u0), w: r2(h * 2), h: r2(du) }
      : { x: r2(u0), y: r2(mid - h), w: r2(du), h: r2(h * 2) };
  const gradient = (dim: number) => ({
    ...(vertical
      ? { x1: r2(mid), y1: r2(flow0), x2: r2(mid), y2: r2(flow0 + flowLen) }
      : { x1: r2(flow0), y1: r2(mid), x2: r2(flow0 + flowLen), y2: r2(mid) }),
    stops: FUNNEL_AREA_STOPS.map((stop) => ({
      offset: stop.offset,
      opacity: stop.opacity * dim,
    })),
  });
  /** 단계 i 의 층 k 불투명도 (색을 정한 단계). */
  const haloOf = (k: number) => (body === 0 ? 1 : FUNNEL_HALO_OPACITY[k]);
  /** 단계 i 의 층 k 위 글자가 u 자리에서 딛는 칠. 무늬는 사이가 비어 그 아래 층, 층이 없으면 바탕. */
  const inkAt = (
    i: number,
    k: number,
    u: number,
    dim: number,
  ): Pick<TextMark, "inkOn" | "inkAlpha"> => {
    const { look, color } = looks[i];
    if (look?.pattern && k === body)
      return k > 0 ? inkAt(i, k - 1, u, dim) : {};
    if (color === undefined)
      return {
        inkOn: k,
        inkAlpha: r2(funnelAlphaAt(u, flow0, flow0 + flowLen) * dim),
      };
    const ramp = k === body ? [color, ...(look?.ramp ?? [])] : [color];
    let clear = 1;
    for (let j = 0; j <= k; j++) clear *= 1 - haloOf(j) * dim;
    // (낮은 줄의 글자는 단계 밖으로 걸칠 수 있다.)
    const t = Math.min(1, Math.max(0, (u - along[i]) / step));
    return {
      inkOn: ramp[Math.round(t * (ramp.length - 1))],
      inkAlpha: r2(1 - clear),
    };
  };
  /** 단계 i 안 u 자리의 반높이 (배율 1 층) — 곡선 모양마다 그린 경계와 같은 식. */
  const halfAt = (i: number, u: number) => {
    const t = Math.min(
      1,
      Math.max(0, (u - along[i]) / (along[i + 1] - along[i])),
    );
    const a = half[i];
    const b = half[i + 1];
    if (curve === "linear") return a + (b - a) * t;
    if (curve === "step") return t < 0.5 ? a : b;
    // cubic 의 제어점 u 가 du/3 간격이라 u 가 t 에 선형이다.
    const du = along[i + 1] - along[i];
    const c1 = a + (m[i] * du) / 3;
    const c2 = b - (m[i + 1] * du) / 3;
    const v = 1 - t;
    return (
      v * v * v * a + 3 * v * v * t * c1 + 3 * v * t * t * c2 + t * t * t * b
    );
  };
  // 실선 경계 = 빈 틈 (바탕이 그대로 보인다), 점선만 선으로 긋는다.
  const boundary = gridLineStroke(props.gridLine, ctx.metrics.gridDash);
  const cut = boundary && !boundary.dash ? FUNNEL_STAGE_GAP / 2 : 0;
  const pieceAt = (i: number): [number, number] => [
    along[i] + (i > 0 ? cut : 0),
    along[i + 1] - (i < n - 1 ? cut : 0),
  ];
  /** 단계 i 의 조각 path (배율 f 층) — 한쪽 경계 → 끝 변 → 다른 쪽 경계 (뒤집어) → 닫기. */
  const pieceOf = (i: number, f: number) => {
    const [u0, u1] = pieceAt(i);
    const du = u1 - u0;
    const a = half[i] * f;
    const b = half[i + 1] * f;
    if (curve === "step") {
      const um = u0 + du / 2;
      return (
        `M ${pt(u0, -a)} L ${pt(um, -a)} L ${pt(um, -b)} L ${pt(u1, -b)}` +
        ` L ${pt(u1, b)} L ${pt(um, b)} L ${pt(um, a)} L ${pt(u0, a)} Z`
      );
    }
    if (curve === "linear")
      return `M ${pt(u0, -a)} L ${pt(u1, -b)} L ${pt(u1, b)} L ${pt(u0, a)} Z`;
    const c1 = (half[i] + (m[i] * du) / 3) * f;
    const c2 = (half[i + 1] - (m[i + 1] * du) / 3) * f;
    return (
      `M ${pt(u0, -a)}` +
      ` C ${pt(u0 + du / 3, -c1)} ${pt(u1 - du / 3, -c2)} ${pt(u1, -b)}` +
      ` L ${pt(u1, b)}` +
      ` C ${pt(u1 - du / 3, c2)} ${pt(u0 + du / 3, c1)} ${pt(u0, a)} Z`
    );
  };
  const rateTitle =
    props.rateLabel || (model.base === "first" ? "vs. first" : "vs. previous");
  const effects = props.glow === true ? { glow: true } : {};
  const emphasized = chartEmphasisOn(props);
  const marks: Mark[] = [];
  const lines: Mark[] = [];
  const labels: Mark[] = [];
  const targets: ChartTarget[] = [];
  // 단계 칸 하나 걸러 옅은 바탕 — 막대의 줄무늬와 같은 칠.
  if (props.gridStripes === true)
    for (let i = 0; i < n; i += 2)
      marks.push({
        kind: "rect",
        x: r2(vertical ? outer.x : along[i]),
        y: r2(vertical ? along[i] : outer.y),
        w: r2(vertical ? outer.w : step),
        h: r2(vertical ? step : outer.h),
        seriesIndex: 0,
        fillPaint: "neutral",
        fillOpacity: CHART_GRID_STRIPE_OPACITY,
      });
  // 층은 바깥 (큰 것) 부터 — 안쪽 층이 위에 그려진다 (reaviz 의 그리는 순서).
  layers.forEach((f, k) => {
    stages.forEach((s, i) => {
      const { look, color } = looks[i];
      const dim = picked !== null && picked !== i ? 0.35 : 1;
      // 곡선은 끝 높이 사이에 머문다 (단조) — 두 끝 중 큰 반높이의 상자가 상위집합.
      const hh = Math.max(half[i], half[i + 1]) * f;
      const [u0, u1] = pieceAt(i);
      const grow = FUNNEL_ACTIVE_SCALE[k];
      const mark: PathMark = {
        kind: "path",
        brighten: [`row-${s.row}`],
        ...(emphasized && grow > 1
          ? { activeScale: vertical ? [grow, 1] : [1, grow] }
          : {}),
        d: pieceOf(i, f),
        bbox: rectOf(u0, u1 - u0, hh),
        fillSeries: color ?? k,
        ...(keyed ? { legendKey: i } : {}),
        ...(color === undefined
          ? { fillGradient: gradient(dim) }
          : { fillOpacity: r2(haloOf(k) * dim) }),
        ...effects,
      };
      const at = (u: number): [number, number] =>
        vertical ? [r2(mid), r2(u)] : [r2(u), r2(mid)];
      marks.push(
        k === body
          ? withItemLook(mark, look, color ?? k, at(along[i]), at(along[i + 1]))
          : mark,
      );
    });
  });
  // 값 글자 = 두 배. 좁은 열에 안 들어가면 모든 단계를 같은 배율로 줄인다 (글자 크기까지) — 값을 통째로 버리면
  //   320px 에서 앞 단계 값이 사라졌다 (ADR-352 G-Visual).
  // (내림 — 반올림하면 가장 좁은 열의 값이 다시 넘친다.)
  const valueScale =
    Math.floor(
      100 *
        Math.max(
          1,
          stages.reduce(
            (scale, s, i) =>
              Math.min(
                scale,
                ((vertical ? outer.w : along[i + 1] - along[i]) -
                  FUNNEL_LABEL_PAD * 2) /
                  Math.max(
                    1,
                    approxTextWidth(input.formatValue(s.value), fontSize),
                  ),
              ),
            2,
          ),
        ),
    ) / 100;
  stages.forEach((s, i) => {
    const u0 = along[i];
    const du = along[i + 1] - u0;
    const dim = picked !== null && picked !== i ? 0.35 : 1;
    const id = `row-${s.row}`;
    const said = labels.length;
    if (i > 0 && boundary?.dash)
      lines.push({
        kind: "line",
        ...(vertical
          ? {
              x1: r2(outer.x),
              y1: r2(u0),
              x2: r2(outer.x + outer.w),
              y2: r2(u0),
            }
          : {
              x1: r2(u0),
              y1: r2(outer.y),
              x2: r2(u0),
              y2: r2(outer.y + outer.h),
            }),
        role: "grid",
        width: FUNNEL_LINE_WIDTH,
        ...boundary,
      });
    // 글자 줄마다 그 줄이 덮는 자리의 실제 칠로 판정한다 — 한 층 안에 다 들면 그 층 칠 위 글자색 (그 줄의 흐름 쪽
    //   끝의 gradient 불투명도로 합성한 색). 층 경계 · 칠 가장자리에 걸치면 바탕 글자색. 곡선은 단계 안에서
    //   단조라 구간 안 최솟값 · 최댓값은 두 끝 중 하나다.
    const inkFor = (uLo: number, uHi: number, reach: number, near: number) => {
      const ends = [halfAt(i, uLo), halfAt(i, uHi)];
      const lo = Math.min(...ends);
      const hi = Math.max(...ends);
      // 가장 안쪽 층부터 — 줄 전체가 그 층 안이고 더 안쪽 층에 닿지 않으면 그 층이 글자 아래 칠이다.
      for (let k = layers.length - 1; k >= 0; k--) {
        const inside = lo * layers[k] >= reach;
        const inner = k + 1 < layers.length ? hi * layers[k + 1] > near : false;
        if (inside && !inner) return inkAt(i, k, uHi, dim);
        if (inside || hi * layers[k] > near) return {};
      }
      return {};
    };
    const valueText = input.formatValue(s.value);
    const rate =
      showRates && s.rate !== null ? `${pct(s.rate)} ${rateTitle}` : "";
    if (split || center) {
      const uc = u0 + du / 2;
      const put = (
        cross: number,
        text: string,
        role: TextMark["role"],
        extra?: Partial<TextMark>,
      ) =>
        labels.push({
          kind: "text",
          x: r2(vertical ? cross : uc),
          y: r2(vertical ? uc : cross),
          text,
          anchor: "middle",
          baseline: "middle",
          role,
          ...extra,
        });
      const room = (w: number) => (vertical ? w : du) - 4;
      // 모은 글자는 면 위에 걸친다 — 줄마다 그 자리의 칠로 글자색을 고른다. 세로 깔때기는 알약의 위 · 아래 줄이다.
      const lift = fontSize * 1.5;
      // 세로 깔때기의 낮은 줄은 이름만 — 값 · 전환율은 툴팁이 말한다.
      const tall = !vertical || du >= fontSize * 4.2;
      const say = (side: -1 | 1, text: string, role: TextMark["role"]) => {
        const w = approxTextWidth(text, fontSize) / 2;
        const own = vertical
          ? inkFor(
              uc + side * lift - fontSize / 2,
              uc + side * lift + fontSize / 2,
              w,
              0,
            )
          : inkFor(uc - w, uc + w, lift + fontSize / 2, lift - fontSize / 2);
        // 층 경계에 걸친 줄은 글자 가운데가 놓인 층의 칠로 — 겹친 층은 이어진 면이라 바탕색 글자가 묻힌다.
        const deep = halfAt(i, uc + (vertical ? side * lift : 0));
        const under =
          layers.filter((f) => deep * f >= (vertical ? w / 2 : lift)).length -
          1;
        const ink =
          "inkOn" in own || under < 0 ? own : inkAt(i, under, uc, dim);
        put(mid + (vertical ? 0 : side * lift), text, role, {
          weight: side < 0 ? 600 : 500,
          ...ink,
          ...(vertical ? { y: r2(uc + side * lift) } : {}),
        });
      };
      const value = showValue
        ? fitText(
            valueText,
            room(split ? pre : crossAll),
            split ? bold : fontSize,
          )
        : "";
      const name = fitText(s.label, room(split ? post : crossAll), fontSize);
      if (split) {
        if (value)
          put(crossAt + (vertical ? pre : bold) / 2, value, "value", {
            weight: 600,
            fontScale: FUNNEL_VALUE_SCALE,
          });
        put(
          crossAt + crossAll - (vertical ? post : fontSize) / 2,
          name,
          "tick",
          {
            weight: 500,
          },
        );
      } else if (tall) {
        if (value) say(-1, value, "value");
        say(1, name, "legend");
      } else put(mid, name, "legend");
      const pill =
        showRates && s.rate !== null
          ? [pct(s.rate), props.rateLabel].filter(Boolean).join(" ")
          : "";
      const w = approxTextWidth(pill, fontSize) + fontSize * 1.8;
      const h = fontSize * 2;
      // 알약이 단계 칸보다 크면 뺀다 (전환율은 툴팁).
      if (pill && (split || tall) && (vertical ? h <= du : w <= du)) {
        // 전경색 알약 = 끝이 둥근 굵은 선 (채움 역할에는 전경색이 없다 — 기준선 토큰이 전경색이다).
        const x = vertical ? mid : uc;
        const y = r2(vertical ? uc : mid);
        const reach = Math.max(0, w - h) / 2;
        labels.push({
          kind: "line",
          brighten: [id],
          x1: r2(x - reach),
          y1: y,
          x2: r2(x + reach),
          y2: y,
          role: "reference",
          width: r2(h),
        });
        put(mid, pill, "tick", { paint: "on-fill", weight: 700 });
      }
    } else if (vertical) {
      // 단계 줄 안에 값 (두 배) · 이름 · 전환율 묶음 — 가로 가운데, 세로 자리 = 글자 자리 (위 · 가운데 · 아래 — 그
      //   줄 안에서 글자 그대로의 뜻, Codex 판독 2026-12-01: 왼쪽 · 오른쪽으로 옮기면 칸 이름과 달랐다). 줄이 낮으면
      //   이름 + 「값 · 전환율」 한 줄 (전환율을 버리지 않는다), 그것도 안 되면 이름만 (값 · 전환율은 툴팁).
      const room = outer.w - FUNNEL_LABEL_PAD * 2;
      const ink = (y: number, h: number, w: number) =>
        inkFor(y - h / 2, y + h / 2, w / 2, 0);
      const name = fitText(s.label, room, fontSize);
      const withValue =
        showValue && approxTextWidth(valueText, fontSize * valueScale) <= room;
      type Line = { text: string; role: TextMark["role"]; scale: number };
      const full: Line[] = [
        ...(withValue
          ? [{ text: valueText, role: "value" as const, scale: valueScale }]
          : []),
        { text: name, role: "legend", scale: 1 },
        ...(rate
          ? [
              {
                text: fitText(rate, room, fontSize),
                role: "tick" as const,
                scale: 1,
              },
            ]
          : []),
      ];
      const second = [showValue ? valueText : "", rate]
        .filter(Boolean)
        .join(" · ");
      const compact: Line[] = [
        { text: name, role: "legend", scale: 1 },
        ...(second
          ? [
              {
                text: fitText(second, room, fontSize),
                role: "tick" as const,
                scale: 1,
              },
            ]
          : []),
      ];
      // 줄 가운데 — 두 배 값 다음 줄은 + 글자 + 10 (가로 깔때기와 같은 간격), 나머지는 × 1.4.
      const layout = (ls: Line[]) => {
        const ys: number[] = [];
        let y = (ls[0].scale * fontSize) / 2;
        ls.forEach((_, k) => {
          if (k > 0)
            y +=
              ls[k - 1].role === "value"
                ? fontSize + FUNNEL_LABEL_PAD
                : fontSize * 1.4;
          ys.push(y);
        });
        return { ys, h: y + (ls.at(-1)!.scale * fontSize) / 2 };
      };
      const chosen = [full, compact, compact.slice(0, 1)]
        .map((ls) => ({ ls, ...layout(ls) }))
        // (이름 + 값 두 줄은 여백을 줄여서라도 둔다 — 낮은 줄에서 값이 사라졌다.)
        .find(
          (c, k) => k === 2 || c.h + (k === 1 ? 4 : FUNNEL_LABEL_PAD * 2) <= du,
        )!;
      // 위 · 아래 여백은 줄에 남는 자리의 절반까지 — 고정 10 이면 낮은 줄에서 Top 이 Bottom 보다 아래로 갔다
      //   (Codex 판독 2026-12-01, 640 × 140). 남는 자리가 없으면 셋 다 가운데.
      const free = du - chosen.h;
      const pad = Math.max(0, Math.min(FUNNEL_LABEL_PAD, free / 2));
      const top =
        position === "top"
          ? u0 + (free < 0 ? free / 2 : pad)
          : position === "bottom"
            ? u0 + (free < 0 ? free / 2 : du - pad - chosen.h)
            : u0 + free / 2;
      if (name)
        chosen.ls.forEach((l, k) => {
          const y = top + chosen.ys[k];
          labels.push({
            kind: "text",
            x: r2(mid),
            y: r2(y),
            text: l.text,
            anchor: "middle",
            baseline: "middle",
            role: l.role,
            ...(l.role === "value" ? { weight: 600 as const } : {}),
            ...(l.scale !== 1 ? { fontScale: l.scale } : {}),
            ...ink(
              y,
              fontSize * l.scale,
              approxTextWidth(l.text, fontSize * l.scale),
            ),
          });
        });
    } else {
      // 글자 — 열 왼쪽 + 10. 이름이 열에 들어가지 않으면 열 글자를 다 뺀다 (reaviz `labelVisibility: auto`).
      const lx = u0 + FUNNEL_LABEL_PAD;
      const room = du - FUNNEL_LABEL_PAD * 2;
      const withValue =
        showValue && approxTextWidth(valueText, fontSize * valueScale) <= room;
      const rateText = rate ? fitText(rate, room, fontSize) : "";
      const rateGap = fontSize * 1.4;
      const nameGap = fontSize * 1.25;
      // 이름 첫 줄 자리 (reaviz `FunnelAxisLabel` — top: 글자 세 줄 높이, middle: 가운데 + 10, bottom: 아래 − 10).
      //   이름은 단어 사이에서 줄을 바꿔 아래로 쌓는다 (reaviz `wrapText`, 2026-12-01) — 그 아래 전환율 줄까지
      //   그림 영역 안에 드는 줄 수만, 넘치면 마지막 줄 말줄임. bottom 은 마지막 줄이 그 자리라 위로 쌓는다.
      const below = rateText ? rateGap : 0;
      const firstY =
        position === "top" ? outer.y + fontSize * 3 : mid + FUNNEL_LABEL_PAD;
      const lastY = outer.y + outer.h - FUNNEL_LABEL_PAD - below;
      const maxLines =
        position === "bottom"
          ? Math.max(
              1,
              1 +
                Math.floor(
                  (lastY -
                    (outer.y + (withValue ? fontSize * 3 : fontSize / 2))) /
                    nameGap,
                ),
            )
          : Math.max(1, 1 + Math.floor((lastY - firstY) / nameGap));
      const names = wrapWords(s.label, room, fontSize, maxLines);
      if (names.length > 0) {
        const nameY =
          position === "bottom" ? lastY - (names.length - 1) * nameGap : firstY;
        const valueY = nameY - (fontSize + FUNNEL_LABEL_PAD);
        const rateY = nameY + (names.length - 1) * nameGap + rateGap;
        const ink = (y: number, h: number, w: number) =>
          inkFor(
            lx,
            lx + w,
            Math.max(mid - (y - h / 2), y + h / 2 - mid),
            Math.max(0, Math.min(mid - (y - h / 2), y + h / 2 - mid)),
          );
        if (withValue)
          labels.push({
            kind: "text",
            x: r2(lx),
            y: r2(valueY),
            text: valueText,
            anchor: "start",
            baseline: "middle",
            role: "value",
            weight: 600,
            fontScale: valueScale,
            ...ink(
              valueY,
              fontSize * valueScale,
              approxTextWidth(valueText, fontSize * valueScale),
            ),
          });
        names.forEach((name, k) => {
          const y = nameY + k * nameGap;
          labels.push({
            kind: "text",
            x: r2(lx),
            y: r2(y),
            text: name,
            anchor: "start",
            baseline: "middle",
            role: "legend",
            ...ink(y, fontSize, approxTextWidth(name, fontSize)),
          });
        });
        if (rateText)
          labels.push({
            kind: "text",
            x: r2(lx),
            y: r2(rateY),
            text: rateText,
            anchor: "start",
            baseline: "middle",
            role: "tick",
            ...ink(rateY, fontSize, approxTextWidth(rateText, fontSize)),
          });
      }
    }
    // (글자 · 알약도 그 단계의 것이다 — 자리 배치가 무엇이든.)
    if (emphasized)
      for (let k = said; k < labels.length; k++)
        labels[k] = { ...labels[k], stay: [id] };
    const entries: ChartTarget["entries"][number][] = [
      { label: "Count", text: valueText, series: looks[i].color ?? 0 },
    ];
    if (s.rate !== null)
      entries.push({
        label: model.base === "first" ? "vs. first step" : "vs. previous step",
        text: pct(s.rate),
      });
    if (i > 0)
      entries.push({
        label: "Drop-off",
        text: input.formatValue(stages[i - 1].value - s.value),
      });
    const reach = Math.max(half[i], half[i + 1]);
    targets.push({
      id,
      ...(vertical
        ? { x: r2(mid + reach), y: r2(u0 + du / 2) }
        : { x: r2(u0 + du / 2), y: r2(mid - reach) }),
      // 히트 = 그린 조각 (겹친 모양은 바깥 층 — 안쪽 층을 덮는다). 단계 전체 띠가 아니다 — 칠이 없는 자리는 대상이 없다.
      path: pieceOf(i, 1),
      ...(keyed ? { legendKeys: [i] } : {}),
      rows: [s.row],
      title: s.label,
      entries,
    });
  });
  return sceneOf(ctx, { marks: [...marks, ...lines, ...labels], targets });
}

// ── pareto ─────────────────────────────────────────────────────────────────

export interface ParetoBar extends LabeledValue {
  share: number;
  cum: number;
  /** 기준선에 닿기까지의 막대 (누적 글자의 자리) — `highlight` 를 정하면 고른 막대. */
  hi: boolean;
}

export function paretoModel(ctx: CategoryContext): {
  bars: ParetoBar[];
  threshold: number;
  picked: ReadonlySet<number> | null;
} | null {
  const values = labelValues(ctx, true);
  if (values === null) return null;
  const threshold = Number.isFinite(ctx.props.threshold)
    ? Math.max(0, Math.min(100, ctx.props.threshold!))
    : 80;
  const ordered = sortByValue(values, sortOf(ctx.props, "descending"));
  const total = ordered.reduce((s, r) => s + r.value, 0) || 1;
  let acc = 0;
  const bars: ParetoBar[] = ordered.map((r) => {
    acc += r.value;
    return {
      ...r,
      share: (r.value / total) * 100,
      cum: (acc / total) * 100,
      hi: false,
    };
  });
  // 누적이 기준선에 닿기 전까지 (최소 1 개).
  for (let k = 0; k < bars.length; k++) {
    bars[k].hi = true;
    if (bars[k].cum >= threshold - 0.5) break;
    const next = bars[k + 1];
    if (next && next.cum > threshold + 0.5) break;
  }
  // ADR-306 Phase 6 — `highlight` 를 주면 그 막대들 (ztd pareto 와 같다 — 값으로 max).
  const picked = highlightSet(
    ctx.props.highlight,
    bars.map((b) => b.label),
    bars.map((b) => b.value),
  );
  if (picked) bars.forEach((b, k) => (b.hi = picked.has(k)));
  return { bars, threshold, picked };
}

export function paretoScene(ctx: CategoryContext) {
  const model = paretoModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (model.bars.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const ticks = [0, 50, 100];
  const left = outer.x + tickColumnWidth(ticks, String, fontSize);
  const right = outer.x + outer.w - 30;
  const fit = Math.max(
    1,
    Math.floor((right - left) / Math.max(8, ctx.metrics.minSlot)),
  );
  const bars = model.bars.slice(0, fit);
  truncated(ctx, bars.length, model.bars.length);
  const top = outer.y + fontSize;
  const bottom = outer.y + outer.h - (fontSize + 10);
  const y = linearScale([0, 100], [bottom, top]);
  // 막대 틈 · 모서리 = reaviz `BarSeries` `padding` 0.1 · `Bar` `rx` 0 (2026-12-01 기본값 맞추기 — 그전 28 % · 4).
  //   3단계 D3c — `barPadding` · `barRadius` · `barMinHeight` · `fillPattern` · `glow` · `guideBar` (`familyBarStyle`).
  const style = familyBarStyle(props, ctx.metrics);
  const band = bandLayout(
    bars.length,
    left + 4,
    right,
    style.padding,
    style.padding,
  );
  const bw = band.bandwidth;
  const radius = style.corners;
  const marks: Mark[] = [];
  const overlay: Mark[] = [];
  const targets: ChartTarget[] = [];
  const centers = bars.map((_, k) => r2(band.at(k) + bw / 2));
  const thY = r2(y(model.threshold));
  const nameY = r2(bottom + fontSize * 0.5 + 6);
  /** 누적 선의 색 — 막대 다음 계열. */
  const rise = 1 % Math.max(1, ctx.metrics.seriesCount);
  overlay.push(
    {
      kind: "line",
      x1: r2(left),
      y1: thY,
      x2: r2(right),
      y2: thY,
      role: "reference",
      dash: [3, 3],
    },
    {
      kind: "text",
      x: r2(right + 4),
      y: thY,
      text: `${model.threshold}%`,
      anchor: "start",
      baseline: "middle",
      role: "reference",
    },
  );
  bars.forEach((b, k) => {
    const box = {
      x: band.at(k),
      y: y(b.share),
      w: bw,
      h: Math.max(0, bottom - y(b.share)),
    };
    applyBarMinLength(box, b.value, "vertical", style.minHeight);
    const color = highlightColor(model.picked, k, 0);
    marks.push({
      kind: "path",
      brighten: [`row-${b.row}`],
      d: roundRectPath(box.x, box.y, box.w, box.h, radius),
      bbox: { x: r2(box.x), y: r2(box.y), w: r2(box.w), h: r2(box.h) },
      fillSeries: color,
      fillOpacity: 1,
      ...style.effects,
    });
    targets.push({
      ...(style.guide
        ? {
            guideBar: familyGuideBar(
              { x: band.at(k), y: top, w: bw, h: bottom - top },
              radius,
            ),
          }
        : {}),
      ...hoverFor(props, {
        pill: nameY,
        guide: { y0: r2(top), y1: r2(bottom) },
        points: [
          { x: centers[k], y: r2(box.y), series: color },
          { x: centers[k], y: r2(y(b.cum)), series: rise },
        ],
      }),
      id: `row-${b.row}`,
      x: centers[k],
      y: r2(Math.min(y(b.share), y(b.cum))),
      rect: {
        x: r2(band.at(k) - (band.step - bw) / 2),
        y: r2(top),
        w: r2(band.step),
        h: r2(bottom - top),
      },
      rows: [b.row],
      title: `${props.rankLabels ? `#${k + 1} · ` : ""}${b.label}`,
      entries: [
        {
          label: "Value",
          text: input.formatValue(b.value),
          series: color,
        },
        { label: "Share", text: pct(b.share) },
        { label: "Cumulative", text: pct(b.cum), series: rise },
      ],
    });
  });
  // 누적선 + 점 — 막대와 다른 계열 색 (선택은 모든 막대의 것). 기준선에 닿는 막대의 누적에 글자.
  const run = {
    strokeSeries: rise,
    ...markSelectTargets(
      props,
      bars.map((b) => `row-${b.row}`),
    ),
  };
  if (bars.length > 1)
    overlay.push({
      kind: "path",
      d: bars
        .map((b, k) => `${k === 0 ? "M" : "L"}${centers[k]},${r2(y(b.cum))}`)
        .join(""),
      bbox: {
        x: centers[0],
        y: r2(top),
        w: r2(centers[centers.length - 1] - centers[0]),
        h: r2(bottom - top),
      },
      ...run,
      strokeWidth: ctx.metrics.strokeWidth,
    });
  let lastHi = -1;
  bars.forEach((b, k) => {
    if (b.hi) lastHi = k;
  });
  bars.forEach((b, k) => {
    const cy = r2(y(b.cum));
    const rr = k === lastHi ? 3.6 : 2.4;
    overlay.push({
      kind: "path",
      ...circleShape(centers[k], cy, rr / 2, rr / 2),
      ...run,
      strokeWidth: rr,
    });
  });
  if (lastHi >= 0 && props.showValueLabels)
    overlay.push({
      kind: "text",
      x: r2(centers[lastHi] + 8),
      y: r2(y(bars[lastHi].cum) + fontSize),
      text: pct(bars[lastHi].cum),
      anchor: "start",
      baseline: "middle",
      role: "value",
    });
  const axes: AxisScene[] = [
    valueAxisY(ctx, [0, 100], ticks, y, left, right, String),
    categoryLabels(
      ctx,
      bars.map((b, k) => (props.rankLabels ? `#${k + 1}` : b.label)),
      centers,
      nameY,
    ),
  ];
  return sceneOf(ctx, { marks: [...marks, ...overlay], axes, targets });
}

// ── waterfall ──────────────────────────────────────────────────────────────

/** 앞 단계의 끝을 잇는 선 (참조 waterfall 실측 — 옅은 축 색 · 3 3). 무엇을 가리켜도 흐려진다. */
const connectorLook = (props: ChartProps) =>
  ({
    kind: "line",
    role: "axis",
    opacity: 0.35,
    dash: [3, 3],
    ...stayFor(props),
  }) as const;

/** 막대의 칠 — 총계 · 고른 증감은 강조색 (팔레트 첫 색은 빨강이라 감소와 구분되지 않는다), 나머지는 증감 색. */
const stepColor = (step: WaterfallStep, own: boolean | undefined) =>
  step.total || own
    ? {
        fill: { fillPaint: "accent" as const },
        swatch: { paint: "accent" as const },
      }
    : step.value >= 0
      ? {
          fill: { fillPaint: "positive" as const },
          swatch: { paint: "positive" as const },
        }
      : {
          fill: { fillPaint: "negative" as const },
          swatch: { paint: "negative" as const },
        };

export interface WaterfallStep {
  /** 원본 행 (끝 합계 막대는 -1) */
  row: number;
  label: string;
  value: number;
  start: number;
  end: number;
  total: boolean;
}

export function waterfallModel(
  ctx: CategoryContext,
  /** ADR-328 — 레이어 값도 값 축에 담는다 (없으면 지금 그대로). */
  layers: FamilyLayerPlan | null = null,
): { steps: WaterfallStep[]; domain: [number, number] } | null {
  const { props, rows, input } = ctx;
  const dimension = requireField(input, "Category", props.dimension);
  const metric = requireField(input, "Value", props.metric);
  const kind = fieldKey(props.kindField);
  if (!input.ok || dimension === null || metric === null) return null;
  const steps: WaterfallStep[] = [];
  let run = 0;
  rows.forEach((row, i) => {
    const raw = readNumber(row, metric);
    const t = kind === null ? "" : readLabel(row, kind).toLowerCase();
    const isTotal =
      t === "total" ||
      t === "합계" ||
      (i === 0 && props.startTotal !== false && t !== "delta");
    if (isTotal) {
      const v = Number.isFinite(raw) ? raw : run;
      steps.push({
        row: i,
        label: readLabel(row, dimension),
        value: v,
        start: 0,
        end: v,
        total: true,
      });
      run = v;
    } else {
      const v = Number.isFinite(raw) ? raw : 0;
      steps.push({
        row: i,
        label: readLabel(row, dimension),
        value: v,
        start: run,
        end: run + v,
        total: false,
      });
      run += v;
    }
  });
  // 데이터의 마지막 행이 이미 합계면 같은 막대를 또 세우지 않는다.
  if (props.endTotal === true && !(steps.length > 1 && steps.at(-1)!.total))
    steps.push({
      row: -1,
      label: "Total",
      value: run,
      start: 0,
      end: run,
      total: true,
    });
  const lo = Math.min(0, ...steps.map((s) => Math.min(s.start, s.end)));
  const hi = Math.max(0, ...steps.map((s) => Math.max(s.start, s.end)));
  const [mn, mx] = withLayerExtent(
    layers,
    lo,
    hi,
    steps.map((s) => (s.row >= 0 ? [s.row] : [])),
  );
  return { steps, domain: fitDomain(mn, mx, 3) };
}

export function waterfallScene(given: CategoryContext) {
  // ADR-328 Phase 4 — 레이어 (선 · 점). 없으면 지금 그대로.
  const layers =
    chartLayerParts()?.planFamilyLayers?.(given, "sum", baseLegend(given)) ??
    null;
  const ctx = layers?.ctx ?? given;
  const model = waterfallModel(ctx, layers);
  if (model === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  if (model.steps.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  // 3단계 D3d — 가로 방향 (reaviz `Bar` `layout` — 전수 대조 항목 13). 값이 없으면 세로 (그전 그대로).
  if (ctx.props.orientation === "horizontal")
    return waterfallHorizontalScene(ctx, model, layers);
  const { props, input } = ctx;
  const fx = input.formatValue;
  const signed = (v: number) =>
    v > 0 ? `+${fx(v)}` : v < 0 ? `−${fx(-v)}` : fx(0);
  const ticks = ticksFor(model.domain[0], model.domain[1], 3);
  const left = outer.x + tickColumnWidth(ticks, fx, fontSize);
  const right = outer.x + outer.w - 2;
  const fit = Math.max(
    1,
    Math.floor((right - left) / Math.max(8, ctx.metrics.minSlot)),
  );
  const steps = model.steps.slice(0, fit);
  truncated(ctx, steps.length, model.steps.length);
  const top = outer.y + fontSize * 1.8;
  const bottom = outer.y + outer.h - (fontSize + 10);
  const y = linearScale(model.domain, [bottom, top]);
  const nameY = r2(bottom + fontSize * 0.5 + 6);
  // 막대 틈 · 모서리 = reaviz `BarSeries` `padding` 0.1 · `Bar` `rx` 0 (2026-12-01 기본값 맞추기 — 그전 34 % · 4).
  //   3단계 D3c — 공용 Bar 옵션 (`familyBarStyle`) · 값 글자 자리 (`valueLabelPosition`).
  const style = familyBarStyle(props, ctx.metrics);
  const labelAt = chartBarOptions(props).labelPosition;
  const band = bandLayout(
    steps.length,
    left + 4,
    right,
    style.padding,
    style.padding,
  );
  const bw = band.bandwidth;
  const radius = style.corners;
  const marks: Mark[] = [];
  const lines: LineMark[] = [];
  const labels: TextMark[] = [];
  const targets: ChartTarget[] = [];
  // ADR-306 Phase 6 — `highlight` 를 주면 그 증감 막대는 계열 색 (ztd waterfall — 증감, 기본 max).
  // 합계 막대는 늘 계열 색 — 강조 칸의 항목은 증감 막대만 (`chartHighlightCandidates`).
  if (isRecordingHighlight()) {
    const changes = steps.filter((s) => !s.total);
    recordHighlightCandidates(
      changes.map((s) => s.label),
      changes.map((s) => s.value),
      false,
    );
  }
  const picked = highlightSet(
    props.highlight,
    steps.map((s) => s.label),
    steps.map((s) => (s.total ? -Infinity : s.value)),
  );
  steps.forEach((s, k) => {
    const bx = band.at(k);
    const ya = y(s.start);
    const yb = y(s.end);
    let top0 = Math.min(ya, yb);
    let h = Math.max(Math.abs(yb - ya), 1);
    // 막대가 출발 값에서 어느 쪽으로 가는가 — 합계도 값의 부호 (음수 합계는 0 아래로 — 글자를 그 끝 밖에, Codex 판독
    //   2026-12-01. 그전 합계는 늘 위로 봐 음수 합계 글자가 0 쪽에 붙었다).
    const up = s.value >= 0;
    // 최소 길이 (`barMinHeight`) — 떠 있는 막대는 출발 값 (`start`) 에서 값 쪽으로 늘린다 (시리즈 막대의 바닥선 쪽
    //   끝을 두는 규칙 — `applyBarMinLength`).
    //   늘린 끝은 그림 영역 안까지 (`top` ~ `bottom`) — 넘기면 막대 · 값 글자가 범주 이름 줄을 덮는다 (Codex 판독
    //   2026-12-01).
    if (style.minHeight > Math.abs(yb - ya)) {
      if (s.value >= 0) {
        top0 = Math.max(top, ya - style.minHeight);
        h = Math.max(h, ya - top0);
      } else {
        top0 = ya;
        h = Math.max(h, Math.min(style.minHeight, bottom - ya));
      }
    }
    const { fill, swatch } = stepColor(s, picked?.has(k));
    marks.push({
      kind: "path",
      brighten: [`step-${k}`],
      d: roundRectPath(bx, top0, bw, h, radius),
      bbox: { x: r2(bx), y: r2(top0), w: r2(bw), h: r2(h) },
      ...fill,
      ...style.effects,
    });
    if (props.connectors !== false && k + 1 < steps.length) {
      const lvl = r2(Math.round(y(s.end)) + 0.5);
      lines.push({
        ...connectorLook(props),
        x1: r2(bx + bw),
        y1: lvl,
        x2: r2(band.at(k + 1)),
        y2: lvl,
      });
    }
    // 막대가 글자보다 좁으면 값 라벨이 이웃과 포개진다 — 내지 않는다 (툴팁에 남는다).
    if (props.showValueLabels && band.step >= fontSize * 3)
      labels.push({
        kind: "text",
        x: r2(bx + bw / 2),
        // 자리 (reaviz `BarLabel` `position`): top = 값 끝 밖 (그전 그대로), center = 막대 가운데, bottom = 출발 쪽 안.
        //   아래로 가는 막대의 끝 밖 글자가 그림 바닥을 넘으면 (값 축 최솟값 — 범주 이름 줄과 겹친다) 막대 끝 안쪽, 막대가
        //   글자보다 낮으면 막대 위 (Codex 판독 2026-12-01 — `barValueLabel` 의 안으로 뒤집기와 같은 규칙).
        y: r2(
          labelAt === "center"
            ? top0 + h / 2
            : labelAt === "bottom"
              ? up
                ? top0 + h - fontSize * 0.8
                : top0 + fontSize * 0.8
              : up
                ? top0 - fontSize * 0.8
                : top0 + h + fontSize * 1.4 <= bottom
                  ? top0 + h + fontSize * 0.9
                  : h >= fontSize * 1.8
                    ? top0 + h - fontSize * 0.8
                    : top0 - fontSize * 0.8,
        ),
        text: s.total ? fx(s.value) : signed(s.value),
        anchor: "middle",
        baseline: "middle",
        role: "tick",
        weight: 500,
        ...stayFor(props, `step-${k}`),
      });
    targets.push({
      ...(style.guide
        ? {
            guideBar: familyGuideBar(
              { x: bx, y: top, w: bw, h: bottom - top },
              radius,
            ),
          }
        : {}),
      ...hoverFor(props, {
        pill: nameY,
        guide: { y0: r2(top), y1: r2(bottom) },
        points: [
          {
            x: r2(bx + bw / 2),
            y: r2(up ? top0 : top0 + h),
            series: 0,
            ...swatch,
          },
        ],
      }),
      id: `step-${k}`,
      x: r2(bx + bw / 2),
      y: r2(top0),
      rect: {
        x: r2(bx - (band.step - bw) / 2),
        y: r2(top),
        w: r2(band.step),
        h: r2(bottom - top),
      },
      rows: s.row >= 0 ? [s.row] : [],
      title: s.label,
      entries: s.total
        ? [{ label: "Total", text: fx(s.value), ...swatch }]
        : [
            {
              label: s.value >= 0 ? "Increase" : "Decrease",
              text: signed(s.value),
              ...swatch,
            },
            { label: "Cumulative", text: fx(s.end) },
          ],
    });
  });
  const axes: AxisScene[] = [
    valueAxisY(ctx, model.domain, ticks, y, left, right),
    categoryLabels(
      ctx,
      steps.map((s) => s.label),
      steps.map((_, k) => band.at(k) + bw / 2),
      nameY,
    ),
  ];
  const over = layers?.draw({
    orientation: "vertical",
    slots: steps.map((s, k) => ({
      rows: s.row >= 0 ? [s.row] : [],
      center: band.at(k) + bw / 2,
    })),
    value: y,
    targets,
  });
  return sceneOf(ctx, {
    marks: [...lines, ...marks, ...(over?.marks ?? []), ...labels],
    axes,
    targets: over?.targets ?? targets,
    legend: layers?.legend,
  });
}

/**
 * waterfall 가로 (3단계 D3d) — 단계가 위에서 아래로, 값 축은 아래 (`valueAxisX`), 단계 이름은 왼쪽 열 (lollipop 가로와
 * 같은 자리). 막대 · 연결선 · 값 글자 · 최소 길이 · 배경 막대는 세로와 같은 규칙을 축만 바꿔 쓴다: 증가는 오른쪽으로,
 * 감소는 왼쪽으로, 연결선은 앞 단계의 끝 값에서 세로 점선.
 */
function waterfallHorizontalScene(
  ctx: CategoryContext,
  model: NonNullable<ReturnType<typeof waterfallModel>>,
  layers: FamilyLayerPlan | null,
) {
  const { outer, fontSize } = ctx.frame;
  const { props, input } = ctx;
  const fx = input.formatValue;
  const signed = (v: number) =>
    v > 0 ? `+${fx(v)}` : v < 0 ? `−${fx(-v)}` : fx(0);
  const style = familyBarStyle(props, ctx.metrics);
  const labelAt = chartBarOptions(props).labelPosition;
  const bottomRoom = fontSize + 8;
  const top = outer.y + 4;
  const bottom = outer.y + outer.h - bottomRoom;
  const minStep = Math.max(8, ctx.metrics.minSlot);
  const fit = Math.max(1, Math.floor((bottom - top) / minStep));
  const steps = model.steps.slice(0, fit);
  truncated(ctx, steps.length, model.steps.length);
  const textOf = (st: WaterfallStep) =>
    st.total ? fx(st.value) : signed(st.value);
  const labelW = Math.min(
    outer.w * 0.32,
    Math.max(...steps.map((st) => approxTextWidth(st.label, fontSize)), 24) +
      10,
  );
  // 값 글자가 막대 끝 밖 (Top) 이면 양쪽에 그 폭을 비운다 — 감소는 왼쪽 밖. 좁은 차트에서는 값 축 폭의 40 % 까지만
  //   (양쪽 글자 자리가 값 축보다 넓으면 범위가 뒤집혀 막대가 차트 밖으로 나갔다 — Codex 판독 2026-12-01). 그래도
  //   글자가 밖으로 나가면 아래에서 막대 안으로 뒤집는다.
  const left = outer.x + labelW + 6;
  const right = outer.x + outer.w;
  const pad = Math.min(
    props.showValueLabels && labelAt === "top"
      ? Math.max(
          ...steps.map((st) => approxTextWidth(textOf(st), fontSize)),
          10,
        ) + 10
      : 8,
    Math.max(0, (right - left) * 0.4),
  );
  const x = linearScale(model.domain, [left + pad, right - pad]);
  const band = bandLayout(
    steps.length,
    top,
    bottom,
    style.padding,
    style.padding,
  );
  const bh = band.bandwidth;
  const radius = style.corners;
  const marks: Mark[] = [];
  const lines: LineMark[] = [];
  const labels: TextMark[] = [];
  const targets: ChartTarget[] = [];
  if (isRecordingHighlight()) {
    const changes = steps.filter((st) => !st.total);
    recordHighlightCandidates(
      changes.map((st) => st.label),
      changes.map((st) => st.value),
      false,
    );
  }
  const picked = highlightSet(
    props.highlight,
    steps.map((st) => st.label),
    steps.map((st) => (st.total ? -Infinity : st.value)),
  );
  steps.forEach((st, k) => {
    const by = band.at(k);
    const xa = x(st.start);
    const xb = x(st.end);
    let left0 = Math.min(xa, xb);
    let w = Math.max(Math.abs(xb - xa), 1);
    const up = st.value >= 0;
    // 늘린 끝은 값 축 범위 안까지 (세로와 같다) — 양 끝 `pad` 는 끝 밖 값 글자 자리라 막대가 들어가면 글자가 이름 열
    //   · 차트 밖으로 밀린다 (Codex 판독 2026-12-01).
    if (style.minHeight > Math.abs(xb - xa)) {
      if (st.value >= 0) {
        left0 = xa;
        w = Math.max(w, Math.min(style.minHeight, right - pad - xa));
      } else {
        left0 = Math.max(left + pad, xa - style.minHeight);
        w = Math.max(w, xa - left0);
      }
    }
    const { fill, swatch } = stepColor(st, picked?.has(k));
    marks.push({
      kind: "path",
      brighten: [`step-${k}`],
      d: roundRectPath(left0, by, w, bh, radius),
      bbox: { x: r2(left0), y: r2(by), w: r2(w), h: r2(bh) },
      ...fill,
      ...style.effects,
    });
    if (props.connectors !== false && k + 1 < steps.length) {
      const lvl = r2(Math.round(x(st.end)) + 0.5);
      lines.push({
        ...connectorLook(props),
        x1: lvl,
        y1: r2(by + bh),
        x2: lvl,
        y2: r2(band.at(k + 1)),
      });
    }
    labels.push({
      kind: "text",
      x: r2(outer.x + labelW),
      y: r2(by + bh / 2),
      text: fitText(st.label, labelW - 4, fontSize),
      anchor: "end",
      baseline: "middle",
      role: "tick",
    });
    // 막대가 글자 줄보다 낮으면 값 글자가 이웃과 포개진다 — 내지 않는다 (툴팁에 남는다).
    if (props.showValueLabels && band.step >= fontSize * 1.2) {
      const end = left0 + w;
      const tw = approxTextWidth(textOf(st), fontSize);
      // 끝 밖 (Top) 글자가 차트 오른쪽 · 이름 열을 넘으면 막대 끝 안쪽, 막대가 글자보다 좁으면 경계에 붙인다
      //   (시리즈 막대 `barValueLabel` 의 안으로 뒤집기와 같은 규칙 — Codex 판독 2026-12-01).
      //   값 축이 글자보다 좁으면 어디에도 들어가지 않는다 — 내지 않는다 (툴팁에 남는다 — 세로의 좁은 칸과 같다).
      const fits = right - left >= tw;
      const outside = (): [number, "start" | "end"] | null =>
        up
          ? end + 6 + tw <= right
            ? [end + 6, "start"]
            : w >= tw + 8
              ? [end - 4, "end"]
              : fits
                ? [right, "end"]
                : null
          : left0 - 6 - tw >= left
            ? [left0 - 6, "end"]
            : w >= tw + 8
              ? [left0 + 4, "start"]
              : fits
                ? [left, "start"]
                : null;
      const place: [number, "start" | "middle" | "end"] | null =
        labelAt === "center"
          ? [left0 + w / 2, "middle"]
          : labelAt === "bottom"
            ? up
              ? [left0 + 4, "start"]
              : [end - 4, "end"]
            : outside();
      if (place !== null)
        labels.push({
          kind: "text",
          x: r2(place[0]),
          y: r2(by + bh / 2),
          text: textOf(st),
          anchor: place[1],
          baseline: "middle",
          role: "tick",
          weight: 500,
          ...stayFor(props, `step-${k}`),
        });
    }
    targets.push({
      ...(style.guide
        ? {
            guideBar: familyGuideBar(
              { x: left, y: by, w: right - left, h: bh },
              radius,
            ),
          }
        : {}),
      id: `step-${k}`,
      x: r2(up ? left0 + w : left0),
      y: r2(by),
      rect: {
        x: r2(left),
        y: r2(by - (band.step - bh) / 2),
        w: r2(right - left),
        h: r2(band.step),
      },
      rows: st.row >= 0 ? [st.row] : [],
      title: st.label,
      entries: st.total
        ? [{ label: "Total", text: fx(st.value), ...swatch }]
        : [
            {
              label: st.value >= 0 ? "Increase" : "Decrease",
              text: signed(st.value),
              ...swatch,
            },
            { label: "Cumulative", text: fx(st.end) },
          ],
    });
  });
  const axes: AxisScene[] = [
    valueAxisX(
      ctx,
      model.domain,
      x,
      top,
      bottom,
      Math.max(2, Math.round((right - left) / 120)),
    ),
  ];
  const over = layers?.draw({
    orientation: "horizontal",
    slots: steps.map((st, k) => ({
      rows: st.row >= 0 ? [st.row] : [],
      center: band.at(k) + bh / 2,
    })),
    value: x,
    targets,
  });
  labels.push(
    ...moreByAxis(
      model.steps.length - steps.length,
      axes[0].ticks,
      [outer.x, outer.x + labelW],
      fontSize,
    ),
  );
  return sceneOf(ctx, {
    marks: [...lines, ...marks, ...(over?.marks ?? []), ...labels],
    axes,
    targets: over?.targets ?? targets,
    legend: layers?.legend,
  });
}
