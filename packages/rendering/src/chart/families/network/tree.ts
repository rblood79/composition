/**
 * ADR-306 Phase 5 — treemap · sunburst (breakdown §2.2 #33 · #34). 뜻은 ztd-charts 0.5.0 (`3c4376c`, MIT —
 * `src/charts/treemap.tsx` · `sunburst.tsx`) 을 따른다: 계층의 비율을 넓이 · 각도로. 칠은 가장 위 묶음마다 팔레트 색
 * (reaviz — 사용자 결정 2026-11-30, 그전 중립 + 가장 큰 잎 accent), `highlight` 를 주면 고른 잎 밖이 옅다. 칸 안
 * 이름은 그 칠의 해석된 색에서 대비 큰 쪽 (`TextMark.inkOn` — 검정 · 흰색, `ink.ts`), 옅은 칸은 바탕 글자 색.
 *
 * - treemap: squarify · 형제 사이 틈 2px · 위 단계 머리글 (칸이 충분할 때) · 기본 정렬 큰 순서.
 * - sunburst: 깊이마다 고리 하나 · 가운데 구멍 = 100 − `arcWidth` % · 바깥 고리 잎은 바깥 이름표 (양쪽으로
 *   밀어내기), 안쪽 조각은 이름이 들어갈 때만 · 기본 정렬 데이터 순서.
 */
import { chartArcHolePercent } from "../../arcWidth";
import { chartDrillOn } from "../../brushKinds";
import { chartSelecting } from "../../selection";
import { hasHighlight, highlightIndex } from "../../highlight";
import { approxTextWidth, r2 } from "../../scales";
import type {
  ChartPaintRole,
  ChartProps,
  ChartTarget,
  Mark,
  PathMark,
  RectMark,
  TextMark,
} from "../../types";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  seriesLegend,
  sortOf,
  type CategoryContext,
} from "../category/common";
import {
  fieldKey,
  numberOption,
  readLabel,
  readNumber,
  requireField,
} from "../fields";
import { dodgeVertical, fitText, wrapWords } from "../shapes";
import { polarXY, ringArcPath } from "./flow";
import { gradientAlphaAt, shapeFillGradient } from "../../marks/gradientStops";
import {
  chartItemLooks,
  withItemLook,
  type ChartItemLook,
} from "../../marks/itemLook";
import { chartPathIdentity } from "../../presentation";
import {
  binaryTiles,
  buildTree,
  drillTree,
  leaves,
  partitionAngles,
  sliceTiles,
  sortTree,
  squarify,
  treeHeight,
  treeOpens,
  treePathKey,
  type Box,
  type TreeNode,
} from "./hierarchy";

export const pct = (v: number) =>
  Number.isFinite(v) ? `${Math.round(v * 10) / 10}%` : "-";

export interface TreeModel {
  /** 보는 가지 (드릴다운을 켜지 않으면 전체). */
  root: TreeNode;
  /** 전체 트리 — 색을 정한다. */
  whole: TreeNode;
  /** 가장 큰 잎 (강조). */
  top: TreeNode | null;
}

/** 경로 필드 키 (등록된 것만, 순서 유지). */
export function pathKeys(props: ChartProps): string[] {
  const refs = Array.isArray(props.pathFields) ? props.pathFields : [];
  return refs.map((ref) => fieldKey(ref)).filter((k): k is string => !!k);
}

export function treeModel(
  ctx: CategoryContext,
  fallbackSort: "none" | "descending",
): TreeModel | null {
  const { props, rows, input } = ctx;
  const keys = pathKeys(props);
  if (keys.length === 0)
    input.error("role.missing", "Path fields are required", "Path");
  const valueKey = requireField(input, "Value", props.metric);
  if (!input.ok) return null;
  const { root: whole, excluded } = buildTree(
    rows.map((row) => keys.map((k) => readLabel(row, k))),
    rows.map((row) => readNumber(row, valueKey)),
  );
  if (excluded > 0)
    input.warning(
      "values.excluded",
      `${excluded} rows have no value or a negative value`,
      String(excluded),
    );
  sortTree(whole, sortOf(props, fallbackSort));
  const root = chartDrillOn(props)
    ? drillTree(
        whole,
        props.drill?.path ?? [],
        numberOption(props.drillDepth, Infinity, 1, 8),
      )
    : whole;
  let top: TreeNode | null = null;
  for (const leaf of leaves(root))
    if (leaf !== root && leaf.value > 0 && (!top || leaf.value > top.value))
      top = leaf;
  // ADR-306 Phase 6 — `highlight`: 잎 이름 · 값 (ztd treemap · sunburst 와 같다 — 기본 max).
  if (hasHighlight(props.highlight)) {
    const all = leaves(root).filter((l) => l !== root);
    const k = highlightIndex(
      props.highlight,
      all.map((l) => l.label),
      all.map((l) => l.value),
      -1,
    );
    top = k >= 0 ? all[k] : null;
  }
  return { root, whole, top };
}

/**
 * 칠 — 가장 위 묶음 (깊이 1 조상) 마다 팔레트 색 (reaviz `TreeMap` · `Sunburst` — 사용자 결정 2026-11-30, 그전 중립 +
 * 강조 하나). 묶음이 없는 평평한 트리는 잎마다 다른 색. `highlight` 를 주면 그 잎 (sunburst 는 조상도) 밖은 옅게.
 * ADR-352 Phase 7-B — 경로에 적은 색 (`seriesConfig`) 은 하위가 물려받고 (가까운 쪽이 이긴다), 무늬 · 이어지는 색은 그
 * 조각만.
 */
function branchPaint(
  ctx: CategoryContext,
  model: Pick<TreeModel, "whole">,
): {
  color: (n: TreeNode) => number;
  look: (n: TreeNode) => ChartItemLook | undefined;
  /** 툴팁 견본 — 색을 적은 가지는 그 색, 아니면 강조 · 중립. */
  swatch: (
    n: TreeNode,
    hot: boolean,
  ) => { series: number } | { paint: ChartPaintRole };
  dim: (hot: boolean) => number;
} {
  const palette = Math.max(1, ctx.metrics.seriesCount);
  const picked = hasHighlight(ctx.props.highlight);
  const looks = chartItemLooks(ctx.props, palette);
  const look = (n: TreeNode) =>
    looks.size > 0
      ? looks.get(chartPathIdentity(JSON.parse(treePathKey(n))))
      : undefined;
  const read = (n: TreeNode) => {
    let q = n.from ?? n;
    let given = look(q)?.paletteIndex;
    while (q.parent && q.parent.depth > 0) {
      q = q.parent;
      given ??= look(q)?.paletteIndex;
    }
    return { given, top: q };
  };
  return {
    color: (n) => {
      const { given, top } = read(n);
      return given ?? Math.max(0, model.whole.children.indexOf(top)) % palette;
    },
    look,
    swatch: (n, hot) => {
      const { given } = read(n);
      return given === undefined
        ? { paint: hot ? "accent" : "neutral" }
        : { series: given };
    },
    dim: (hot) => (picked && !hot ? 0.35 : 1),
  };
}

/** 툴팁 제목 — 뿌리 아래 첫 묶음부터 이 칸까지 전체 경로 (reaviz `TreeMapRect` · `SunburstArc`, 사용자 2026-11-30). */
const titleOf = (given: TreeNode): string => {
  const n = given.from ?? given;
  return n.parent && n.parent.depth > 0
    ? `${titleOf(n.parent)} › ${n.label}`
    : n.label;
};

/**
 * ADR-352 Phase 5 — 가지 범례 (`branchLegend`): 보는 가지의 하위 가지마다 항목 하나, 값은 그 합 · 비율. 색이 아니라 항목으로
 * 잇는다 (`focusKey`) — 들어간 가지 안은 모두 같은 색이다. 들어갈 수 있는 항목의 `id` 는 그 가지의 key 다.
 */
function withBranchLegend(ctx: CategoryContext, model: TreeModel) {
  if (ctx.props.branchLegend !== true)
    return { legend: null, ctx, keyOf: null };
  const paint = branchPaint(ctx, model);
  const placed = seriesLegend(
    {
      ...ctx,
      props: {
        ...ctx.props,
        showLegend: true,
        legendValues: ctx.props.legendValues ?? "both",
      },
    },
    model.root.children.flatMap((n, i) =>
      n.value > 0
        ? [
            {
              label: n.label,
              seriesIndex: paint.color(n),
              amount: n.value,
              focusKey: i,
              ...(chartDrillOn(ctx.props) && treeOpens(n)
                ? { id: treePathKey(n) }
                : {}),
            },
          ]
        : [],
    ),
  );
  return {
    legend: placed.legend && {
      ...placed.legend,
      items: placed.legend.items.map((item) => {
        const { swatch } = item;
        const branch = model.root.children[item.focusKey!];
        const { x, y, w } = swatch;
        return {
          ...item,
          swatch: withItemLook(
            swatch,
            // (treemap 은 잎만 그린다 — 묶음에 적은 무늬는 그림에 없다.)
            ctx.props.chartType === "treemap" && branch.children.length > 0
              ? undefined
              : paint.look(branch),
            swatch.seriesIndex,
            [x, y],
            [x + w, y],
          ),
        };
      }),
    },
    ctx: placed.ctx,
    /** 이 노드가 든 항목. */
    keyOf: (n: TreeNode) => {
      let q = n;
      while (q.parent?.parent) q = q.parent;
      return { legendKey: q.index };
    },
  };
}

/** 누르면 들어가는 key — 드릴다운이 누르기를 받을 때만 (선택 · 실행 key 의 자리). */
const openKey = (n: TreeNode | null) =>
  n?.parent && treeOpens(n) ? { selectKey: treePathKey(n) } : {};

// ── treemap ─────────────────────────────────────────────────────────────

/**
 * 칸 사이 틈 · 묶음 머리글 높이 · 묶음 안쪽 여백 기본 (px) — reaviz `TreeMap` `paddingInner` 5 · `paddingTop` 30 ·
 * `paddingOuter` 5 (2026-12-01 기본값 맞추기 — 그전 2 · 글자 1.5 줄 · 0). `tilePadding` · `tilePaddingTop` ·
 * `tilePaddingOuter` 가 바꾼다. 맨 바깥 (뿌리) 에는 머리글 · 여백을 두지 않는다 — 차트 상자가 그 자리다.
 */
export const TREEMAP_TILE_PADDING = 5;
export const TREEMAP_HEADER_HEIGHT = 30;
export const TREEMAP_GROUP_PADDING = 5;
const GAP = TREEMAP_TILE_PADDING;

export interface TreemapCell {
  node: TreeNode;
  rect: Box;
}

/** 크기 의존 배치 — 잎 칸 + 머리글 상자. 칸 넓이 합 = 그림 넓이 (틈은 칸에서 뺀다). */
export function treemapLayout(
  model: TreeModel,
  plot: Box,
  head: number,
  gap = GAP,
  /** 묶음 안쪽 여백 (px — reaviz `TreeMap` `paddingOuter`, 2026-12-01). 머리글 아래 · 묶음 네 변. */
  outer = 0,
  tile = squarify,
): { cells: TreemapCell[]; groups: TreemapCell[] } {
  const cells: TreemapCell[] = [];
  const groups: TreemapCell[] = [];
  const grouped = model.root.children.some((c) => c.children.length > 0);
  const place = (node: TreeNode, box: Box) => {
    const rects = tile(
      node.children.map((k) => k.value),
      box,
    );
    node.children.forEach((k, j) => {
      const r = rects[j];
      if (k.children.length) {
        const h = grouped && r.h > head + 18 && r.w > 40 ? head : 0;
        groups.push({ node: k, rect: r });
        // 안쪽 여백은 묶음이 그만큼 클 때만 (칸이 사라지지 않게).
        const o = r.w > outer * 2 + 4 && r.h - h > outer * 2 + 4 ? outer : 0;
        place(k, {
          x: r.x + o,
          y: r.y + h + o,
          w: r.w - o * 2,
          h: r.h - h - o * 2,
        });
      } else cells.push({ node: k, rect: r });
    });
  };
  place(model.root, {
    x: plot.x,
    y: plot.y,
    w: plot.w + gap,
    h: plot.h + gap,
  });
  return { cells, groups };
}

export function treemapScene(given: CategoryContext) {
  const selecting = chartSelecting(given.props);
  const model = treeModel(given, "descending");
  if (model === null) return invalidScene(given);
  const { legend, ctx, keyOf } = withBranchLegend(given, model);
  const press = given.props.drill?.press === true;
  const { outer, fontSize } = ctx.frame;
  const total = model.root.value;
  if (!(total > 0) || outer.w <= 0 || outer.h <= 0) return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  // 묶음 머리글 높이 · 안쪽 여백 — reaviz `TreeMap` `paddingTop` · `paddingOuter` (2026-12-01).
  const head = numberOption(props.tilePaddingTop, TREEMAP_HEADER_HEIGHT, 0, 60);
  const gap = numberOption(props.tilePadding, GAP, 0, 20);
  const inset = numberOption(
    props.tilePaddingOuter,
    TREEMAP_GROUP_PADDING,
    0,
    20,
  );
  const { cells, groups } = treemapLayout(
    model,
    outer,
    head,
    gap,
    inset,
    props.tileLayout === "binary"
      ? binaryTiles
      : props.tileLayout === "slice"
        ? sliceTiles
        : squarify,
  );
  // 칸 안 글자 가로 자리 — reaviz `TreeMapLabel` `placement` (start · middle · end, 2026-12-01).
  const align =
    props.tileLabelAlign === "middle" || props.tileLabelAlign === "end"
      ? props.tileLabelAlign
      : "start";
  const paint = branchPaint(ctx, model);
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  const labels = props.showValueLabels !== false;
  const shareOnly = props.labelKey === "value";
  let hidden = 0;
  cells.forEach((c, i) => {
    const w = c.rect.w - gap;
    const h = c.rect.h - gap;
    if ((w < 1 || h < 1) && !props.everyTarget) {
      if (c.node.value > 0) hidden++;
      return;
    }
    const hot = c.node === model.top;
    const rect: RectMark = {
      kind: "rect",
      brighten: [`leaf-${i}`],
      x: r2(c.rect.x),
      y: r2(c.rect.y),
      w: r2(w),
      h: r2(h),
      seriesIndex: paint.color(c.node),
      ...keyOf?.(c.node),
      ...(paint.dim(hot) < 1 ? { fillOpacity: paint.dim(hot) } : {}),
    };
    const look = paint.look(c.node);
    marks.push(
      withItemLook(
        rect,
        look,
        rect.seriesIndex,
        [rect.x, rect.y],
        [rect.x, r2(rect.y + rect.h)],
      ),
    );
    const share = pct((c.node.value / total) * 100);
    // (잘린 금액은 다른 수로 읽힌다 — 다 들어가지 않으면 적지 않는다.)
    const amountOf = (room: number) => {
      if (props.labelAmount !== true) return fitText(share, room, fontSize);
      const amount = fx(c.node.value);
      return approxTextWidth(amount, fontSize) <= room ? amount : "";
    };
    // 칸 안 글자 — 팔레트 칠 위 대비 큰 쪽 (흰 · 검정), 흐린 칸 · 무늬 칸은 바탕 글자 색 (흐린 칠 · 무늬 틈은 바탕이다).
    const ink =
      paint.dim(hot) < 1 || look?.pattern ? {} : { inkOn: rect.seriesIndex };
    if (labels) {
      const pad = Math.min(7, fontSize * 0.6);
      const room = w - pad * 2;
      const one = h >= fontSize + 10 && room >= fontSize * 2;
      // 칸에 들어가는 줄 수 — 줄 간격 1.3 글자 (두 줄 = 2.6 글자 + 8, 그전 값 그대로).
      const lineH = fontSize * 1.3;
      const fits = one ? Math.max(1, Math.floor((h - 8) / lineH)) : 0;
      // 이름은 단어 사이에서 줄을 바꾼다 (reaviz `TreeMapLabel` `wrap` 기본 true — `wrapText`, 2026-12-01). 비율
      //   한 줄 자리를 남기고, 넘치면 마지막 줄을 말줄임한다 (reaviz 는 글자를 다 뺀다 — 여기서는 남긴다).
      const lines = !one
        ? []
        : shareOnly
          ? [amountOf(room)].filter((text) => text !== "")
          : wrapWords(c.node.label, room, fontSize, Math.max(1, fits - 1));
      const tx =
        align === "middle"
          ? c.rect.x + w / 2
          : align === "end"
            ? c.rect.x + w - pad
            : c.rect.x + pad;
      const anchor =
        align === "middle" ? "middle" : align === "end" ? "end" : "start";
      const line = (text: string, k: number) =>
        texts.push({
          kind: "text",
          x: r2(tx),
          y: r2(c.rect.y + pad + fontSize / 2 + k * lineH),
          text,
          anchor,
          baseline: "middle",
          role: "value",
          ...ink,
          ...(keyOf ? { colorKey: keyOf(c.node).legendKey } : {}),
        });
      lines.forEach(line);
      if (!shareOnly && lines.length > 0 && lines.length + 1 <= fits) {
        const second = amountOf(room);
        if (second) line(second, lines.length);
      }
    }
    targets.push({
      id: `leaf-${i}`,
      x: r2(c.rect.x + w / 2),
      y: r2(c.rect.y),
      rect: { x: rect.x, y: rect.y, w: rect.w, h: rect.h },
      rows: c.node.rows,
      // (들어갈 수 없는 칸을 누르면 그 묶음으로 — 칸이 묶음을 다 덮어 머리글만 남는다.)
      ...(press
        ? openKey(treeOpens(c.node) ? c.node : c.node.parent)
        : selecting
          ? { selectKey: treePathKey(c.node) }
          : {}),
      ...(keyOf ? { legendKeys: [keyOf(c.node).legendKey] } : {}),
      title: titleOf(c.node),
      entries: [
        {
          label: "Value",
          text: fx(c.node.value),
          ...paint.swatch(c.node, hot),
        },
        { label: "Share", text: share },
      ],
    });
  });
  for (const g of groups) {
    // 머리글 자리가 글자보다 낮으면 (`tilePaddingTop` 을 줄인 차트) 머리글 글자를 쓰지 않는다.
    if (!(g.rect.h > head + 18 && g.rect.w > 40) || head < fontSize) continue;
    const text = fitText(
      `${g.node.label} ${pct((g.node.value / total) * 100)}`,
      g.rect.w - gap - 2,
      fontSize,
    );
    if (press)
      targets.push({
        id: `group-${treePathKey(g.node)}`,
        x: r2(g.rect.x + g.rect.w / 2),
        y: r2(g.rect.y),
        rect: {
          x: r2(g.rect.x),
          y: r2(g.rect.y),
          w: r2(g.rect.w - gap),
          h: r2(head),
        },
        rows: leaves(g.node).flatMap((leaf) => leaf.rows),
        ...openKey(g.node),
        title: titleOf(g.node),
        entries: [
          {
            label: "Value",
            text: fx(g.node.value),
            ...paint.swatch(g.node, false),
          },
          { label: "Share", text: pct((g.node.value / total) * 100) },
        ],
      });
    if (text)
      texts.push({
        kind: "text",
        ...(keyOf ? { colorKey: keyOf(g.node).legendKey } : {}),
        x: r2(g.rect.x + 1),
        y: r2(g.rect.y + head / 2 - 1),
        text,
        anchor: "start",
        baseline: "middle",
        role: "tick",
      });
  }
  if (hidden > 0)
    input.warning(
      "budget.rowsTruncated",
      `${hidden} items are too small to draw`,
      String(hidden),
    );
  return sceneOf(ctx, { marks: [...marks, ...texts], targets, legend });
}

// ── sunburst ────────────────────────────────────────────────────────────

/**
 * 고리 조각 가운데에 가로로 쓰는 이름의 최대 폭 (ztd `labelRoom`) — 높이 h 인 글자 상자의 네 모서리가
 * 조각 가장자리에서 pad 만큼 안쪽에 드는 가장 큰 폭. 이분 탐색 12 회.
 */
export function labelRoom(
  r0: number,
  r1: number,
  a0: number,
  a1: number,
  h: number,
  pad: number,
): number {
  const rm = (r0 + r1) / 2;
  const mid = (a0 + a1) / 2;
  const [px, py] = polarXY(0, 0, rm, mid);
  const half = (a1 - a0) / 2 - pad / rm;
  const fits = (w: number) => {
    if (
      Math.hypot(
        Math.max(Math.abs(px) - w / 2, 0),
        Math.max(Math.abs(py) - h / 2, 0),
      ) <
      r0 + pad
    )
      return false;
    for (const x of [px - w / 2, px + w / 2])
      for (const y of [py - h / 2, py + h / 2]) {
        if (Math.hypot(x, y) > r1 - pad) return false;
        const off = Math.atan2(x, -y) - mid;
        if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > half)
          return false;
      }
    return true;
  };
  if (half <= 0 || !fits(0)) return 0;
  let lo = 0;
  let hi = 2 * r1;
  for (let k = 0; k < 12; k++) {
    const w = (lo + hi) / 2;
    if (fits(w)) lo = w;
    else hi = w;
  }
  return lo;
}

/**
 * 조각 이름의 방향과 폭 — 온전히 들어가면 가로, 아니면 호를 따라 (tangent) · 반지름을 따라 (radial) 돌린 것 가운데
 * 가장 넓은 쪽. 각은 거꾸로 서지 않게 −90 ~ 90 도로 접는다.
 */
function arcLabel(
  r0: number,
  r1: number,
  a0: number,
  a1: number,
  h: number,
  need: number,
): { room: number; angle: number } {
  const room = labelRoom(r0, r1, a0, a1, h, 3);
  if (room >= need) return { room, angle: 0 };
  const mid = (a0 + a1) / 2;
  const half = (a1 - a0) / 2;
  const upright = (deg: number) => {
    const d = ((((deg + 90) % 180) + 180) % 180) - 90;
    return r2(d);
  };
  const deg = (mid * 180) / Math.PI;
  const side = Math.PI / 2;
  return [
    { room, angle: 0 },
    { room: labelRoom(r0, r1, -half, half, h, 3), angle: upright(deg) },
    {
      room: labelRoom(r0, r1, side - half, side + half, h, 3),
      angle: upright(deg - 90),
    },
  ].reduce((best, c) => (c.room > best.room + 1 ? c : best));
}

/**
 * 고리 조각 (중심 `cx`,`cy` · 반지름 `r0` ~ `r1` · 각 `a0` ~ `a1`, 12 시 = 0 시계 방향 — `polarXY`) 의 상자. 끝은
 * 두 끝 각의 네 꼭짓점과 사이에 든 3 · 6 · 9 · 12 시 방향의 바깥 점.
 */
export function sectorBounds(
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  a0: number,
  a1: number,
): { x: number; y: number; w: number; h: number } {
  const pts: [number, number][] = [
    polarXY(cx, cy, r0, a0),
    polarXY(cx, cy, r0, a1),
    polarXY(cx, cy, r1, a0),
    polarXY(cx, cy, r1, a1),
  ];
  const quarter = Math.PI / 2;
  for (let k = Math.ceil(a0 / quarter); k * quarter <= a1; k++)
    pts.push(polarXY(cx, cy, r1, k * quarter));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x: r2(x),
    y: r2(y),
    w: r2(Math.max(...xs) - x),
    h: r2(Math.max(...ys) - y),
  };
}

/** 바깥 이름이 조각의 옆이 아니라 위 · 아래에 서는 각. */
const nearVertical = (mid: number) => Math.abs(Math.sin(mid)) < 0.18;

export function sunburstScene(given: CategoryContext) {
  const selecting = chartSelecting(given.props);
  const model = treeModel(given, "none");
  if (model === null) return invalidScene(given);
  const { legend, ctx, keyOf } = withBranchLegend(given, model);
  const press = given.props.drill?.press === true;
  const { outer, fontSize } = ctx.frame;
  const total = model.root.value;
  if (!(total > 0) || outer.w <= 0 || outer.h <= 0) return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  const levels = Math.max(1, treeHeight(model.root));
  const arcs = partitionAngles(model.root);
  // 강조 = 가장 큰 잎과 그 조상.
  const hot = new Set<TreeNode>();
  for (let q = model.top; q && q.depth > 0; q = q.parent) hot.add(q);
  const paint = branchPaint(ctx, model);
  const labels = props.showValueLabels !== false;
  const outerLeaves = arcs.filter(
    (a) => a.depth === levels && !a.node.children.length && a.node.value > 0,
  );
  const outsideText = (a: (typeof arcs)[number]) =>
    `${a.node.label} ${props.labelAmount === true ? fx(a.node.value) : pct((a.node.value / total) * 100)}`;
  // (바깥 이름을 조각 안에 적으면 바깥 자리를 비우지 않아 원이 커진다.)
  const outside = labels && props.labelInside !== true;
  const labelW = outside
    ? Math.min(
        outer.w * 0.3,
        outerLeaves.reduce(
          (m, a) => Math.max(m, approxTextWidth(outsideText(a), fontSize)),
          0,
        ) + 14,
      )
    : 0;
  // 맨 위 · 아래 (`nearVertical`) 의 바깥 이름은 조각 위 · 아래 줄에 선다 — 그 줄의 높이를 남긴다.
  const capped =
    labelW >= fontSize * 3 &&
    outerLeaves.some((a) => nearVertical((a.a0 + a.a1) / 2));
  const R = Math.max(
    8,
    Math.min(
      outer.h / 2 - (capped ? fontSize * 1.2 : 4),
      (outer.w - 2 * labelW) / 2,
    ),
  );
  const cx = outer.x + outer.w / 2;
  const cy = outer.y + outer.h / 2;
  // 가운데 구멍 = 100 − 호 두께 % (`arcWidth.ts` — 기본 Thick 60 %, 「Full」 은 구멍 없음).
  const holeRatio = chartArcHolePercent("sunburst", props) / 100;
  const hole = R * holeRatio;
  const ring = (R - hole) / levels;
  const radii = (d: number): [number, number] => [
    hole + ring * (d - 1) + (d > 1 ? 1.5 : 0),
    hole + ring * d,
  ];
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  let hidden = 0;
  arcs.forEach((a, i) => {
    if (!(a.a1 - a.a0 > 0) && !props.everyTarget) return;
    const [r0, r1] = radii(a.depth);
    const rm = (r0 + r1) / 2;
    // 형제 사이 틈 — 가운데 반지름에서 1.5px (조각이 그보다 좁으면 틈 없이).
    const gap = (a.a1 - a.a0) * rm > 4 ? 0.75 / rm : 0;
    const a0 = a.a0 + gap;
    const a1 = a.a1 - gap;
    if ((a1 - a0) * r1 < 0.5 && !props.everyTarget) {
      hidden++;
      return;
    }
    const d = ringArcPath(cx, cy, r0, r1, a0, a1);
    if (!d && !props.everyTarget) return;
    const isHot = hot.has(a.node);
    // 세로 gradient (reaviz `SunburstArc` `gradient` — 5단계 D5d, 기본 꺼짐) — 조각 자기 상자 기준 (reaviz
    //   `objectBoundingBox`), 강조 밖 흐리기는 stop 에 곱한다.
    const look = paint.look(a.node);
    const color = paint.color(a.node);
    const box =
      props.shapeGradient || look
        ? sectorBounds(cx, cy, r0, r1, a0, a1)
        : { x: 0, y: 0, w: 0, h: 0 };
    // (이어지는 색을 적은 조각은 그 색의 변화가 앞선다.)
    const fillGradient =
      props.shapeGradient && !look?.ramp
        ? shapeFillGradient(box, paint.dim(isHot))
        : undefined;
    const arc: PathMark = {
      kind: "path",
      brighten: [`arc-${i}`],
      d,
      bbox: {
        x: r2(cx - r1),
        y: r2(cy - r1),
        w: r2(r1 * 2),
        h: r2(r1 * 2),
      },
      fillSeries: color,
      ...keyOf?.(a.node),
      ...(fillGradient ? { fillGradient } : { fillOpacity: paint.dim(isHot) }),
      fillRule: "evenodd",
    };
    marks.push(
      withItemLook(
        arc,
        look,
        color,
        [box.x, box.y],
        [box.x, r2(box.y + box.h)],
      ),
    );
    const [tx, ty] = polarXY(cx, cy, rm, (a.a0 + a.a1) / 2);
    const share = pct((a.node.value / total) * 100);
    targets.push({
      id: `arc-${i}`,
      x: r2(tx),
      y: r2(ty),
      r: r2(Math.max(4, (r1 - r0) / 2)),
      arc: {
        cx: r2(cx),
        cy: r2(cy),
        r0: r2(r0),
        r1: r2(r1),
        a0: a.a0,
        a1: a.a1,
      },
      rows: leaves(a.node).flatMap((l) => l.rows),
      ...(press
        ? openKey(a.node)
        : selecting
          ? { selectKey: treePathKey(a.node) }
          : {}),
      ...(keyOf ? { legendKeys: [keyOf(a.node).legendKey] } : {}),
      title: titleOf(a.node),
      entries: [
        {
          label: "Value",
          text: fx(a.node.value),
          ...paint.swatch(a.node, isHot),
        },
        { label: "Share", text: share },
      ],
    });
    // 안쪽 조각 이름 (바깥 고리 잎은 바깥 이름표).
    if (!labels || (outside && a.depth === levels && !a.node.children.length))
      return;
    const arcLen = (a.a1 - a.a0) * rm;
    // (조각 안의 이름은 반지름을 따라 눕기도 한다 — 호가 글자 높이만 넘으면 된다.)
    if (arcLen < (outside ? 26 : fontSize * 1.2) || r1 - r0 < fontSize * 1.3)
      return;
    const { room, angle } = arcLabel(
      r0,
      r1,
      a.a0,
      a.a1,
      fontSize,
      approxTextWidth(a.node.label, fontSize),
    );
    const name = fitText(a.node.label, room, fontSize);
    // 세 글자도 못 남기고 잘린 이름 (「P…」) 은 읽히지 않는다 — 툴팁에 맡긴다 (live 에서 발견).
    if (!name || (name.endsWith("…") && name.length < 4)) return;
    texts.push({
      kind: "text",
      x: r2(tx),
      y: r2(ty),
      ...(angle ? { angle } : {}),
      text: name,
      anchor: "middle",
      baseline: "middle",
      role: "value",
      ...(keyOf ? { colorKey: keyOf(a.node).legendKey } : {}),
      // (무늬의 틈은 바탕이라 바탕 글자 색, 이어지는 색은 이름이 선 가운데의 색.)
      ...(paint.dim(isHot) < 1 || look?.pattern
        ? {}
        : { inkOn: look?.ramp?.[0] ?? color }),
      ...(paint.dim(isHot) >= 1 && fillGradient
        ? { inkAlpha: r2(gradientAlphaAt(fillGradient, tx, ty)) }
        : {}),
    });
  });
  // 바깥 이름표 — 오른쪽 · 왼쪽으로 나눠 세로로 밀어낸다. 이름표 칸이 글자보다 좁으면 내지 않는다.
  if (outside && labelW >= fontSize * 3) {
    const list = outerLeaves.map((a) => {
      const mid = (a.a0 + a.a1) / 2;
      const [x, onArc] = polarXY(cx, cy, R + 8, mid);
      // 위 · 아래에 서는 이름은 가운데 정렬이라 옆 조각까지 걸친다 — 고리의 꼭대기 (바닥) 바깥 줄에 놓는다.
      const y = nearVertical(mid)
        ? cy - Math.sign(Math.cos(mid)) * (R + 8)
        : onArc;
      return { a, x, y, mid, side: Math.sin(mid) >= 0 ? 1 : -1 };
    });
    // 같은 꼭대기 (바닥) 에 이름이 둘 이상이면 가운데 정렬끼리 포개진다 — 가운데에서 좌우로 갈라 쓴다.
    const poles = (l: (typeof list)[number]) =>
      list.filter(
        (o) => nearVertical(o.mid) && Math.cos(o.mid) * Math.cos(l.mid) > 0,
      ).length;
    const placed: { x0: number; x1: number; y: number }[] = [];
    for (const side of [1, -1]) {
      const g = list.filter((l) => l.side === side);
      // 한쪽에 줄이 다 들어가지 않으면 큰 것부터 (나머지는 툴팁).
      const fit = Math.max(0, Math.floor(outer.h / (fontSize * 1.25)));
      const keep = new Set(
        [...g]
          .sort((p, q) => q.a.node.value - p.a.node.value)
          .slice(0, fit)
          .map((l) => l.a),
      );
      const shown = g.filter((l) => keep.has(l.a));
      const ys = dodgeVertical(
        shown.map((l) => l.y),
        fontSize * 1.25,
        outer.y + fontSize / 2,
        outer.y + outer.h - fontSize / 2,
      );
      shown.forEach((l, k) => {
        const nearV = nearVertical(l.mid) && poles(l) < 2;
        const room =
          side > 0 ? outer.x + outer.w - (l.x + 2) : l.x - 2 - outer.x;
        const space = nearV ? labelW : room;
        const cut = fitText(outsideText(l.a), space, fontSize);
        // (금액이 잘리면 이름만.)
        const text =
          props.labelAmount === true && cut.endsWith("…")
            ? fitText(l.a.node.label, space, fontSize)
            : cut;
        if (!text) return;
        const x = l.x + (nearV ? 0 : side * 2);
        const w = approxTextWidth(text, fontSize);
        const x0 = nearV ? x - w / 2 : side > 0 ? x : x - w;
        const box = { x0, x1: x0 + w, y: ys[k] };
        // 그래도 반대쪽 이름과 닿으면 적지 않는다 (툴팁).
        if (
          placed.some(
            (p) =>
              Math.abs(p.y - box.y) < fontSize * 1.1 &&
              p.x0 < box.x1 + 4 &&
              box.x0 < p.x1 + 4,
          )
        )
          return;
        placed.push(box);
        texts.push({
          kind: "text",
          x: r2(x),
          y: ys[k],
          text,
          anchor: nearV ? "middle" : side > 0 ? "start" : "end",
          baseline: "middle",
          role: hot.has(l.a.node) ? "value" : "tick",
          ...(keyOf ? { colorKey: keyOf(l.a.node).legendKey } : {}),
        });
      });
    }
  }
  // 가운데 — 보는 가지의 이름. 누르기가 드릴인 차트는 누르면 한 단계 위로 (「‹」 는 그때만).
  const up = model.root.from?.parent;
  if (up && hole > 0) {
    const text = fitText(
      `${press ? "‹ " : ""}${model.root.label}`,
      hole * 1.7,
      fontSize,
    );
    if (text && hole > fontSize)
      texts.push({
        kind: "text",
        x: r2(cx),
        y: r2(cy),
        text,
        anchor: "middle",
        baseline: "middle",
        role: "value",
      });
    if (press)
      targets.push({
        id: "up",
        x: r2(cx),
        y: r2(cy),
        arc: { cx: r2(cx), cy: r2(cy), r0: 0, r1: r2(hole), a0: 0, a1: 7 },
        rows: [],
        selectKey: treePathKey(up),
        title: `‹ ${up.label}`,
        entries: [],
      });
  }
  if (hidden > 0)
    input.warning(
      "budget.rowsTruncated",
      `${hidden} items are too small to draw`,
      String(hidden),
    );
  return sceneOf(ctx, { marks: [...marks, ...texts], targets, legend });
}
