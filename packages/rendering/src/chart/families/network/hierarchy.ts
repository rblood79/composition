/**
 * ADR-306 Phase 5 — 계층 (treemap · sunburst). 트리 만들기 · squarify · 원형 분할은 ztd-charts 0.5.0
 * (`3c4376c`, MIT — `src/layout/hierarchy.ts` `buildTree` · `squarify` · `sortTree` · `partitionAngles`)
 * 의 식을 옮겼다. 입력은 경로 필드 목록 (`pathFields` — 위 단계부터, 마지막이 잎 이름) 하나다 — ztd 의
 * 중첩 객체 · group 필드 모양은 표의 행이 만들 수 없어 받지 않는다 (경로 필드 하나가 같은 일을 한다).
 *
 * 값은 잎에서 위로 더한다 (부모 = 자식 합). 음수 · 결측은 0 (넓이 · 각도는 음수를 표현하지 못한다 —
 * 진단 `values.excluded`).
 */
import type { ChartSort } from "../../types";

export interface TreeNode {
  id: string;
  label: string;
  value: number;
  depth: number;
  parent: TreeNode | null;
  children: TreeNode[];
  /** 잎이 모은 원본 행 (같은 경로의 행 여러 개는 한 잎에 합산). */
  rows: number[];
  index: number;
  /** 부모에서 끝난 행을 모은 잎 (`buildTree` 가 만든다 — 이름은 부모와 같다). */
  ended?: true;
  /** 드릴다운이 보는 가지의 사본 (`drillTree`) — 전체 트리의 그 노드. */
  from?: TreeNode;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * 행 → 트리. 경로의 빈 단계는 건너뛴다 (ztd 와 같음). 잎 이름이 비면 `#<행 번호>`.
 * `excluded` 는 음수 · 결측 값 행 수.
 */
export function buildTree(
  paths: readonly (readonly string[])[],
  values: readonly number[],
  rootLabel = "All",
): { root: TreeNode; excluded: number } {
  const root: TreeNode = {
    id: "",
    label: rootLabel,
    value: 0,
    depth: 0,
    parent: null,
    children: [],
    rows: [],
    index: 0,
  };
  // 형제 이름 → 노드 색인 (ztd 는 children.find — 형제가 많으면 행 수 × 형제 수가 된다).
  const byName = new Map<TreeNode, Map<string, TreeNode>>();
  const add = (parent: TreeNode, label: string): TreeNode => {
    let names = byName.get(parent);
    if (!names) {
      names = new Map();
      byName.set(parent, names);
    }
    let node = names.get(label);
    if (!node) {
      node = {
        id: parent.id ? `${parent.id}/${label}` : label,
        label,
        value: 0,
        depth: parent.depth + 1,
        parent,
        children: [],
        rows: [],
        index: parent.children.length,
      };
      parent.children.push(node);
      names.set(label, node);
    }
    return node;
  };
  let excluded = 0;
  paths.forEach((path, i) => {
    const parts = path.filter((p) => p !== "");
    let parent = root;
    for (const part of parts.slice(0, -1)) parent = add(parent, part);
    const leaf = add(parent, parts[parts.length - 1] ?? `#${i + 1}`);
    leaf.rows.push(i);
    const v = values[i];
    if (Number.isFinite(v) && v >= 0) leaf.value += v;
    else excluded++;
  });
  const total = (n: TreeNode): number => {
    if (!n.children.length) return n.value;
    // 이 노드에서 끝난 경로 (하위 분류가 빈 행) 가 있으면 그 값을 같은 이름의 자식 잎으로 옮긴다 —
    //   부모 = 자식 합으로 덮어쓰면 그 값이 진단 없이 사라진다 (판독 2026-11-16).
    if (n.rows.length) {
      n.children.push({
        id: `${n.id}/`, // 빈 단계는 경로에서 빠지므로 진짜 노드 id 는 `/` 로 끝나지 않는다
        label: n.label,
        value: n.value,
        depth: n.depth + 1,
        parent: n,
        children: [],
        rows: n.rows,
        index: n.children.length,
        ended: true,
      });
      n.rows = [];
    }
    n.value = n.children.reduce((sum, c) => sum + total(c), 0);
    return n.value;
  };
  total(root);
  return { root, excluded };
}

export function leaves(n: TreeNode): TreeNode[] {
  if (!n.children.length) return [n];
  return n.children.flatMap((c) => leaves(c));
}

export function treeHeight(n: TreeNode): number {
  let h = 0;
  for (const c of n.children) h = Math.max(h, 1 + treeHeight(c));
  return h;
}

/** 형제 순서를 값으로 (none 은 데이터 순서). */
export function sortTree(n: TreeNode, sort: ChartSort): void {
  if (sort !== "none")
    n.children.sort((a, b) =>
      sort === "descending" ? b.value - a.value : a.value - b.value,
    );
  n.children.forEach((c, i) => {
    c.index = i;
    sortTree(c, sort);
  });
}

/** 줄의 최악 종횡비 (합 · 최소 · 최대 넓이로 — 줄을 다시 만들지 않는다). */
function worst(s: number, mn: number, mx: number, side: number): number {
  if (s <= 0 || mn <= 0) return Infinity;
  return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
}

/** Squarified treemap (Bruls · Huizing · van Wijk). 넓이 합 = 상자 넓이 (값 0 은 빈 상자). */
export function squarify(values: readonly number[], box: Box): Box[] {
  const tot = values.reduce((s, v) => s + Math.max(0, v), 0);
  const out: Box[] = values.map(() => ({ x: box.x, y: box.y, w: 0, h: 0 }));
  if (tot <= 0 || box.w <= 0 || box.h <= 0) return out;
  const scale = (box.w * box.h) / tot;
  const order = values
    .map((v, i) => ({ v: Math.max(0, v) * scale, i }))
    .filter((d) => d.v > 0);
  let { x, y, w, h } = box;
  let i = 0;
  while (i < order.length) {
    const side = Math.min(w, h);
    let rs = order[i].v;
    let mn = rs;
    let mx = rs;
    let j = i + 1;
    while (j < order.length) {
      const v = order[j].v;
      if (
        worst(rs + v, Math.min(mn, v), Math.max(mx, v), side) >
        worst(rs, mn, mx, side)
      )
        break;
      rs += v;
      mn = Math.min(mn, v);
      mx = Math.max(mx, v);
      j++;
    }
    if (w >= h) {
      const cw = h > 0 ? rs / h : 0;
      let yy = y;
      for (let k = i; k < j; k++) {
        const hh = cw > 0 ? order[k].v / cw : 0;
        out[order[k].i] = { x, y: yy, w: cw, h: hh };
        yy += hh;
      }
      x += cw;
      w -= cw;
    } else {
      const rh = w > 0 ? rs / w : 0;
      let xx = x;
      for (let k = i; k < j; k++) {
        const ww = rh > 0 ? order[k].v / rh : 0;
        out[order[k].i] = { x: xx, y, w: ww, h: rh };
        xx += ww;
      }
      y += rh;
      h -= rh;
    }
    i = j;
  }
  return out;
}

/** 한 줄 — 긴 변을 따라 값의 비율로 (`squarify` 와 같은 계약 — 입력 순서, 값 0 은 빈 상자). */
export function sliceTiles(values: readonly number[], box: Box): Box[] {
  const total = values.reduce((s, v) => s + v, 0);
  const wide = box.w >= box.h;
  let at = 0;
  return values.map((v) => {
    const t = total > 0 ? v / total : 0;
    const from = at;
    at += t;
    return wide
      ? { ...box, x: box.x + box.w * from, w: box.w * t }
      : { ...box, y: box.y + box.h * from, h: box.h * t };
  });
}

/** 반씩 — 순서를 지키며 합이 반에 가장 가까운 자리에서 긴 변을 나눈다 (d3 `treemapBinary` 의 뜻). */
export function binaryTiles(values: readonly number[], box: Box): Box[] {
  const out: Box[] = values.map(() => ({ x: box.x, y: box.y, w: 0, h: 0 }));
  const order = values.flatMap((v, i) => (v > 0 ? [i] : []));
  const sums = [0];
  for (const i of order) sums.push(sums[sums.length - 1] + values[i]);
  const split = (from: number, to: number, b: Box) => {
    if (to - from < 2) {
      if (to > from) out[order[from]] = b;
      return;
    }
    const half = (sums[from] + sums[to]) / 2;
    let k = from + 1;
    while (k < to - 1 && sums[k] < half) k++;
    if (k > from + 1 && half - sums[k - 1] < sums[k] - half) k--;
    const [head, tail] = sliceTiles(
      [sums[k] - sums[from], sums[to] - sums[k]],
      b,
    );
    split(from, k, head);
    split(k, to, tail);
  };
  split(0, order.length, box);
  return out;
}

export interface ArcSpan {
  node: TreeNode;
  /** 라디안, 12 시 = 0 · 시계 방향. */
  a0: number;
  a1: number;
  depth: number;
}

/** 원형 분할 (sunburst) — 깊이마다 고리 하나, 각도는 부모 안에서 값 비율. */
export function partitionAngles(
  root: TreeNode,
  a0 = 0,
  a1 = Math.PI * 2,
): ArcSpan[] {
  const out: ArcSpan[] = [];
  const walk = (n: TreeNode, s: number, e: number) => {
    let acc = s;
    for (const c of n.children) {
      const span = n.value > 0 ? ((e - s) * c.value) / n.value : 0;
      out.push({ node: c, a0: acc, a1: acc + span, depth: c.depth });
      walk(c, acc, acc + span);
      acc += span;
    }
  };
  walk(root, a0, a1);
  return out;
}

/**
 * ADR-327 Phase 2 (breakdown §3 「노드 · 가지 key」) — 노드의 선택 key: 뿌리에서 그 노드까지 이름 배열의 JSON (뿌리 제외 ·
 * 빈 경로 단계는 트리가 빼므로 없다). 부모에서 끝난 행을 모은 잎 (`ended` — `buildTree`) 은 부모 경로 + `""` — 부모 가지
 * key 와 갈린다. id 의 끝 글자로 가르지 않는다 — 이름이 `/` 로 끝나는 진짜 노드 (`A/`) 가 있다.
 */
export function treePathKey(given: TreeNode): string {
  const node = given.from ?? given;
  const path: string[] = [];
  if (node.ended) path.push("");
  for (
    let n: TreeNode | null = node.ended ? node.parent : node;
    n && n.parent;
    n = n.parent
  )
    path.push(n.label);
  return JSON.stringify(path.reverse());
}

/**
 * ADR-352 Phase 5 — 드릴다운이 보는 가지. `path` 를 따라 내려간 가지를 뿌리로 하고 `levels` 단계까지만 남긴 사본이다 — 깊이는
 * 그 가지에서 센다. 더 내려갈 수 있는데 잘린 가지는 잎 하나 (값은 그 가지의 합, 행은 그 아래 모두) 가 된다. key · 색 · 이름은
 * `from` (전체 트리의 노드) 에서 읽어 어디서 보든 같다. 길이 끊기면 (사라진 가지 · 잎) 거기까지만 간다.
 */
export function drillTree(
  root: TreeNode,
  path: readonly string[],
  levels = Infinity,
): TreeNode {
  let at = root;
  for (const label of path) {
    const next = at.children.find((c) => !c.ended && c.label === label);
    if (!next?.children.length) break;
    at = next;
  }
  const copy = (n: TreeNode, parent: TreeNode | null, depth: number) => {
    const own: TreeNode = { ...n, parent, depth, from: n, children: [] };
    if (depth < levels)
      own.children = n.children.map((c) => copy(c, own, depth + 1));
    else own.rows = leaves(n).flatMap((leaf) => leaf.rows);
    return own;
  };
  return copy(at, null, 0);
}

/** 들어갈 수 있는 가지인가 — 하위 가지가 있다 (지금 잘려 보이지 않아도). */
export const treeOpens = (n: TreeNode): boolean =>
  (n.from ?? n).children.length > 0;
