import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { salesFacts } from "../../panels/datatable/presets/world/__tests__/support/salesFacts";
import { SampleAppendError } from "../../panels/datatable/presets/world/build";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { INVENTORY } from "../../panels/datatable/presets/world/inventory";
import { SALES } from "../../panels/datatable/presets/world/sales";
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

/** ADR-355 G4 — sales in a real document (breakdown §4.6). */
const REF = "2026-12-31";
const SEEDS = [1, 2, 3, 20261231, 987654321];
beforeAll(async () => {
  await loadFormulaEngine();
});
type Row = Record<string, unknown>;
type Made = ReturnType<typeof buildWorld>;

describe.each(
  SAMPLE_READY_INDUSTRIES.filter((one) => SALES.industries.includes(one)),
)("ADR-355 G4 — %s in a document", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      (["ko", "en"] as const).map((locale) => [size, locale] as const),
    ),
  )(
    "%s · %s: the check passes with every seed",
    async (size, locale) => {
      for (const seed of SEEDS) {
        await openWorkspace("adr355-selling");
        const made = buildWorld({ industry, size, locale, seed }, [SALES]);
        await applyOps(made.ops);
        const result = checked();
        expect(result.items.slice(0, 5)).toEqual([]);
        expect(result).toMatchObject({ violation: 0, unknown: 0 });
        const references = (made.ops as Create[]).flatMap((op) =>
          op.schema.filter((field) => field.reference),
        );
        expect(references.every((field) => field.reference!.constraints)).toBe(
          true,
        );
        expect(result.valid).toBeGreaterThanOrEqual(references.length);
      }
    },
    120_000,
  );

  it("「구조만」 joins with no rows", async () => {
    await openWorkspace("adr355-selling-structure");
    await applyOps(buildWorld({ industry, size: "structure" }, []).ops);
    await applyOps(joinWorld([SALES]).ops);
    expect(tables()).toHaveLength(21);
    expect(tables().every((table) => !table.mockData.length)).toBe(true);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
  });
});

const MADE = { industry: "manufacturing", size: "medium" } as const;

it("the derived cells read as the rows say", async () => {
  await openWorkspace("adr355-selling-derived");
  const made = buildWorld(MADE, [SALES]);
  await applyOps(made.ops);
  const read = (name: string) =>
    readRows(made.tables[name]!.collectionId) as Row[];
  const [deals, orders, lines, inquiries] = [
    "opportunities",
    "salesOrders",
    "salesLines",
    "inquiries",
  ].map(read) as [Row[], Row[], Row[], Row[]];
  // (Of no rows, a quantity with its unit in the row is blank: there is no unit to say it in.)
  const sum = (rows: Row[], of: (row: Row) => unknown) =>
    rows.length
      ? rows.reduce((total, row) => total + (of(row) as number), 0)
      : null;
  for (const stage of read("salesStages"))
    expect(stage.now).toBe(
      deals.filter((row) => row.stage === stage.code && row.status === "open")
        .length,
    );
  for (const deal of deals)
    expect(deal.weighted).toBeCloseTo(
      ((deal.quote as number) * (deal.probability as number)) / 100,
      4,
    );
  for (const order of orders) {
    const own = lines.filter((row) => row.order === order.id);
    expect([order.lineCount, order.lineTotal]).toEqual([
      own.length,
      order.amount,
    ]);
  }
  for (const line of lines)
    expect(line.shippedAmount).toBe(
      (line.shipped as number) * (line.price as number),
    );
  for (const row of inquiries)
    expect([row.id, row.level === "over"]).toEqual([
      row.id,
      row.hours !== undefined &&
        row.hours !== null &&
        (row.hours as number) > (row.target as number),
    ]);
  for (const row of read("monthlySales"))
    expect(row.rate).toBeCloseTo(
      (row.ordered as number) / (row.target as number),
      6,
    );
  for (const partner of read("partners"))
    expect([
      partner.dealCount,
      partner.orderedTotal,
      partner.openInquiries,
    ]).toEqual([
      deals.filter((row) => row.customer === partner.code).length,
      sum(
        orders.filter((row) => row.customer === partner.code),
        (row) => row.amount,
      ) ?? 0,
      inquiries.filter(
        (row) => row.customer === partner.code && row.status !== "done",
      ).length,
    ]);
  for (const person of read("people"))
    expect(person.openDeals).toBe(
      deals.filter((row) => row.owner === person.id && row.status === "open")
        .length,
    );
  for (const item of read("items"))
    expect(item.soldTotal).toBe(
      sum(
        lines.filter((row) => row.item === item.code),
        (row) => row.quantity,
      ),
    );
});

it("one broken value is one violation where it is", async () => {
  for (const [table, field, code] of [
    ["opportunities", "contact", "missing"],
    ["activities", "opportunity", "missing"],
    ["salesOrders", "customer", "missing"],
    ["salesLines", "item", "missing"],
    ["inquiries", "owner", "missing"],
    // (An opportunity becomes one order at most.)
    ["salesOrders", "opportunity", "maximum"],
  ] as const) {
    await openWorkspace("adr355-selling-broken");
    const made = buildWorld(MADE, [SALES]);
    const { rows } = (made.ops as Create[]).find(
      (item) => item.id === made.tables[table]!.collectionId,
    )!;
    if (code === "maximum") {
      const { opportunity } = rows!.find((row) => row.opportunity)!;
      rows!.find((row) => !row.opportunity)!.opportunity = opportunity;
    } else rows![3]![field] = "nobody";
    await applyOps(made.ops);
    const result = checked();
    expect([table, field, result.violation]).toEqual([table, field, 1]);
    expect(result.items[0]).toMatchObject({ code });
  }
});

describe("ADR-355 G4 — a document someone edited", () => {
  const edited = async (edit: (made: Made) => DataOp[]) => {
    const workspace = await openWorkspace("adr355-selling-edited");
    const made = buildWorld(MADE, [INVENTORY]);
    await applyOps(made.ops);
    await applyOps(edit(made));
    return { workspace, made };
  };
  /** The row the first order points at: whose it is, for whom, of what. */
  const rowOf = (made: Made, table: string) => {
    const planned = buildWorld(MADE, [SALES]);
    const rows = (name: string) =>
      (planned.ops as Create[]).find(
        (op) => op.id === planned.tables[name]!.collectionId,
      )!.rows as Row[];
    const [order] = rows("salesOrders");
    const key = {
      people: order!.owner,
      partners: order!.customer,
      partnerContacts: rows("opportunities")[0]!.contact,
      items: rows("salesLines")[0]!.item,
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
      joinWorld([SALES]);
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };

  it.each([
    ["people", "status", "leave"],
    ["people", "hiredOn", "2026-12-30"],
    ["partners", "kind", "supplier"],
    ["partners", "region", "달"],
    ["partners", "firstDealOn", "2026-12-30"],
    ["partnerContacts", "partner", "C-0001"],
    ["items", "price", 7],
    ["items", "unit", "box"],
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
    await edited((made) => [cell(made, "partners", "name", "우리 고객")]);
    const joined = joinWorld([SALES]);
    await applyOps(joined.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(salesFacts(storedRows(joined), REF)).toEqual([]);
  });
});
