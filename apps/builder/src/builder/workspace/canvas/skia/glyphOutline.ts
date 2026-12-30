/** The outline of a drawn glyph: the `alpha = ½` line of its picture, one closed polygon a contour. */
export type OutlinePoint = readonly [x: number, y: number];

/** How far (px of the picture) a dropped point may stand from the line drawn without it. */
const TOLERANCE = 0.12;
const HALF = 127.5;

/** Each cell's boundary, from edge to edge, the ink on its right (T · R · B · L = 0 · 1 · 2 · 3). */
const SEGMENTS: readonly (readonly (readonly [number, number])[])[] = [
  [],
  [[0, 3]],
  [[1, 0]],
  [[1, 3]],
  [[2, 1]],
  [
    [0, 3],
    [2, 1],
  ],
  [[2, 0]],
  [[2, 3]],
  [[3, 2]],
  [[0, 2]],
  [
    [1, 0],
    [3, 2],
  ],
  [[1, 2]],
  [[3, 1]],
  [[0, 1]],
  [[3, 0]],
  [],
];

/** `alpha` is `width × height`, its outermost pixels empty. Points are pixel centres, y down. */
export function traceOutline(
  alpha: ArrayLike<number>,
  width: number,
  height: number,
): OutlinePoint[][] {
  // An edge's number: twice its first pixel, + 1 for the one going down.
  const next = new Int32Array(2 * width * height).fill(-1);
  for (let y = 0; y + 1 < height; y++)
    for (let x = 0; x + 1 < width; x++) {
      const at = y * width + x;
      const cell =
        (alpha[at]! > HALF ? 1 : 0) |
        (alpha[at + 1]! > HALF ? 2 : 0) |
        (alpha[at + width + 1]! > HALF ? 4 : 0) |
        (alpha[at + width]! > HALF ? 8 : 0);
      if (cell === 0 || cell === 15) continue;
      const edges = [2 * at, 2 * (at + 1) + 1, 2 * (at + width), 2 * at + 1];
      for (const [from, to] of SEGMENTS[cell]!) next[edges[from]!] = edges[to]!;
    }
  const pointOf = (edge: number): OutlinePoint => {
    const at = edge >> 1;
    const down = edge & 1;
    const a = alpha[at]!;
    const b = alpha[at + (down ? width : 1)]!;
    const part = (HALF - a) / (b - a);
    const x = at % width;
    const y = (at - x) / width;
    return down ? [x, y + part] : [x + part, y];
  };
  const contours: OutlinePoint[][] = [];
  for (let start = 0; start < next.length; start++) {
    if (next[start] === -1) continue;
    const contour: OutlinePoint[] = [];
    for (let edge = start; next[edge] !== -1;) {
      contour.push(pointOf(edge));
      const to = next[edge]!;
      next[edge] = -1;
      edge = to;
    }
    const kept = simplify(contour);
    if (kept.length > 2) contours.push(kept);
  }
  return contours;
}

/** Ramer–Douglas–Peucker on a closed polygon, split at its first point and the one farthest off. */
function simplify(points: OutlinePoint[]): OutlinePoint[] {
  const count = points.length;
  if (count < 4) return points;
  let far = 0;
  let best = -1;
  for (let i = 1; i < count; i++) {
    const distance = Math.hypot(
      points[i]![0] - points[0]![0],
      points[i]![1] - points[0]![1],
    );
    if (distance > best) [far, best] = [i, distance];
  }
  const keep = new Uint8Array(count + 1);
  keep[0] = keep[far] = keep[count] = 1;
  const stack: [number, number][] = [
    [0, far],
    [far, count],
  ];
  while (stack.length) {
    const [from, to] = stack.pop()!;
    const [ax, ay] = points[from]!;
    const [bx, by] = points[to % count]!;
    const length = Math.hypot(bx - ax, by - ay) || 1;
    let worst = TOLERANCE;
    let split = -1;
    for (let i = from + 1; i < to; i++) {
      const [px, py] = points[i]!;
      const off =
        Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length;
      if (off > worst) [worst, split] = [off, i];
    }
    if (split < 0) continue;
    keep[split] = 1;
    stack.push([from, split], [split, to]);
  }
  return points.filter((_, index) => keep[index]);
}
