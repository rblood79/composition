import { describe, expect, it } from "vitest";
import {
  CATALOG_TABLE_DATA_SLICES,
  catalogTableStateWith,
  type CatalogTableShape,
} from "../tableState";

/**
 * ADR-342 Decision 8 — a Table listing several hierarchies: the state's `treeBy` is a data slice
 * (another hierarchy is other rows), only a listed hierarchy is taken, and each hierarchy keeps
 * its own open rows.
 */
const shape: CatalogTableShape = {
  columns: [{ key: "name" }],
  treeFields: ["parent", "loc"],
  treeDefault: "parent",
};

describe("ADR-342 Decision 8 — treeBy in the table state", () => {
  it("treeBy is a data slice (its change reads the rows again)", () => {
    expect(CATALOG_TABLE_DATA_SLICES).toContain("treeBy");
  });

  it("takes a listed hierarchy; the one shown without a slice is no slice; an unlisted one is not taken", () => {
    const a = catalogTableStateWith({}, { treeBy: "loc" }, shape);
    expect(a.treeBy).toBe("loc");
    expect(catalogTableStateWith(a, { treeBy: "parent" }, shape).treeBy).toBe(
      undefined,
    );
    expect(catalogTableStateWith({}, { treeBy: "name" }, shape)).toEqual({});
    expect(
      catalogTableStateWith(
        {},
        { treeBy: "loc" },
        {
          columns: [],
        },
      ),
    ).toEqual({});
  });

  it("each hierarchy keeps its open rows: leaving stashes them, coming back gives them back", () => {
    let state = catalogTableStateWith({}, { expandedKeys: ["E"] }, shape);
    state = catalogTableStateWith(state, { treeBy: "loc" }, shape);
    expect(state.expandedKeys).toBeUndefined();
    expect(state.treeOpen).toEqual({ parent: ["E"] });
    state = catalogTableStateWith(state, { expandedKeys: ["L"] }, shape);
    state = catalogTableStateWith(state, { treeBy: "parent" }, shape);
    expect(state.expandedKeys).toEqual(["E"]);
    expect(state.treeOpen).toEqual({ loc: ["L"] });
    state = catalogTableStateWith(state, { treeBy: "loc" }, shape);
    expect(state.expandedKeys).toEqual(["L"]);
  });
});
