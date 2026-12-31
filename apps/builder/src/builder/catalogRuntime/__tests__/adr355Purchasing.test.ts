import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { purchasingFacts } from "../../panels/datatable/presets/world/__tests__/support/purchasingFacts";
import { SampleAppendError } from "../../panels/datatable/presets/world/build";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { INVENTORY } from "../../panels/datatable/presets/world/inventory";
import { PURCHASING } from "../../panels/datatable/presets/world/purchasing";
import {
  applyOps,
  buildWorld,
  joinWorld,
  storedRows,
  type Create,
} from "./support/sampleWorldBuild";
import {
  checked,
  openWorkspace,
  readRows,
  tables,
} from "./support/sampleWorldHarness";

/** ADR-355 G4 — purchasing in a real document (breakdown §4.4). */
const REF = "2026-12-31";
const SEEDS = [1, 2, 3, 20261231, 987654321];
beforeAll(async () => {
  await loadFormulaEngine();
});
type Row = Record<string, unknown>;
type Made = ReturnType<typeof buildWorld>;

describe.each(SAMPLE_READY_INDUSTRIES)(
  "ADR-355 G4 — %s in a document",
  (industry) => {
    it.each(
      (["small", "medium", "large"] as const).flatMap((size) =>
        (["ko", "en"] as const).map((locale) => [size, locale] as const),
      ),
    )(
      "%s · %s: the check passes with every seed",
      async (size, locale) => {
        for (const seed of SEEDS) {
          await openWorkspace("adr355-buying");
          const made = buildWorld({ industry, size, locale, seed }, [
            PURCHASING,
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

    it("「구조만」 joins with no rows", async () => {
      await openWorkspace("adr355-buying-structure");
      await applyOps(buildWorld({ industry, size: "structure" }, []).ops);
      await applyOps(joinWorld([PURCHASING]).ops);
      expect(tables()).toHaveLength(19);
      expect(tables().every((table) => !table.mockData.length)).toBe(true);
      expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    });
  },
);

it("the derived cells read as the rows say", async () => {
  await openWorkspace("adr355-buying-derived");
  const made = buildWorld({ size: "medium" }, [PURCHASING]);
  await applyOps(made.ops);
  const read = (name: string) =>
    readRows(made.tables[name]!.collectionId) as Row[];
  const [orders, lines, checks] = [
    "purchaseOrders",
    "purchaseLines",
    "receiptChecks",
  ].map(read) as [Row[], Row[], Row[]];
  // (Of no rows, a quantity with its unit in the row is blank, an amount 0.)
  const sum = (rows: Row[], of: (row: Row) => number) =>
    rows.length ? rows.reduce((total, row) => total + of(row), 0) : null;
  const amount = (row: Row) => (row.quantity as number) * (row.price as number);
  for (const line of lines) {
    expect(line.amount).toBe(amount(line));
    expect(line.accepted).toBe(
      sum(
        checks.filter((row) => row.line === line.id),
        (row) => row.accepted as number,
      ),
    );
  }
  for (const order of orders) {
    const own = lines.filter((row) => row.order === order.id);
    expect([order.lineCount, order.total]).toEqual([
      own.length,
      sum(own, amount),
    ]);
  }
  for (const partner of read("partners"))
    expect([partner.orderCount, partner.orderTotal]).toEqual([
      orders.filter((row) => row.supplier === partner.code).length,
      sum(
        lines.filter((row) => row.supplier === partner.code),
        amount,
      ) ?? 0,
    ]);
  for (const item of read("items"))
    expect(item.orderLineCount).toBe(
      lines.filter((row) => row.item === item.code).length,
    );
});

it("one broken value is one violation where it is", async () => {
  for (const [table, field] of [
    ["purchaseOrders", "place"],
    ["purchaseLines", "item"],
    ["receiptChecks", "line"],
    ["supplierScores", "supplier"],
    ["demandPlans", "item"],
  ] as const) {
    await openWorkspace("adr355-buying-broken");
    const made = buildWorld({}, [PURCHASING]);
    const { rows } = (made.ops as Create[]).find(
      (item) => item.id === made.tables[table]!.collectionId,
    )!;
    rows![3]![field] = "nobody";
    await applyOps(made.ops);
    const result = checked();
    expect([table, result.violation]).toEqual([table, 1]);
    expect(result.items[0]).toMatchObject({ code: "missing" });
  }
});

describe("ADR-355 G4 — a document someone edited", () => {
  const edited = async (edit: (made: Made) => DataOp[]) => {
    const workspace = await openWorkspace("adr355-buying-edited");
    const made = buildWorld({ size: "medium" }, [INVENTORY]);
    await applyOps(made.ops);
    await applyOps(edit(made));
    return { workspace, made };
  };
  /** The row of an item that is ordered, of its supplier, or of the first order's owner. */
  const rowOf = (made: Made, table: string) => {
    const planned = buildWorld({ size: "medium" }, [PURCHASING]);
    const rows = (name: string) =>
      (planned.ops as Create[]).find(
        (op) => op.id === planned.tables[name]!.collectionId,
      )!.rows as Row[];
    const [order] = rows("purchaseOrders");
    const key = {
      items: rows("purchaseLines").find((row) => row.order === order!.id)!.item,
      partners: order!.supplier,
      people: order!.owner,
      locations: order!.place,
    }[table];
    const stored = tables().find(
      (item) => item.id === made.tables[table]!.collectionId,
    )!.mockData as Row[];
    return stored.findIndex((row) => (row.code ?? row.id) === key);
  };
  const cell = (made: Made, table: string, field: string, value: unknown) =>
    ({
      op: "set_cell",
      collectionId: made.tables[table]!.collectionId,
      rowIndex: rowOf(made, table),
      fieldId: made.tables[table]!.fieldIds[field]!,
      value,
    }) as DataOp;
  const refusal = () => {
    try {
      joinWorld([PURCHASING]);
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };

  it.each([
    ["items", "price", 7],
    ["items", "unit", "box"],
    ["items", "supplier", "C-0001"],
    ["items", "safetyStock", 9999],
    ["partners", "kind", "customer"],
    ["partners", "firstDealOn", "2026-12-01"],
    ["people", "hiredOn", "2026-12-01"],
    ["locations", "kind", "zone"],
  ] as const)(
    "%s.%s changed → refused, nothing made",
    async (table, field, value) => {
      const { workspace, made } = await edited((made) => [
        cell(made, table, field, value),
      ]);
      const revision = workspace.runtime.graph.revision;
      expect(refusal()).toEqual([
        expect.objectContaining({
          kind: "value",
          table: made.tables[table]!.name,
          rows: 1,
        }),
      ]);
      expect(workspace.runtime.graph.revision).toBe(revision);
      expect(tables()).toHaveLength(23);
    },
  );

  it("a name changed → joined to the inventory there, and the two agree", async () => {
    await edited((made) => [cell(made, "items", "name", "우리 품목")]);
    const joined = joinWorld([PURCHASING]);
    await applyOps(joined.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(purchasingFacts(storedRows(joined), REF)).toEqual([]);
  });
});
