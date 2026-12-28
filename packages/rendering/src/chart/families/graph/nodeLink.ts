/**
 * nodeLink — 연결 행에서 만든 관계망. 노드 = 출발 · 도착 key 의 합집합, 행 하나 = 연결 하나 (같은 쌍의 행도 따로).
 *
 * - 원 넓이 ∝ 닿는 연결의 가중치 합 (자기 연결은 한 번), 선 굵기 ∝ 가중치. 가중치 열이 없으면 연결 하나가 1.
 * - 자리는 `force.ts` (행으로 캐시), 방문자가 옮긴 노드 (`visit.nodes`) 는 그 비율의 자리. 연결 · 대상 · 이름은 그 뒤에 푼다.
 * - 대상 = 노드와 연결. 둘은 key 의 뜻이 달라 제 선택 key 를 싣는다 (`["node", key]` · 행 key).
 */
import { circleBox, circlePath, circleShape } from "../../marks/dots";
import { fittedSizeRange } from "../../marks/sizeRange";
import { approxTextWidth, r2 } from "../../scales";
import { chartRowKeys, chartSelecting } from "../../selection";
import { markSelectTargets } from "../../selectionPaint";
import type {
  ChartPaintRole,
  ChartRow,
  ChartTarget,
  Mark,
  Rect,
  TextMark,
} from "../../types";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  seriesLegend,
  type CategoryContext,
} from "../category/common";
import {
  fieldKey,
  numberOption,
  readLabel,
  readNumber,
  requireField,
} from "../fields";
import { CHART_LINE_HIT, fitText } from "../shapes";
import {
  BoxField,
  crosses,
  cubicPoints,
  linePath,
  pointsBox,
  textBox,
  type Pt,
} from "./draw";
import { forceLayout } from "./force";

/** 원의 반지름 [작은, 큰] px. */
const NODE_SIZE = [4, 12];
/** 가장 가는 · 굵은 연결선과 가중치 없는 연결선 · 노드의 바탕색 테두리 (참조 `network-default`). */
const LINK_WIDTH = { min: 1.5, max: 3.25, plain: 1.5 };
const NODE_BORDER = 1.5;
const LINK_OPACITY = 32;
/** 그리는 상한 — 넘으면 가중치 합이 큰 노드와 그 사이의 연결만. */
const MAX_NODES = 400;
const MAX_LINKS = 1500;
const NEUTRAL: ChartPaintRole = "neutral";

interface Link {
  row: number;
  source: Node;
  target: Node;
  /** 숫자가 아니거나 음수면 NaN. */
  weight: number;
}
interface Node {
  index: number;
  key: string;
  group: string;
  links: Link[];
  weight: number;
}
interface Network {
  nodes: Node[];
  links: Link[];
  weighted: boolean;
}

const heavierFirst = (a: Node, b: Node) =>
  b.weight - a.weight || (a.key < b.key ? -1 : 1);

function network(ctx: CategoryContext): Network | null {
  const { props, rows, input } = ctx;
  const from = requireField(input, "Source", props.sourceField);
  const to = requireField(input, "Target", props.targetField);
  if (!input.ok || from === null || to === null) return null;
  const weightKey = fieldKey(props.metric);
  const fromGroup = fieldKey(props.color);
  const toGroup = fieldKey(props.kindField);
  const byKey = new Map<string, Node>();
  const links: Link[] = [];
  const split = new Set<string>();
  let missing = 0;
  let unweighed = 0;
  const nodeOf = (row: ChartRow, col: string, groupKey: string | null) => {
    const key = readLabel(row, col);
    let node = byKey.get(key);
    if (!node) {
      node = { index: byKey.size, key, group: "", links: [], weight: 0 };
      byKey.set(key, node);
    }
    const group = groupKey === null ? "" : readLabel(row, groupKey);
    if (node.group === "") node.group = group;
    else if (group !== "" && group !== node.group) split.add(key);
    return node;
  };
  rows.forEach((row, i) => {
    if (readLabel(row, from) === "" || readLabel(row, to) === "") {
      missing++;
      return;
    }
    const source = nodeOf(row, from, fromGroup);
    const target = nodeOf(row, to, toGroup);
    const read = weightKey === null ? 1 : readNumber(row, weightKey);
    const weight = read >= 0 ? read : NaN;
    if (Number.isNaN(weight)) unweighed++;
    const link: Link = { row: i, source, target, weight };
    links.push(link);
    for (const node of new Set([source, target])) {
      node.links.push(link);
      node.weight += weight || 0;
    }
  });
  if (missing > 0)
    input.warning(
      "values.excluded",
      `${missing} rows have no source or no target`,
      String(missing),
    );
  if (unweighed > 0)
    input.warning(
      "values.excluded",
      `${unweighed} links have no weight or a negative one and are drawn thin`,
      String(unweighed),
    );
  if (split.size > 0)
    input.warning(
      "rows.duplicate",
      `${split.size} nodes have more than one group — the first is used`,
      [...split][0],
    );
  return { nodes: [...byKey.values()], links, weighted: weightKey !== null };
}

/** 그릴 만큼 — 가중치 합이 큰 노드 (같으면 key 순) 와 그 사이의 연결. 노드의 합은 전체에서 센 그대로다. */
function trimmed(ctx: CategoryContext, all: Network): Network {
  if (
    ctx.props.everyTarget ||
    (all.nodes.length <= MAX_NODES && all.links.length <= MAX_LINKS)
  )
    return all;
  const kept = new Set([...all.nodes].sort(heavierFirst).slice(0, MAX_NODES));
  const links = all.links
    .filter((l) => kept.has(l.source) && kept.has(l.target))
    .sort((a, b) => (b.weight || 0) - (a.weight || 0) || a.row - b.row)
    .slice(0, MAX_LINKS)
    .sort((a, b) => a.row - b.row);
  ctx.input.warning(
    "budget.rowsTruncated",
    `showing ${kept.size} of ${all.nodes.length} nodes and ${links.length} of ${all.links.length} links`,
    String(all.links.length),
  );
  return { ...all, links, nodes: all.nodes.filter((n) => kept.has(n)) };
}

type Units = ReturnType<typeof forceLayout>;
const LAYOUTS = new WeakMap<readonly ChartRow[], Map<string, Units>>();
function layoutOf(ctx: CategoryContext, net: Network): Units {
  const { sourceField, targetField, metric } = ctx.props;
  // (가중치 열은 많은 노드를 줄일 때 남는 것을 정한다.)
  const id = JSON.stringify([sourceField, targetField, metric]);
  let cached = LAYOUTS.get(ctx.rows);
  if (!cached) LAYOUTS.set(ctx.rows, (cached = new Map()));
  let own = cached.get(id);
  if (!own) {
    own = forceLayout(
      net.nodes.map((n) => n.key),
      net.links.map((l) => [l.source.key, l.target.key]),
    );
    cached.set(id, own);
  }
  return own;
}

interface Placed {
  net: Network;
  ctx: CategoryContext;
  legend: ReturnType<typeof seriesLegend>["legend"];
  /** 그룹 이름 → 번호. */
  groups: ReadonlyMap<string, number>;
  at: ReadonlyMap<Node, Pt>;
  radius: (node: Node) => number;
}

const inside = (v: number, lo: number, size: number, r: number) =>
  Math.min(Math.max(v, lo + r), Math.max(lo + r, lo + size - r));

/** 장면 · `visit` 이 같이 읽는 자리. `null` = 설정 오류. */
function placed(given: CategoryContext): Placed | null {
  const all = network(given);
  if (all === null) return null;
  const net = trimmed(given, all);
  const groups = new Map<string, number>();
  for (const { group } of net.nodes)
    if (group !== "" && !groups.has(group)) groups.set(group, groups.size);
  const palette = Math.max(1, given.metrics.seriesCount);
  const { legend, ctx } = seriesLegend(
    given,
    [...groups].map(([label, i]) => ({
      label,
      seriesIndex: i % palette,
      focusKey: i,
      amount: net.nodes.filter((n) => n.group === label).length,
    })),
  );
  const { outer } = ctx.frame;
  const [lo, hi] = fittedSizeRange(
    ctx.props.sizeRange ?? NODE_SIZE,
    outer.w,
    outer.h,
  );
  // 노드가 많으면 서로 덮지 않을 만큼 줄인다.
  const area = Math.max(0, outer.w * outer.h) / Math.max(1, net.nodes.length);
  const top = Math.max(1.5, Math.min(hi, 0.32 * Math.sqrt(area)));
  const most = net.nodes.reduce((m, n) => Math.max(m, n.weight), 0);
  const radius = (node: Node) =>
    Math.max(
      Math.min(lo, top),
      most > 0 ? top * Math.sqrt(node.weight / most) : 0,
    );
  const units = ctx.props.everyTarget ? null : layoutOf(ctx, net);
  const moved = ctx.props.visit?.nodes;
  const inset = top + 2;
  const at = new Map<Node, Pt>(
    net.nodes.map((node): [Node, Pt] => {
      const own = moved?.[node.key];
      const r = radius(node);
      if (own)
        return [
          node,
          [
            inside(outer.x + own[0] * outer.w, outer.x, outer.w, r),
            inside(outer.y + own[1] * outer.h, outer.y, outer.h, r),
          ],
        ];
      const [u, v] = units?.get(node.key) ?? [0.5, 0.5];
      return [
        node,
        [
          outer.x + inset + u * Math.max(0, outer.w - inset * 2),
          outer.y + inset + v * Math.max(0, outer.h - inset * 2),
        ],
      ];
    }),
  );
  return { net, ctx, legend, groups, at, radius };
}

/** 연결의 점 — 한 쌍에 여럿이면 벌린 곡선, 자기 연결은 고리. */
function linkPoints({ net, at, radius, ctx }: Placed): Map<Link, Pt[]> {
  const pairs = new Map<string, Link[]>();
  for (const link of net.links) {
    const { source, target } = link;
    const id = [source.index, target.index].sort((a, b) => a - b).join();
    const list = pairs.get(id);
    if (list) list.push(link);
    else pairs.set(id, [link]);
  }
  const out = new Map<Link, Pt[]>();
  for (const list of pairs.values()) {
    const { source, target } = list[0]!;
    const a = at.get(source)!;
    const b = at.get(target)!;
    if (source === target) {
      // 위로 도는 고리, 위가 모자라면 아래로. 여럿이면 바깥으로 커진다.
      const r = radius(source);
      list.forEach((link, i) => {
        const size = r * 2 + 14 + i * 9;
        const up = a[1] - ctx.frame.outer.y > size ? -1 : 1;
        const side = size * 0.75;
        const tip = a[1] + up * size * 1.25;
        out.set(
          link,
          cubicPoints(
            [a[0] - r * 0.5, a[1]],
            [a[0] - side, tip],
            [a[0] + side, tip],
            [a[0] + r * 0.5, a[1]],
          ),
        );
      });
      continue;
    }
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const length = Math.hypot(dx, dy) || 1;
    list.forEach((link, i) => {
      const bow = (i - (list.length - 1) / 2) * 16 * (4 / 3);
      // (선은 출발에서 도착으로 — 벌리는 쪽은 그 쌍의 첫 연결을 기준으로 정한다.)
      const [from, to] = link.source === source ? [a, b] : [b, a];
      const mid: Pt = [
        (a[0] + b[0]) / 2 - (dy / length) * bow,
        (a[1] + b[1]) / 2 + (dx / length) * bow,
      ];
      out.set(
        link,
        bow === 0 ? [from, mid, to] : cubicPoints(from, mid, mid, to),
      );
    });
  }
  return out;
}

/**
 * 이름 — 큰 노드부터, 오른쪽 · 왼쪽 · 아래 · 위의 빈 자리 가운데 제 연결을 가장 적게 가리는 곳. 빈 자리가 없으면 적지 않는다
 * (툴팁에 남는다).
 */
function nodeNames(
  { net, at, radius, ctx }: Placed,
  points: ReadonlyMap<Link, Pt[]>,
): {
  texts: Map<Node, TextMark>;
  gaps: BoxField;
} {
  const texts = new Map<Node, TextMark>();
  const gaps = new BoxField();
  if (ctx.props.showValueLabels === false) return { texts, gaps };
  const { outer, fontSize } = ctx.frame;
  const taken = new BoxField();
  for (const n of net.nodes) {
    const [x, y] = at.get(n)!;
    taken.add(circleBox(x, y, radius(n) + 1));
  }
  for (const n of [...net.nodes].sort(heavierFirst)) {
    const [x, y] = at.get(n)!;
    const reach = radius(n) + 5;
    const text = fitText(n.key, Math.min(160, outer.w * 0.4), fontSize);
    if (text === "") continue;
    const width = approxTextWidth(text, fontSize);
    let best: { x: number; y: number; anchor: TextMark["anchor"] } | null =
      null;
    let bestBox: Rect | null = null;
    let fewest = Infinity;
    for (const [tx, ty, anchor] of [
      [x + reach, y, "start"],
      [x - reach, y, "end"],
      [x, y + reach + fontSize * 0.5, "middle"],
      [x, y - reach - fontSize * 0.5, "middle"],
    ] as const) {
      const box = textBox(tx, ty, width, fontSize, anchor);
      if (
        box.x < outer.x - 0.5 ||
        box.x + box.w > outer.x + outer.w + 0.5 ||
        box.y < outer.y - 0.5 ||
        box.y + box.h > outer.y + outer.h + 0.5 ||
        taken.hits(box)
      )
        continue;
      const hidden = n.links.filter((l) => {
        const line = points.get(l);
        return line !== undefined && crosses(line, box);
      }).length;
      if (hidden >= fewest) continue;
      fewest = hidden;
      best = { x: tx, y: ty, anchor };
      bestBox = box;
      if (hidden === 0) break;
    }
    if (!best || !bestBox) continue;
    taken.add(bestBox);
    gaps.add({
      x: bestBox.x - 1,
      y: bestBox.y + 1,
      w: bestBox.w + 2,
      h: bestBox.h - 2,
    });
    texts.set(n, {
      kind: "text",
      x: r2(best.x),
      y: r2(best.y),
      text,
      ...(text === n.key ? {} : { title: n.key }),
      anchor: best.anchor,
      baseline: "middle",
      role: "value",
      weight: 500,
    });
  }
  return { texts, gaps };
}

export const nodeLinkScene = (given: CategoryContext) => {
  const own = placed(given);
  if (own === null) return invalidScene(given);
  const { net, ctx, legend, groups, at, radius } = own;
  const { outer } = ctx.frame;
  if (net.links.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(given);
  const { props, input } = ctx;
  const palette = Math.max(1, ctx.metrics.seriesCount);
  const nodeId = (n: Node) => `node-${n.index}`;
  const linkId = (l: Link) => `link-${l.row}`;
  const groupOf = (n: Node) => groups.get(n.group) ?? -1;
  const rowKeys = chartSelecting(props) ? chartRowKeys(props, ctx.rows) : null;
  const drawn = new Set(net.links);
  const points = linkPoints(own);
  const { texts, gaps } = nodeNames(own, points);
  const heaviest = net.links.reduce((m, l) => Math.max(m, l.weight || 0), 0);
  const opacity = numberOption(props.linkOpacity, LINK_OPACITY, 5, 100) / 100;

  const marks: Mark[] = [];
  const written: Mark[] = [];
  const targets: ChartTarget[] = [];
  for (const link of net.links) {
    const id = linkId(link);
    const line = points.get(link)!;
    const width = !net.weighted
      ? LINK_WIDTH.plain
      : Math.max(
          LINK_WIDTH.min,
          heaviest > 0 ? (LINK_WIDTH.max * (link.weight || 0)) / heaviest : 0,
        );
    const bbox = pointsBox(line, width / 2);
    const [a, b] = [groupOf(link.source), groupOf(link.target)];
    marks.push({
      kind: "path",
      d: linePath(line, gaps.near(bbox)),
      bbox,
      focus: [id, nodeId(link.source), nodeId(link.target)],
      ...markSelectTargets(props, [id]),
      // (다른 그룹 사이의 연결은 어느 항목을 가리켜도 흐려진다.)
      ...(legend ? { legendKey: a === b ? a : -1 } : {}),
      strokePaint: NEUTRAL,
      strokeWidth: r2(width),
      strokeOpacity: opacity,
    });
    const middle = line[Math.floor(line.length / 2)]!;
    targets.push({
      id,
      ...(rowKeys ? { selectKey: rowKeys[link.row]! } : {}),
      x: r2(middle[0]),
      y: r2(middle[1]),
      path: linePath(line),
      stroke: Math.max(CHART_LINE_HIT, width),
      strokeWidth: r2(width),
      z: 0,
      ...(legend ? { legendKeys: [...new Set([a, b])] } : {}),
      rows: [link.row],
      title: `${link.source.key} → ${link.target.key}`,
      entries: net.weighted
        ? [
            {
              label: "Weight",
              text: Number.isNaN(link.weight)
                ? "—"
                : input.formatValue(link.weight),
              paint: NEUTRAL,
            },
          ]
        : [],
    });
  }
  for (const n of net.nodes) {
    const id = nodeId(n);
    const [x, y] = at.get(n)!;
    const r = radius(n);
    const gi = groupOf(n);
    // 그룹이 없는 관계망은 한 색, 그룹이 있는데 비어 있는 노드는 중립.
    const color = gi >= 0 ? gi % palette : groups.size === 0 ? 0 : null;
    const focus = [
      ...new Set([
        id,
        ...n.links
          .filter((l) => drawn.has(l))
          .flatMap((l) => [linkId(l), nodeId(l.source), nodeId(l.target)]),
      ]),
    ];
    marks.push({
      kind: "path",
      ...circleShape(x, y, r),
      focus,
      ...markSelectTargets(props, [id]),
      ...(legend ? { legendKey: gi } : {}),
      ...(color === null ? { fillPaint: NEUTRAL } : { fillSeries: color }),
      fillOpacity: 1,
      strokePaint: "surface",
      strokeWidth: NODE_BORDER,
    });
    const text = texts.get(n);
    if (text)
      written.push({ ...text, focus, ...(legend ? { legendKey: gi } : {}) });
    targets.push({
      id,
      key: n.key,
      ...(rowKeys ? { selectKey: JSON.stringify(["node", n.key]) } : {}),
      x: r2(x),
      y: r2(y),
      // 채운 모양으로 — 지나는 선보다 노드가 먼저 맞는다.
      path: circlePath(x, y, Math.max(r, 5) + 3),
      dotR: r2(r),
      z: 1,
      ...(legend ? { legendKeys: [gi] } : {}),
      rows: n.links.map((l) => l.row),
      title: n.key,
      entries: [
        ...(n.group !== ""
          ? [
              {
                label: "Group",
                text: n.group,
                ...(color === null ? { paint: NEUTRAL } : { series: color }),
              },
            ]
          : []),
        { label: "Links", text: String(n.links.length) },
        ...(net.weighted
          ? [{ label: "Weight", text: input.formatValue(n.weight) }]
          : []),
      ],
    });
  }
  return sceneOf(ctx, { marks: [...marks, ...written], targets, legend });
};

const ratios = ([x, y]: Pt, outer: Rect): readonly [number, number] => {
  const one = (v: number, lo: number, size: number) =>
    size > 0 ? Math.min(1, Math.max(0, (v - lo) / size)) : 0.5;
  return [one(x, outer.x, outer.w), one(y, outer.y, outer.h)];
};

/** 노드마다 지금 자리 (그림 영역의 비율) — 이름 순. */
export function networkNodes(given: CategoryContext) {
  const own = placed(given);
  return own === null
    ? []
    : own.net.nodes
        .map((n) => ({
          key: n.key,
          label: n.key,
          at: ratios(own.at.get(n)!, own.ctx.frame.outer),
        }))
        .sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** 그 px 의 비율 — 가장 큰 노드도 그림 안에 남게 묶는다. */
export function networkNodeAt(
  x: number,
  y: number,
  given: CategoryContext,
): readonly [number, number] {
  const own = placed(given);
  if (own === null) return [0.5, 0.5];
  const { outer } = own.ctx.frame;
  const r = own.net.nodes.reduce((m, n) => Math.max(m, own.radius(n)), 0);
  return ratios(
    [inside(x, outer.x, outer.w, r), inside(y, outer.y, outer.h, r)],
    outer,
  );
}
