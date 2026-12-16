import { describe, expect, it } from "vitest";
import { catalogBoundRows, catalogMissingTargets } from "../dataBinding";
import { limitReaderOf } from "../../../collections/limitCells";
import { fieldTemplateRowKey } from "../../../collections/fieldTemplate";
import { registerFieldIds } from "@composition/rendering";
import {
  viewRunReferences,
  viewRunSchema,
} from "../../../collections/view/evaluate";

/**
 * ADR-347 — two warehouses share the code `A` (W1 North · W2 South, capacity 100 L each); three
 * receipts point at code `A` (1 + 2 + 2 kg). Written by hand from the small tables below.
 *
 * Phase 0 (G0) recorded the answers before the change: the forward side took the first row (North
 * on every receipt), the reverse side counted the receipts for both warehouses (5 and 5 — ten in all
 * from five), and the ceiling read through the reference was North's (remaining 99 · 98 · 98).
 * Phase 1 turned the forward side (사용자 결정 1): no receipt is North's or South's. Phase 2 turned
 * the reverse side (사용자 결정 2): no warehouse gathers them — the two directions give one answer.
 */
const WAREHOUSES = {
  id: "warehouses",
  name: "Warehouses",
  useMockData: true,
  schema: [
    { id: "w-id", key: "id", type: "string" },
    { id: "w-code", key: "code", type: "string" },
    { id: "w-name", key: "name", type: "string" },
    { id: "w-cap", key: "cap", type: "number", unit: { text: "L" } },
    {
      id: "w-sum",
      key: "received",
      type: "number",
      rollup: {
        from: { collectionId: "receipts", field: "r-wh" },
        fn: "sum",
        field: "r-qty",
      },
    },
  ],
  mockData: [
    { id: "W1", code: "A", name: "North", cap: 100 },
    { id: "W2", code: "A", name: "South", cap: 100 },
  ],
};
const RECEIPTS = {
  id: "receipts",
  name: "Receipts",
  useMockData: true,
  schema: [
    { id: "r-id", key: "id", type: "string" },
    {
      id: "r-wh",
      key: "wh",
      type: "reference",
      reference: { collectionId: "warehouses", keyField: "w-code" },
    },
    {
      id: "r-qty",
      key: "qty",
      type: "number",
      unit: { text: "kg" },
      limit: { max: ["r-wh", "w-cap"] },
    },
    {
      id: "r-left",
      key: "left",
      type: "number",
      limitPart: { of: "r-qty", part: "remaining" },
    },
    {
      id: "r-level",
      key: "level",
      type: "string",
      limitPart: { of: "r-qty", part: "level" },
    },
  ],
  mockData: [
    { id: "R1", wh: "A", qty: 1 },
    { id: "R2", wh: "A", qty: 2 },
    { id: "R3", wh: "A", qty: 2 },
  ],
};
const SOURCES = [WAREHOUSES, RECEIPTS];
const read = (collectionId: string) =>
  catalogBoundRows(
    { collectionId: `data:collection:${collectionId}`, fieldMap: {} } as never,
    SOURCES as never,
    "items",
    100,
    0,
  )!.map((row) => row.values);

describe("ADR-347 — two warehouses with code A", () => {
  it("the receipts' reference cells are empty — the code is no one warehouse's (사용자 결정 1; was North ×3)", () => {
    expect(read("receipts").map((row) => row["wh.name"])).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("no warehouse gathers the receipts of code A — empty cells (사용자 결정 2; was 5 and 5)", () => {
    expect(read("warehouses").map((row) => row.received)).toEqual([null, null]);
  });

  it("a view showing North alone still reads its code as two rows' — the received rows judge, not the shown", () => {
    const north = catalogBoundRows(
      {
        collectionId: "data:collection:warehouses",
        fieldMap: {},
        query: {
          values: {},
          queries: [
            {
              where: {
                id: "w",
                op: "and",
                items: [
                  {
                    id: "c",
                    fields: [["data:field:w-name"]],
                    op: "equals",
                    value: "North",
                  },
                ],
              },
            },
          ],
        },
      } as never,
      SOURCES as never,
      "items",
      100,
      0,
    )!.map((row) => row.values);
    expect(north.map((row) => [row.name, row.received])).toEqual([
      ["North", null],
    ]);
  });

  it("a value an API put on a warehouse row stands (the server counted by its own keys)", () => {
    const served = {
      ...WAREHOUSES,
      useMockData: false,
      status: "success",
      runtimeData: [
        { id: "W1", code: "A", name: "North", cap: 100, received: 3 },
        { id: "W2", code: "A", name: "South", cap: 100 },
      ],
    };
    const rows = catalogBoundRows(
      { collectionId: "data:collection:warehouses", fieldMap: {} } as never,
      [served, RECEIPTS] as never,
      "items",
      100,
      0,
    )!.map((row) => row.values.received);
    expect(rows).toEqual([3, null]);
  });

  it("a ceiling read through the shared code is 「unknown」 — no warehouse is the limit's (was 99 · 98 · 98)", () => {
    const rows = read("receipts");
    expect(rows.map((row) => row.level)).toEqual([
      "unknown",
      "unknown",
      "unknown",
    ]);
    expect(rows.map((row) => row.left)).toEqual([null, null, null]);
  });
});

describe("ADR-347 Decision 2 — a limit step through an ambiguous key", () => {
  it("is 「unknown」 for the reason 「ambiguous」 — not a gone row's 「unreadable」", () => {
    const schema = viewRunSchema(RECEIPTS.schema as never);
    const targets = viewRunReferences(SOURCES as never);
    const reader = limitReaderOf(schema, targets);
    const value = schema.find((field) => field.id === "r-qty")!;
    expect(reader({ wh: "A", qty: 1 }, value)?.outcome).toEqual({
      level: "unknown",
      remaining: null,
      ratio: null,
      reason: "ambiguous",
    });
    expect(reader({ wh: "Z", qty: 1 }, value)?.outcome.reason).toBe(
      "unreadable",
    );
  });
});

describe("ADR-347 Decision 2 — 「참조하는 행 수」 is judged when its key is the row's own", () => {
  const counted = (key: string, keyFromRow?: string) =>
    catalogBoundRows(
      {
        collectionId: "data:collection:receipts",
        fieldMap: { value: "data:field:r-wh" },
        key,
        ...(keyFromRow !== undefined ? { keyFromRow } : {}),
        query: {
          values: {},
          names: [],
          queries: [
            {
              where: { id: "w", op: "and", items: [] },
              groupBy: [["data:field:r-wh"]],
              aggregates: [{ fn: "count", as: "count" }],
            },
          ],
        },
      } as never,
      SOURCES as never,
      "items",
      100,
      0,
    )!.map((row) => row.values.count);

  it("a key read from the row's code field that two warehouses hold counts nothing", () => {
    expect(counted("A", "code")).toEqual([undefined]);
  });

  it("a key written as it is · read from another field reads its group as before (a generic key link)", () => {
    expect(counted("A")).toEqual([3]);
    expect(counted("A", "name")).toEqual([3]);
  });

  it("the row field a key template reads — the name form and the stored id form; anything else is none", () => {
    registerFieldIds([{ id: "w-code", key: "code" }]);
    expect(fieldTemplateRowKey("{code}")).toBe("code");
    expect(fieldTemplateRowKey("{#w-code}")).toBe("code");
    expect(fieldTemplateRowKey("A")).toBeUndefined();
    expect(fieldTemplateRowKey("x-{code}")).toBeUndefined();
    expect(fieldTemplateRowKey("{code}{name}")).toBeUndefined();
    expect(fieldTemplateRowKey("{{ code }}")).toBeUndefined();
  });
});

describe("ADR-347 Decision 2 — both directions read one index (구현 판독 h1)", () => {
  it("an API parent whose own list is one page reads the key against the whole reference read, as the forward side does", () => {
    const paged = {
      ...WAREHOUSES,
      useMockData: false,
      status: "success",
      // (The list's own page holds W1 alone; the session's reference read holds every page.)
      runtimeData: [{ id: "W1", code: "A", name: "North", cap: 100 }],
      referenceRows: {
        rows: [
          { id: "W1", code: "A", name: "North", cap: 100 },
          { id: "W2", code: "A", name: "South", cap: 100 },
        ],
      },
    };
    const of = (collectionId: string) =>
      catalogBoundRows(
        {
          collectionId: `data:collection:${collectionId}`,
          fieldMap: {},
        } as never,
        [paged, RECEIPTS] as never,
        "items",
        100,
        0,
      )!.map((row) => row.values);
    expect(of("receipts").map((row) => row["wh.name"])).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    // (Was 5 — every receipt counted for W1, while no receipt named it.)
    expect(of("warehouses").map((row) => row.received)).toEqual([null]);
  });
});

describe("ADR-347 Decision 4 — the panel's count of rollup cells a shared key empties", () => {
  const counting = (codes: readonly string[]) => {
    const warehouses = {
      ...WAREHOUSES,
      schema: [
        ...WAREHOUSES.schema.filter((field) => field.id !== "w-sum"),
        {
          id: "w-count",
          key: "receipts",
          type: "number",
          rollup: {
            from: { collectionId: "receipts", field: "r-wh" },
            fn: "count",
          },
        },
      ],
      mockData: codes.map((code, at) => ({
        id: `W${at + 1}`,
        code,
        name: `W${at + 1}`,
        cap: 100,
      })),
    };
    return catalogMissingTargets(
      warehouses as never,
      [warehouses, RECEIPTS] as never,
    ).ambiguousRollups;
  };

  it("a count-only rollup over code A held twice: both cells counted", () => {
    expect(counting(["A", "A"])).toBe(2);
  });

  it("each code once: none", () => {
    expect(counting(["A", "B"])).toBe(0);
  });
});
