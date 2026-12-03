import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../document/graph";
import type { CatalogEntry, NodeEntry } from "../../document/types";
import {
  applyCatalogTransaction,
  type CatalogOperation,
  type CatalogTransactionRequest,
} from "../../transactions/transaction";
import {
  documentState,
  freshGraph,
  indexState,
  invariantLibrary,
} from "./graphFixture";
import { randomOp, randomTransaction } from "./opGenerator";
import { rng, seeds } from "./rng";

/**
 * Implicit invariants of the document transaction layer (`transaction.ts` · `graph.ts`), checked
 * by seeded random search over a fixture with every index kind. README.md in this folder lists
 * each invariant, its method and its result. Replay a failure: `INVARIANT_SEED=<seed>`.
 *
 * I1 a refused transaction leaves the graph (document · revision · indexes) untouched
 * I2 a committed transaction's `inverse` restores the document and every index (undo)
 * I3 its `forward` re-applied after the undo restores the committed document (redo)
 * I4 the incrementally kept indexes equal the indexes of a graph built from the document
 * I5 every committed document passes the full (non-incremental) load validation
 * I6 `revertCommit` restores document, indexes and revision exactly
 * I7 merged history (`mergeHistory`) — consecutive forwards applied as one transaction reach the
 *    same document, and the merged inverse takes it back
 */

const rebuild = (graph: CatalogGraph) =>
  new CatalogGraph(graph.exportDocument(), invariantLibrary());

const request = (
  graph: CatalogGraph,
  ops: readonly CatalogOperation[],
  label = "edit",
): CatalogTransactionRequest => ({
  projectId: graph.projectId,
  expectedRevision: graph.revision,
  ops,
  history: { kind: "record", label },
});

const codeOf = (error: unknown) =>
  (error as { code?: string }).code ?? String(error);

describe("transaction invariants (random search)", () => {
  it("I1 · I2 · I3 · I4 · I5 · I6 hold over random transaction sequences", () => {
    let commits = 0;
    for (const seed of seeds(120)) {
      const r = rng(seed);
      const graph = freshGraph();
      for (let step = 0; step < 40; step++) {
        const ops = randomTransaction(graph, r);
        if (!ops.length) continue;
        const where = `seed ${seed} step ${step}: ${JSON.stringify(ops)}`;
        const before = documentState(graph);
        const beforeIndex = indexState(graph);
        const revision = graph.revision;
        const forward = request(graph, ops);
        let result;
        try {
          result = applyCatalogTransaction(graph, forward);
        } catch (error) {
          // Refusals are validation errors, never a crash.
          expect((error as { code?: string }).code, where).toBeTypeOf("string");
          expect(documentState(graph), `I1 ${where}`).toBe(before);
          expect(indexState(graph), `I1 ${where}`).toBe(beforeIndex);
          expect(graph.revision, `I1 ${where}`).toBe(revision);
          continue;
        }
        commits++;
        const after = documentState(graph);
        const afterIndex = indexState(graph);
        // I5 · I4
        const rebuilt = new CatalogGraph(
          graph.exportDocument(),
          invariantLibrary(),
        );
        expect(indexState(rebuilt), `I4 ${where}`).toBe(afterIndex);
        // I6
        graph.revertCommit(graph.revision);
        expect(documentState(graph), `I6 ${where}`).toBe(before);
        expect(indexState(graph), `I6 ${where}`).toBe(beforeIndex);
        expect(graph.revision, `I6 ${where}`).toBe(revision);
        result = applyCatalogTransaction(graph, forward);
        // I2
        applyCatalogTransaction(graph, request(graph, result.inverse, "undo"));
        expect(documentState(graph), `I2 ${where}`).toBe(before);
        expect(indexState(graph), `I2 ${where}`).toBe(beforeIndex);
        // I3
        applyCatalogTransaction(graph, request(graph, result.forward, "redo"));
        expect(documentState(graph), `I3 ${where}`).toBe(after);
        expect(indexState(graph), `I3 ${where}`).toBe(afterIndex);
      }
    }
    // (The search must actually commit — a generator that only produces refusals proves nothing.)
    expect(commits).toBeGreaterThan(
      1000 * Math.min(1, seeds(120).length / 120),
    );
  }, 300_000);

  it("I7 merged history: forwards of consecutive commits as one transaction, and back", () => {
    let merged = 0;
    for (const seed of seeds(60, 5000)) {
      const r = rng(seed);
      const graph = freshGraph();
      const start = documentState(graph);
      const forwards: CatalogOperation[][] = [];
      const inverses: CatalogOperation[][] = [];
      for (let step = 0; step < 12; step++) {
        const ops = randomTransaction(graph, r);
        if (!ops.length) continue;
        try {
          const result = applyCatalogTransaction(graph, request(graph, ops));
          forwards.push([...result.forward]);
          inverses.push([...result.inverse]);
        } catch {
          // refused — not part of the history
        }
      }
      if (forwards.length < 2) continue;
      merged++;
      const end = documentState(graph);
      const where = `seed ${seed}`;
      // controller.mergeHistory: inverse = entries reversed, each entry's inverse in order.
      applyCatalogTransaction(
        graph,
        request(graph, [...inverses].reverse().flat(), "undo merged"),
      );
      expect(documentState(graph), `I7 undo ${where}`).toBe(start);
      applyCatalogTransaction(
        graph,
        request(graph, forwards.flat(), "redo merged"),
      );
      expect(documentState(graph), `I7 redo ${where}`).toBe(end);
    }
    expect(merged).toBeGreaterThan(0);
  }, 300_000);

  it("I1 · I4 · I5 hold for every single structural op from the fixture (exhaustive, depth 1)", () => {
    // Every move (node × owner × position), insert, subtree delete, orphan, double ownership and
    // cycle op the generator can produce from the starting document, by enumerating its choices.
    const graph = freshGraph();
    const start = documentState(graph);
    const startIndex = indexState(graph);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20_000; seed++) {
      const ops = randomOp(graph, rng(seed));
      const key = JSON.stringify(ops).replace(/fresh\d+/g, "fresh");
      if (!ops.length || seen.has(key)) continue;
      seen.add(key);
      try {
        applyCatalogTransaction(graph, request(graph, ops));
      } catch {
        expect(documentState(graph), key).toBe(start);
        expect(indexState(graph), key).toBe(startIndex);
        continue;
      }
      const rebuilt = new CatalogGraph(
        graph.exportDocument(),
        invariantLibrary(),
      );
      expect(indexState(rebuilt), key).toBe(indexState(graph));
      graph.revertCommit(graph.revision);
      expect(documentState(graph), key).toBe(start);
    }
    expect(seen.size).toBeGreaterThan(300);
  }, 300_000);
});

/**
 * Counterexamples to I2 (undo restores the document), both fixed: F1 (own keys only) and F2 (an
 * entry left invalid by an earlier op is refused even when a later op overwrites it).
 */
describe("I2 counterexamples", () => {
  const text = "project:node:leafA1" as const;

  it("F1 (fixed) a remove of a prop named after an Object.prototype member: its undo restores", () => {
    const graph = freshGraph();
    const before = documentState(graph);
    // Commits (nothing to remove). Before the fix the inverse read `props["constructor"]` — the
    // inherited `Object` function — as the previous write, and the undo was refused.
    const result = applyCatalogTransaction(
      graph,
      request(graph, [
        {
          kind: "patchNodeProp",
          id: text,
          key: "constructor",
          write: { kind: "remove" },
        },
      ]),
    );
    expect(typeof (result.inverse[0] as { write: unknown }).write).toBe(
      "object",
    );
    applyCatalogTransaction(graph, request(graph, result.inverse, "undo"));
    expect(documentState(graph)).toBe(before);
  });

  it("F2 (fixed) an invalid write a later op of the same transaction overwrites: the transaction is refused", () => {
    const graph = freshGraph();
    const before = documentState(graph);
    const revision = graph.revision;
    const leaf = graph.getEntry(text)!;
    // The first write (a number color) is invalid and the put overwrites it. Before the fix the
    // commit validated only the final record, and the put's inverse captured the invalid staged
    // record — the undo was refused.
    let code: string | undefined;
    try {
      applyCatalogTransaction(
        graph,
        request(graph, [
          {
            kind: "patchNodeVisual",
            id: text,
            key: "color",
            write: { kind: "set", value: 12 },
          },
          { kind: "put", entry: leaf },
        ]),
      );
    } catch (error) {
      code = codeOf(error);
    }
    expect(code).toBe("VISUAL_VALUE_TYPE");
    expect(documentState(graph)).toBe(before);
    expect(graph.revision).toBe(revision);
  });
  describe("F6 (fixed) one transaction hands a library definition's override to another", () => {
    const o1 = "project:definitionOverride:o1" as const;
    const o2 = "project:definitionOverride:o2" as const;
    const override = (id: string, targetId: string) =>
      ({
        kind: "definitionOverride",
        id,
        targetId,
        defaults: {},
        visual: {},
        stateRules: {},
      }) as CatalogEntry;
    const withOverrides = (graph: CatalogGraph, ids: string[]) => {
      const project = graph.getEntry(graph.projectId)!;
      return { ...project, overrideIds: ids } as CatalogEntry;
    };
    const overrideOf = (graph: CatalogGraph) =>
      ["lib:definition:text", "lib:definition:box"].map(
        (id) => graph.getDefinitionOverride(id as never)?.id ?? null,
      );
    // Before the fix `replace` dropped an old override's target and set the new one entry by
    // entry: when the new owner of a target came first, the old one's delete removed it. The
    // library definition then read no project default until the document was opened again.
    it("two overrides swap targets", () => {
      const graph = freshGraph();
      applyCatalogTransaction(
        graph,
        request(graph, [
          { kind: "put", entry: withOverrides(graph, [o1, o2]) },
          { kind: "put", entry: override(o1, "lib:definition:text") },
          { kind: "put", entry: override(o2, "lib:definition:box") },
        ]),
      );
      applyCatalogTransaction(
        graph,
        request(graph, [
          { kind: "put", entry: override(o1, "lib:definition:box") },
          { kind: "put", entry: override(o2, "lib:definition:text") },
        ]),
      );
      expect(overrideOf(graph)).toEqual([o2, o1]);
      expect(indexState(graph)).toBe(indexState(rebuild(graph)));
    });
    it("a new override is staged before the old one's removal", () => {
      const graph = freshGraph();
      applyCatalogTransaction(
        graph,
        request(graph, [
          { kind: "put", entry: withOverrides(graph, [o1]) },
          { kind: "put", entry: override(o1, "lib:definition:text") },
        ]),
      );
      applyCatalogTransaction(
        graph,
        request(graph, [
          { kind: "put", entry: withOverrides(graph, [o2]) },
          { kind: "put", entry: override(o2, "lib:definition:text") },
          { kind: "remove", id: o1 },
        ]),
      );
      expect(overrideOf(graph)).toEqual([o2, null]);
      expect(indexState(graph)).toBe(indexState(rebuild(graph)));
    });
  });
  describe("F7 (fixed) the undo of a write under an empty container brings the container back", () => {
    // Before the fix the inverse of a layout · responsive · override-state write was the old key
    // value alone, and writing it back dropped a container left empty — the document after the
    // undo was not the document before it.
    const leaf = "project:node:leafA1";
    const cases: [string, Partial<NodeEntry>, CatalogOperation][] = [
      [
        "layout {}",
        { layout: {} },
        {
          kind: "patchNodeLayout",
          id: leaf,
          key: "display",
          write: { kind: "set", value: "flex" },
        } as CatalogOperation,
      ],
      ...(
        [
          { responsive: {} },
          { responsive: { tablet: {} } },
          { responsive: { tablet: { visual: {} } } },
        ] as Partial<NodeEntry>[]
      ).map(
        (field): [string, Partial<NodeEntry>, CatalogOperation] => [
          JSON.stringify(field),
          field,
          {
            kind: "patchNodeVisual",
            id: leaf,
            breakpoint: "tablet",
            key: "color",
            write: { kind: "set", value: "red" },
          } as CatalogOperation,
        ],
      ),
    ];
    for (const [name, field, op] of cases)
      it(name, () => {
        const graph = freshGraph();
        applyCatalogTransaction(
          graph,
          request(graph, [
            {
              kind: "put",
              entry: { ...(graph.getEntry(leaf) as NodeEntry), ...field },
            },
          ]),
        );
        const before = documentState(graph);
        const result = applyCatalogTransaction(graph, request(graph, [op]));
        applyCatalogTransaction(graph, request(graph, result.inverse, "undo"));
        expect(documentState(graph)).toBe(before);
      });
    it("an override's empty state", () => {
      const graph = freshGraph();
      const id = "project:definitionOverride:o1";
      applyCatalogTransaction(
        graph,
        request(graph, [
          {
            kind: "put",
            entry: {
              ...graph.getEntry(graph.projectId)!,
              overrideIds: [id],
            } as CatalogEntry,
          },
          {
            kind: "put",
            entry: {
              kind: "definitionOverride",
              id,
              targetId: "lib:definition:text",
              defaults: {},
              visual: {},
              stateRules: { hover: {} },
            } as CatalogEntry,
          },
        ]),
      );
      const before = documentState(graph);
      const result = applyCatalogTransaction(
        graph,
        request(graph, [
          {
            kind: "patchDefinitionOverride",
            id,
            scope: "stateRules",
            state: "hover",
            key: "color",
            write: { kind: "set", value: "red" },
          } as CatalogOperation,
        ]),
      );
      applyCatalogTransaction(graph, request(graph, result.inverse, "undo"));
      expect(documentState(graph)).toBe(before);
    });
  });
});
