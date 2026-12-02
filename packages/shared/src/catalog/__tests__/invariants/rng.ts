/**
 * A seeded PRNG for the invariant searches in this folder (no dependency). Every failure prints
 * its seed, so a counterexample replays exactly: `INVARIANT_SEED=<n> vitest run <file>`.
 */
export interface Rng {
  readonly seed: number;
  next(): number;
  int(maxExclusive: number): number;
  pick<T>(items: readonly T[]): T;
  chance(p: number): boolean;
}

export function rng(seed: number): Rng {
  let state = seed >>> 0 || 1;
  const next = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (max: number) => Math.floor(next() * max);
  return {
    seed,
    next,
    int,
    pick: (items) => items[int(items.length)]!,
    chance: (p) => next() < p,
  };
}

/** Seeds to run: one replayed seed from the environment, else `count` seeds from `base`. */
export function seeds(count: number, base = 1): number[] {
  const fixed = process.env.INVARIANT_SEED;
  if (fixed) return [Number(fixed)];
  const scale = Number(process.env.INVARIANT_SCALE ?? 1);
  return Array.from(
    { length: Math.max(1, Math.round(count * scale)) },
    (_, i) => base + i,
  );
}
