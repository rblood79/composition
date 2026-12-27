/**
 * ADR-352 Phase 6 — 두 변수의 밀도 추정과 등고선. 화면 크기와 무관한 데이터 좌표의 계산이다.
 *
 * 밀도 = 1/n · Σ φ((x − xᵢ)/hx)/hx · φ((y − yᵢ)/hy)/hy (φ = 표준 정규) — 축마다 자기 대역폭.
 */
const ROOT_TAU = Math.sqrt(2 * Math.PI);
/** 커널을 자르는 거리 (대역폭 배수) — 그 밖의 몫은 4e-4 배보다 작다. */
const REACH = 4;

export type Point = readonly [x: number, y: number];

/** 한 점의 밀도 (자르지 않은 식 그대로). */
export function densityAt(
  points: readonly Point[],
  bandwidth: Point,
  [x, y]: Point,
): number {
  const [hx, hy] = bandwidth;
  let sum = 0;
  for (const [px, py] of points)
    sum += Math.exp(-(((x - px) / hx) ** 2 + ((y - py) / hy) ** 2) / 2);
  return points.length ? sum / (points.length * 2 * Math.PI * hx * hy) : 0;
}

/** 정규 기준보다 좁게 — 떨어진 무리가 하나로 뭉개지지 않는다. */
const NARROW = 0.85;

/** Silverman 계열 — 두 변수 정규 기준 (n^(−1/6)). 퍼짐은 표준편차와 IQR/1.34 중 작은 쪽. */
export function defaultBandwidth(values: readonly number[]): number {
  const n = values.length;
  if (n === 0) return 1;
  const sorted = [...values].sort((a, b) => a - b);
  // (정렬한 순서로 더한다 — 행 순서가 바뀌어도 끝자리까지 같다.)
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(sorted.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  const at = (q: number) => sorted[Math.min(n - 1, Math.floor(q * n))]!;
  const iqr = (at(0.75) - at(0.25)) / 1.34;
  const spread = Math.min(sd, iqr > 0 ? iqr : sd);
  // (값이 모두 같으면 크기에 맞는 양수.)
  return spread > 0
    ? NARROW * spread * n ** (-1 / 6)
    : Math.abs(mean) * 0.05 || 1;
}

export interface DensityGrid {
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  nx: number;
  ny: number;
  /** 줄 (y) 우선 — 테두리 한 줄은 0 이라 등고선이 늘 닫힌다. */
  values: Float64Array;
}

export type GridFrame = Omit<DensityGrid, "values">;

/** 격자의 밀도 — 커널을 축마다 한 번씩 풀어 곱한다. */
export function densityGrid(
  points: readonly Point[],
  bandwidth: Point,
  frame: GridFrame,
): DensityGrid {
  const { x0, y0, dx, dy, nx, ny } = frame;
  const values = new Float64Array(nx * ny);
  const [hx, hy] = bandwidth;
  const scale = 1 / (points.length * hx * hy * ROOT_TAU * ROOT_TAU);
  const near = (
    at: number,
    from: number,
    step: number,
    h: number,
    n: number,
  ) => {
    const first = Math.max(1, Math.ceil((at - REACH * h - from) / step));
    const last = Math.min(n - 2, Math.floor((at + REACH * h - from) / step));
    const out: number[] = [];
    for (let i = first; i <= last; i++)
      out.push(Math.exp(-(((from + i * step - at) / h) ** 2) / 2));
    return { first, weights: out };
  };
  for (const [px, py] of points) {
    const col = near(px, x0, dx, hx, nx);
    const row = near(py, y0, dy, hy, ny);
    row.weights.forEach((wy, j) => {
      const at = (row.first + j) * nx + col.first;
      const w = wy * scale;
      for (let i = 0; i < col.weights.length; i++)
        values[at + i]! += w * col.weights[i]!;
    });
  }
  return { ...frame, values };
}

/** `level` 의 등고선 — 닫힌 고리들 (데이터 좌표). 안장점은 칸 가운데 값으로 가른다. */
export function contourRings(grid: DensityGrid, level: number): Point[][] {
  const { nx, ny, values, x0, y0, dx, dy } = grid;
  // 모서리 id — 가로 모서리 2k, 세로 모서리 2k + 1 (k = 왼쪽 아래 격자점). 고리에서 모서리마다 이웃이 둘이다.
  const links = new Map<number, number[]>();
  const join = (a: number, b: number) => {
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as const) {
      const own = links.get(from);
      if (own) own.push(to);
      else links.set(from, [to]);
    }
  };
  for (let j = 0; j + 1 < ny; j++)
    for (let i = 0; i + 1 < nx; i++) {
      const k = j * nx + i;
      const [a, b, c, d] = [
        values[k]!,
        values[k + 1]!,
        values[k + nx + 1]!,
        values[k + nx]!,
      ];
      const mask =
        (a >= level ? 1 : 0) |
        (b >= level ? 2 : 0) |
        (c >= level ? 4 : 0) |
        (d >= level ? 8 : 0);
      if (mask === 0 || mask === 15) continue;
      const south = 2 * k;
      const north = 2 * (k + nx);
      const west = 2 * k + 1;
      const east = 2 * (k + 1) + 1;
      const high = (a + b + c + d) / 4 >= level;
      if (mask === 5 || mask === 10) {
        // 마주 보는 두 모서리가 높다 — 가운데가 높으면 이어지고 낮으면 갈린다.
        if ((mask === 5) === high) {
          join(south, east);
          join(west, north);
        } else {
          join(south, west);
          join(east, north);
        }
      } else if (mask === 1 || mask === 14) join(south, west);
      else if (mask === 2 || mask === 13) join(south, east);
      else if (mask === 4 || mask === 11) join(east, north);
      else if (mask === 8 || mask === 7) join(west, north);
      else if (mask === 3 || mask === 12) join(west, east);
      else join(south, north);
    }
  const crossing = (edge: number): Point => {
    const k = edge >> 1;
    const i = k % nx;
    const j = (k - i) / nx;
    const upright = edge % 2 === 1;
    const from = values[k]!;
    const to = values[upright ? k + nx : k + 1]!;
    const t = to === from ? 0.5 : (level - from) / (to - from);
    return [
      x0 + (i + (upright ? 0 : t)) * dx,
      y0 + (j + (upright ? t : 0)) * dy,
    ];
  };
  const rings: Point[][] = [];
  const seen = new Set<number>();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const ring: Point[] = [];
    let before = -1;
    let at = start;
    do {
      seen.add(at);
      ring.push(crossing(at));
      const [p, q] = links.get(at)!;
      const next = p === before && q !== undefined ? q : p!;
      before = at;
      at = next;
    } while (at !== start && !seen.has(at));
    if (ring.length > 2) rings.push(ring);
  }
  return rings;
}
