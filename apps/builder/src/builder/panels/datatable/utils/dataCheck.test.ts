import { describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../../packages/shared/src/collections/formula/engine";
import type { DataTable } from "../../../../types/builder/data.types";
import { relationDiagnostics } from "../../../../../../../packages/shared/src/collections/relationConstraints";
import { collectionKeyState } from "../grid/DataGrid.runtime";
import { dataCheck, withWholeRows } from "./dataCheck";

const table = (value: object): DataTable =>
  ({
    name: "t",
    useMockData: true,
    mockData: [],
    schema: [],
    ...value,
  }) as unknown as DataTable;

const warehouses = table({
  id: "warehouses",
  name: "Warehouses",
  keyField: "w-id",
  schema: [{ id: "w-id", key: "id", type: "string" }],
  mockData: [{ id: "A" }, { id: "B" }, { id: "B" }, { id: "" }],
});
const orders = (rows: Record<string, unknown>[]) =>
  table({
    id: "orders",
    name: "Orders",
    keyField: "o-id",
    schema: [
      { id: "o-id", key: "id", type: "string" },
      {
        id: "o-wh",
        key: "wh",
        type: "reference",
        reference: {
          collectionId: "warehouses",
          keyField: "w-id",
          constraints: { required: true },
        },
      },
    ],
    mockData: rows,
  });

describe("dataCheck — one line per problem, filed under its table", () => {
  const result = dataCheck(
    [
      warehouses,
      orders([
        { id: "1", wh: "A" },
        { id: "2" },
        { id: "3", wh: "Z" },
        { id: "4", wh: "B" },
      ]),
    ],
    "UTC",
  );
  const line = (code: string, collectionId: string) =>
    result.items.find(
      (item) => item.code === code && item.collectionId === collectionId,
    );

  it("a required reference left empty points at the row's own cell", () => {
    expect(line("required", "orders")).toMatchObject({
      status: "violation",
      value: "",
      place: { collectionId: "orders", fieldId: "o-wh", rowIndex: 1 },
    });
  });

  it("a reference to nothing shows the value written and the row it is on", () => {
    expect(line("missing", "orders")).toMatchObject({
      status: "violation",
      value: "Z",
      place: { collectionId: "orders", fieldId: "o-wh", rowIndex: 2 },
    });
  });

  it("a key shared by rows · an empty key are lines of the table that declares it", () => {
    expect(line("keyShared", "warehouses")).toMatchObject({
      value: "B",
      count: 2,
      place: { collectionId: "warehouses", rowIndex: 1 },
    });
    expect(line("keyEmpty", "warehouses")).toMatchObject({
      count: 1,
      value: "",
    });
  });

  it("counts per table and the totals match the lines", () => {
    expect(result.counts.get("warehouses")).toEqual({
      violation: 2,
      unknown: 0,
    });
    expect(result.violation).toBe(
      result.items.filter((item) => item.status === "violation").length,
    );
  });

  it("a clean table is a pass, not a line", () => {
    const clean = dataCheck(
      [
        table({
          id: "x",
          keyField: "x-id",
          schema: [{ id: "x-id", key: "id", type: "string" }],
          mockData: [{ id: "1" }, { id: "2" }],
        }),
      ],
      "UTC",
    );
    expect(clean.items).toEqual([]);
    expect(clean.valid).toBe(1);
  });
});

describe("dataCheck — limits", () => {
  const tanks = table({
    id: "tanks",
    name: "Tanks",
    keyField: "t-id",
    schema: [
      { id: "t-id", key: "id", type: "string" },
      { id: "t-unit", key: "unit", type: "string" },
      { id: "t-cap", key: "cap", type: "number", unit: { text: "L" } },
      {
        id: "t-qty",
        key: "qty",
        type: "number",
        unit: { fieldId: "t-unit" },
        limit: { max: ["t-cap"] },
      },
    ],
    mockData: [
      { id: "1", unit: "L", cap: 100, qty: 10 },
      { id: "2", unit: "kg", cap: 100, qty: 10 },
    ],
  });

  it("a value in kg against a ceiling in L is a line on that row", () => {
    const result = dataCheck([tanks], "UTC");
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      code: "unit",
      status: "violation",
      value: "kg ≠ L",
      place: { collectionId: "tanks", fieldId: "t-qty", rowIndex: 1 },
    });
  });
});

describe("dataCheck — data not all read", () => {
  it("a target received in part cannot prove a reference is to nothing — unknown, never a pass", () => {
    const received = {
      ...warehouses,
      useMockData: false,
      runtimeData: [{ id: "A" }],
      mockData: [],
    } as unknown as DataTable;
    const result = dataCheck([received, orders([{ id: "1", wh: "Z" }])], "UTC");
    const missing = result.items.find((item) => item.code === "missing");
    expect(missing?.status).toBe("unknown");
    expect(result.items.some((item) => item.code === "complete")).toBe(true);
  });
});

describe("dataCheck — a table with no key field", () => {
  const keyless = table({
    id: "orders",
    name: "Orders",
    schema: [
      { id: "o-name", key: "order", type: "string" },
      {
        id: "o-wh",
        key: "wh",
        type: "reference",
        reference: {
          collectionId: "warehouses",
          keyField: "w-id",
          constraints: { required: true },
        },
      },
    ],
    mockData: [
      { order: "O1", wh: "A" },
      { order: "O2" },
      { order: "O3", wh: "Z" },
    ],
  });
  const result = dataCheck([warehouses, keyless], "UTC");

  it("a row nothing names is addressed by its place, and its value is read from there", () => {
    const required = result.items.find((item) => item.code === "required");
    expect(required?.place).toMatchObject({
      collectionId: "orders",
      fieldId: "o-wh",
      rowIndex: 1,
    });
    expect(required?.place.rowKey).toBeUndefined();
    const missing = result.items.find((item) => item.code === "missing");
    expect(missing).toMatchObject({
      value: "Z",
      place: { rowIndex: 2 },
    });
  });
});

describe("dataCheck — nothing wrong", () => {
  it("no lines and every checked rule counted as a pass", () => {
    const clean = dataCheck(
      [
        table({
          id: "x",
          keyField: "x-id",
          schema: [{ id: "x-id", key: "id", type: "string" }],
          mockData: [{ id: "1" }],
        }),
      ],
      "UTC",
    );
    expect(clean.violation + clean.unknown).toBe(0);
    expect(clean.valid).toBe(1);
  });
});

describe("ADR-350 review regressions", () => {
  it("never makes a partial API key pass or checks inactive sample rows while loading", () => {
    const schema = [{ id: "id", key: "id", type: "string" }];
    const runtime = table({
      id: "api",
      schema,
      keyField: "id",
      useMockData: false,
      runtimeData: [{ id: "real" }],
    });
    const loading = table({
      id: "api",
      schema,
      keyField: "id",
      useMockData: false,
      status: "loading",
      mockData: [{ id: "duplicate" }, { id: "duplicate" }],
    });
    for (const source of [runtime, loading]) {
      const result = dataCheck([source], "UTC");
      expect(result).toMatchObject({ valid: 0, unknown: 1, violation: 0 });
      expect(result.items[0]?.code).toBe("keyIncomplete");
    }
  });

  it("keeps the precise sample row when its key is shared, and never points to an API row in the sample grid", () => {
    const source = orders([
      { id: "same", wh: "A" },
      { id: "same", wh: "Z" },
    ]);
    const sample = dataCheck([warehouses, source], "UTC").items.find(
      (item) => item.code === "missing",
    );
    expect(sample).toMatchObject({
      value: "Z",
      place: { collectionId: "orders", fieldId: "o-wh", rowIndex: 1 },
    });
    expect(sample?.place.rowKey).toBeUndefined();
    expect(sample?.place.row).toBe(source.mockData[1]);
    const api = dataCheck(
      [
        warehouses,
        { ...source, useMockData: false, runtimeData: source.mockData },
      ],
      "UTC",
    ).items.find((item) => item.code === "missing");
    expect(api).toMatchObject({
      value: "Z",
      place: { collectionId: "orders", fieldId: "o-wh" },
    });
    expect(api?.place.rowIndex).toBeUndefined();
    expect(api?.place.rowKey).toBeUndefined();
  });

  it("locates target rows in the reference key field even when their declared key differs", () => {
    const target = table({
      id: "warehouses",
      keyField: "w-id",
      schema: [
        { id: "w-id", key: "id", type: "string" },
        { id: "w-code", key: "code", type: "string" },
      ],
      mockData: [
        { id: "unused", code: "unused" },
        { id: "1", code: "W" },
      ],
    });
    const source = orders([
      { id: "1", wh: "W" },
      { id: "2", wh: "W" },
    ]);
    source.schema[1]!.reference = {
      collectionId: "warehouses",
      keyField: "w-code",
      constraints: { max: 1 },
    };
    const line = dataCheck([target, source], "UTC").items.find(
      (item) => item.code === "maximum",
    );
    expect(line).toMatchObject({
      value: "W",
      place: { collectionId: "warehouses", fieldId: "w-code", rowIndex: 1 },
    });
  });

  const quantities = (rows: Record<string, unknown>[], computed = false) =>
    table({
      id: "tanks",
      schema: [
        { id: "u", key: "unit", type: "string" },
        { id: "cap", key: "cap", type: "number", unit: { text: "L" } },
        { id: "amount", key: "amount", type: "number" },
        {
          id: "v",
          key: "qty",
          type: "number",
          unit: { fieldId: "u" },
          limit: { max: ["cap"] },
          ...(computed ? { formula: "'amount' * 2" } : {}),
        },
      ],
      mockData: rows,
    });

  it("reports a capped limit as unverified even when every observed row passes", () => {
    const rows = Array.from({ length: 5001 }, (_, i) => ({
      unit: i === 5000 ? "kg" : "L",
      cap: 100,
      qty: 1,
    }));
    const result = dataCheck([quantities(rows)], "UTC");
    expect(result).toMatchObject({ valid: 0, unknown: 1, violation: 0 });
    expect(result.items[0]?.code).toBe("limitIncomplete");
  });

  it("uses the computed value to compare the amount and its limit units", async () => {
    await loadFormulaEngine();
    const result = dataCheck(
      [quantities([{ unit: "kg", cap: 100, amount: 10 }], true)],
      "UTC",
    );
    expect(result).toMatchObject({ valid: 0, unknown: 0, violation: 1 });
    expect(result.items[0]).toMatchObject({ value: "kg ≠ L", code: "unit" });
  });

  it("keeps a missing ceiling in a partial reference target unverified", () => {
    const target = table({
      id: "ceilings",
      keyField: "id",
      schema: [
        { id: "id", key: "id", type: "string" },
        { id: "cap", key: "cap", type: "number" },
      ],
      useMockData: false,
      runtimeData: [{ id: "other", cap: 10 }],
    });
    const source = table({
      id: "quantities",
      schema: [
        {
          id: "target",
          key: "target",
          type: "reference",
          reference: { collectionId: "ceilings", keyField: "id" },
        },
        {
          id: "qty",
          key: "qty",
          type: "number",
          limit: { max: ["target", "cap"] },
        },
      ],
      mockData: [{ target: "not-received", qty: 1 }],
    });
    const result = dataCheck([target, source], "UTC");
    expect(result.items).toContainEqual(
      expect.objectContaining({
        code: "limitIncomplete",
        status: "unknown",
        collectionId: "quantities",
      }),
    );
  });

  it("reads an observed reference snapshot before the visible API page", () => {
    const target = {
      ...table({
        id: "ceilings",
        schema: [
          { id: "id", key: "id", type: "string" },
          { id: "cap", key: "cap", type: "number", unit: { text: "L" } },
        ],
        useMockData: false,
        runtimeData: [{ id: "other", cap: 100 }],
      }),
      referenceRows: { rows: [{ id: "shared-view", cap: 10 }], partial: true },
    };
    const source = table({
      id: "quantities",
      schema: [
        {
          id: "target",
          key: "target",
          type: "reference",
          reference: { collectionId: "ceilings", keyField: "id" },
        },
        {
          id: "qty",
          key: "qty",
          type: "number",
          unit: { text: "kg" },
          limit: { max: ["target", "cap"] },
        },
      ],
      mockData: [{ target: "shared-view", qty: 1 }],
    });
    const result = dataCheck([target, source], "UTC");
    expect(result.items).toContainEqual(
      expect.objectContaining({
        status: "violation",
        code: "unit",
        value: "kg ≠ L",
      }),
    );
  });

  it("keeps observed checks in step with the grid key summary and relation editor", () => {
    const source = orders([
      { id: "same", wh: "A" },
      { id: "same", wh: "Z" },
      { id: "", wh: "B" },
    ]);
    for (const active of [
      source,
      { ...source, useMockData: false, runtimeData: source.mockData },
    ]) {
      const result = dataCheck([warehouses, active], "UTC");
      const rules = relationDiagnostics(active, [warehouses, active], "UTC");
      const observed = result.items.filter(
        (item) => item.collectionId === active.id,
      );
      const keys = collectionKeyState(active);
      expect(observed.find((item) => item.code === "keyEmpty")?.count).toBe(
        keys?.empty,
      );
      expect(observed.filter((item) => item.code === "keyShared")).toHaveLength(
        keys?.shared ?? 0,
      );
      expect(
        observed
          .filter((item) => item.fieldId === "o-wh")
          .map(({ status, code }) => ({ status, code })),
      ).toEqual(
        rules
          .filter(({ status }) => status !== "valid")
          .map(({ status, code }) => ({ status, code })),
      );
    }
  });

  it("keeps exact totals even when only the first lines of a status are retained", () => {
    const source = orders(
      Array.from({ length: 9 }, (_, i) => ({ id: String(i), wh: "absent" })),
    );
    const result = dataCheck([warehouses, source], "UTC", 2);
    expect(result.violation).toBe(11);
    expect(result.items).toHaveLength(2);
    expect(result.counts.get("orders")?.violation).toBe(9);
  });
});

describe("ADR-350 Decision 7 — API rows known whole", () => {
  it("judges them as a sample table's: unknown becomes OK or a violation", () => {
    const schema = [{ id: "id", key: "id", type: "string" }];
    const api = (rows: object[]) =>
      table({
        id: "api",
        schema,
        keyField: "id",
        useMockData: false,
        runtimeData: rows,
      });
    const whole = new Set(["api"]);
    const unique = api([{ id: "x" }, { id: "y" }]);
    expect(dataCheck([unique], "UTC")).toMatchObject({ valid: 0, unknown: 1 });
    expect(dataCheck(withWholeRows([unique], whole), "UTC")).toMatchObject({
      valid: 1,
      unknown: 0,
      violation: 0,
    });
    const shared = api([{ id: "x" }, { id: "x" }]);
    expect(dataCheck([shared], "UTC")).toMatchObject({
      violation: 1,
      unknown: 1,
    });
    expect(dataCheck(withWholeRows([shared], whole), "UTC")).toMatchObject({
      violation: 1,
      unknown: 0,
    });
    // (a sample table and one with no API rows are left as they are)
    const sample = table({ id: "s", schema, useMockData: true, mockData: [] });
    expect(withWholeRows([sample], new Set(["s"]))[0]).toBe(sample);
  });
});
