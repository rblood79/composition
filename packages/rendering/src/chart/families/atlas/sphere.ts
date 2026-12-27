/**
 * ADR-352 Phase 6 — 구의 정사영 (globe). 보이는 반구는 보는 가운데와의 내적이 0 이상인 쪽이다.
 *
 * 나라의 다각형은 지평선에서 자르고 지평선을 따라 닫는다. 원본의 고리는 땅이 늘 오른쪽에 있다 (바깥 고리 시계 방향 · 구멍
 * 반대). 그래서 고리가 지평선 뒤로 나간 자리에서 지평선을 화면의 시계 방향으로 따라가다 처음 만나는 들어오는 자리가 그 땅의
 * 다음 변이다 — 다각형 하나의 모든 고리에서 나간 자리와 들어온 자리를 이렇게 짝지으면 여러 번 넘는 땅과 구멍도 맞는다.
 */
import { worldCountries } from "../geo/world";
import { vectorOf, type Vector } from "./greatCircle";
import { PathPen, type Drawn, type LonLat } from "./flat";

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
/** 지평선을 따라 놓는 점의 간격. */
const ARC = 3 * RAD;

export interface GlobeView {
  longitude: number;
  latitude: number;
  x: number;
  y: number;
  radius: number;
  /** 화면의 오른쪽 · 위 · 보는 쪽. */
  right: Vector;
  up: Vector;
  front: Vector;
}

export function globeView(
  longitude: number,
  latitude: number,
  x: number,
  y: number,
  radius: number,
): GlobeView {
  const lon = longitude * RAD;
  const lat = latitude * RAD;
  return {
    longitude,
    latitude,
    x,
    y,
    radius,
    right: [-Math.sin(lon), Math.cos(lon), 0],
    up: [
      -Math.sin(lat) * Math.cos(lon),
      -Math.sin(lat) * Math.sin(lon),
      Math.cos(lat),
    ],
    front: vectorOf([longitude, latitude]),
  };
}

const dot = (a: Vector, x: number, y: number, z: number) =>
  a[0] * x + a[1] * y + a[2] * z;

/** 화면 점과 앞뒤 (0 이상 = 앞). */
export function globePoint(
  view: GlobeView,
  at: LonLat,
): { x: number; y: number; depth: number } {
  const [x, y, z] = vectorOf(at);
  return {
    x: view.x + view.radius * dot(view.right, x, y, z),
    y: view.y - view.radius * dot(view.up, x, y, z),
    depth: dot(view.front, x, y, z),
  };
}

/** 나라 → 다각형 → 고리 [x, y, z, …] (단위 벡터). */
let vectors: readonly (readonly (readonly Float64Array[])[])[] | undefined;
const countryVectors = () =>
  (vectors ??= worldCountries().map(({ polygons }) =>
    polygons.map((rings) =>
      rings.map((ring) => {
        const out = new Float64Array(ring.length * 3);
        ring.forEach((at, i) => out.set(vectorOf(at), i * 3));
        return out;
      }),
    ),
  ));

/** 지평선 앞에 이어진 조각 — 끝의 각도는 지평선 위의 자리. */
interface Piece {
  points: number[];
  enter: number;
  leave: number;
}

/** 두 점 사이에서 지평선에 닿는 자리 (원 위의 단위 점). */
function horizon(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): [number, number] {
  const t = az / (az - bz);
  const x = ax + t * (bx - ax);
  const y = ay + t * (by - ay);
  const size = Math.hypot(x, y) || 1;
  return [x / size, y / size];
}

/**
 * 이만큼 뒤로 물러난 자리는 제자리로 본다 (라디안 — 화면 반지름의 1/100). 원본에 제 경계와 살짝 교차하는 땅 (수단의 남서쪽
 * 꼭짓점) 이 있어, 그 자리가 지평선에 걸리면 나간 자리와 들어온 자리의 순서가 뒤집혀 원 전체가 칠해졌다.
 */
const HAIR = 0.01;

/** 지평선을 화면의 시계 방향으로 따라간 각도 (0 ~ 2π). */
function clockwise(from: number, to: number): number {
  const gap = (((from - to) % TAU) + TAU) % TAU;
  return gap > TAU - HAIR ? 0 : gap;
}

/** 단위 원 위의 다각형들 (y 위가 +) — 앞쪽만. */
export function clipToFront(
  rings: readonly Float64Array[],
  { right, up, front }: Pick<GlobeView, "right" | "up" | "front">,
): number[][] {
  const out: number[][] = [];
  const pieces: Piece[] = [];
  for (const ring of rings) {
    const n = ring.length / 3;
    const flat = new Float64Array(ring.length);
    let start = -1;
    let any = false;
    for (let i = 0; i < n; i++) {
      const x = ring[i * 3]!;
      const y = ring[i * 3 + 1]!;
      const z = ring[i * 3 + 2]!;
      flat[i * 3] = dot(right, x, y, z);
      flat[i * 3 + 1] = dot(up, x, y, z);
      const depth = dot(front, x, y, z);
      flat[i * 3 + 2] = depth;
      if (depth >= 0) any = true;
      else start = i;
    }
    if (!any) continue;
    if (start < 0) {
      const whole: number[] = [];
      for (let i = 0; i < n; i++) whole.push(flat[i * 3]!, flat[i * 3 + 1]!);
      out.push(whole);
      continue;
    }
    // 뒤에 있는 점에서 시작해 한 바퀴 — 앞쪽 조각은 늘 들어와서 나간다.
    let piece: Piece | null = null;
    for (let step = 1; step <= n; step++) {
      const a = ((start + step - 1) % n) * 3;
      const b = ((start + step) % n) * 3;
      const seen = flat[b + 2]! >= 0;
      if (flat[a + 2]! >= 0 !== seen) {
        const [x, y] = horizon(
          flat[a]!,
          flat[a + 1]!,
          flat[a + 2]!,
          flat[b]!,
          flat[b + 1]!,
          flat[b + 2]!,
        );
        const angle = Math.atan2(y, x);
        if (seen) piece = { points: [x, y], enter: angle, leave: angle };
        else if (piece) {
          piece.points.push(x, y);
          piece.leave = angle;
          pieces.push(piece);
          piece = null;
        }
      }
      if (seen) piece?.points.push(flat[b]!, flat[b + 1]!);
    }
  }
  // 나간 자리마다 시계 방향으로 처음 만나는 들어오는 자리를 잇는다.
  const open = new Set(pieces);
  for (const first of pieces) {
    if (!open.has(first)) continue;
    const points: number[] = [];
    let at: Piece = first;
    for (;;) {
      open.delete(at);
      for (const value of at.points) points.push(value);
      let next = first;
      let turn = Infinity;
      for (const candidate of [first, ...open]) {
        const gap = clockwise(at.leave, candidate.enter);
        if (gap < turn) {
          turn = gap;
          next = candidate;
        }
      }
      const steps = Math.ceil(turn / ARC);
      for (let i = 1; i < steps; i++) {
        const angle = at.leave - (turn * i) / steps;
        points.push(Math.cos(angle), Math.sin(angle));
      }
      if (next === first) break;
      at = next;
    }
    out.push(points);
  }
  return out;
}

export function drawGlobeCountry(view: GlobeView, index: number): Drawn | null {
  const pen = new PathPen();
  for (const rings of countryVectors()[index]!)
    for (const unit of clipToFront(rings, view)) {
      for (let i = 0; i < unit.length; i += 2) {
        unit[i] = view.x + view.radius * unit[i]!;
        unit[i + 1] = view.y - view.radius * unit[i + 1]!;
      }
      pen.polygon(unit);
    }
  return pen.done();
}

/** 구 위의 선 (위경선) — 앞쪽 조각마다 화면 점들. */
export function frontRuns(
  view: GlobeView,
  points: readonly LonLat[],
): [number, number][][] {
  const out: [number, number][][] = [];
  let run: [number, number][] | null = null;
  let last: { x: number; y: number; depth: number } | null = null;
  for (const at of points) {
    const p = globePoint(view, at);
    if (last && last.depth >= 0 !== p.depth >= 0) {
      const [x, y] = horizon(
        last.x - view.x,
        last.y - view.y,
        last.depth,
        p.x - view.x,
        p.y - view.y,
        p.depth,
      );
      const edge: [number, number] = [
        view.x + view.radius * x,
        view.y + view.radius * y,
      ];
      if (p.depth >= 0) out.push((run = [edge]));
      else run?.push(edge);
    } else if (!last && p.depth >= 0) out.push((run = []));
    if (p.depth >= 0) run!.push([p.x, p.y]);
    last = p;
  }
  return out;
}
