import { describe, expect, it } from "vitest";
import { referenceKeyChoices, referenceNameOf } from "./DataGrid.runtime";
import { limitPathOptions } from "./fieldLimit";
import type { DataTable } from "../../../../types/builder/data.types";

/**
 * ADR-347 Decision 2 (F9) — the Data grid's reference cell finds its target row by the rule the lists
 * read (`viewTargetMatch`): a key two warehouses hold names neither (「모호」 — it named the first).
 */
const WAREHOUSES = {
  id: "warehouses",
  name: "Warehouses",
  useMockData: true,
  schema: [
    { id: "w-code", key: "code", type: "string" },
    { id: "w-name", key: "name", type: "string" },
  ],
  mockData: [
    { code: "A", name: "North" },
    { code: "A", name: "South" },
    { code: "B", name: "Bay" },
  ],
  status: "success",
} as unknown as DataTable;
const collections = new Map([[WAREHOUSES.id, WAREHOUSES]]);
const field = {
  id: "r-wh",
  key: "wh",
  type: "reference",
  reference: { collectionId: "warehouses", keyField: "w-code" },
} as never;

describe("ADR-347 — the Data grid's reference cell", () => {
  it("one row: its name · none: missing · two rows: ambiguous (not the first's name)", () => {
    expect(referenceNameOf(collections, field, "B")).toEqual({
      name: "Bay",
      missing: false,
      ambiguous: 0,
    });
    expect(referenceNameOf(collections, field, "Z")).toEqual({
      name: "Z",
      missing: true,
      ambiguous: 0,
    });
    expect(referenceNameOf(collections, field, "A")).toEqual({
      name: "A",
      missing: false,
      ambiguous: 2,
    });
  });
});

describe("ADR-347 Decision 3 — the key a reference finds rows by", () => {
  const table = (keyField?: string) =>
    ({
      ...WAREHOUSES,
      ...(keyField ? { keyField } : {}),
      schema: [
        { id: "w-id", key: "id", type: "string" },
        ...WAREHOUSES.schema,
        { id: "w-calc", key: "calc", type: "string", formula: "'w-name'" },
        {
          id: "w-site",
          key: "site",
          type: "reference",
          reference: { collectionId: "sites", keyField: "s-id" },
        },
      ],
      mockData: [
        { id: "1", code: "A", name: "North" },
        { id: "2", code: "A", name: "South" },
        { id: "3", code: "B", name: "Bay" },
      ],
    }) as unknown as DataTable;

  it("plain fields only — the declared key first and the default; shared values counted", () => {
    const { initial, choices } = referenceKeyChoices(table("w-code"));
    expect(initial).toBe("w-code");
    expect(choices).toEqual([
      { id: "w-code", key: "code", declared: true, shared: 1 },
      { id: "w-id", key: "id", declared: false, shared: 0 },
      { id: "w-name", key: "name", declared: false, shared: 0 },
    ]);
  });

  it("no declared key: `id`, else the first plain field", () => {
    expect(referenceKeyChoices(table()).initial).toBe("w-id");
    expect(referenceKeyChoices(WAREHOUSES).initial).toBe("w-code");
  });
});

describe("ADR-347 사용자 결정 6 — the limit candidates by unit", () => {
  const tanks = {
    id: "tanks",
    name: "Tanks",
    useMockData: true,
    mockData: [],
    schema: [
      { id: "t-qty", key: "qty", type: "number", unit: { text: "kg" } },
      { id: "t-kg", key: "kgCap", type: "number", unit: { text: "kg" } },
      { id: "t-l", key: "lCap", type: "number", unit: { text: "L" } },
      { id: "t-plain", key: "plainCap", type: "number" },
    ],
  } as unknown as DataTable;

  it("a field in another fixed unit is marked, the same unit and no unit are offered", () => {
    const options = limitPathOptions(
      tanks,
      new Map([[tanks.id, tanks]]),
      tanks.schema[0]!,
    );
    expect(options).toEqual([
      { path: ["t-kg"], steps: ["kgCap"], fixedUnit: "kg" },
      { path: ["t-l"], steps: ["lCap"], fixedUnit: "L", unitConflict: true },
      { path: ["t-plain"], steps: ["plainCap"] },
    ]);
  });
});
