import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  parentRowsToTree,
  toItemProjectionRow,
  type CollectionTreeRow,
} from "../resolveCollectionItems";

/**
 * Property (51d5ecfc8 — flat Tree data): any flat rows with a parent field (missing parents,
 * a parent key two rows share, a row its own parent, cycles) become a tree that shows every row
 * exactly once, keeps the rows' order among siblings, links a row only under the one row its
 * parent field names, and drops exactly one link per cycle.
 */
const KEYS = ["a", "b", "c", "d", "e", "f"];
const rowsOf = fc.array(
  fc.record({
    id: fc.constantFrom(...KEYS),
    parentId: fc.oneof(
      fc.constant(null),
      fc.constant(""),
      fc.constant("missing"),
      fc.constantFrom(...KEYS),
    ),
  }),
  { maxLength: 10 },
);

/** Valid links: the parent field names a key exactly one other row has. */
function links(items: { id: string; parentId: string | null }[]) {
  const count = new Map<string, number>();
  for (const item of items) count.set(item.id, (count.get(item.id) ?? 0) + 1);
  return items.map((item, index) => {
    if (!item.parentId || count.get(item.parentId) !== 1) return undefined;
    const parent = items.findIndex((other) => other.id === item.parentId);
    return parent === index ? undefined : parent;
  });
}
/** Cycles of the links (each row has at most one link — a functional graph). */
function cycles(parent: (number | undefined)[]): number {
  const state = parent.map(() => 0); // 0 new · 1 on the path · 2 done
  let found = 0;
  parent.forEach((_, start) => {
    const path: number[] = [];
    let at: number | undefined = start;
    while (at !== undefined && state[at] === 0) {
      state[at] = 1;
      path.push(at);
      at = parent[at];
    }
    if (at !== undefined && state[at] === 1) found += 1;
    for (const index of path) state[index] = 2;
  });
  return found;
}

describe("parentRowsToTree — flat rows to a tree (property)", () => {
  it("every row once, siblings in row order, links only as named, one link dropped per cycle", () => {
    fc.assert(
      fc.property(rowsOf, (items) => {
        const rows = items.map((item, index) =>
          toItemProjectionRow(item, index),
        );
        const tree = parentRowsToTree(rows, "parentId");
        const seen: number[] = [];
        const kept = new Map<number, number>();
        const walk = (
          nodes: CollectionTreeRow[],
          under: number | undefined,
        ) => {
          const order = nodes.map((node) => node.row.rowIndex);
          expect(order).toEqual([...order].sort((x, y) => x - y));
          for (const node of nodes) {
            seen.push(node.row.rowIndex);
            if (under !== undefined) kept.set(node.row.rowIndex, under);
            if (seen.length <= rows.length)
              walk(node.children, node.row.rowIndex);
          }
        };
        walk(tree, undefined);
        expect([...seen].sort((x, y) => x - y)).toEqual(rows.map((_, i) => i));
        const parent = links(items);
        for (const [child, under] of kept) expect(parent[child]).toBe(under);
        const valid = parent.filter((p) => p !== undefined).length;
        expect(valid - kept.size).toBe(cycles(parent));
      }),
      { numRuns: 500 },
    );
  });
});
