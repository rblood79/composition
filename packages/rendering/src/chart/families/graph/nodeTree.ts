/**
 * nodeTree — 자기 참조 (노드 · 부모) 로 만든 트리. 행 하나 = 노드 하나.
 *
 * - 부모가 비면 뿌리, 부모가 받은 데이터에 없으면 (`tree.orphan`) 뿌리 자리에 그린다 — 원천의 필터가 부모를 가렸을 수도 있어
 *   결손이라고 단정하지 않는다. 뿌리에서 닿지 않는 노드 (순환과 거기 매달린 것) 는 뺀다 (`tree.cycle`).
 * - 접은 노드는 「이름 +숨긴 후손 수」. 부모의 값에 자식의 값을 더하지 않는다 (행의 값 그대로).
 * - 끝 노드를 고르게 놓고 부모는 첫 자식과 마지막 자식의 가운데. 형제 묶음 사이는 두 칸.
 */
import { circleBox, circleShape } from "../../marks/dots";
import { approxTextWidth, r2 } from "../../scales";
import { chartRowKeys, chartSelecting } from "../../selection";
import { markSelectTargets } from "../../selectionPaint";
import {
  chartSeriesItems,
  chartSeriesLookup,
  chartSeriesName,
} from "../../seriesItems";
import type {
  ChartPaintRole,
  ChartTarget,
  Mark,
  Rect,
  TextMark,
} from "../../types";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  type CategoryContext,
} from "../category/common";
import {
  fieldKey,
  numberOption,
  readLabel,
  readNumber,
  requireField,
} from "../fields";
import { fitText } from "../shapes";
import {
  BoxField,
  cubicPoints,
  linePath,
  pointsBox,
  textBox,
  type Pt,
} from "./draw";

interface TreeNode {
  /** 대상 id 의 번호 — 데이터에 나온 순서. */
  index: number;
  row: number;
  key: string;
  name: string;
  group: string;
  value: number;
  parent: TreeNode | null;
  children: TreeNode[];
  depth: number;
  /** 후손 수. */
  size: number;
}

interface TreeModel {
  roots: TreeNode[];
  /** 앞 순서 (부모 → 자식). */
  nodes: TreeNode[];
}

function treeModel(ctx: CategoryContext): TreeModel | null {
  const { props, rows, input } = ctx;
  const nodeKey = requireField(input, "Node", props.targetField);
  const parentKey = requireField(input, "Parent", props.sourceField);
  if (!input.ok || nodeKey === null || parentKey === null) return null;
  const nameKey = fieldKey(props.labelField);
  const groupKey = fieldKey(props.color);
  const valueKey = fieldKey(props.metric);
  /** `null` = 같은 key 의 노드가 둘 이상이다 — 누가 부모인지 정하지 않는다. */
  const byKey = new Map<string, TreeNode | null>();
  const parentOf = new Map<TreeNode, string>();
  let unnamed = 0;
  let repeated = 0;
  rows.forEach((row, i) => {
    const key = readLabel(row, nodeKey);
    if (key === "") {
      unnamed++;
      return;
    }
    const again = byKey.has(key);
    if (again) repeated++;
    const node: TreeNode = {
      index: parentOf.size,
      row: i,
      // (둘째부터는 접기 · 가리키기가 헷갈리지 않게 행 번호를 단다.)
      key: again ? `${key}\n${i}` : key,
      name: (nameKey === null ? "" : readLabel(row, nameKey)) || key,
      group: groupKey === null ? "" : readLabel(row, groupKey),
      value: valueKey === null ? NaN : readNumber(row, valueKey),
      parent: null,
      children: [],
      depth: 0,
      size: 0,
    };
    byKey.set(key, again ? null : node);
    parentOf.set(node, readLabel(row, parentKey));
  });
  const roots: TreeNode[] = [];
  let orphans = 0;
  for (const [node, key] of parentOf) {
    const parent = key === "" ? undefined : byKey.get(key);
    if (parent) {
      node.parent = parent;
      parent.children.push(node);
    } else {
      if (key !== "" && parent !== null) orphans++;
      roots.push(node);
    }
  }
  // 뿌리에서 닿는 것만 — 순환은 뿌리가 없어 여기 들지 않는다. (되부르지 않아 깊은 트리도 지난다.)
  const nodes: TreeNode[] = [];
  const stack = [...roots].reverse();
  while (stack.length > 0) {
    const node = stack.pop()!;
    node.depth = node.parent ? node.parent.depth + 1 : 0;
    nodes.push(node);
    for (let i = node.children.length - 1; i >= 0; i--)
      stack.push(node.children[i]!);
  }
  for (let i = nodes.length - 1; i >= 0; i--) {
    const { parent, size } = nodes[i]!;
    if (parent) parent.size += size + 1;
  }
  const looped = parentOf.size - nodes.length;
  if (unnamed > 0)
    input.warning(
      "values.excluded",
      `${unnamed} rows have no node key`,
      String(unnamed),
    );
  if (repeated > 0)
    input.warning(
      "rows.duplicate",
      `${repeated} rows repeat a node key — nodes under that key have no certain parent and stand at the top`,
      String(repeated),
    );
  if (orphans > 0)
    input.warning(
      "tree.orphan",
      `${orphans} nodes point to a parent the shown data does not have`,
      String(orphans),
    );
  if (looped > 0)
    input.warning(
      "tree.cycle",
      `${looped} nodes form or hang from a cycle and are not drawn`,
      String(looped),
    );
  return { roots, nodes };
}

interface Shown {
  node: TreeNode;
  /** 펴서 그리는 자식. */
  children: Shown[];
  parent: Shown | null;
  /** 끝 줄 위의 자리 (칸 수). */
  slot: number;
}

/** 접힘을 반영한 트리 — 부모 → 자식 순서. */
function shownTree(model: TreeModel, closed: ReadonlySet<string>): Shown[] {
  const out: Shown[] = [];
  const at = new Map<TreeNode, Shown>();
  for (const node of model.nodes) {
    const parent = node.parent ? at.get(node.parent) : null;
    if (node.parent && (!parent || closed.has(node.parent.key))) continue;
    const shown: Shown = {
      node,
      children: [],
      parent: parent ?? null,
      slot: 0,
    };
    at.set(node, shown);
    parent?.children.push(shown);
    out.push(shown);
  }
  return out;
}

/** 지금 접힌 가지와 그리는 노드 — 방문자가 옮긴 자리가 있으면 그것만, 없으면 작성한 처음 접힘. */
function openTree(
  ctx: CategoryContext,
  model: TreeModel,
): { closed: ReadonlySet<string>; shown: Shown[] } {
  const { visit, openDepth, collapsedNodes, everyTarget } = ctx.props;
  if (everyTarget)
    return { closed: new Set(), shown: shownTree(model, new Set()) };
  const deepest = numberOption(openDepth, Infinity, 0);
  const closed = new Set(
    visit?.closed ??
      (Array.isArray(collapsedNodes) ? collapsedNodes.map(String) : []),
  );
  if (!visit?.closed)
    for (const n of model.nodes) if (n.depth >= deepest) closed.add(n.key);
  let shown = shownTree(model, closed);
  const budget = ctx.metrics.markBudget;
  if (shown.length <= budget) return { closed, shown };
  // 예산을 넘으면 깊은 단계부터 접는다 — 그래도 넘으면 (한 부모의 자식이 너무 많다) 앞의 노드만.
  let depth = shown.reduce((m, s) => Math.max(m, s.node.depth), 0);
  while (shown.length > budget && depth > 1) {
    depth--;
    for (const n of model.nodes) if (n.depth === depth) closed.add(n.key);
    shown = shownTree(model, closed);
  }
  if (shown.length > budget) {
    shown = shown.slice(0, budget);
    const kept = new Set(shown);
    for (const own of shown)
      own.children = own.children.filter((c) => kept.has(c));
  }
  ctx.input.warning(
    "budget.rowsTruncated",
    `branches are collapsed to draw at most ${budget} nodes`,
    String(model.nodes.length),
  );
  return { closed, shown };
}

/** 자식이 있는 노드 전부와 지금 접혔는지 — 접고 펴는 버튼이 읽는다. */
export function treeBranches(ctx: CategoryContext) {
  const model = treeModel(ctx);
  if (!model) return [];
  const { closed } = openTree(ctx, model);
  return model.nodes
    .filter((n) => n.children.length > 0)
    .map(({ key, name }) => ({ key, label: name, closed: closed.has(key) }));
}

/** 끝 노드를 한 칸씩, 부모가 바뀌면 두 칸 — 부모는 양 끝 자식의 가운데. 마지막 자리를 돌려준다. */
function placeSlots(shown: readonly Shown[]): number {
  let slot = 0;
  let last: Shown | null = null;
  for (const own of shown) {
    if (own.children.length > 0) continue;
    if (last) slot += last.parent === own.parent ? 1 : 2;
    own.slot = slot;
    last = own;
  }
  for (let i = shown.length - 1; i >= 0; i--) {
    const { children } = shown[i]!;
    if (children.length > 0)
      shown[i]!.slot = (children[0]!.slot + children.at(-1)!.slot) / 2;
  }
  return slot;
}

/** 연결선 · 점의 크기 — 참조 `tree-default` 실측. */
const LINK_OPACITY = 0.55;
const LABEL_GAP = 6;
/** 끝 노드 사이의 가장 넓은 간격 px — 노드가 적을 때 흩어지지 않게. */
const MAX_ROW_GAP = 64;
const MAX_COLUMN_GAP = 160;
/** 점의 반지름 — 뿌리 하나 (`trunk`) 는 작은 중립 점. */
const DOT = { leaf: 4.5, open: 4.5, closed: 6, trunk: 3.5 };
type Kind = keyof typeof DOT;
const NEUTRAL: ChartPaintRole = "neutral";

export const nodeTreeScene = (ctx: CategoryContext) => {
  const model = treeModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { props, input, metrics } = ctx;
  const { outer, fontSize } = ctx.frame;
  if (model.nodes.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const { shown } = openTree(ctx, model);

  const single = model.roots.length === 1;
  const kindOf = ({ node, children }: Shown): Kind =>
    children.length === 0
      ? node.children.length > 0
        ? "closed"
        : "leaf"
      : single && node.parent === null
        ? "trunk"
        : "open";

  // 색 = 그룹, 없으면 첫 갈래. 뿌리가 하나면 그 노드는 갈래에 들지 않아 중립이다.
  const palette = Math.max(1, metrics.seriesCount);
  const groups = chartSeriesLookup(chartSeriesItems(props, ctx.rows, palette));
  const grouped = fieldKey(props.color) !== null;
  const tops = new Map<TreeNode, number>();
  const topOf = (node: TreeNode): number => {
    let at = node;
    while (at.parent && (!single || at.parent.parent)) at = at.parent;
    let i = tops.get(at);
    if (i === undefined) tops.set(at, (i = tops.size));
    return i;
  };
  const colorOf = (own: Shown): number | null => {
    if (kindOf(own) === "trunk") return null;
    if (!grouped) return topOf(own.node) % palette;
    return own.node.group === ""
      ? null
      : (groups.get(own.node.group)?.seriesIndex ?? null);
  };

  const names = props.showValueLabels !== false;
  const label = (own: Shown) =>
    kindOf(own) === "closed"
      ? `${own.node.name} +${own.node.size}`
      : own.node.name;
  const widthOf = (own: Shown) => approxTextWidth(label(own), fontSize);
  const lastSlot = placeSlots(shown);
  const maxDepth = shown.reduce((m, s) => Math.max(m, s.node.depth), 0);
  const ends = shown.filter((s) => s.children.length === 0);
  const branches = shown.filter((s) => s.children.length > 0);
  const widest = (list: readonly Shown[]) =>
    names ? list.reduce((m, s) => Math.max(m, widthOf(s)), 0) : 0;

  const at = new Map<Shown, Pt>();
  const linkOf = new Map<Shown, Pt[]>();
  const taken = new BoxField();
  const gaps = new BoxField();
  const texts = new Map<Shown, TextMark>();
  const boxOf = new Map<Shown, Rect>();
  /** 이름 하나 — 이미 놓은 이름과 겹치면 적지 않는다 (툴팁에 남는다). */
  const write = (
    own: Shown,
    x: number,
    y: number,
    anchor: TextMark["anchor"],
    room: number,
    angle = 0,
  ) => {
    if (!names) return;
    const text = fitText(label(own), room, fontSize);
    if (text === "") return;
    if (angle === 0) {
      const width = approxTextWidth(text, fontSize);
      const box = textBox(x, y, width, fontSize, anchor);
      const room = { x: box.x - 3, y: box.y, w: box.w + 6, h: box.h };
      if (taken.hits(room)) return;
      taken.add(room);
      gaps.add(room);
      boxOf.set(own, box);
    }
    texts.set(own, {
      kind: "text",
      x: r2(x),
      y: r2(y),
      text,
      ...(text === label(own) ? {} : { title: label(own) }),
      ...(angle ? { angle: r2(angle) } : {}),
      anchor,
      baseline: "middle",
      ...(own.children.length > 0
        ? { role: "tick", weight: 500 }
        : { role: "value" }),
    });
  };
  /** 이웃한 끝 사이가 글자 줄보다 좁으면 몇 개마다 하나만 적는다. */
  const everyNth = (gap: number) =>
    Math.max(1, Math.ceil((fontSize * 1.15) / Math.max(gap, 0.01)));
  const pad = DOT.closed + 1;
  /** 이웃한 끝 사이 px — 좁으면 잎의 점을 줄인다 (서로 덮지 않게). */
  let endGap = Infinity;

  // 배치마다 자리 → 가지 이름 → 끝 이름 → 연결. 가지 이름이 먼저라 겹치면 끝 이름이 빠진다.
  if (props.treeLayout === "vertical") {
    const line = fontSize * 1.2;
    const above = names && branches.length > 0 ? line + LABEL_GAP + pad : pad;
    const wide = widest(ends);
    // 끝 이름이 이웃 칸을 넘으면 비스듬히 적고 그 높이만큼 아래를 비운다.
    const roomy = outer.w / (lastSlot + 1);
    const slant = names && ends.length > 1 && wide > roomy - 6;
    const below = !names
      ? pad
      : slant
        ? Math.min(wide * Math.SQRT1_2 + line, outer.h * 0.35) + pad
        : line + LABEL_GAP + pad;
    const side = Math.max(
      pad,
      names && !slant ? Math.min(wide / 2, outer.w / 2) : 0,
    );
    const tail = slant ? Math.min(wide * Math.SQRT1_2, outer.w * 0.2) : side;
    const span = Math.max(0, outer.w - side - tail);
    const unit = lastSlot > 0 ? Math.min(span / lastSlot, MAX_COLUMN_GAP) : 0;
    const x0 = outer.x + side + (span - unit * lastSlot) / 2;
    const dy =
      maxDepth > 0 ? Math.max(0, outer.h - above - below) / maxDepth : 0;
    for (const own of shown)
      at.set(own, [
        x0 + own.slot * unit,
        outer.y + above + own.node.depth * dy,
      ]);
    for (const own of branches) {
      const [x, y] = at.get(own)!;
      const room = outer.w * 0.4;
      const half = Math.min(widthOf(own), room) / 2;
      write(
        own,
        Math.min(Math.max(x, outer.x + half), outer.x + outer.w - half),
        y - DOT.open - LABEL_GAP - fontSize * 0.5,
        "middle",
        room,
      );
    }
    if (lastSlot > 0) endGap = unit;
    const nth = everyNth(unit * Math.SQRT1_2);
    ends.forEach((own, i) => {
      const [x, y] = at.get(own)!;
      const under = y + DOT[kindOf(own)] + LABEL_GAP;
      if (!slant)
        write(
          own,
          x,
          under + fontSize * 0.5,
          "middle",
          ends.length === 1 ? outer.w : roomy,
        );
      else if (i % nth === 0)
        write(
          own,
          x,
          under,
          "start",
          Math.min(
            (outer.y + outer.h - under) * Math.SQRT2 - fontSize * 0.5,
            (outer.x + outer.w - x) * Math.SQRT2,
          ),
          45,
        );
    });
    for (const own of shown) {
      if (!own.parent) continue;
      const a = at.get(own.parent)!;
      const b = at.get(own)!;
      const mid = (a[1] + b[1]) / 2;
      linkOf.set(own, cubicPoints(a, [a[0], mid], [b[0], mid], b));
    }
  } else if (props.treeLayout === "radial") {
    const cx = outer.x + outer.w / 2;
    const cy = outer.y + outer.h / 2;
    const reach = Math.min(outer.w, outer.h) / 2;
    // (마지막 묶음과 첫 묶음 사이도 두 칸.)
    const turn = (slot: number) => (slot / (lastSlot + 2)) * Math.PI * 2;
    /** 가운데에서 그 방향으로 그림 끝까지 — 옆으로 적는 이름은 원보다 멀리 쓴다. */
    const edge = (a: number) =>
      Math.min(
        outer.w / 2 / Math.max(Math.abs(Math.sin(a)), 1e-6),
        outer.h / 2 / Math.max(Math.abs(Math.cos(a)), 1e-6),
      );
    // 끝 이름이 모두 들어가는 반지름 — 이름 때문에 절반 아래로 줄지는 않는다 (그때는 이름을 자른다).
    const free = ends.reduce(
      (m, s) => Math.min(m, edge(turn(s.slot)) - widthOf(s) - LABEL_GAP - pad),
      reach - pad,
    );
    // 뿌리가 여럿이면 가운데를 비우고 첫 고리에 둔다.
    const lift = single ? 0 : 1;
    const ring =
      Math.max(1, names ? Math.max(free, reach * 0.55) : reach - pad) /
      Math.max(1, maxDepth + lift);
    const polar = (r: number, a: number): Pt => [
      cx + r * Math.sin(a),
      cy - r * Math.cos(a),
    ];
    const ringOf = (own: Shown) => (own.node.depth + lift) * ring;
    for (const own of shown) at.set(own, polar(ringOf(own), turn(own.slot)));
    for (const own of branches) {
      const [x, y] = at.get(own)!;
      const side = y <= cy + 0.5 ? -1 : 1;
      write(
        own,
        x,
        y + side * (DOT.open + LABEL_GAP * 0.7 + fontSize * 0.5),
        "middle",
        Math.max(ring * 1.5, 40),
      );
    }
    endGap = ring * (maxDepth + lift) * turn(1);
    const nth = everyNth(endGap);
    ends.forEach((own, i) => {
      if (i % nth) return;
      const a = turn(own.slot);
      const from = ringOf(own) + DOT[kindOf(own)] + LABEL_GAP;
      const [x, y] = polar(from, a);
      const deg = (a * 180) / Math.PI;
      const back = deg > 180;
      write(
        own,
        x,
        y,
        back ? "end" : "start",
        edge(a) - from,
        // (12 시 방향에서도 0 이 아니다 — 돌린 이름은 겹침을 각도로 솎는다.)
        back ? deg - 270 : deg - 90,
      );
    });
    for (const own of shown) {
      if (!own.parent) continue;
      const [ra, rb] = [ringOf(own.parent), ringOf(own)];
      const mid = (ra + rb) / 2;
      const to = turn(own.slot);
      const from = ra === 0 ? to : turn(own.parent.slot);
      linkOf.set(
        own,
        cubicPoints(
          at.get(own.parent)!,
          polar(mid, from),
          polar(mid, to),
          at.get(own)!,
        ),
      );
    }
  } else {
    const rootRoom = Math.min(
      widest(branches.filter((s) => s.node.depth === 0)),
      outer.w * 0.25,
    );
    const left = rootRoom > 0 ? rootRoom + DOT.open + LABEL_GAP : pad;
    const span = outer.w - left;
    const stepOf = (right: number) => (span - right) / Math.max(1, maxDepth);
    // 끝 이름은 오른쪽 — 얕은 단계의 끝은 남은 단계 폭까지 쓴다 (그 폭이 여백에 달려 두 번 푼다).
    let right = pad;
    if (names)
      for (let pass = 0; pass < 2; pass++)
        right = Math.min(
          span * 0.45,
          ends.reduce((m, s) => {
            const spare = (maxDepth - s.node.depth) * stepOf(right);
            return Math.max(m, widthOf(s) + pad + LABEL_GAP - spare);
          }, pad),
        );
    const dx = maxDepth === 0 ? 0 : stepOf(right);
    const room = Math.max(0, outer.h - pad * 2);
    const unit = lastSlot > 0 ? Math.min(room / lastSlot, MAX_ROW_GAP) : 0;
    const top = outer.y + pad + (room - unit * lastSlot) / 2;
    for (const own of shown)
      at.set(own, [
        outer.x + left + own.node.depth * dx,
        top + own.slot * unit,
      ]);
    for (const own of branches) {
      const [x, y] = at.get(own)!;
      write(
        own,
        x - DOT.open - LABEL_GAP,
        y,
        "end",
        own.node.depth === 0 ? rootRoom + 0.5 : dx * 0.75,
      );
    }
    if (lastSlot > 0) endGap = unit;
    const nth = everyNth(unit);
    ends.forEach((own, i) => {
      if (i % nth) return;
      const [x, y] = at.get(own)!;
      const from = x + DOT[kindOf(own)] + LABEL_GAP;
      write(own, from, y, "start", outer.x + outer.w - from + 0.5);
    });
    for (const own of shown) {
      if (!own.parent) continue;
      const a = at.get(own.parent)!;
      const b = at.get(own)!;
      const mid = (a[0] + b[0]) / 2;
      linkOf.set(own, cubicPoints(a, [mid, a[1]], [mid, b[1]], b));
    }
  }

  // 속이 빈 점 안으로 선이 지나가지 않게.
  for (const own of branches)
    if (kindOf(own) === "open") {
      const [x, y] = at.get(own)!;
      gaps.add(circleBox(x, y, DOT.open * 0.85));
    }
  const idOf = ({ node }: Shown) =>
    `${node.children.length > 0 ? "branch" : "leaf"}-${node.index}`;
  // 가리키면 그 노드에서 뿌리까지만 남는다 — 표식은 자기와 후손을 가리킬 때 남는다.
  const focusOf = new Map<Shown, string[]>();
  for (let i = shown.length - 1; i >= 0; i--) {
    const own = shown[i]!;
    focusOf.set(own, [
      idOf(own),
      ...own.children.flatMap((c) => focusOf.get(c)!),
    ]);
  }
  // 누르면 접히는 그림은 접을 수 있는 가지만 key 를 싣는다.
  const press = props.visit?.press === true;
  const rowKeys =
    press || chartSelecting(props) ? chartRowKeys(props, ctx.rows) : null;
  const links: Mark[] = [];
  const dots: Mark[] = [];
  const written: Mark[] = [];
  const targets: ChartTarget[] = [];
  for (const own of shown) {
    const { node } = own;
    const id = idOf(own);
    const kind = kindOf(own);
    const color = colorOf(own);
    const stroke =
      color === null ? { strokePaint: NEUTRAL } : { strokeSeries: color };
    const focus = focusOf.get(own)!;
    const select = markSelectTargets(props, [id]);
    const [x, y] = at.get(own)!;
    const points = linkOf.get(own);
    if (points) {
      const bbox = pointsBox(points, 1);
      const d = linePath(points, gaps.near(bbox));
      if (d)
        links.push({
          kind: "path",
          d,
          bbox,
          focus,
          ...select,
          ...stroke,
          strokeWidth: 1.5,
          strokeOpacity: LINK_OPACITY,
        });
    }
    const r =
      kind === "leaf"
        ? Math.max(1.5, Math.min(DOT.leaf, endGap * 0.42))
        : DOT[kind];
    dots.push({
      kind: "path",
      ...circleShape(x, y, r, 1),
      focus,
      ...select,
      ...(kind === "open"
        ? { ...stroke, strokeWidth: 2 }
        : {
            fillOpacity: 1,
            ...(color === null
              ? { fillPaint: NEUTRAL }
              : { fillSeries: color }),
          }),
    });
    const text = texts.get(own);
    if (text) written.push({ ...text, focus });
    const group = groups.get(node.group);
    const box = boxOf.get(own);
    targets.push({
      id,
      key: node.key,
      ...(rowKeys && (!press || node.children.length > 0)
        ? { selectKey: rowKeys[node.row]! }
        : {}),
      x: r2(x),
      y: r2(y),
      dotR: r2(r),
      // 이름까지가 그 노드다 (돌린 이름은 점 둘레만).
      ...(box ? { rect: joined(box, circleBox(x, y, r + 2)) } : {}),
      rows: [node.row],
      title: node.name,
      entries: [
        ...(node.group !== ""
          ? [
              {
                label: "Group",
                text: group ? chartSeriesName(group) : node.group,
                ...(color === null ? { paint: NEUTRAL } : { series: color }),
              },
            ]
          : []),
        ...(node.parent ? [{ label: "Parent", text: node.parent.name }] : []),
        ...(node.children.length > 0
          ? [{ label: "Children", text: String(node.children.length) }]
          : []),
        ...(Number.isFinite(node.value)
          ? [{ label: "Value", text: input.formatValue(node.value) }]
          : []),
      ],
    });
  }
  return sceneOf(ctx, { marks: [...links, ...dots, ...written], targets });
};

function joined(a: Rect, b: Rect): Rect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x: r2(x),
    y: r2(y),
    w: r2(Math.max(a.x + a.w, b.x + b.w) - x),
    h: r2(Math.max(a.y + a.h, b.y + b.h) - y),
  };
}
