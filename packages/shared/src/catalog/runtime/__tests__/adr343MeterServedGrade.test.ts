import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import { limitDerivedProps } from "../../../collections/limitElements";
import { limitLevelOptions } from "../../../collections/limitLevel";

/**
 * ADR-343 Decision 8 — a Meter whose value is a field with a limit takes its colour from the same
 * grade the row's grade cell shows: the server's grade on an API row (a value the server gave
 * stands), else the grade worked out here. Store A holds 90 of 100 with a caution at 80 (warn →
 * `notice`). Expected values by hand.
 */
const store = (row: Record<string, unknown>, api: boolean) => ({
  id: "store",
  name: "Store",
  keyField: "id",
  useMockData: !api,
  ...(api
    ? { status: "success", runtimeData: [row], mockData: [] }
    : { mockData: [row] }),
  schema: [
    { id: "id", key: "id", type: "string" },
    {
      id: "qty",
      key: "qty",
      type: "number",
      limit: { max: 100, warn: { at: 80 } },
    },
    {
      id: "level",
      key: "level",
      type: "string",
      limitPart: { of: "qty", part: "level" },
      options: limitLevelOptions(),
    },
  ],
});
function meter(row: Record<string, unknown>, api = true) {
  const values = catalogBoundRows(
    { collectionId: "store", fieldMap: {} } as never,
    [store(row, api)] as never,
  )![0]!.values;
  return {
    cell: values.level,
    meter: limitDerivedProps("Meter", { value: "{qty}" }, values),
  };
}

describe("ADR-343 Decision 8 — a Meter follows the grade cell", () => {
  it("worked out here: warn → notice, with the bounds", () => {
    expect(meter({ id: "A", qty: 90 })).toEqual({
      cell: "warn",
      meter: { value: 90, minValue: 0, maxValue: 100, variant: "notice" },
    });
  });
  it("the server's grade on an API row: action → negative (as the cell shows)", () => {
    expect(meter({ id: "A", qty: 90, level: "action" })).toEqual({
      cell: "action",
      meter: { value: 90, minValue: 0, maxValue: 100, variant: "negative" },
    });
  });
  it("the server's empty grade: no colour from the definition (the node's own)", () => {
    expect(meter({ id: "A", qty: 90, level: null })).toEqual({
      cell: null,
      meter: { value: 90, minValue: 0, maxValue: 100 },
    });
  });
  it("the server's 「unknown」: no colour, as for a limit that cannot be read", () => {
    expect(meter({ id: "A", qty: 90, level: "unknown" }).meter).toEqual({
      value: 90,
      minValue: 0,
      maxValue: 100,
    });
  });
  it("sample rows recompute even if they carry a grade (as the cell does)", () => {
    expect(meter({ id: "A", qty: 90, level: "action" }, false)).toEqual({
      cell: "warn",
      meter: { value: 90, minValue: 0, maxValue: 100, variant: "notice" },
    });
  });
});
