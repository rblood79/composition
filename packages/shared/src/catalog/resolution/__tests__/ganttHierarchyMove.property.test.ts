import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { GanttRowMove } from "../../runtime/tableState";
import { orderGanttHierarchy } from "../tableTimelineSource";

/**
 * Property (17ef34307 — ADR-323 Gantt row moves): a move takes a row with its whole subtree and
 * puts it right before (or after) the target, among the target's siblings; nothing else changes;
 * a move onto the row itself, into its own subtree or to an unknown row changes nothing; moves
 * apply one after another; depths are where the rows end up. A move `into` the target (a drop on a
 * group row — RAC `dropPosition: "on"`, 2026-12-03) puts the subtree last among its children.
 */
interface Node {
  key: string;
  depth: number;
  children: Node[];
}
type Shape = Shape[];

const { forest } = fc.letrec<{ forest: Shape }>((tie) => ({
  forest: fc.oneof(
    { depthSize: "small" },
    fc.constant([] as Shape),
    fc.array(tie("forest"), { maxLength: 3 }),
  ),
}));
function build(shapes: Shape): Node[] {
  let n = 0;
  const at = (s: Shape, depth: number): Node => ({
    key: `r${++n}`,
    depth,
    children: s.map((child) => at(child, depth + 1)),
  });
  return shapes.map((s) => at(s, 0));
}
const keysOf = (nodes: readonly Node[]): string[] =>
  nodes.flatMap((node) => [node.key, ...keysOf(node.children)]);
/** The forest as text (`key(children)`), depth checked on the way. */
function text(nodes: readonly Node[], depth = 0): string {
  return nodes
    .map((node) => {
      expect(node.depth).toBe(depth);
      return `${node.key}(${text(node.children, depth + 1)})`;
    })
    .join(",");
}
const without = (nodes: readonly Node[], key: string): Node[] =>
  nodes
    .filter((node) => node.key !== key)
    .map((node) => ({ ...node, children: without(node.children, key) }));
function find(nodes: readonly Node[], key: string): Node | undefined {
  for (const node of nodes) {
    if (node.key === key) return node;
    const inner = find(node.children, key);
    if (inner) return inner;
  }
  return undefined;
}
/** The sibling list holding `key`. */
function siblings(
  nodes: readonly Node[],
  key: string,
): readonly Node[] | undefined {
  if (nodes.some((node) => node.key === key)) return nodes;
  for (const node of nodes) {
    const inner = siblings(node.children, key);
    if (inner) return inner;
  }
  return undefined;
}
const order = (rows: readonly Node[], moves: readonly GanttRowMove[]) =>
  orderGanttHierarchy<Node>(
    rows,
    moves,
    (row) => row.key,
    (row) => row.children,
    (row, children, depth) => ({ ...row, depth, children: [...children] }),
  );

const sceneOf = fc
  .array(forest, { minLength: 1, maxLength: 4 })
  .map(build)
  .chain((rows) => {
    const keys = keysOf(rows);
    const key = fc.oneof(fc.constantFrom(...keys), fc.constant("gone"));
    const move = fc.record(
      { key, before: key, after: fc.boolean(), into: fc.boolean() },
      { requiredKeys: ["key", "before"] },
    );
    return fc.record({
      rows: fc.constant(rows),
      moves: fc.array(move, { minLength: 1, maxLength: 4 }),
    });
  });

describe("Gantt row moves — whole subtrees, beside the target (property)", () => {
  it("one move: the subtree lands beside the target and nothing else changes", () => {
    fc.assert(
      fc.property(sceneOf, ({ rows, moves: [move] }) => {
        const out = order(rows, [move!]);
        text(out);
        expect(keysOf(out).sort()).toEqual(keysOf(rows).sort());
        const source = find(rows, move!.key);
        const target = find(rows, move!.before);
        const noop =
          !source ||
          !target ||
          source === target ||
          keysOf(source.children).includes(target.key);
        if (noop) {
          expect(text(out)).toBe(text(rows));
          return;
        }
        // Its own subtree goes with it.
        const moved = find(out, source.key)!;
        expect(keysOf(moved.children)).toEqual(keysOf(source.children));
        if (move!.into) {
          // Last among the target's children.
          const parent = find(out, target.key)!;
          expect(parent.children.at(-1)?.key).toBe(source.key);
        } else {
          // Beside the target, among the target's siblings.
          const list = siblings(out, source.key)!;
          const at = list.findIndex((node) => node.key === source.key);
          const by = list.findIndex((node) => node.key === target.key);
          expect(at).toBe(move!.after ? by + 1 : by - 1);
        }
        // The rest is as it was.
        const strip = (nodes: readonly Node[]) =>
          text(
            without(nodes, source.key).map(function rebase(
              node,
              _i,
              _a,
              depth = 0,
            ): Node {
              return {
                ...node,
                depth,
                children: node.children.map((child) =>
                  rebase(child, 0, [], depth + 1),
                ),
              };
            }),
          );
        expect(strip(out)).toBe(strip(rows));
      }),
      { numRuns: 400 },
    );
  });

  it("moves apply one after another", () => {
    fc.assert(
      fc.property(sceneOf, ({ rows, moves }) => {
        const stepwise = moves.reduce((at, move) => order(at, [move]), rows);
        expect(text(order(rows, moves))).toBe(text(stepwise));
      }),
      { numRuns: 1000 },
    );
  });
});
