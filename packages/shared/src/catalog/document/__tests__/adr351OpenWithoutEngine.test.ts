/**
 * ADR-351 G3 — a document whose rows are grouped by a computed field, opened before the formula
 * engine is here (this file never loads it first): it is not accepted unjudged; an async entry point
 * loads the engine and judges it.
 */
import { expect, it } from "vitest";
import {
  derivedCheckNeedsEngine,
  derivedFieldProblem,
} from "../../../collections/derivedField";
import { formulaRuntimeSync } from "../../../collections/formula/engine";
import { withDerivedEngine } from "../graph";
import { CatalogValidationError } from "../validation";

const parts = (formula: string) => [
  {
    id: "parts",
    name: "Parts",
    keyField: "f-code",
    schema: [
      { id: "f-code", key: "code", type: "string" },
      { id: "f-raw", key: "raw", type: "string" },
      {
        id: "f-parent",
        key: "parent",
        type: "string",
        formula,
        reference: {
          collectionId: "parts",
          keyField: "f-code",
          hierarchy: { name: "Assembly", kind: "containment" as const },
        },
      },
      {
        id: "f-count",
        key: "count",
        type: "number",
        rollup: {
          from: { collectionId: "parts", field: "f-parent" },
          fn: "count",
        },
      },
    ],
  },
];
const check = (formula: string) => () => {
  const problem = derivedFieldProblem(parts(formula));
  if (problem) throw new CatalogValidationError(problem.code, problem.at);
  return "opened";
};

it("refuses without the engine, then judges with it", async () => {
  expect(formulaRuntimeSync()).toBeUndefined();
  // (A computed field folded, not grouped by — 판독 2026-12-22.)
  const [table] = parts("'f-raw'");
  const folded = {
    ...table!,
    schema: table!.schema.map((field) =>
      field.id === "f-count"
        ? {
            ...field,
            rollup: {
              from: { collectionId: "parts", field: "f-raw" },
              fn: "max",
              field: "f-parent",
            },
          }
        : field,
    ),
  };
  expect(derivedCheckNeedsEngine([folded as never])).toBe(true);
  expect(derivedCheckNeedsEngine(parts("'f-raw'"))).toBe(true);
  expect(check("'f-raw'")).toThrowError(
    expect.objectContaining({ code: "DERIVED_ENGINE_NOT_READY" }),
  );
  await expect(withDerivedEngine(check("'f-raw'"))).resolves.toBe("opened");
  await expect(
    withDerivedEngine(check('if(\'f-count\' > 0, "A", "B")')),
  ).rejects.toMatchObject({ code: "DERIVED_CYCLE" });
});
