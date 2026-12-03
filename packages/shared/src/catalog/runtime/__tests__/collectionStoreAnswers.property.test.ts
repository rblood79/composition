import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CollectionStore, type Row } from "../collectionStore";

/**
 * Property (843b5146b — ADR-325 store round 3 h9 · m12): whatever order requests answer and lists
 * start and go in, a list shows its request's latest answer (with the latest value of a row two
 * requests share), one revision of a list never names two different contents (a result asked
 * again is never shown as its old rows), and the store keeps only rows some result holds (a
 * polled request's replaced rows do not pile up).
 */
const keyOf = (row: Row) => (typeof row.id === "string" ? row.id : undefined);
const REQUESTS = ["GET /users?q=a", "GET /users?q=b"] as const;
const LISTS = ["main", "side"] as const;

type Op =
  | { kind: "accept"; request: number; rows: Row[] }
  | { kind: "start"; list: number; request: number }
  | { kind: "drop"; list: number };

const answer = fc
  .uniqueArray(
    fc.record({
      id: fc.constantFrom("u1", "u2", "u3", "u4"),
      name: fc.constantFrom("Kim", "Park", "Lee"),
    }),
    { maxLength: 4, selector: (row) => row.id },
  )
  .map((rows) => rows.map((row) => ({ ...row }) as Row));
const op: fc.Arbitrary<Op> = fc.oneof(
  fc.record({
    kind: fc.constant("accept" as const),
    request: fc.integer({ min: 0, max: 1 }),
    rows: answer,
  }),
  fc.record({
    kind: fc.constant("start" as const),
    list: fc.integer({ min: 0, max: 1 }),
    request: fc.integer({ min: 0, max: 1 }),
  }),
  fc.record({
    kind: fc.constant("drop" as const),
    list: fc.integer({ min: 0, max: 1 }),
  }),
);

describe("ADR-325 store — answers and lists in any order (property)", () => {
  it("lists show the latest answers, revisions name one content, no rows pile up", () => {
    fc.assert(
      fc.property(fc.array(op, { maxLength: 24 }), (ops) => {
        const store = new CollectionStore();
        // The model: each request's latest key list (while a list or nothing dropped it), each
        // row's latest value, which request a list reads.
        const answers = new Map<string, string[]>();
        const value = new Map<string, Row>();
        const lists = new Map<string, string>();
        const seen = new Map<string, string>();
        let at = 0;
        for (const step of ops) {
          if (step.kind === "accept") {
            const request = REQUESTS[step.request]!;
            store.accept(request, step.rows, {
              at: ++at,
              keyOf,
              keyless: "answer",
            });
            answers.set(
              request,
              step.rows.map((row) => row.id as string),
            );
            for (const row of step.rows) value.set(row.id as string, row);
          } else if (step.kind === "start") {
            store.startList(LISTS[step.list]!, REQUESTS[step.request]!);
            lists.set(LISTS[step.list]!, REQUESTS[step.request]!);
          } else {
            const list = LISTS[step.list]!;
            const request = lists.get(list);
            store.dropList(list);
            lists.delete(list);
            if (request && ![...lists.values()].includes(request))
              answers.delete(request);
          }
          for (const list of LISTS) {
            const request = lists.get(list);
            const shown = store.listRows(list);
            const wanted = request
              ? (answers.get(request) ?? []).map((id) => value.get(id))
              : [];
            expect(shown).toEqual(wanted);
            if (!request) continue;
            const revision = `${list}|${store.listRevision(list)}`;
            const content = JSON.stringify(shown);
            const before = seen.get(revision);
            if (before !== undefined) expect(content).toBe(before);
            else seen.set(revision, content);
          }
          const held = new Set([...answers.values()].flat());
          expect([...store.rows.keys()].sort()).toEqual([...held].sort());
        }
      }),
      { numRuns: 300 },
    );
  });
});
