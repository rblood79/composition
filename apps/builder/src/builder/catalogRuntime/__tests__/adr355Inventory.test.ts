import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import {
  inventoryFacts,
  stockLevel,
} from "../../panels/datatable/presets/world/__tests__/support/inventoryFacts";
import { operationFacts } from "../../panels/datatable/presets/world/__tests__/support/operationFacts";
import {
  buildSampleChange,
  SampleAppendError,
} from "../../panels/datatable/presets/world/build";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { INVENTORY } from "../../panels/datatable/presets/world/inventory";
import { OPERATIONS } from "../../panels/datatable/presets/world/operations";
import type { SampleRows } from "../../panels/datatable/presets/world/types";
import {
  applyOps,
  buildWorld,
  joinWorld,
  storedRows,
  worldInput,
  worlds,
  type Create,
} from "./support/sampleWorldBuild";
import {
  checked,
  collectionsOf,
  openWorkspace,
  readRows,
  tables,
} from "./support/sampleWorldHarness";

/** ADR-355 G3 — inventory and logistics in a real document (breakdown §4.2 · §14). */
const REF = "2026-12-31";
const SEEDS = [1, 2, 3, 20261231, 987654321];
beforeAll(async () => {
  await loadFormulaEngine();
});
type Row = Record<string, unknown>;
type Made = ReturnType<typeof buildWorld>;

describe.each(SAMPLE_READY_INDUSTRIES)(
  "ADR-355 G3 — %s in a document",
  (industry) => {
    it.each(
      (["small", "medium", "large"] as const).flatMap((size) =>
        (["ko", "en"] as const).map((locale) => [size, locale] as const),
      ),
    )(
      "%s · %s: the check passes with every seed",
      async (size, locale) => {
        for (const seed of SEEDS) {
          await openWorkspace("adr355-stock");
          const made = buildWorld({ industry, size, locale, seed }, [
            INVENTORY,
          ]);
          await applyOps(made.ops);
          const result = checked();
          expect(result.items.slice(0, 5)).toEqual([]);
          expect(result).toMatchObject({ violation: 0, unknown: 0 });
          const references = (made.ops as Create[]).flatMap((op) =>
            op.schema.filter((field) => field.reference),
          );
          expect(
            references.every((field) => field.reference!.constraints),
          ).toBe(true);
          expect(result.valid).toBeGreaterThanOrEqual(references.length);
        }
      },
      120_000,
    );

    it("the two models give the same rows in either order, one by one or at once", async () => {
      for (const size of ["small", "large"] as const) {
        await openWorkspace("adr355-both-at-once");
        const both = buildWorld({ industry, size }, [OPERATIONS, INVENTORY]);
        await applyOps(both.ops);
        const expected = storedRows(both);
        for (const order of [
          [OPERATIONS, INVENTORY],
          [INVENTORY, OPERATIONS],
        ]) {
          const workspace = await openWorkspace("adr355-order");
          const base = buildWorld({ industry, size }, []);
          await applyOps(base.ops);
          const before = JSON.stringify(
            tables().map((table) => table.mockData),
          );
          const rows: SampleRows = {};
          for (const model of order) {
            const joined = joinWorld([model]);
            await applyOps(joined.ops);
            Object.assign(rows, storedRows(joined));
          }
          expect(rows).toEqual(expected);
          expect(
            JSON.stringify(
              Object.values(base.tables).map(
                ({ collectionId }) =>
                  tables().find((t) => t.id === collectionId)!.mockData,
              ),
            ),
          ).toBe(before);
          expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
          expect(worlds()).toHaveLength(1);
          expect(Object.keys(worlds()[0]!.tables)).toHaveLength(31);
          workspace.undo();
          await workspace.runtime.settled();
          expect(collectionsOf(workspace)).toHaveLength(
            14 + Object.keys(order[0]!.tables).length,
          );
        }
        // (And they meet: a person of both, a place's site of both.)
        const used = (table: string, field: string) =>
          new Set(expected[table]!.map((row) => String(row[field])));
        const siteOf = (codes: Set<string>) =>
          new Set([...codes].map((code) => code.slice(0, 3)));
        expect(
          [...siteOf(used("stock", "location"))].some((site) =>
            siteOf(used("placements", "spot")).has(site),
          ),
        ).toBe(true);
        expect(operationFacts(expected, REF)).toEqual([]);
        expect(inventoryFacts(expected, REF)).toEqual([]);
      }
    }, 120_000);

    it("「구조만」 joins with no rows", async () => {
      await openWorkspace("adr355-stock-structure");
      await applyOps(buildWorld({ industry, size: "structure" }, []).ops);
      await applyOps(joinWorld([INVENTORY]).ops);
      expect(tables()).toHaveLength(23);
      expect(tables().every((table) => !table.mockData.length)).toBe(true);
      expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    });
  },
);

it("the derived cells read as the rows say", async () => {
  await openWorkspace("adr355-stock-derived");
  const made = buildWorld({ industry: "manufacturing", size: "medium" }, [
    INVENTORY,
  ]);
  await applyOps(made.ops);
  const read = (name: string) =>
    readRows(made.tables[name]!.collectionId) as Row[];
  const [items, docs, lines, stock, rounds, countLines] = [
    "items",
    "stockDocs",
    "stockLines",
    "stock",
    "countRounds",
    "countLines",
  ].map(read) as [Row[], Row[], Row[], Row[], Row[], Row[]];
  const sum = (rows: Row[], key: string) =>
    rows.reduce((total, row) => total + ((row[key] as number) ?? 0), 0);
  const itemOf = new Map(items.map((item) => [item.code, item]));
  for (const row of stock) {
    expect(row.level).toBe(stockLevel(row, itemOf.get(row.item)!));
    expect(row.left).toBe(row.quantity);
  }
  expect(new Set(stock.map((row) => row.level))).toEqual(
    new Set(["normal", "warn", "action"]),
  );
  for (const line of lines)
    expect(line.amount).toBe(
      (line.quantity as number) * (line.price as number),
    );
  for (const doc of docs) {
    const own = lines.filter((line) => line.doc === doc.id);
    expect([doc.lineCount, doc.total]).toEqual([
      own.length,
      sum(own, "amount"),
    ]);
  }
  for (const item of items) {
    expect(item.stockTotal ?? 0).toBe(
      sum(
        stock.filter((row) => row.item === item.code),
        "quantity",
      ),
    );
    expect(item.stockLineCount).toBe(
      lines.filter((line) => line.item === item.code).length,
    );
  }
  for (const partner of read("partners"))
    expect(partner.stockDocCount).toBe(
      docs.filter((doc) => doc.partner === partner.code).length,
    );
  for (const place of read("locations"))
    expect(place.stockItemCount).toBe(
      stock.filter((row) => row.location === place.code).length,
    );
  // (Not counted yet is no gap at all — not a gap of the whole stock.)
  for (const line of countLines)
    if (line.counted === undefined || line.counted === null)
      expect([line.gap ?? null, line.gapAmount ?? null]).toEqual([null, null]);
    else
      expect(line.gap).toBe((line.counted as number) - (line.booked as number));
  for (const round of rounds) {
    const own = countLines.filter((line) => line.round === round.id);
    expect(round.lineCount).toBe(own.length);
    expect(round.gapLines).toBe(own.filter((line) => line.gap).length);
    expect(round.gapAmount ?? 0).toBe(sum(own, "gapAmount"));
  }
  for (const month of read("monthlyLogistics"))
    expect(month.net).toBe(
      (month.closing as number) - (month.opening as number),
    );
});

it("a stock of 0 ~ 100 with the steps 20 and 10 reads every grade", async () => {
  await openWorkspace("adr355-stock-levels");
  const made = buildWorld({ size: "structure" }, [INVENTORY]);
  const op = (name: string) =>
    (made.ops as Create[]).find(
      (item) => item.id === made.tables[name]!.collectionId,
    )!;
  op("items").rows = [
    { code: "I", unit: "EA", price: 100, safetyStock: 20, reorderPoint: 10 },
  ];
  op("stock").rows = Array.from({ length: 101 }, (_, quantity) => ({
    id: `S-${quantity}`,
    item: "I",
    quantity,
    unit: "EA",
    capacity: 100,
  }));
  await applyOps(made.ops);
  const levels = (readRows(made.tables.stock!.collectionId) as Row[]).map(
    (row) => row.level,
  );
  expect(levels).toEqual(
    Array.from({ length: 101 }, (_, n) =>
      n === 0 ? "over" : n <= 10 ? "action" : n <= 20 ? "warn" : "normal",
    ),
  );
});

it("one broken value is one violation where it is", async () => {
  for (const [table, field, code] of [
    ["stockLines", "item", "missing"],
    ["stock", "location", "missing"],
    ["lots", "supplier", "missing"],
    ["shipments", "doc", "maximum"],
    ["countLines", "item", "missing"],
    ["stockAdjustments", "line", "maximum"],
  ] as const) {
    await openWorkspace("adr355-stock-broken");
    const made = buildWorld({}, [INVENTORY]);
    const { rows } = (made.ops as Create[]).find(
      (item) => item.id === made.tables[table]!.collectionId,
    )!;
    rows![3]![field] = code === "maximum" ? rows![4]![field] : "nobody";
    await applyOps(made.ops);
    const result = checked();
    expect([table, result.violation]).toEqual([table, 1]);
    expect(result.items[0]).toMatchObject({
      code,
      fieldId: made.tables[table]!.fieldIds[field],
    });
  }
});

describe("ADR-355 G3 — a document someone edited", () => {
  const edited = async (edit: (made: Made, rows: Row[]) => DataOp[]) => {
    const workspace = await openWorkspace("adr355-stock-edited");
    const made = buildWorld({ size: "medium" }, []);
    await applyOps(made.ops);
    const rows = tables().find(
      (item) => item.id === made.tables.items!.collectionId,
    )!.mockData as Row[];
    await applyOps(edit(made, rows));
    return { workspace, made };
  };
  /** An item the stock is of. */
  const stocked = (rows: Row[]) =>
    rows.findIndex(
      (row) =>
        row.code ===
        (() => {
          const made = buildSampleChange(
            worldInput({ size: "medium" }),
            [INVENTORY],
            { newId: () => crypto.randomUUID() },
          );
          return (made.ops as Create[]).find(
            (op) => op.id === made.tables.stock!.collectionId,
          )!.rows![0]!.item;
        })(),
    );
  const setItem = (field: string, value: (row: Row) => unknown) =>
    ((made, rows) => {
      const rowIndex = stocked(rows);
      return [
        {
          op: "set_cell",
          collectionId: made.tables.items!.collectionId,
          rowIndex,
          fieldId: made.tables.items!.fieldIds[field]!,
          value: value(rows[rowIndex]!),
        } as DataOp,
      ];
    }) as Parameters<typeof edited>[0];
  const copyItem =
    (code?: string): Parameters<typeof edited>[0] =>
    (made, rows) => [
      {
        op: "insert_rows",
        collectionId: made.tables.items!.collectionId,
        rows: [{ ...rows[stocked(rows)]!, ...(code ? { code } : {}) }],
      } as DataOp,
    ];
  const otherUnit = (row: Row) => (row.unit === "EA" ? "kg" : "EA");
  const refusal = () => {
    try {
      joinWorld([INVENTORY]);
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };
  /** Joined as if the items were still what they had been: the comparison sees nothing. */
  const joinUnseen = async (edit: Parameters<typeof edited>[0]) => {
    let before: Row[] = [];
    const { made } = await edited((made, rows) => {
      before = rows.map((row) => ({ ...row }));
      return edit(made, rows);
    });
    const joined = buildSampleChange(
      worldInput({ size: "medium" }),
      [INVENTORY],
      {
        newId: () => crypto.randomUUID(),
        existing: {
          found: worlds()[0]!,
          tables: tables().map((table) =>
            table.id === made.tables.items!.collectionId
              ? { ...table, mockData: before }
              : table,
          ),
        },
      },
    );
    await applyOps(joined.ops);
    return new Set(
      (readRows(joined.tables.stock!.collectionId) as Row[]).map(
        (row) => row.level,
      ),
    );
  };

  it.each([
    ["unit", otherUnit],
    ["price", (row: Row) => (row.price as number) + 1],
    ["safetyStock", (row: Row) => (row.safetyStock as number) + 1],
    ["reorderPoint", (row: Row) => (row.reorderPoint as number) + 1],
  ] as const)(
    "an item's %s changed → refused, nothing made",
    async (field, value) => {
      const { workspace, made } = await edited(setItem(field, value));
      const revision = workspace.runtime.graph.revision;
      expect(refusal()).toEqual([
        expect.objectContaining({
          kind: "value",
          table: made.tables.items!.name,
          rows: 1,
        }),
      ]);
      expect(workspace.runtime.graph.revision).toBe(revision);
      expect(tables()).toHaveLength(14);
    },
  );

  it("an item copied under the same key → refused; under a new key → joined, and the facts hold", async () => {
    await edited(copyItem());
    expect(refusal()).toEqual([
      expect.objectContaining({ kind: "key", rows: 2 }),
    ]);
    await edited(copyItem("MINE-1"));
    const joined = joinWorld([INVENTORY]);
    await applyOps(joined.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(inventoryFacts(storedRows(joined), REF)).toEqual([]);
  });

  it("what the model does not rest on may differ: an item's name, a partner's address", async () => {
    await edited((made, rows) => [
      ...setItem("name", () => "우리 품목")(made, rows),
      {
        op: "set_cell",
        collectionId: made.tables.partners!.collectionId,
        rowIndex: 0,
        fieldId: made.tables.partners!.fieldIds.address!,
        value: "서울",
      } as DataOp,
    ]);
    const joined = joinWorld([INVENTORY]);
    await applyOps(joined.ops);
    expect(inventoryFacts(storedRows(joined), REF)).toEqual([]);
  });

  it("controls: without the comparison another unit passes the relations' check and leaves a grade unknown; a copied key is ambiguous", async () => {
    expect((await joinUnseen(setItem("unit", otherUnit))).has("unknown")).toBe(
      true,
    );
    // (Every reference is there: only the unit's own check says something.)
    expect(new Set(checked().items.map((item) => item.code))).toEqual(
      new Set(["unit"]),
    );
    expect((await joinUnseen(copyItem())).has("unknown")).toBe(true);
    expect(checked().items.some((item) => item.code === "ambiguous")).toBe(
      true,
    );
  });
});
