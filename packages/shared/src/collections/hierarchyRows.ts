/**
 * ADR-351 Decision 6 — one judgment of a flat hierarchy's rows, read by every screen's tree, the
 * column editor's relation check and the data check: who a row's parent is, which rows form a loop,
 * and whose parent is not there. It reads the declared key's own value — never the key a screen
 * makes for a row without one — over every row observed, before a view hides any; so neither the
 * rows' order nor a view changes the answer.
 */
export interface HierarchyCycle {
  /** The keys once around, from the smallest key toward its parent, back to the start. */
  readonly path: readonly string[];
  /** The loop's own rows, in the path's order. */
  readonly rows: readonly number[];
  /** Rows of the loop and every row under one of them. */
  readonly affected: number;
}
export type HierarchyLink =
  /** No parent value: a top row. */
  | "root"
  | "linked"
  /** No observed row has that key. */
  | "missing"
  /** Two or more observed rows have that key: linked to neither. */
  | "ambiguous"
  /** The parent could not be computed: not known to be a top row. */
  | "unknown";
export interface HierarchyJudgment {
  readonly links: readonly HierarchyLink[];
  /** Each row's parent row (by its place); −1 = none. */
  readonly parents: Int32Array;
  readonly cycles: readonly HierarchyCycle[];
  /** The loop a row is in or under (its place in `cycles`); −1 = none. */
  readonly cycleOf: Int32Array;
}

const textOf = (value: unknown): string =>
  (typeof value === "string" && value) || typeof value === "number"
    ? String(value)
    : "";

export function judgeHierarchy(
  rows: readonly unknown[],
  parentField: string,
  keyOf: (row: unknown, index: number) => unknown,
  failed?: (row: unknown) => boolean,
): HierarchyJudgment {
  const count = rows.length;
  const keys = rows.map((row, index) => textOf(keyOf(row, index)));
  // (−1 = the key is held by more than one row.)
  const placeOf = new Map<string, number>();
  keys.forEach((key, index) => {
    if (key) placeOf.set(key, placeOf.has(key) ? -1 : index);
  });
  const parents = new Int32Array(count).fill(-1);
  const links = rows.map((row, index): HierarchyLink => {
    if (failed?.(row)) return "unknown";
    const value = textOf(
      (row as Record<string, unknown> | null)?.[parentField],
    );
    if (!value) return "root";
    const parent = placeOf.get(value);
    if (parent === undefined) return "missing";
    if (parent < 0) return "ambiguous";
    parents[index] = parent;
    return "linked";
  });

  // Each row has at most one parent: walk up once per row (iterative — a deep tree stays safe).
  const state = new Uint8Array(count); // 0 new · 1 on this walk · 2 settled
  const loops: number[][] = [];
  const loopOf = new Int32Array(count).fill(-1);
  for (let start = 0; start < count; start += 1) {
    const walk: number[] = [];
    let at = start;
    while (at >= 0 && state[at] === 0) {
      state[at] = 1;
      walk.push(at);
      at = parents[at]!;
    }
    let loop = at >= 0 && state[at] === 2 ? loopOf[at]! : -1;
    if (at >= 0 && state[at] === 1) {
      loop = loops.length;
      loops.push(walk.slice(walk.indexOf(at)));
    }
    for (const index of walk) {
      state[index] = 2;
      loopOf[index] = loop;
    }
  }
  const affected = new Array<number>(loops.length).fill(0);
  for (const loop of loopOf) if (loop >= 0) affected[loop]! += 1;
  const found = loops
    .map((loop, id) => {
      let first = 0;
      loop.forEach((index, at) => {
        if (keys[index]! < keys[loop[first]!]!) first = at;
      });
      const ring = [...loop.slice(first), ...loop.slice(0, first)];
      return {
        id,
        cycle: {
          rows: ring,
          path: [...ring, ring[0]!].map((index) => keys[index]!),
          affected: affected[id]!,
        },
      };
    })
    .sort((a, b) => (a.cycle.path[0]! < b.cycle.path[0]! ? -1 : 1));
  const order = new Int32Array(loops.length);
  found.forEach(({ id }, at) => (order[id] = at));
  return {
    links,
    parents,
    cycles: found.map(({ cycle }) => cycle),
    cycleOf: loopOf.map((loop) => (loop < 0 ? -1 : order[loop]!)),
  };
}

/**
 * The tree some of the judged rows show (`shown` — their places, in the order they stand): a row
 * whose parent is not shown stands at the top, and a loop shown whole is opened at its smallest key
 * so that every row is drawn once. The rows' own parent values are not touched.
 */
export function shownHierarchy(
  judged: HierarchyJudgment,
  shown: readonly number[],
): {
  readonly roots: number[];
  readonly children: (number[] | undefined)[];
  /** Places (in `shown`) in or under a loop. */
  readonly cyclic: ReadonlySet<number>;
  /** The loops that reach a shown row. */
  readonly cycles: readonly HierarchyCycle[];
} {
  const at = new Map(shown.map((row, index) => [row, index]));
  const opened = new Set<number>();
  for (const cycle of judged.cycles)
    if (cycle.rows.every((row) => at.has(row))) opened.add(cycle.rows[0]!);
  const roots: number[] = [];
  const children: (number[] | undefined)[] = [];
  const cyclic = new Set<number>();
  const reached = new Set<number>();
  shown.forEach((row, index) => {
    const loop = judged.cycleOf[row]!;
    if (loop >= 0) {
      cyclic.add(index);
      reached.add(loop);
    }
    const parent = opened.has(row) ? undefined : at.get(judged.parents[row]!);
    if (parent === undefined) roots.push(index);
    else (children[parent] ??= []).push(index);
  });
  return {
    roots,
    children,
    cyclic,
    cycles: judged.cycles.filter((_, index) => reached.has(index)),
  };
}
