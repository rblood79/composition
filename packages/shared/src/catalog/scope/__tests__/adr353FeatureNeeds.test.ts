/**
 * ADR-353 Phase 4 — which feature units a document installs. The units are decided from the
 * document's own entries (`documentFeatures`) and the DOM families its types look up.
 */
import { describe, expect, it } from "vitest";
import { featureUnitsOf } from "../featureNeeds";
import { documentFeatures } from "../requiredSet";

const unitsOf = (
  entries: Record<string, unknown>,
  families: readonly string[] = [],
) => featureUnitsOf(documentFeatures({ entries }), families);

describe("the feature units of a document (ADR-353 Phase 4)", () => {
  it("a page of components with no data · rules installs none", () => {
    expect(
      unitsOf({ a: { kind: "node", props: {} } }, ["button", "picker"]),
    ).toEqual([]);
  });

  it("data — a bound node · a collection · a view · an endpoint · a field's validate rules · a data family", () => {
    for (const entry of [
      { kind: "node", binding: { collectionId: "c" } },
      { kind: "collection", schema: [] },
      { kind: "view" },
      { kind: "endpoint" },
      // (rows without a binding: a static Select's value shape repeats per item)
      { kind: "node", repeat: true },
    ])
      expect(unitsOf({ a: entry })).toEqual(["data"]);
    // (on a node · on an instance's override — a rule is a prop wherever a prop is written)
    for (const entry of [
      { kind: "node", props: { validate: { kind: "set", value: [{}] } } },
      {
        kind: "node",
        descendantOverrides: [{ patch: { props: { validate: [] } } }],
      },
    ])
      expect(unitsOf({ a: entry })).toEqual(["data"]);
    for (const family of ["table", "gantt", "schedule", "filterbar"])
      expect(unitsOf({}, [family])).toEqual(["data"]);
  });

  it("rules — an interaction, or a collection's business actions (with the data engine)", () => {
    expect(
      unitsOf({ a: { kind: "interaction", actions: [{ opcode: "toast" }] } }),
    ).toEqual(["data", "rules"]);
    expect(
      unitsOf({ a: { kind: "collection", actions: [{ id: "archive" }] } }),
    ).toEqual(["data", "rules"]);
  });
});
