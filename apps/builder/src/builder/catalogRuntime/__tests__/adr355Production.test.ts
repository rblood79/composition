import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { productionFacts } from "../../panels/datatable/presets/world/__tests__/support/productionFacts";
import { SampleAppendError } from "../../panels/datatable/presets/world/build";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { INVENTORY } from "../../panels/datatable/presets/world/inventory";
import { PRODUCTION } from "../../panels/datatable/presets/world/production";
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

/** ADR-355 G4 — production in a real document (breakdown §4.5). */
const REF = "2026-12-31";
const SEEDS = [1, 2, 3, 20261231, 987654321];
beforeAll(async () => {
  await loadFormulaEngine();
});
type Row = Record<string, unknown>;
type Made = ReturnType<typeof buildWorld>;

describe.each(
  SAMPLE_READY_INDUSTRIES.filter((one) => PRODUCTION.industries.includes(one)),
)("ADR-355 G4 — %s in a document", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      (["ko", "en"] as const).map((locale) => [size, locale] as const),
    ),
  )(
    "%s · %s: the check passes with every seed",
    async (size, locale) => {
      for (const seed of SEEDS) {
        await openWorkspace("adr355-making");
        const made = buildWorld({ industry, size, locale, seed }, [PRODUCTION]);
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
    await openWorkspace("adr355-making-structure");
    await applyOps(buildWorld({ industry, size: "structure" }, []).ops);
    await applyOps(joinWorld([PRODUCTION]).ops);
    expect(tables()).toHaveLength(21);
    expect(tables().every((table) => !table.mockData.length)).toBe(true);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
  });
});

const MADE = { industry: "manufacturing", size: "medium" } as const;

it("the derived cells read as the rows say", async () => {
  await openWorkspace("adr355-making-derived");
  const made = buildWorld(MADE, [PRODUCTION]);
  await applyOps(made.ops);
  const read = (name: string) =>
    readRows(made.tables[name]!.collectionId) as Row[];
  const [jobs, outputs] = ["jobOrders", "outputs"].map(read) as [Row[], Row[]];
  const good = (rows: Row[]) =>
    rows.reduce((total, row) => total + (row.good as number), 0);
  for (const plan of read("productionPlans")) {
    const own = outputs.filter((row) => row.plan === plan.id);
    // (Of a plan with no result yet: nothing to say in a row's own unit.)
    expect([plan.id, plan.good ?? 0]).toEqual([plan.id, good(own)]);
    if (own.length)
      expect(plan.rate).toBeCloseTo(good(own) / (plan.planned as number), 6);
  }
  for (const check of read("qualityChecks")) {
    expect(check.badRate).toBeCloseTo(
      (check.bad as number) / (check.checked as number),
      6,
    );
    expect([check.id, check.valueLevel === "over"]).toEqual([
      check.id,
      (check.value as number) >= (check.upper as number),
    ]);
  }
  for (const item of read("items"))
    expect(item.producedTotal ?? 0).toBe(
      good(outputs.filter((row) => row.item === item.code)),
    );
  for (const asset of read("assets"))
    expect(asset.openJobs).toBe(
      jobs.filter((row) => row.machine === asset.code && row.status !== "done")
        .length,
    );
});

it("one broken value is one violation where it is", async () => {
  for (const [table, field, code] of [
    ["productionPlans", "product", "missing"],
    ["jobOrders", "plan", "missing"],
    ["materialUses", "item", "missing"],
    ["outputs", "job", "missing"],
    ["qualityChecks", "checker", "missing"],
    // (A machine does one order at a time; a check has one action at most.)
    ["jobOrders", "machine", "overlap"],
    ["defectActions", "check", "maximum"],
  ] as const) {
    await openWorkspace("adr355-making-broken");
    const made = buildWorld(MADE, [PRODUCTION]);
    const { rows } = (made.ops as Create[]).find(
      (item) => item.id === made.tables[table]!.collectionId,
    )!;
    if (code === "missing") rows![3]![field] = "nobody";
    else rows!.push({ ...rows!.find((row) => row[field])!, id: "X" });
    await applyOps(made.ops);
    const result = checked();
    expect([table, field, result.violation]).toEqual([table, field, 1]);
    expect(result.items[0]).toMatchObject({ code });
  }
});

describe("ADR-355 G4 — a document someone edited", () => {
  const edited = async (edit: (made: Made) => DataOp[]) => {
    const workspace = await openWorkspace("adr355-making-edited");
    const made = buildWorld(MADE, [INVENTORY]);
    await applyOps(made.ops);
    await applyOps(edit(made));
    return { workspace, made };
  };
  /** The row the first plan points at: what is made, where, by whom, of what. */
  const rowOf = (made: Made, table: string, field: string) => {
    const planned = buildWorld(MADE, [PRODUCTION]);
    const rows = (name: string) =>
      (planned.ops as Create[]).find(
        (op) => op.id === planned.tables[name]!.collectionId,
      )!.rows as Row[];
    const [plan] = rows("productionPlans");
    const key = {
      people: plan!.owner,
      locations: plan!.line,
      items: field === "kind" ? plan!.product : rows("materialUses")[0]!.item,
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
      rowIndex: rowOf(made, table, field),
      fieldId: made.tables[table]!.fieldIds[field]!,
      value,
    }) as DataOp;
  const refusal = () => {
    try {
      joinWorld([PRODUCTION]);
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };

  it.each([
    ["people", "status", "leave"],
    ["people", "hiredOn", "2026-12-30"],
    ["locations", "kind", "spot"],
    ["items", "kind", "raw"],
    ["items", "perParent", 77],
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

  it("a name changed → joined to the inventory there, and the facts hold", async () => {
    await edited((made) => [cell(made, "items", "name", "우리 부품")]);
    const joined = joinWorld([PRODUCTION]);
    await applyOps(joined.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(productionFacts(storedRows(joined), REF)).toEqual([]);
  });
});
