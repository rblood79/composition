/**
 * 관계망의 자리 — 밀고 당기는 힘 (Fruchterman–Reingold) 을 정한 횟수만큼 푼다. 난수가 없다: 노드를 key 로 정렬하고 연결이 많은
 * 노드부터 이웃 순서로 나선 위에 놓고 시작해, 행의 순서가 바뀌어도 같은 자리가 나온다. 결과는 0 ~ 1 (크기와 무관) 이다.
 */
const ROUNDS = 160;
/** 견주는 노드 쌍의 합 — 넘으면 횟수를 줄인다. */
const PAIR_BUDGET = 5_000_000;
const MIN_ROUNDS = 40;
/** 짧은 쪽을 펴는 한도 — 긴 쪽의 이 비율보다 좁으면 그 비율까지만. */
const MIN_SPREAD = 0.4;

export function forceLayout(
  given: readonly string[],
  links: readonly (readonly [string, string])[],
): Map<string, readonly [number, number]> {
  const keys = [...given].sort();
  const n = keys.length;
  if (n < 2) return new Map(keys.map((key) => [key, [0.5, 0.5]]));
  const at = new Map(keys.map((key, i) => [key, i]));
  const pairs = new Map<number, readonly [number, number]>();
  for (const [s, t] of links) {
    const a = Math.min(at.get(s)!, at.get(t)!);
    const b = Math.max(at.get(s)!, at.get(t)!);
    if (a !== b) pairs.set(a * n + b, [a, b]);
  }
  const edges = [...pairs].sort(([a], [b]) => a - b).map(([, pair]) => pair);
  const near: number[][] = keys.map(() => []);
  for (const [a, b] of edges) {
    near[a]!.push(b);
    near[b]!.push(a);
  }
  // 이웃끼리 가까이 시작 — 연결이 많은 노드부터 너비 우선.
  const order: number[] = [];
  const seen = new Uint8Array(n);
  const hubs = keys
    .map((_, i) => i)
    .sort((a, b) => near[b]!.length - near[a]!.length || a - b);
  for (const hub of hubs) {
    if (seen[hub]) continue;
    seen[hub] = 1;
    order.push(hub);
    for (let i = order.length - 1; i < order.length; i++)
      for (const next of near[order[i]!]!)
        if (!seen[next]) {
          seen[next] = 1;
          order.push(next);
        }
  }
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  order.forEach((i, k) => {
    const r = 0.5 * Math.sqrt((k + 0.5) / n);
    const a = k * Math.PI * (3 - Math.sqrt(5));
    x[i] = r * Math.cos(a);
    y[i] = r * Math.sin(a);
  });
  const k2 = 1 / n;
  const k = Math.sqrt(k2);
  const rounds = Math.max(
    MIN_ROUNDS,
    Math.min(ROUNDS, Math.floor((PAIR_BUDGET * 2) / (n * n))),
  );
  const fx = new Float64Array(n);
  const fy = new Float64Array(n);
  for (let round = 0; round < rounds; round++) {
    fx.fill(0);
    fy.fill(0);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dx = x[i]! - x[j]!;
        const dy = y[i]! - y[j]!;
        const push = k2 / Math.max(dx * dx + dy * dy, 1e-6);
        fx[i]! += dx * push;
        fy[i]! += dy * push;
        fx[j]! -= dx * push;
        fy[j]! -= dy * push;
      }
    for (const [a, b] of edges) {
      const dx = x[a]! - x[b]!;
      const dy = y[a]! - y[b]!;
      const pull = Math.sqrt(dx * dx + dy * dy) / k;
      fx[a]! -= dx * pull;
      fy[a]! -= dy * pull;
      fx[b]! += dx * pull;
      fy[b]! += dy * pull;
    }
    const heat = 0.12 * (1 - round / rounds) ** 1.5 + 0.001;
    for (let i = 0; i < n; i++) {
      // 떨어진 무리가 멀리 가지 않게 가운데로 조금 당긴다.
      const gx = fx[i]! - x[i]! * 0.9;
      const gy = fy[i]! - y[i]! * 0.9;
      const size = Math.sqrt(gx * gx + gy * gy);
      if (!(size > 0)) continue;
      const move = Math.min(size, heat) / size;
      x[i]! += gx * move;
      y[i]! += gy * move;
    }
  }
  return fitted(keys, x, y);
}

/** 긴 쪽을 가로로 눕히고 0 ~ 1 로 편다 (한 줄이면 세로는 가운데). */
function fitted(
  keys: readonly string[],
  x: Float64Array,
  y: Float64Array,
): Map<string, readonly [number, number]> {
  const n = keys.length;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i]! - mx;
    const dy = y[i]! - my;
    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  }
  const turn = Math.atan2(2 * xy, xx - yy) / 2;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const px = keys.map((_, i) => (x[i]! - mx) * cos + (y[i]! - my) * sin);
  const py = keys.map((_, i) => (y[i]! - my) * cos - (x[i]! - mx) * sin);
  const spanOf = (v: readonly number[]) => Math.max(...v) - Math.min(...v);
  const wide = Math.max(spanOf(px), spanOf(py));
  const unit = (v: readonly number[]) => {
    const mid = (Math.max(...v) + Math.min(...v)) / 2;
    // (거의 한 줄인 관계망을 상자 높이까지 펴면 모양이 과장된다.)
    const span = Math.max(spanOf(v), wide * MIN_SPREAD, 1e-9);
    return v.map((p) => 0.5 + (p - mid) / span);
  };
  const ux = unit(px);
  const uy = unit(py);
  return new Map(keys.map((key, i) => [key, [ux[i]!, uy[i]!]]));
}
