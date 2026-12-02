/**
 * ADR-327 Phase 3 — the 「값 고르기」 `!item` fields of a Chart are its items' (`chartItemFields`), not
 * the collection's columns (리뷰 m4). Oracle (하드코딩): a histogram's bin = `binStart` · `binEnd` ·
 * `count` (numbers); a bar's group by category · series = those two + the summed value; a scatter's
 * point = the row's columns with their types.
 */
import { describe, expect, it } from "vitest";
import { chartOwnerFields } from "../chartOwnerFields";

const COLUMNS = [
  { key: "category", type: "string" },
  { key: "series", type: "string" },
  { key: "value", type: "number" },
  { key: "note", type: "string" },
];

describe("ADR-327 Phase 3 — Chart `!item` fields", () => {
  it("histogram — the bin's computed fields", () => {
    expect(
      chartOwnerFields({ chartType: "histogram", metric: "value" }, COLUMNS),
    ).toEqual([
      { key: "binStart", type: "number" },
      { key: "binEnd", type: "number" },
      { key: "count", type: "number" },
    ]);
  });

  it("bar — the group's columns (no other row column)", () => {
    const fields = chartOwnerFields(
      {
        chartType: "bar",
        dimension: "category",
        metric: "value",
        color: "series",
      },
      COLUMNS,
    );
    expect(fields.map((f) => f.key).sort()).toEqual(
      ["category", "series", "value"].sort(),
    );
    expect(fields.find((f) => f.key === "value")?.type).toBe("number");
  });

  it("scatter — the row's columns with their types", () => {
    expect(
      chartOwnerFields(
        { chartType: "scatter", dimension: "value", metric: "value" },
        COLUMNS,
      ),
    ).toEqual(COLUMNS);
  });
});
