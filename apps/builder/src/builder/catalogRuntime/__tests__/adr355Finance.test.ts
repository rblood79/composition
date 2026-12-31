import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { financeFacts } from "../../panels/datatable/presets/world/__tests__/support/financeFacts";
import { SampleAppendError } from "../../panels/datatable/presets/world/build";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { INVENTORY } from "../../panels/datatable/presets/world/inventory";
import { FINANCE } from "../../panels/datatable/presets/world/finance";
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

/** ADR-355 G4 — finance in a real document (breakdown §4.8). */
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
          await openWorkspace("adr355-money");
          const made = buildWorld({ industry, size, locale, seed }, [FINANCE]);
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
      await openWorkspace("adr355-money-structure");
      await applyOps(buildWorld({ industry, size: "structure" }, []).ops);
      await applyOps(joinWorld([FINANCE]).ops);
      expect(tables()).toHaveLength(22);
      expect(tables().every((table) => !table.mockData.length)).toBe(true);
      expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    });
  },
);

const MADE = { industry: "manufacturing", size: "medium" } as const;

it("the derived cells read as the rows say", async () => {
  await openWorkspace("adr355-money-derived");
  const made = buildWorld(MADE, [FINANCE]);
  await applyOps(made.ops);
  const read = (name: string) =>
    readRows(made.tables[name]!.collectionId) as Row[];
  const [budgets, expenses, invoices, payments, members] = [
    "budgets",
    "expenses",
    "invoices",
    "payments",
    "projectMembers",
  ].map(read) as [Row[], Row[], Row[], Row[], Row[]];
  const sum = (rows: Row[]) =>
    rows.reduce((total, row) => total + (row.amount as number), 0);
  for (const budget of budgets) {
    const spent = sum(expenses.filter((row) => row.budget === budget.id));
    const share = spent / (budget.amount as number);
    expect([budget.id, budget.spent, budget.left, budget.spentLevel]).toEqual([
      budget.id,
      spent,
      (budget.amount as number) - spent,
      share >= 1
        ? "over"
        : share >= 0.95
          ? "action"
          : share >= 0.8
            ? "warn"
            : "normal",
    ]);
  }
  for (const invoice of invoices) {
    const paid = sum(payments.filter((row) => row.invoice === invoice.id));
    expect([invoice.id, invoice.paid ?? 0, invoice.left]).toEqual([
      invoice.id,
      paid,
      (invoice.amount as number) - paid,
    ]);
  }
  // (A partner with no invoice owes 0 — it is not blank.)
  for (const partner of read("partners")) {
    const [asked, paid] = [invoices, payments].map((rows) =>
      sum(rows.filter((row) => row.partner === partner.code)),
    ) as [number, number];
    expect([
      partner.code,
      partner.invoiced,
      partner.settled,
      partner.receivable,
    ]).toEqual([partner.code, asked, paid, asked - paid]);
  }
  for (const org of read("orgs"))
    expect([org.budgetTotal, org.spentTotal]).toEqual([
      sum(budgets.filter((row) => row.org === org.code)),
      sum(expenses.filter((row) => row.org === org.code)),
    ]);
  for (const project of read("projects"))
    expect(project.memberCount).toBe(
      members.filter((row) => row.project === project.id).length,
    );
  for (const row of read("monthlyFinance"))
    expect([row.id, row.profit]).toEqual([
      row.id,
      row.revenue === undefined || row.revenue === null
        ? null
        : (row.revenue as number) - (row.cost as number),
    ]);
});

it("one broken value is one violation where it is", async () => {
  for (const [table, field] of [
    ["budgets", "org"],
    ["expenses", "budget"],
    ["invoices", "partner"],
    ["payments", "invoice"],
    ["contracts", "owner"],
    ["projectMembers", "person"],
  ] as const) {
    await openWorkspace("adr355-money-broken");
    const made = buildWorld(MADE, [FINANCE]);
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
    const workspace = await openWorkspace("adr355-money-edited");
    const made = buildWorld(MADE, [INVENTORY]);
    await applyOps(made.ops);
    await applyOps(edit(made));
    return { workspace, made };
  };
  /** The row an invoice or a contract points at: with whom, whose, by whom. */
  const rowOf = (made: Made, table: string) => {
    const planned = buildWorld(MADE, [FINANCE]);
    const rows = (name: string) =>
      (planned.ops as Create[]).find(
        (op) => op.id === planned.tables[name]!.collectionId,
      )!.rows as Row[];
    const key = {
      people: rows("contracts")[0]!.owner,
      partners: rows("invoices")[0]!.partner,
      orgs: rows("budgets").at(-1)!.org,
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
      joinWorld([FINANCE]);
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };

  it.each([
    ["people", "status", "leave"],
    ["people", "hiredOn", "2026-12-30"],
    ["orgs", "parent", "U-010"],
    ["partners", "kind", "carrier"],
    ["partners", "firstDealOn", "2026-12-30"],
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

  // (No row of finance points at a section: its people's spending is their department's.)
  it("a section moved to another department → refused", async () => {
    await edited((made) => {
      const { collectionId, fieldIds } = made.tables.orgs!;
      const stored = tables().find((item) => item.id === collectionId)!;
      return [
        {
          op: "set_cell",
          collectionId,
          rowIndex: stored.mockData.findIndex((row) => row.code === "U-050-1"),
          fieldId: fieldIds.parent!,
          value: "U-020",
        } as DataOp,
      ];
    });
    expect(refusal()).toEqual([
      expect.objectContaining({ kind: "value", rows: 1 }),
    ]);
  });

  it("a name changed → joined to the inventory there, and the facts hold", async () => {
    await edited((made) => [cell(made, "partners", "name", "우리 거래처")]);
    const joined = joinWorld([FINANCE]);
    await applyOps(joined.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(financeFacts(storedRows(joined), REF)).toEqual([]);
  });
});
