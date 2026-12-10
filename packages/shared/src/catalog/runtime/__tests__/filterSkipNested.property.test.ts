import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type {
  DataFieldId,
  ViewCondition,
  ViewConditionGroup,
  ViewQuery,
} from "../../document/types";
import { catalogFilterItemIds, catalogFilterMapItems } from "../filterScope";
import { catalogTableFacetQueries } from "../tableStateQuery";

/**
 * Property (ebb97c8ac — ADR-320 filter edit · candidate values): taking one item out of a filter
 * tree, at any depth, leaves every other item (untouched subtrees the same objects) and drops only
 * the groups it emptied; a Column's candidate values leave out only the edited condition of the
 * Table's state — never the author's condition with the same id. Before the fix the candidate
 * query skipped by id across the whole chain (the author's condition went with it) and a nested
 * chip stayed in.
 */
type Item = ViewCondition | ViewConditionGroup;
type Shape = { leaf: true } | { leaf: false; op: "and" | "or"; items: Shape[] };

const { shape } = fc.letrec<{ shape: Shape }>((tie) => ({
  shape: fc.oneof(
    { depthSize: "small", withCrossShrink: true },
    fc.constant({ leaf: true as const }),
    fc.record({
      leaf: fc.constant(false as const),
      op: fc.constantFrom("and" as const, "or" as const),
      items: fc.array(tie("shape"), { maxLength: 3 }),
    }),
  ),
}));

/** A tree with unique ids (`c<n>` conditions · `g<n>` groups), in reading order. */
function build(shapes: readonly Shape[]): Item[] {
  let n = 0;
  const at = (s: Shape): Item =>
    s.leaf
      ? { id: `c${++n}`, fields: [["data:field:f"]], op: "equals", value: n }
      : { id: `g${++n}`, op: s.op, items: s.items.map(at) };
  return shapes.map(at);
}

/** The model: the item with `id` gone, and every group that held only it (directly or not). */
function without(items: readonly Item[], id: string): Item[] {
  const out: Item[] = [];
  for (const item of items) {
    if (item.id === id) continue;
    if (!("items" in item)) {
      out.push(item);
      continue;
    }
    const had = catalogFilterItemIds(item).includes(id);
    if (!had) {
      out.push(item);
      continue;
    }
    const inner = without(item.items, id);
    if (inner.length) out.push({ ...item, items: inner });
  }
  return out;
}
const trees = fc
  .array(shape, { minLength: 1, maxLength: 4 })
  .map(build)
  .filter((items) => items.length > 0);
const picked = trees.chain((items) =>
  fc
    .constantFrom(...items.flatMap(catalogFilterItemIds))
    .map((id) => ({ items, id })),
);

describe("filter tree — take one item out at any depth (property)", () => {
  it("matches the model, and untouched subtrees stay the same objects", () => {
    fc.assert(
      fc.property(picked, ({ items, id }) => {
        const out = catalogFilterMapItems(items, (item) =>
          item.id === id ? [] : undefined,
        );
        expect(out).toEqual(without(items, id));
        expect(out.flatMap(catalogFilterItemIds)).not.toContain(id);
        const before = new Map(items.map((item) => [item.id, item]));
        for (const item of out)
          if (!catalogFilterItemIds(before.get(item.id)!).includes(id))
            expect(item).toBe(before.get(item.id));
      }),
    );
  });

  it("a Column's candidate values leave out only the edited state condition", () => {
    fc.assert(
      fc.property(picked, fc.boolean(), ({ items, id }, clash) => {
        // (The author's condition can carry the same id as the state's edited one.)
        const own: ViewCondition = {
          id: clash ? id : "author-own",
          fields: [["data:field:a"]],
          op: "equals",
          value: "A",
        };
        const authored: ViewQuery = {
          where: { id: "author", op: "and", items: [own] },
        };
        const queries = catalogTableFacetQueries(
          [authored],
          { where: items },
          ["data:field:f" as DataFieldId],
          id,
        );
        const facet = queries.at(-1)!;
        expect(facet.facet).toBe(true);
        expect(facet.facetSkip ?? null).toBe(null);
        const rest = without(items, id);
        const where = queries[0]!.where;
        // The author's condition first, then the state's other items, nothing else.
        if (rest.length) expect(where.items).toEqual([own, ...rest]);
        else expect(where).toEqual(authored.where);
      }),
    );
  });
});
