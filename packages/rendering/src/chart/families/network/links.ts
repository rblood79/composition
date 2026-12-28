/**
 * ADR-306 Phase 5 — sankey · chord (breakdown §2.2 #35 · #36). 뜻은 ztd-charts 0.5.0 (`3c4376c`, MIT —
 * `src/charts/sankey.tsx` · `chord.tsx`) 을 따른다: 행 = 출발 → 도착 흐름 하나 (같은 쌍은 합산). sankey 는 노드마다
 * 계열 색 (`highlight` 를 주면 그 노드에 닿는 흐름이 진하다), chord 는 가장 큰 마디와 그에 닿는 흐름이 accent · 나머지 중립.
 */
import { CHART_ARC_ROOM, resolveChartArcWidth } from "../../arcWidth";
import { highlightIndex } from "../../highlight";
import { chartEmphasisOn } from "../../hoverKinds";
import { approxTextWidth, r2 } from "../../scales";
import type {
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
  type CategoryContext,
} from "../category/common";
import { numberOption, readLabel, readNumber, requireField } from "../fields";
import { fitText } from "../shapes";
import { chartItemLooks, withItemLook } from "../../marks/itemLook";
import { seriesIdentity } from "../../presentation";
import {
  chordLayout,
  polarXY,
  ribbonPath,
  ringArcPath,
  sankeyGraph,
  sankeyLinkPath,
  sankeyPlace,
  type FlowLinkIn,
  type SankeyGraph,
  type SankeyLink,
  type SankeyNode,
} from "./flow";
import { pct } from "./tree";
import { markSelectTargets } from "../../selectionPaint";

/** reaviz `Sankey` 기본 노드 폭 · 같은 열 노드 간격 (px — 2026-12-01 기본값 맞추기). 새 차트 기본값도 이 값. */
export const SANKEY_NODE_WIDTH = 15;
export const SANKEY_NODE_PADDING = 10;

/** 흐름 입력 — 출발 · 도착 · 값 역할 (셋 다 필수). */
export function flowLinks(ctx: CategoryContext): FlowLinkIn[] | null {
  const { props, rows, input } = ctx;
  const s = requireField(input, "Source", props.sourceField);
  const t = requireField(input, "Target", props.targetField);
  const v = requireField(input, "Value", props.metric);
  if (!input.ok) return null;
  const out: FlowLinkIn[] = [];
  rows.forEach((row, i) => {
    const source = readLabel(row, s);
    const target = readLabel(row, t);
    if (source === "" || target === "") return;
    out.push({ source, target, value: readNumber(row, v), row: i });
  });
  return out;
}

/** sankey 노드의 모서리 · 값 글자의 배율 (참조 `sankey-default` — 모서리 4, 값 11 / 이름 13). */
const SANKEY_NODE_RADIUS = 4;
const SANKEY_VALUE_SCALE = 11 / 13;
/** sankey 흐름 칠 불투명도 기본 (%) — `linkOpacity`. */
export const SANKEY_LINK_OPACITY = 32;

// ── sankey ──────────────────────────────────────────────────────────────

/** 노드 막대 ↔ 이름표 (px). */
const SANKEY_LABEL_GAP = 6;

export function sankeyModel(ctx: CategoryContext): SankeyGraph | null {
  const links = flowLinks(ctx);
  if (links === null) return null;
  const align = ctx.props.nodeAlign;
  const graph = sankeyGraph(
    links,
    align === "left" || align === "right" || align === "center"
      ? align
      : "justify",
  );
  if (graph.back > 0)
    ctx.input.warning(
      "links.cycle",
      `${graph.back} links form a cycle and do not set columns`,
      String(graph.back),
    );
  if (graph.dropped > 0)
    ctx.input.warning(
      "values.excluded",
      `${graph.dropped} rows have no positive value or point to themselves`,
      String(graph.dropped),
    );
  return graph;
}

export function sankeyScene(given: CategoryContext) {
  const graph = sankeyModel(given);
  if (graph === null) return invalidScene(given);
  // ADR-352 Phase 2 — 출발 노드 범례 (기본 꺼짐): 항목을 가리키면 그 노드에서 나온 흐름이 남는다.
  const roots = graph.nodes.filter((n) => n.inLinks.length === 0);
  // 노드마다 팔레트 색 (reaviz `Sankey` — 사용자 결정 2026-11-30, 그전 중립 + 강조 하나), 적은 색이 있으면 그 색.
  const palette = Math.max(1, given.metrics.seriesCount);
  const looks = chartItemLooks(given.props, palette);
  const lookOf = (n: SankeyNode) => looks.get(seriesIdentity("group", n.id));
  const nodeColor = (n: SankeyNode) =>
    lookOf(n)?.paletteIndex ?? n.index % palette;
  const { legend, ctx } = seriesLegend(
    given,
    graph.links.length === 0
      ? []
      : roots.map((n) => ({
          label: n.id,
          seriesIndex: nodeColor(n),
          amount: n.value,
          focusKey: n.index,
        })),
  );
  /** 흐름의 출발 항목 — 중간 노드에서 나온 흐름은 항목이 없다 (−1 — 어느 항목을 가리켜도 흐려진다). */
  const rootOf = (l: (typeof graph.links)[number]) =>
    l.source.inLinks.length === 0 ? l.source.index : -1;
  const { outer, fontSize } = ctx.frame;
  if (graph.links.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  const labels = props.showValueLabels !== false;
  const maxLayer = graph.nodes.reduce((m, n) => Math.max(m, n.layer), 0);
  // 이름표 자리 — reaviz `Sankey` `labelPosition` (2026-12-01): `outside` (첫 열은 왼쪽 밖, 나머지는 노드
  //   오른쪽, 양 끝 열 자리를 비운다) · `inside` (자리를 비우지 않고 그림 안쪽 — 왼쪽 절반은 노드 오른쪽, 오른쪽 절반은
  //   노드 왼쪽).
  //   기본 = inside (reaviz `Sankey` `labelPosition = 'inside'`, 2026-12-01 기본값 맞추기 — 그전 outside).
  const inside = props.nodeLabelPosition !== "outside";
  // ADR-352 Phase 7-B — 세로 이름표는 막대를 따라 서서 폭이 두 줄 높이다.
  const vertical = props.nodeLabelAngle === "vertical";
  const lineH = fontSize * 1.2;
  const uprightW = SANKEY_LABEL_GAP + lineH * 2;
  const widthOf = (layer: number) =>
    labels && !inside
      ? Math.min(
          outer.w * 0.22,
          vertical
            ? uprightW
            : graph.nodes
                .filter((n) => n.layer === layer)
                .reduce(
                  (m, n) =>
                    Math.max(
                      m,
                      approxTextWidth(n.id, fontSize),
                      approxTextWidth(fx(n.value), fontSize),
                    ),
                  0,
                ) + 10,
        )
      : 0;
  // 열마다 노드 폭 두 배는 남아야 띠가 거꾸로 서지 않는다 — 이름 칸까지 들어가지 않으면 이름을 빼고
  //   (툴팁에 남는다), 그래도 좁으면 노드 폭을 줄인다 (Library 칸 · 작은 카드).
  const nLayers = maxLayer + 1;
  // 노드 폭 15 · 간격 10 — reaviz `Sankey` `nodeWidth` · `nodePadding` (2026-12-01 기본값 맞추기, 그전 10 · 14).
  let nodeWidth = numberOption(props.nodeWidth, SANKEY_NODE_WIDTH, 2, 40);
  let lw = widthOf(0);
  let rw = maxLayer > 0 ? widthOf(maxLayer) : 0;
  const showNames =
    outer.w - lw - rw >=
    nLayers * Math.max(nodeWidth * 2, vertical ? nodeWidth + uprightW : 0);
  if (!showNames) {
    lw = 0;
    rw = 0;
    nodeWidth = Math.max(0.5, Math.min(nodeWidth, outer.w / (nLayers * 2)));
  }
  sankeyPlace(graph, {
    x0: outer.x + lw,
    y0: outer.y + (legend?.position === "top" ? 0 : 4),
    width: outer.w - lw - rw,
    // (범례 쪽은 여백 없이 — 범례 ↔ 그림 = `LEGEND_CHART_GAP`.)
    height: Math.max(
      1,
      outer.h -
        (legend?.position === "top" || legend?.position === "bottom" ? 4 : 8),
    ),
    nodeWidth,
    nodePadding: numberOption(props.nodePadding, SANKEY_NODE_PADDING, 0, 60),
    order:
      props.nodeSort === "input" || props.nodeSort === "value"
        ? props.nodeSort
        : "auto",
  });
  // ADR-306 Phase 6 — `highlight`: 노드 이름 · 값 (ztd sankey). 저절로 정하는 강조는 없다.
  const top = highlightIndex(
    props.highlight,
    graph.nodes.map((n) => n.id),
    graph.nodes.map((n) => n.value),
    -1,
  );
  const hotLink = (l: (typeof graph.links)[number]) =>
    l.source.index === top || l.target.index === top;
  // hover 흐리기 (reaviz `Sankey` — 사용자 2026-11-30): 흐름을 가리키면 그 흐름 + 양 끝 노드, 노드를 가리키면 그
  //   노드 + 이어진 흐름 + 이웃 노드가 남는다 (한 단계 — reaviz `onNodeActive` · `onLinkActive` 와 같다).
  const linkFocus = (l: (typeof graph.links)[number]) => [
    `link-${l.index}`,
    `node-${l.source.index}`,
    `node-${l.target.index}`,
  ];
  const nodeFocus = (n: (typeof graph.nodes)[number]) => [
    ...new Set([
      `node-${n.index}`,
      ...n.inLinks.flatMap((l) => [
        `link-${l.index}`,
        `node-${l.source.index}`,
      ]),
      ...n.outLinks.flatMap((l) => [
        `link-${l.index}`,
        `node-${l.target.index}`,
      ]),
    ]),
  ];
  // 흐름은 출발 → 도착 노드 색 gradient (reaviz `Sankey` — 사용자 결정 2026-11-30). 강조 (`highlight`) 는 흐름의
  //   불투명도로 남는다. ADR-352 Phase 7-B — `linkColor` 는 한 색, 도착 노드의 무늬는 그 흐름에 도착 노드 색으로.
  const toneOf = (l: SankeyLink) => {
    const mode = props.linkColor;
    if (mode === "single") return "accent" as const;
    if (mode === "source") return nodeColor(l.source);
    return mode === "target" || lookOf(l.target)?.pattern
      ? nodeColor(l.target)
      : undefined;
  };
  // 흐름 불투명도 — reaviz `SankeyLink` `opacity` (2026-12-01, % · 기본 32 — 그전 값), 강조 흐름은 +23 (그전 0.55).
  const rest =
    numberOption(props.linkOpacity, SANKEY_LINK_OPACITY, 5, 100) / 100;
  const hotOpacity = Math.min(1, Math.round((rest + 0.23) * 100) / 100);
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  const emphasis = chartEmphasisOn(props);
  /** 흐름 → 그 띠 — 가리키면 이어진 띠를 겹쳐 그려 진하게 한다. */
  const bands = new Map<number, Mark>();
  // 중립 흐름을 먼저, 강조 흐름을 위에.
  const ordered = [
    ...graph.links.filter((l) => !hotLink(l)),
    ...graph.links.filter(hotLink),
  ];
  for (const l of ordered) {
    if (!(l.width > 0)) continue;
    const tone = toneOf(l);
    const hot = hotLink(l);
    const pattern = lookOf(l.target)?.pattern;
    // (무늬는 칠이 성겨 같은 불투명도면 거의 보이지 않는다.)
    const opacity = Math.min(1, (hot ? hotOpacity : rest) * (pattern ? 2 : 1));
    const top0 = Math.min(l.y0, l.y1) - l.width / 2;
    const d = sankeyLinkPath(l);
    const path: PathMark = {
      kind: "path",
      d,
      focus: linkFocus(l),
      rest: "restFlow",
      // (ADR-327 Phase 2-e — 흐름 · 노드는 각자 선택 대상이다.)
      ...markSelectTargets(props, [`link-${l.index}`]),
      bbox: {
        x: r2(l.source.x1),
        y: r2(top0),
        w: r2(l.target.x0 - l.source.x1),
        h: r2(Math.abs(l.y1 - l.y0) + l.width),
      },
      ...(tone === "accent"
        ? { fillPaint: tone }
        : { fillSeries: tone ?? nodeColor(l.source) }),
      ...(legend ? { legendKey: rootOf(l) } : {}),
      ...(tone !== undefined
        ? { fillOpacity: opacity }
        : {
            fillGradient: {
              x1: r2(l.source.x1),
              y1: r2((l.y0 + l.y1) / 2),
              x2: r2(l.target.x0),
              y2: r2((l.y0 + l.y1) / 2),
              stops: [
                { offset: 0, opacity, series: nodeColor(l.source) },
                { offset: 1, opacity, series: nodeColor(l.target) },
              ],
            },
          }),
      ...(pattern ? { fillPattern: pattern } : {}),
    };
    marks.push(path);
    bands.set(l.index, path);
    targets.push({
      id: `link-${l.index}`,
      ...(emphasis ? { lift: [path] } : {}),
      x: r2((l.source.x1 + l.target.x0) / 2),
      y: r2((l.y0 + l.y1) / 2),
      r: r2(Math.max(4, l.width / 2)),
      path: d,
      ...(legend ? { legendKeys: [rootOf(l)] } : {}),
      rows: l.rows,
      title: `${l.source.id} → ${l.target.id}`,
      entries: [
        {
          label: "Flow",
          text: fx(l.value),
          ...(tone === "accent"
            ? { paint: tone }
            : { series: tone ?? nodeColor(l.source) }),
        },
        {
          label: `Share of ${l.source.id}`,
          text: pct((l.value / (l.source.value || 1)) * 100),
        },
      ],
    });
  }
  for (const n of graph.nodes) {
    const h = n.y1 - n.y0;
    const focus = nodeFocus(n);
    const look = lookOf(n);
    const bar: RectMark = {
      focus,
      kind: "rect",
      ...markSelectTargets(props, [`node-${n.index}`]),
      x: r2(n.x0),
      y: r2(n.y0),
      w: r2(n.x1 - n.x0),
      h: r2(Math.max(1, h)),
      seriesIndex: nodeColor(n),
      ...(legend && n.inLinks.length === 0 ? { legendKey: n.index } : {}),
      radius: SANKEY_NODE_RADIUS,
    };
    marks.push(
      withItemLook(
        bar,
        // (무늬는 들어오는 흐름의 것이다.)
        look && { ...look, pattern: undefined },
        bar.seriesIndex,
        [bar.x, bar.y],
        [bar.x, r2(bar.y + bar.h)],
      ),
    );
    targets.push({
      id: `node-${n.index}`,
      ...(emphasis
        ? {
            lift: [...n.inLinks, ...n.outLinks].flatMap(
              (l) => bands.get(l.index) ?? [],
            ),
          }
        : {}),
      x: r2((n.x0 + n.x1) / 2),
      y: r2(n.y0),
      rect: {
        x: r2(n.x0),
        y: r2(n.y0),
        w: r2(n.x1 - n.x0),
        h: r2(Math.max(1, h)),
      },
      rows: [...new Set([...n.inLinks, ...n.outLinks].flatMap((l) => l.rows))],
      ...(legend
        ? {
            legendKeys:
              n.inLinks.length === 0 ? [n.index] : n.inLinks.map(rootOf),
          }
        : {}),
      title: n.id,
      entries: [
        {
          label: "Total",
          text: fx(n.value),
          series: nodeColor(n),
        },
      ],
    });
    if (!labels || !showNames || h < fontSize * 0.8) continue;
    const first = inside
      ? (n.x0 + n.x1) / 2 > outer.x + outer.w / 2
      : n.layer < maxLayer;
    if (vertical) {
      // 왼쪽 이름표는 아래에서 위로, 오른쪽은 위에서 아래로 읽는다. 값은 막대 길이에 다 들 때만 (수는 자르지 않는다).
      const value = fx(n.value);
      const name = fitText(n.id, h, fontSize);
      // 세 글자도 못 남긴 이름은 읽히지 않는다 — 툴팁에 맡긴다 (sunburst 와 같다).
      if (!name || (name.endsWith("…") && name.length < 4)) continue;
      [name, approxTextWidth(value, fontSize) <= h ? value : ""].forEach(
        (text, k) => {
          const out = SANKEY_LABEL_GAP + lineH * (k + 0.5);
          if (text)
            texts.push({
              kind: "text",
              x: r2(first ? n.x0 - out : n.x1 + out),
              y: r2((n.y0 + n.y1) / 2),
              angle: first ? -90 : 90,
              text,
              anchor: "middle",
              baseline: "middle",
              role: "value",
              ...(k === 0
                ? { weight: 500 as const }
                : { fontScale: SANKEY_VALUE_SCALE }),
              focus,
            });
        },
      );
      continue;
    }
    const room = inside
      ? Math.max(40, outer.w * 0.18)
      : n.layer === 0
        ? lw - 10
        : n.layer === maxLayer
          ? rw - 10
          : Math.max(40, outer.w * 0.18);
    const name = fitText(n.id, room, fontSize);
    if (!name) continue;
    const x = first ? n.x0 - SANKEY_LABEL_GAP : n.x1 + SANKEY_LABEL_GAP;
    const anchor = first ? "end" : "start";
    const cy = (n.y0 + n.y1) / 2;
    const both = h >= fontSize * 2.4;
    texts.push({
      kind: "text",
      x: r2(x),
      y: r2(both ? cy - fontSize * 0.6 : cy),
      text: name,
      anchor,
      baseline: "middle",
      role: "value",
      weight: 500,
      focus,
    });
    if (both)
      texts.push({
        kind: "text",
        x: r2(x),
        y: r2(cy + fontSize * 0.6),
        text: fx(n.value),
        anchor,
        baseline: "middle",
        role: "value",
        fontScale: SANKEY_VALUE_SCALE,
        focus,
      });
  }
  return sceneOf(ctx, { marks: [...marks, ...texts], targets, legend });
}

// ── chord ───────────────────────────────────────────────────────────────

export interface ChordModel {
  names: string[];
  matrix: number[][];
  /** 원본 행 — [출발][도착]. */
  cellRows: number[][][];
}

export function chordModel(ctx: CategoryContext): ChordModel | null {
  const links = flowLinks(ctx);
  if (links === null) return null;
  const idx = new Map<string, number>();
  const names: string[] = [];
  for (const l of links)
    for (const name of [l.source, l.target])
      if (!idx.has(name)) {
        idx.set(name, names.length);
        names.push(name);
      }
  const matrix = names.map(() => names.map(() => 0));
  const cellRows: number[][][] = names.map(() => names.map(() => []));
  let excluded = 0;
  for (const l of links) {
    const a = idx.get(l.source)!;
    const b = idx.get(l.target)!;
    if (!(l.value > 0)) {
      excluded++;
      continue;
    }
    matrix[a][b] += l.value;
    cellRows[a][b].push(l.row);
  }
  if (excluded > 0)
    ctx.input.warning(
      "values.excluded",
      `${excluded} rows have no positive value`,
      String(excluded),
    );
  return { names, matrix, cellRows };
}

export function chordScene(ctx: CategoryContext) {
  const model = chordModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer, fontSize } = ctx.frame;
  const n = model.names.length;
  const lay = chordLayout(
    model.matrix,
    (numberOption(ctx.props.padAngle, 3, 0, 20) * Math.PI) / 180,
  );
  const grand = lay.groups.reduce((a, g) => a + g.value, 0);
  if (n === 0 || !(grand > 0) || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { props, input } = ctx;
  const fx = input.formatValue;
  const labels = props.showValueLabels !== false;
  const labelW = labels
    ? model.names.reduce(
        (m, name) => Math.max(m, approxTextWidth(name, fontSize)),
        20,
      ) + 14
    : 0;
  const R = Math.max(
    12,
    Math.min(outer.h / 2 - fontSize - 2, outer.w / 2 - labelW),
  );
  const cx = outer.x + outer.w / 2;
  const cy = outer.y + outer.h / 2;
  // 고리 두께 — 기본 (Medium) = 반지름의 9 % (4 ~ 14), Thin ½ · Thick 2 배 (반지름의 절반까지), custom ·
  //   full 은 바깥 절반 (`CHART_ARC_ROOM`) 의 % 그대로 — 안 절반은 연결 띠 자리라 Full 이어도 띠가 남는다.
  const baseThick = Math.max(4, Math.min(14, R * 0.09));
  const arc = resolveChartArcWidth("chord", props);
  const thick =
    arc.kind === "percent"
      ? (R * CHART_ARC_ROOM.chord * arc.percent) / 100
      : arc.preset === "thin"
        ? Math.max(2, baseThick / 2)
        : arc.preset === "thick"
          ? Math.max(baseThick, Math.min(baseThick * 2, R * 0.5))
          : baseThick;
  const rr = R - thick - 3;
  let top = 0;
  lay.groups.forEach((g) => {
    if (g.value > lay.groups[top].value) top = g.index;
  });
  // ADR-306 Phase 6 — `highlight`: 마디 이름 · 합계 (ztd chord 와 같다 — 기본 max).
  top = highlightIndex(
    props.highlight,
    lay.groups.map((g) => model.names[g.index] ?? ""),
    lay.groups.map((g) => g.value),
    top,
  );
  const marks: Mark[] = [];
  const texts: TextMark[] = [];
  const targets: ChartTarget[] = [];
  const box = {
    x: r2(cx - R),
    y: r2(cy - R),
    w: r2(R * 2),
    h: r2(R * 2),
  };
  const hot = (c: (typeof lay.chords)[number]) =>
    c.source.index === top || c.target.index === top;
  const ordered = [
    ...lay.chords.filter((c) => !hot(c)),
    ...lay.chords.filter(hot),
  ];
  // hover 흐리기 (sankey 와 같은 방식 — 사용자 2026-11-30): 띠를 가리키면 그 띠 + 양 끝 마디, 마디를 가리키면 그
  //   마디 + 이어진 띠 + 이웃 마디가 남는다 (한 단계). 마디 이름은 마디와 같이.
  const chordId = (c: (typeof lay.chords)[number]) =>
    `chord-${c.source.index}-${c.target.index}`;
  const groupFocus = new Map<number, string[]>(
    lay.groups.map((g) => {
      const touching =
        rr > 2
          ? lay.chords.filter(
              (c) => c.source.index === g.index || c.target.index === g.index,
            )
          : [];
      return [
        g.index,
        [
          ...new Set([
            `group-${g.index}`,
            ...touching.flatMap((c) => [
              chordId(c),
              `group-${c.source.index}`,
              `group-${c.target.index}`,
            ]),
          ]),
        ],
      ];
    }),
  );
  if (rr > 2)
    for (const c of ordered) {
      const isHot = hot(c);
      const d = ribbonPath(
        cx,
        cy,
        rr,
        c.source.a0,
        c.source.a1,
        c.target.a0,
        c.target.a1,
      );
      marks.push({
        kind: "path",
        d,
        focus: [
          ...new Set([
            chordId(c),
            `group-${c.source.index}`,
            `group-${c.target.index}`,
          ]),
        ],
        bbox: box,
        ...markSelectTargets(props, [chordId(c)]),
        fillPaint: isHot ? "accent" : "neutral",
        fillOpacity: isHot ? 0.68 : 0.4,
      });
      const a = (c.source.a0 + c.source.a1) / 2;
      const [tx, ty] = polarXY(cx, cy, rr * 0.6, a);
      const s = model.names[c.source.index];
      const t = model.names[c.target.index];
      targets.push({
        id: chordId(c),
        x: r2(tx),
        y: r2(ty),
        r: 6,
        // 띠 어디를 가리켜도 (가운데 점 둘레만이 아니다 — sankey 흐름과 같다).
        path: d,
        rows: [
          ...model.cellRows[c.source.index][c.target.index],
          ...(c.source.index === c.target.index
            ? []
            : model.cellRows[c.target.index][c.source.index]),
        ],
        title: `${s} ↔ ${t}`,
        entries: [
          {
            label: `${s} →`,
            text: fx(c.source.value),
            paint: isHot ? "accent" : "neutral",
          },
          { label: `${t} →`, text: fx(c.target.value) },
        ],
      });
    }
  for (const g of lay.groups) {
    const isHot = g.index === top;
    const d = ringArcPath(cx, cy, R - thick, R, g.a0, g.a1);
    const focus = groupFocus.get(g.index);
    if (d)
      marks.push({
        kind: "path",
        d,
        focus,
        bbox: box,
        ...markSelectTargets(props, [`group-${g.index}`]),
        fillPaint: isHot ? "accent" : "neutral",
        fillRule: "evenodd",
      });
    const mid = (g.a0 + g.a1) / 2;
    const [gx, gy] = polarXY(cx, cy, R - thick / 2, mid);
    const outs = model.matrix[g.index].reduce((a, b) => a + b, 0);
    const ins = model.matrix.reduce((a, row) => a + row[g.index], 0);
    targets.push({
      id: `group-${g.index}`,
      x: r2(gx),
      y: r2(gy),
      r: r2(Math.max(4, thick)),
      arc: {
        cx: r2(cx),
        cy: r2(cy),
        r0: r2(R - thick),
        r1: r2(R),
        a0: g.a0,
        a1: g.a1,
      },
      rows: [
        ...model.cellRows[g.index].flat(),
        ...model.cellRows.flatMap((row, i) =>
          i === g.index ? [] : row[g.index],
        ),
      ],
      title: model.names[g.index],
      entries: [
        {
          label: "Sent",
          text: fx(outs),
          paint: isHot ? "accent" : "neutral",
        },
        { label: "Received", text: fx(ins) },
        { label: "Share", text: pct((g.value / grand) * 100) },
      ],
    });
    if (!labels || (g.a1 - g.a0) * R < fontSize * 0.6) continue;
    const [lx, ly] = polarXY(cx, cy, R + 6, mid);
    const s = Math.sin(mid);
    const c = Math.cos(mid);
    const room =
      s > 0.12
        ? outer.x + outer.w - lx
        : s < -0.12
          ? lx - outer.x
          : outer.w / 2;
    const name = fitText(model.names[g.index], room, fontSize);
    if (!name) continue;
    texts.push({
      kind: "text",
      x: r2(lx),
      y: r2(ly + (c > 0.9 ? -fontSize * 0.4 : c < -0.9 ? fontSize * 0.4 : 0)),
      text: name,
      anchor: s > 0.12 ? "start" : s < -0.12 ? "end" : "middle",
      baseline: "middle",
      role: isHot ? "value" : "tick",
      focus,
    });
  }
  return sceneOf(ctx, { marks: [...marks, ...texts], targets });
}
