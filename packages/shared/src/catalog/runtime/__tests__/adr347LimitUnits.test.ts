import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import { limitReaderOf } from "../../../collections/limitCells";
import { derivedFieldProblem } from "../../../collections/derivedField";
import {
  fieldUnitSource,
  intlUnitSymbol,
  sameUnit,
} from "../../../collections/fieldMeaning";
import {
  viewRunReferences,
  viewRunSchema,
} from "../../../collections/view/evaluate";

/**
 * ADR-347 Decision 5 · 6 (Phase 3 · G3) — a value read against its limits in the same unit only.
 * Written by hand: tanks hold a quantity (`qty`) against ceilings in kg · L, read from the row, a
 * paired unit cell, a warehouse it points at, or a number. The row verdict is the one that counts —
 * no document check runs here (a document never checked reads the same).
 */
const WAREHOUSES = {
  id: "warehouses",
  name: "Warehouses",
  useMockData: true,
  schema: [
    { id: "w-id", key: "id", type: "string" },
    { id: "w-litres", key: "litres", type: "number", unit: { text: "L" } },
    { id: "w-kilos", key: "kilos", type: "number", unit: { text: "kg" } },
  ],
  mockData: [{ id: "W1", litres: 100, kilos: 100 }],
};
const fields = [
  {
    id: "t-wh",
    key: "wh",
    type: "reference",
    reference: { collectionId: "warehouses", keyField: "w-id" },
  },
  { id: "t-unit", key: "unit", type: "string" },
  { id: "t-kg", key: "kgCap", type: "number", unit: { text: "kg" } },
  { id: "t-l", key: "lCap", type: "number", unit: { text: "L" } },
  { id: "t-plain", key: "plainCap", type: "number" },
  {
    id: "t-paired",
    key: "pairedCap",
    type: "number",
    unit: { fieldId: "t-unit" },
  },
  {
    id: "t-intl",
    key: "intlCap",
    type: "number",
    numberFormat: { style: "unit", unit: "kilogram" },
  },
  {
    id: "t-sum",
    key: "sumCap",
    type: "number",
    unit: { text: "L" },
    rollup: { from: { collectionId: "x", field: "x" }, fn: "sum", field: "x" },
  },
  {
    id: "t-count",
    key: "countCap",
    type: "number",
    rollup: { from: { collectionId: "x", field: "x" }, fn: "count" },
  },
];
const value = (unit: object, limit: object) => ({
  id: "t-qty",
  key: "qty",
  type: "number",
  ...unit,
  limit,
});
const ROW = {
  wh: "W1",
  unit: "kg",
  kgCap: 100,
  lCap: 100,
  plainCap: 100,
  pairedCap: 100,
  intlCap: 100,
  sumCap: 100,
  countCap: 100,
  qty: 90,
};
const read = (
  unit: object,
  limit: object,
  row: Record<string, unknown> = ROW,
) => {
  const schema = viewRunSchema([...fields, value(unit, limit)] as never);
  const reader = limitReaderOf(
    schema,
    viewRunReferences([WAREHOUSES] as never),
  );
  return reader(
    row,
    schema.find((field) => field.id === "t-qty")!,
  )!.outcome;
};
const KG = { unit: { text: "kg" } };
const PAIRED = { unit: { fieldId: "t-unit" } };
const NONE = {};
const UNKNOWN_UNIT = (units: [string, string]) => ({
  level: "unknown",
  remaining: null,
  ratio: null,
  reason: "unit",
  units,
});

describe("ADR-347 사용자 결정 3 — one unit", () => {
  it("trimmed text, case kept; an Intl id by the fixed table (hour = h), an unknown id as it is", () => {
    expect(sameUnit(" kg ", "kg")).toBe(true);
    expect(sameUnit("mg", "Mg")).toBe(false);
    expect(intlUnitSymbol("hour")).toBe("h");
    expect(intlUnitSymbol("liter")).toBe("L");
    expect(intlUnitSymbol("kilometer-per-hour")).toBe("km/h");
    expect(intlUnitSymbol("furlong")).toBe("furlong");
  });

  it("the written declaration comes first — a derived field's too; none only when nothing is written", () => {
    const all = viewRunSchema(fields as never) as never[];
    const source = (id: string) =>
      fieldUnitSource(
        all.find((field: { id: string }) => field.id === id),
        all,
      );
    expect(source("t-kg")).toEqual({ kind: "fixed", unit: "kg" });
    expect(source("t-intl")).toEqual({ kind: "fixed", unit: "kg" });
    expect(source("t-sum")).toEqual({ kind: "fixed", unit: "L" });
    expect(source("t-count")).toEqual({ kind: "none" });
    expect(source("t-paired")).toMatchObject({ kind: "paired" });
    expect(source("t-plain")).toEqual({ kind: "none" });
  });
});

describe("ADR-347 Decision 6 — the table, cell by cell", () => {
  it("fixed · fixed: one unit reads its grade; two units read 「unknown」 (90 kg against 100 L — was normal · 10 left)", () => {
    expect(read(KG, { max: ["t-kg"] })).toMatchObject({
      level: "normal",
      remaining: 10,
    });
    expect(read(KG, { max: ["t-l"] })).toEqual(UNKNOWN_UNIT(["kg", "L"]));
    // (An Intl unit by the fixed table — `kilogram` is kg.)
    expect(read(KG, { max: ["t-intl"] })).toMatchObject({ level: "normal" });
  });

  it("fixed · paired and paired · fixed: by each row's unit cell — another unit or an empty one is 「unknown」", () => {
    expect(read(KG, { max: ["t-paired"] })).toMatchObject({ level: "normal" });
    expect(read(KG, { max: ["t-paired"] }, { ...ROW, unit: "L" })).toEqual(
      UNKNOWN_UNIT(["kg", "L"]),
    );
    expect(read(KG, { max: ["t-paired"] }, { ...ROW, unit: "" })).toEqual(
      UNKNOWN_UNIT(["kg", ""]),
    );
    expect(read(PAIRED, { max: ["t-kg"] })).toMatchObject({ level: "normal" });
    expect(read(PAIRED, { max: ["t-l"] })).toEqual(UNKNOWN_UNIT(["kg", "L"]));
  });

  it("none on either side: no check (사용자 결정 4)", () => {
    expect(read(NONE, { max: ["t-l"] })).toMatchObject({ level: "normal" });
    expect(read(KG, { max: ["t-plain"] })).toMatchObject({ level: "normal" });
    expect(read(KG, { max: ["t-count"] })).toMatchObject({ level: "normal" });
  });

  it("a number written in the limit is in the value's unit; a percent step has none", () => {
    expect(read(KG, { max: 100 })).toMatchObject({ level: "normal" });
    expect(
      read(KG, { max: ["t-kg"], warn: { at: 80, as: "percent" } }),
    ).toMatchObject({ level: "warn" });
    // (An absolute step read from a field in L is compared — and refused.)
    expect(read(KG, { max: ["t-kg"], warn: { at: ["t-l"] } })).toEqual(
      UNKNOWN_UNIT(["kg", "L"]),
    );
    expect(read(KG, { max: ["t-kg"], min: ["t-l"] })).toEqual(
      UNKNOWN_UNIT(["kg", "L"]),
    );
  });

  it("a step through a reference: the unit of the field read on the row it points at", () => {
    expect(read(KG, { max: ["t-wh", "w-kilos"] })).toMatchObject({
      level: "normal",
    });
    expect(read(KG, { max: ["t-wh", "w-litres"] })).toEqual(
      UNKNOWN_UNIT(["kg", "L"]),
    );
  });

  it("a rollup with a written unit compares by it (L against kg — refused)", () => {
    expect(read(KG, { max: ["t-sum"] })).toEqual(UNKNOWN_UNIT(["kg", "L"]));
  });
});

describe("ADR-347 Decision 6 — the row verdict without a document check", () => {
  const TANKS = (extra: Record<string, unknown> = {}) => ({
    id: "tanks",
    name: "Tanks",
    useMockData: true,
    schema: [
      ...fields.slice(0, 4),
      value(KG, { max: ["t-l"] }),
      {
        id: "t-level",
        key: "level",
        type: "string",
        limitPart: { of: "t-qty", part: "level" },
      },
      {
        id: "t-left",
        key: "left",
        type: "number",
        limitPart: { of: "t-qty", part: "remaining" },
      },
    ],
    mockData: [{ wh: "W1", unit: "kg", kgCap: 100, lCap: 100, qty: 90 }],
    ...extra,
  });
  const rows = (tanks: unknown) =>
    catalogBoundRows(
      { collectionId: "data:collection:tanks", fieldMap: {} } as never,
      [tanks, WAREHOUSES] as never,
      "items",
      100,
      0,
    )!.map((row) => [row.values.level, row.values.left]);

  it("a kg value against an L ceiling reads 「unknown」 with no remaining (was normal · 10)", () => {
    expect(rows(TANKS())).toEqual([["unknown", null]]);
  });

  it("a grade the API put on the row stands", () => {
    expect(
      rows(
        TANKS({
          useMockData: false,
          status: "success",
          runtimeData: [
            { wh: "W1", lCap: 100, qty: 90, level: "warn", left: 10 },
          ],
        }),
      ),
    ).toEqual([["warn", 10]]);
  });
});

describe("ADR-347 사용자 결정 6 · 7 — the document check", () => {
  const tanks = (unit: object, limit: object, more: object[] = []) => ({
    id: "data:collection:tanks",
    schema: [...fields.slice(0, 7), value(unit, limit), ...more],
  });
  const check = (...collections: object[]) =>
    derivedFieldProblem([
      { id: "data:collection:warehouses", schema: WAREHOUSES.schema },
      ...collections,
    ] as never);

  it("refuses a fixed unit against a fixed unit of another name — with the place and both units", () => {
    expect(check(tanks(KG, { max: ["t-l"] }))).toEqual({
      code: "LIMIT_UNIT_MISMATCH",
      at: "data:collection:tanks.qty.limit.max · kg · L",
      params: { field: "tanks.qty", value: "kg", limit: "L" },
    });
    expect(check(tanks(KG, { max: ["t-wh", "w-litres"] }))?.code).toBe(
      "LIMIT_UNIT_MISMATCH",
    );
    expect(check(tanks(KG, { max: ["t-kg"], warn: { at: ["t-l"] } }))).toEqual({
      code: "LIMIT_UNIT_MISMATCH",
      at: "data:collection:tanks.qty.limit.warn · kg · L",
      params: { field: "tanks.qty", value: "kg", limit: "L" },
    });
  });

  it("lets one unit, a paired unit, no unit, a number and a percent step through (the row verdict reads those)", () => {
    expect(check(tanks(KG, { max: ["t-kg"] }))).toBeUndefined();
    expect(check(tanks(KG, { max: ["t-intl"] }))).toBeUndefined();
    expect(check(tanks(KG, { max: ["t-paired"] }))).toBeUndefined();
    expect(check(tanks(NONE, { max: ["t-l"] }))).toBeUndefined();
    expect(
      check(tanks(KG, { max: 100, warn: { at: 80, as: "percent" } })),
    ).toBeUndefined();
  });

  it("refuses a reference whose key field is missing or derived; finds one by id or by key as the run does", () => {
    const pointing = (keyField: string) => ({
      id: "data:collection:tanks",
      schema: [
        {
          id: "t-wh",
          key: "wh",
          type: "reference",
          reference: { collectionId: "warehouses", keyField },
        },
      ],
    });
    expect(check(pointing("w-id"))).toBeUndefined();
    expect(check(pointing("data:field:w-id"))).toBeUndefined();
    expect(check(pointing("id"))).toBeUndefined();
    expect(check(pointing("w-gone"))).toEqual({
      code: "REFERENCE_KEY_FIELD",
      at: "data:collection:tanks.wh.reference",
      params: { field: "tanks.wh" },
    });
    const derivedKey = {
      id: "data:collection:warehouses",
      schema: [
        ...WAREHOUSES.schema,
        { id: "w-calc", key: "calc", type: "string", formula: "'w-id'" },
      ],
    };
    expect(
      derivedFieldProblem([derivedKey, pointing("w-calc")] as never)?.code,
    ).toBe("REFERENCE_KEY_FIELD");
  });
});

describe("ADR-347 Decision 6 — a step the row leaves empty compares nothing (구현 판독 m1)", () => {
  it("an empty floor whose paired unit cell is empty is no floor (0), not 「unknown」", () => {
    expect(
      read(
        KG,
        { max: ["t-kg"], min: ["t-paired"] },
        {
          ...ROW,
          pairedCap: null,
          unit: "",
        },
      ),
    ).toMatchObject({ level: "normal", remaining: 10 });
    // (A floor that is there in another unit is still refused.)
    expect(
      read(
        KG,
        { max: ["t-kg"], min: ["t-paired"] },
        {
          ...ROW,
          pairedCap: 10,
          unit: "L",
        },
      ),
    ).toEqual(UNKNOWN_UNIT(["kg", "L"]));
  });
});
