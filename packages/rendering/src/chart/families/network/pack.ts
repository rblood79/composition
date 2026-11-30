/**
 * 원 채우기 (circle packing) — reaviz `BubbleChart` 가 쓰는 d3-hierarchy `pack().size([w, h]).padding(3)` 의 평평한
 * 한 단계 (뿌리 + 잎) 를 옮긴 것. 원본: d3-hierarchy 3.1.2 (ISC, © Mike Bostock) — `src/pack/{index,siblings,
 * enclose}.js` · `src/lcg.js` · `src/array.js`.
 *
 * 둘러싼 원 찾기의 섞기는 d3 와 같은 결정적 난수 (`lcg` — 씨앗 1) 다. `Math.random` 이면 같은 입력이 다른 배치를
 * 내서 Canvas 와 DOM 이 다른 그림을 그린다 (scene = 순수 함수 — `types.ts` 머리말).
 */

export interface PackCircle {
  x: number;
  y: number;
  r: number;
}

/** d3 `lcg` — 선형 합동 난수 (씨앗 1). */
function lcg(): () => number {
  const a = 1664525;
  const c = 1013904223;
  const m = 4294967296;
  let s = 1;
  return () => (s = (a * s + c) % m) / m;
}

function shuffle<T>(array: T[], random: () => number): T[] {
  let m = array.length;
  while (m) {
    const i = (random() * m--) | 0;
    const t = array[m];
    array[m] = array[i];
    array[i] = t;
  }
  return array;
}

// ── 둘러싼 원 (Welzl) ──────────────────────────────────────────────────────

function enclosesNot(a: PackCircle, b: PackCircle): boolean {
  const dr = a.r - b.r;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return dr < 0 || dr * dr < dx * dx + dy * dy;
}

function enclosesWeak(a: PackCircle, b: PackCircle): boolean {
  const dr = a.r - b.r + Math.max(a.r, b.r, 1) * 1e-9;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return dr > 0 && dr * dr > dx * dx + dy * dy;
}

function enclosesWeakAll(a: PackCircle, B: readonly PackCircle[]): boolean {
  for (const b of B) if (!enclosesWeak(a, b)) return false;
  return true;
}

function encloseBasis2(a: PackCircle, b: PackCircle): PackCircle {
  const x21 = b.x - a.x;
  const y21 = b.y - a.y;
  const r21 = b.r - a.r;
  const l = Math.sqrt(x21 * x21 + y21 * y21);
  return {
    x: (a.x + b.x + (x21 / l) * r21) / 2,
    y: (a.y + b.y + (y21 / l) * r21) / 2,
    r: (l + a.r + b.r) / 2,
  };
}

function encloseBasis3(
  a: PackCircle,
  b: PackCircle,
  c: PackCircle,
): PackCircle {
  const { x: x1, y: y1, r: r1 } = a;
  const { x: x2, y: y2, r: r2 } = b;
  const { x: x3, y: y3, r: r3 } = c;
  const a2 = x1 - x2;
  const a3 = x1 - x3;
  const b2 = y1 - y2;
  const b3 = y1 - y3;
  const c2 = r2 - r1;
  const c3 = r3 - r1;
  const d1 = x1 * x1 + y1 * y1 - r1 * r1;
  const d2 = d1 - x2 * x2 - y2 * y2 + r2 * r2;
  const d3 = d1 - x3 * x3 - y3 * y3 + r3 * r3;
  const ab = a3 * b2 - a2 * b3;
  const xa = (b2 * d3 - b3 * d2) / (ab * 2) - x1;
  const xb = (b3 * c2 - b2 * c3) / ab;
  const ya = (a3 * d2 - a2 * d3) / (ab * 2) - y1;
  const yb = (a2 * c3 - a3 * c2) / ab;
  const A = xb * xb + yb * yb - 1;
  const B = 2 * (r1 + xa * xb + ya * yb);
  const C = xa * xa + ya * ya - r1 * r1;
  const r = -(Math.abs(A) > 1e-6
    ? (B + Math.sqrt(B * B - 4 * A * C)) / (2 * A)
    : C / B);
  return { x: x1 + xa + xb * r, y: y1 + ya + yb * r, r };
}

function encloseBasis(B: readonly PackCircle[]): PackCircle {
  if (B.length === 1) return { x: B[0].x, y: B[0].y, r: B[0].r };
  if (B.length === 2) return encloseBasis2(B[0], B[1]);
  return encloseBasis3(B[0], B[1], B[2]);
}

function extendBasis(B: PackCircle[], p: PackCircle): PackCircle[] {
  if (enclosesWeakAll(p, B)) return [p];
  for (let i = 0; i < B.length; ++i)
    if (enclosesNot(p, B[i]) && enclosesWeakAll(encloseBasis2(B[i], p), B))
      return [B[i], p];
  for (let i = 0; i < B.length - 1; ++i)
    for (let j = i + 1; j < B.length; ++j)
      if (
        enclosesNot(encloseBasis2(B[i], B[j]), p) &&
        enclosesNot(encloseBasis2(B[i], p), B[j]) &&
        enclosesNot(encloseBasis2(B[j], p), B[i]) &&
        enclosesWeakAll(encloseBasis3(B[i], B[j], p), B)
      )
        return [B[i], B[j], p];
  throw new Error("pack: no enclosing basis");
}

function encloseRandom(
  circles: readonly PackCircle[],
  random: () => number,
): PackCircle {
  const list = shuffle([...circles], random);
  let B: PackCircle[] = [];
  let e: PackCircle | null = null;
  let i = 0;
  while (i < list.length) {
    const p = list[i];
    if (e && enclosesWeak(e, p)) ++i;
    else {
      B = extendBasis(B, p);
      e = encloseBasis(B);
      i = 0;
    }
  }
  return e!;
}

// ── 형제 원 (front-chain — Wang et al.) ────────────────────────────────────

function place(b: PackCircle, a: PackCircle, c: PackCircle): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  if (d2) {
    let a2 = a.r + c.r;
    a2 *= a2;
    let b2 = b.r + c.r;
    b2 *= b2;
    if (a2 > b2) {
      const x = (d2 + b2 - a2) / (2 * d2);
      const y = Math.sqrt(Math.max(0, b2 / d2 - x * x));
      c.x = b.x - x * dx - y * dy;
      c.y = b.y - x * dy + y * dx;
    } else {
      const x = (d2 + a2 - b2) / (2 * d2);
      const y = Math.sqrt(Math.max(0, a2 / d2 - x * x));
      c.x = a.x + x * dx - y * dy;
      c.y = a.y + x * dy + y * dx;
    }
  } else {
    c.x = a.x + c.r;
    c.y = a.y;
  }
}

function intersects(a: PackCircle, b: PackCircle): boolean {
  const dr = a.r + b.r - 1e-6;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return dr > 0 && dr * dr > dx * dx + dy * dy;
}

interface ChainNode {
  _: PackCircle;
  next: ChainNode;
  previous: ChainNode;
}

function chainNode(circle: PackCircle): ChainNode {
  const node = { _: circle } as ChainNode;
  node.next = node;
  node.previous = node;
  return node;
}

function score(node: ChainNode): number {
  const a = node._;
  const b = node.next._;
  const ab = a.r + b.r;
  const dx = (a.x * b.r + b.x * a.r) / ab;
  const dy = (a.y * b.r + b.y * a.r) / ab;
  return dx * dx + dy * dy;
}

/** 원들을 서로 닿게 놓고 둘러싼 원이 원점에 오게 옮긴다. 둘러싼 원의 반지름을 돌려준다. */
function packSiblings(circles: PackCircle[], random: () => number): number {
  const n = circles.length;
  if (!n) return 0;
  const first = circles[0];
  first.x = 0;
  first.y = 0;
  if (n === 1) return first.r;
  const second = circles[1];
  first.x = -second.r;
  second.x = first.r;
  second.y = 0;
  if (n === 2) return first.r + second.r;
  place(second, first, circles[2]);
  let a = chainNode(first);
  let b = chainNode(second);
  let c = chainNode(circles[2]);
  a.next = c.previous = b;
  b.next = a.previous = c;
  c.next = b.previous = a;

  pack: for (let i = 3; i < n; ++i) {
    place(a._, b._, circles[i]);
    c = chainNode(circles[i]);
    // 앞사슬에서 가장 가까운 겹치는 원 — 앞 · 뒤는 사슬을 따라 잰 거리로 정한다.
    let j = b.next;
    let k = a.previous;
    let sj = b._.r;
    let sk = a._.r;
    do {
      if (sj <= sk) {
        if (intersects(j._, c._)) {
          b = j;
          a.next = b;
          b.previous = a;
          --i;
          continue pack;
        }
        sj += j._.r;
        j = j.next;
      } else {
        if (intersects(k._, c._)) {
          a = k;
          a.next = b;
          b.previous = a;
          --i;
          continue pack;
        }
        sk += k._.r;
        k = k.previous;
      }
    } while (j !== k.next);

    // 새 원을 a 와 b 사이에 넣는다.
    c.previous = a;
    c.next = b;
    a.next = b.previous = b = c;

    // 무게중심에 가장 가까운 짝을 다시 고른다.
    let aa = score(a);
    while ((c = c.next) !== b) {
      const ca = score(c);
      if (ca < aa) {
        a = c;
        aa = ca;
      }
    }
    b = a.next;
  }

  const chain: PackCircle[] = [b._];
  c = b;
  while ((c = c.next) !== b) chain.push(c._);
  const e = encloseRandom(chain, random);
  for (const circle of circles) {
    circle.x -= e.x;
    circle.y -= e.y;
  }
  return e.r;
}

/**
 * 값 목록 → 상자 `w × h` 안의 원 (d3 `pack().size([w, h]).padding(padding)` 의 잎 — 반지름 ∝ √값, 원 사이 틈
 * = `padding`). 값 순서 그대로 놓는다. 값이 0 이하인 항목은 반지름 0 (그리지 않는다).
 */
export function packCircles(
  values: readonly number[],
  w: number,
  h: number,
  padding: number,
): PackCircle[] {
  const circles: PackCircle[] = values.map((v) => ({
    x: 0,
    y: 0,
    r: Math.max(0, Math.sqrt(Number.isFinite(v) && v > 0 ? v : 0)),
  }));
  if (circles.length === 0 || !(w > 0) || !(h > 0)) return circles;
  const random = lcg();
  const side = Math.min(w, h);
  // d3 와 같은 두 번 — 틈 없이 한 번 놓아 뿌리 반지름을 얻고, 그 배율의 틈을 더해 다시 놓는다.
  const bare = packSiblings(circles, random);
  const gap = bare > 0 ? (padding * bare) / side : 0;
  for (const c of circles) c.r += gap;
  const enclose = packSiblings(circles, random);
  for (const c of circles) c.r -= gap;
  const rootR = enclose + gap;
  const k = rootR > 0 ? side / (2 * rootR) : 0;
  for (const c of circles) {
    c.x = w / 2 + k * c.x;
    c.y = h / 2 + k * c.y;
    c.r *= k;
  }
  return circles;
}
