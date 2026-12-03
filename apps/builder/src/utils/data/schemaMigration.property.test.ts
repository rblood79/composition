import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { renameRowKey, renameRowsKey } from "./schemaMigration";

/**
 * Property (66f9cb28b D2 — a field's key renamed in the Schema tab): every row's value moves to the
 * new key at the old key's place in the column order, every other column stays as it was, and
 * renaming back gives the row it was. Before the fix only the schema changed and the values were
 * left under the old key (empty cells, undefined in bindings).
 */
// (Object's own names — `__proto__` · `constructor` — are left out: the function reads them through
//  the prototype today (a `__proto__` column is dropped; renaming an absent `constructor` drops the
//  target column) — reported separately, 2026-12-03.)
const KEYS = ["id", "name", "age", "a-b", "0", "new"];
const row = fc
  .uniqueArray(fc.tuple(fc.constantFrom(...KEYS), fc.jsonValue()), {
    maxLength: 6,
    selector: ([k]) => k,
  })
  .map((entries) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of entries)
      Object.defineProperty(out, k, {
        value: v,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    return out;
  });

describe("renameRowKey — a field's key renamed (property)", () => {
  it("moves the value in place, keeps the rest, and renames back", () => {
    fc.assert(
      fc.property(
        fc.array(row, { maxLength: 4 }),
        fc.constantFrom(...KEYS),
        fc.constantFrom(...KEYS, "renamed"),
        (rows, from, to) => {
          const out = renameRowsKey(rows, from, to)!;
          expect(out).toHaveLength(rows.length);
          rows.forEach((before, i) => {
            const after = out[i]!;
            if (from === to || !Object.hasOwn(before, from)) {
              expect(after).toEqual(before);
              return;
            }
            const keys = Object.keys(before);
            const expectedKeys = keys
              .filter((k) => k !== to)
              .map((k) => (k === from ? to : k));
            // (Integer-like keys come first in any object — order the rest as written.)
            const plain = (list: string[]) =>
              list.filter((k) => !/^\d+$/.test(k));
            expect(plain(Object.keys(after))).toEqual(plain(expectedKeys));
            expect(Object.keys(after).sort()).toEqual([...expectedKeys].sort());
            expect(after[to]).toEqual(before[from]);
            expect(Object.hasOwn(after, from)).toBe(false);
            for (const k of keys)
              if (k !== from && k !== to) expect(after[k]).toEqual(before[k]);
            // (Back again gives the row — in its order, unless an integer-like key moved the
            //  renamed column to the front.)
            if (
              !Object.hasOwn(before, to) &&
              ![from, to].some((k) => /^\d+$/.test(k))
            ) {
              const back = renameRowKey(after, to, from);
              expect(Object.keys(back)).toEqual(Object.keys(before));
              expect(JSON.stringify(back)).toBe(JSON.stringify(before));
            }
          });
        },
      ),
    );
  });
});
