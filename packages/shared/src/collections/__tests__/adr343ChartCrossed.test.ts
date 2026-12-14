import { describe, expect, it } from "vitest";
import { chartFieldRuleOf } from "../fieldMeaning";
import { withReferenceCellFields } from "../referenceCells";

/**
 * ADR-343 Decision 7 (Phase 4 follow-up) — a Chart's measure read through a reference repeats once
 * for each row pointing at its target: Chart's default `sum` of it is refused (like a default the
 * budget cannot take), a declared least · most of it is fine, an own field is untouched.
 */
describe("ADR-343 — a Chart measure read through a reference", () => {
  const crossed = { key: "engine.rated", type: "number", path: ["a", "b"] };
  it("takes no default sum: refused when the Chart names no aggregate and folds", () => {
    expect(chartFieldRuleOf(crossed as never, [])).toEqual({
      key: "engine.rated",
      budget: true,
    });
  });
  it("a declared max · min stands", () => {
    expect(
      chartFieldRuleOf({ ...crossed, aggregate: "max" } as never, []),
    ).toEqual({ key: "engine.rated", aggregate: "max" });
  });
  it("a declared sum is still refused (it repeats the target)", () => {
    expect(
      chartFieldRuleOf({ ...crossed, aggregate: "sum" } as never, []),
    ).toMatchObject({ budget: true });
  });
  it("an own field says nothing", () => {
    expect(
      chartFieldRuleOf({ key: "qty", type: "number" } as never, []),
    ).toBeUndefined();
  });
  it("the reference cells of a schema carry their path (the fields a list reads)", () => {
    const schema = [
      { id: "p-id", key: "id", type: "string" },
      {
        id: "p-engine",
        key: "engine",
        type: "reference",
        reference: { collectionId: "engines", keyField: "e-id" },
      },
    ];
    const engines = {
      rows: [],
      schema: [
        { id: "e-id", key: "id", type: "string" },
        { id: "e-rated", key: "rated", type: "number" },
      ],
    };
    const cells = withReferenceCellFields(schema, () => engines as never)!;
    expect(cells.find((field) => field.key === "engine.rated")).toMatchObject({
      path: ["p-engine", "e-rated"],
    });
  });
});
