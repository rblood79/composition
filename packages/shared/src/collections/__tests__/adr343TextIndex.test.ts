import { describe, expect, it } from "vitest";
import { viewCompare, viewTextIndex } from "../view/comparison";

/**
 * ADR-343 Phase 2 — the text index finds the rows `equals` keeps: `viewCompare` is the oracle (the
 * collator at the default sensitivity: `A` · `a` · `á` are one value; an empty cell never matches).
 */
const CELLS: unknown[] = [
  "A",
  "a",
  "á",
  "b",
  "",
  null,
  undefined,
  "10",
  10,
  "e1",
  "E1",
];
const NEEDLES: unknown[] = [
  "a",
  "A",
  "á",
  "b",
  "B",
  "",
  null,
  "10",
  10,
  "e1",
  "x",
];

describe("viewTextIndex", () => {
  it.each(["base", "accent", "case", "variant"] as const)(
    "gives exactly the rows viewCompare `equals` keeps (sensitivity %s)",
    (sensitivity) => {
      const index = viewTextIndex(CELLS, { sensitivity })!;
      for (const needle of NEEDLES) {
        const wanted = CELLS.flatMap((cell, at) =>
          viewCompare("equals", cell, needle, { kind: "text", sensitivity })
            ? [at]
            : [],
        );
        expect(index.rowsEqualTo(needle)).toEqual(wanted);
      }
    },
  );

  it("is undefined for a column with a list cell (equals reads each element)", () => {
    expect(viewTextIndex(["a", ["a", "b"]], {})).toBeUndefined();
  });
});
