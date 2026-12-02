import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../document/graph";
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
        const ops = randomTransaction(graph, r, { knownHazards: false });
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
        const ops = randomTransaction(graph, r, { knownHazards: false });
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
      const ops = randomOp(graph, rng(seed), { knownHazards: false });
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
 * Counterexamples to I2 (undo restores the document). F1 is fixed (own keys only); F2 is still
 * open. `it.fails`: each passes while the defect is
 * there and turns red once fixed — then flip it to `it`.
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

  it.fails(
    "F2 an op the same transaction later overwrites leaves an invalid record in the inverse",
    () => {
      const graph = freshGraph();
      const before = documentState(graph);
      const leaf = graph.getEntry(text)!;
      // The first write (a number color) is invalid but overwritten by the put, so the commit
      // validates; the put's inverse captured the invalid staged record.
      const result = applyCatalogTransaction(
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
      try {
        applyCatalogTransaction(graph, request(graph, result.inverse, "undo"));
      } catch (error) {
        throw new Error(`undo refused: ${codeOf(error)}`);
      }
      expect(documentState(graph)).toBe(before);
    },
  );
});
