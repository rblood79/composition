/**
 * ADR-351 G0 · G3 — a computed parent that reads a rollup over its own children is a definition
 * cycle: the rows are grouped by `rollup.from.field`, so the rollup depends on that field's formula.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { derivedFieldProblem } from "../derivedField";
import { loadFormulaEngine } from "../formula/engine";

const parts = (parentFormula: string) => [
  {
    id: "parts",
    name: "Parts",
    keyField: "f-code",
    schema: [
      { id: "f-code", key: "code", type: "string" as const },
      { id: "f-raw", key: "raw", type: "string" as const },
      {
        id: "f-parent",
        key: "parent",
        type: "string" as const,
        formula: parentFormula,
        reference: {
          collectionId: "parts",
          keyField: "f-code",
          hierarchy: { name: "assembly", kind: "containment" as const },
        },
      },
      {
        id: "f-count",
        key: "count",
        type: "number" as const,
        rollup: {
          from: { collectionId: "parts", field: "f-parent" },
          fn: "count" as const,
        },
      },
    ],
  },
];

describe("ADR-351 — computed parent and the rollup over its children", () => {
  beforeAll(() => loadFormulaEngine());

  it("a parent read from a raw column is accepted", () => {
    expect(derivedFieldProblem(parts("'f-raw'"))).toBeUndefined();
  });

  it("a parent read from its own child count is DERIVED_CYCLE", () => {
    expect(
      derivedFieldProblem(parts('if(\'f-count\' > 0, "A", "B")'))?.code,
    ).toBe("DERIVED_CYCLE");
  });

  it("an asOf date read from the rollup itself is DERIVED_CYCLE", () => {
    const [table] = parts("'f-raw'");
    const schema = [
      ...table!.schema.map((field) =>
        field.id === "f-count"
          ? { ...field, rollup: { ...field.rollup!, asOf: { field: "f-at" } } }
          : field,
      ),
      {
        id: "f-at",
        key: "at",
        type: "date" as const,
        formula: 'if(\'f-count\' > 0, "2026-01-01", "2026-01-02")',
      },
    ];
    expect(derivedFieldProblem([{ ...table!, schema }])?.code).toBe(
      "DERIVED_CYCLE",
    );
  });
});
