import { describe, expect, it } from "vitest";
import {
  catalogGroupBoundRows,
  catalogServedGroupBoundRows,
} from "../../catalog/runtime/tableGroupRows";
import { CATALOG_GROUP_ROW_COUNT } from "../../catalog/runtime/tableRowSlices";
import {
  fieldAggregateDisplay,
  fieldAggregateRefusal,
  fieldChartAggregateOf,
  fieldOrderedAggregate,
  unitStateFromServer,
  unitStateFromTotals,
  unitStateOf,
  type FieldMeaningSource,
} from "../fieldMeaning";

const qty: FieldMeaningSource = {
  id: "f-qty",
  key: "qty",
  type: "number",
  unit: { fieldId: "f-unit" },
  numberFormat: { maximumFractionDigits: 1 },
};
const unit: FieldMeaningSource = {
  id: "f-unit",
  key: "unit",
  type: "string",
};
const fields = [qty, unit];
const row = (q: unknown, u: unknown) => ({ qty: q, unit: u });

describe("ADR-341 Phase 4 — unit states (사용자 결정 14)", () => {
  it("local: single only when every quantity row names the same unit", () => {
    expect(unitStateOf(qty, fields, [row(1, "kg"), row(2, "kg")])).toEqual({
      state: "single",
      unit: "kg",
    });
    expect(unitStateOf(qty, fields, [row(1, "kg"), row(2, "EA")])).toEqual({
      state: "mixed",
    });
    // (mixed even with an empty unit row; one unit + an empty one = unknown)
    expect(
      unitStateOf(qty, fields, [row(1, "kg"), row(2, "EA"), row(3, null)]),
    ).toEqual({ state: "mixed" });
    expect(
      unitStateOf(qty, fields, [row(1, "kg"), row(2, "kg"), row(3, "")]),
    ).toEqual({ state: "unknown" });
    // (a row with no quantity does not count — its unit is not read)
    expect(unitStateOf(qty, fields, [row(1, "kg"), row(null, "EA")])).toEqual({
      state: "single",
      unit: "kg",
    });
    expect(unitStateOf(qty, fields, [row(1, null), row(2, null)])).toEqual({
      state: "unknown",
    });
    expect(unitStateOf(qty, fields, [])).toEqual({ state: "unknown" });
    // (a fixed unit or no unit is not a pair)
    expect(
      unitStateOf({ ...qty, unit: { text: "EA" } }, fields, [row(1, "kg")]),
    ).toBeUndefined();
  });

  it("server: a proven single unit needs unitValues = the group's rows", () => {
    const answer = (o: object) => unitStateFromServer(qty, fields, o);
    expect(
      answer({ unitCount: 2, unitMin: "EA", unitValues: 3, rows: 3 }),
    ).toEqual({ state: "mixed" });
    expect(
      answer({ unitCount: 1, unitMin: "kg", unitValues: 2, rows: 2 }),
    ).toEqual({ state: "single", unit: "kg" });
    // (both units empty: a server counts 1 unit with a null minimum)
    expect(
      answer({ unitCount: 1, unitMin: null, unitValues: 0, rows: 2 }),
    ).toEqual({ state: "unknown" });
    // ((1, kg) · (no quantity, kg) · (2, empty): 2 unit values ≠ 3 rows)
    expect(
      answer({ unitCount: 1, unitMin: "kg", unitValues: 2, rows: 3 }),
    ).toEqual({ state: "unknown" });
    expect(answer({})).toEqual({ state: "unknown" });
  });

  it("totals object: an empty element or no unit is unknown", () => {
    const of = (value: unknown) => unitStateFromTotals(qty, fields, value);
    expect(of("kg")).toEqual({ state: "single", unit: "kg" });
    expect(of(["kg"])).toEqual({ state: "single", unit: "kg" });
    expect(of(["kg", "EA"])).toEqual({ state: "mixed" });
    expect(of(["kg", null])).toEqual({ state: "unknown" });
    expect(of([null])).toEqual({ state: "unknown" });
    expect(of(undefined)).toEqual({ state: "unknown" });
    expect(of("")).toEqual({ state: "unknown" });
  });
});

describe("ADR-341 Phase 4 — refusal and the shown aggregate", () => {
  it("a blocked field and a code-like text refuse the folding aggregates only", () => {
    const blocked = {
      id: "f",
      key: "serial",
      type: "number",
      aggregate: "none",
    } as const;
    expect(fieldAggregateRefusal(blocked, "sum")).toBe("forbidden");
    expect(fieldAggregateRefusal(blocked, "count")).toBeUndefined();
    expect(fieldAggregateRefusal(blocked, "uniqueCount")).toBeUndefined();
    const code = {
      id: "g",
      key: "pn",
      type: "string",
      role: "identifier",
    } as const;
    expect(fieldAggregateRefusal(code, "max")).toBe("forbidden");
    expect(fieldAggregateRefusal(code, "first")).toBeUndefined();
  });

  it("a mixed or unknown unit refuses, a single one is shown with its unit", () => {
    expect(fieldAggregateRefusal(qty, "sum", { state: "mixed" })).toBe(
      "mixedUnits",
    );
    expect(fieldAggregateRefusal(qty, "sum", { state: "unknown" })).toBe(
      "unknownUnits",
    );
    expect(
      fieldAggregateRefusal(qty, "count", { state: "unknown" }),
    ).toBeUndefined();
    expect(
      fieldAggregateDisplay(qty, "sum", 1234.56, {
        state: "single",
        unit: "kg",
      }),
    ).toBe("1,234.6 kg");
    expect(fieldAggregateDisplay(qty, "sum", 3, { state: "mixed" })).toEqual({
      refused: "mixedUnits",
      text: "Mixed units",
    });
    // (no declared meaning: the evaluator's value as it was — HC6)
    expect(
      fieldAggregateDisplay({ id: "x", key: "x", type: "number" }, "sum", 3),
    ).toBeUndefined();
  });

  it("a choice field's least · most are by the choices' order, outside values left out", () => {
    const status: FieldMeaningSource = {
      id: "s",
      key: "status",
      type: "string",
      options: [
        { value: "A", label: "Open" },
        { value: "B", label: "Working" },
        { value: "C", label: "Done" },
      ],
    };
    expect(fieldOrderedAggregate(status, "min", ["C", "B", "X", null])).toEqual(
      {
        value: "B",
        outside: 1,
      },
    );
    expect(fieldOrderedAggregate(status, "max", ["A", "C"])?.value).toBe("C");
    expect(fieldAggregateDisplay(status, "max", "C")).toBe("Done");
    expect(fieldAggregateRefusal(status, "max")).toBeUndefined();
  });

  it("Chart: the five fold, the rest are unsupported, blocked is forbidden, none is undefined", () => {
    const base = { id: "m", key: "m", type: "number" } as const;
    expect(fieldChartAggregateOf({ ...base, aggregate: "median" })).toEqual({
      aggregate: "median",
    });
    expect(
      fieldChartAggregateOf({ ...base, aggregate: "uniqueCount" }),
    ).toEqual({
      unsupported: true,
    });
    expect(fieldChartAggregateOf({ ...base, aggregate: "none" })).toEqual({
      forbidden: true,
    });
    expect(fieldChartAggregateOf(base)).toBeUndefined();
  });
});

describe("ADR-341 Phase 4 — group rows show the field's meaning", () => {
  const spec = (fn: "sum" | "count") => ({
    key: "qty",
    fn,
    field: qty,
    fields,
  });
  const member = (key: string, q: number, u: string) => ({
    key,
    values: row(q, u) as Record<string, unknown>,
  });
  const groupsOf = (rows: ReturnType<typeof member>[], fn: "sum" | "count") =>
    catalogGroupBoundRows(
      rows.map((r) => ({ ...r, values: { ...r.values, bin: "A" } })),
      { keys: ["bin"], aggregates: [spec(fn)], expanded: "all" },
    );

  it("one unit: the sum with its unit and format; mixed units: the words, not a number", () => {
    expect(
      groupsOf([member("1", 1.25, "kg"), member("2", 2, "kg")], "sum")[0]!
        .values.qty,
    ).toBe("3.3 kg");
    expect(
      groupsOf([member("1", 1, "kg"), member("2", 2, "EA")], "sum")[0]!.values
        .qty,
    ).toBe("Mixed units");
    // (a count is no quantity: a number, whatever the units)
    expect(
      groupsOf([member("1", 1, "kg"), member("2", 2, "EA")], "count")[0]!.values
        .qty,
    ).toBe(2);
  });

  it("a server group row: unit companions prove one unit, none = unknown", () => {
    const answer = (extra: object) =>
      catalogServedGroupBoundRows(
        [{ bin: "A", qty: 7, [CATALOG_GROUP_ROW_COUNT]: 2, ...extra }],
        {
          keys: ["bin"],
          aggregates: [spec("sum")],
          expanded: "all",
          served: () => undefined,
        } as never,
        () => [],
      )[0]!.values.qty;
    expect(answer({})).toBe("Unit unknown");
    expect(
      answer({ "unitCount:qty": 1, "unitMin:qty": "kg", "unitValues:qty": 2 }),
    ).toBe("7 kg");
    expect(
      answer({ "unitCount:qty": 2, "unitMin:qty": "EA", "unitValues:qty": 2 }),
    ).toBe("Mixed units");
  });
});
