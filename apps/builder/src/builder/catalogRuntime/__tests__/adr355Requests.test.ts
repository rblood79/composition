import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { requestFacts } from "../../panels/datatable/presets/world/__tests__/support/requestFacts";
import { SampleAppendError } from "../../panels/datatable/presets/world/build";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { INVENTORY } from "../../panels/datatable/presets/world/inventory";
import { REQUESTS } from "../../panels/datatable/presets/world/requests";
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

/** ADR-355 G4 — requests in a real document (breakdown §4.7). */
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
          await openWorkspace("adr355-asking");
          const made = buildWorld({ industry, size, locale, seed }, [REQUESTS]);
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
      await openWorkspace("adr355-asking-structure");
      await applyOps(buildWorld({ industry, size: "structure" }, []).ops);
      await applyOps(joinWorld([REQUESTS]).ops);
      expect(tables()).toHaveLength(17);
      expect(tables().every((table) => !table.mockData.length)).toBe(true);
      expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    });
  },
);

it("the derived cells read as the rows say", async () => {
  await openWorkspace("adr355-asking-derived");
  const made = buildWorld({ size: "medium" }, [REQUESTS]);
  await applyOps(made.ops);
  const read = (name: string) =>
    readRows(made.tables[name]!.collectionId) as Row[];
  const [requests, lines, steps] = [
    "requests",
    "requestLines",
    "approvals",
  ].map(read) as [Row[], Row[], Row[]];
  const sum = (rows: Row[], of: (row: Row) => number) =>
    rows.reduce((total, row) => total + of(row), 0);
  const isWaiting = (row: Row) => row.decision === "waiting";
  for (const request of requests) {
    const own = lines.filter((row) => row.request === request.id);
    expect([request.lineCount, request.total, request.waiting]).toEqual([
      own.length,
      sum(own, (row) => (row.quantity as number) * (row.price as number)),
      steps.filter((row) => row.request === request.id && isWaiting(row))
        .length,
    ]);
  }
  for (const person of read("people"))
    expect(person.approvalsWaiting).toBe(
      steps.filter((row) => row.approver === person.id && isWaiting(row))
        .length,
    );
  for (const asset of read("assets"))
    expect(asset.openRequests).toBe(
      requests.filter(
        (row) =>
          row.asset === asset.code &&
          ["sent", "review", "approved", "active"].includes(String(row.status)),
      ).length,
    );
  for (const item of read("items")) {
    const own = lines.filter((row) => row.item === item.code);
    // (Of no rows, a quantity with its unit in the row is blank.)
    expect(item.requestedTotal).toBe(
      own.length ? sum(own, (row) => row.quantity as number) : null,
    );
  }
});

it("one broken value is one violation where it is", async () => {
  for (const [table, field] of [
    ["requests", "requester"],
    ["requests", "org"],
    ["requestLines", "request"],
    ["approvals", "approver"],
  ] as const) {
    await openWorkspace("adr355-asking-broken");
    const made = buildWorld({}, [REQUESTS]);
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
    const workspace = await openWorkspace("adr355-asking-edited");
    const made = buildWorld({ size: "medium" }, [INVENTORY]);
    await applyOps(made.ops);
    await applyOps(edit(made));
    return { workspace, made };
  };
  /** The row a request points at: who asked, their unit, what for. */
  const rowOf = (made: Made, table: string) => {
    const planned = buildWorld({ size: "medium" }, [REQUESTS]);
    const rows = (name: string) =>
      (planned.ops as Create[]).find(
        (op) => op.id === planned.tables[name]!.collectionId,
      )!.rows as Row[];
    const request = rows("requests").find((row) => row.kind === "repair")!;
    const key = {
      people: request.requester,
      orgs: request.org,
      assets: request.asset,
      locations: request.place,
      items: rows("requestLines")[0]!.item,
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
      joinWorld([REQUESTS]);
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };

  it.each([
    ["people", "org", "U-000"],
    ["people", "grade", "g6"],
    ["people", "status", "leave"],
    ["people", "hiredOn", "2026-12-30"],
    ["orgs", "parent", null],
    ["assets", "org", "U-000"],
    ["assets", "introducedOn", "2026-12-30"],
    ["items", "price", 7],
    ["items", "unit", "box"],
    ["items", "safetyStock", 9999],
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

  it("a name changed → joined to the inventory there, and the facts hold", async () => {
    await edited((made) => [cell(made, "people", "name", "우리 직원")]);
    const joined = joinWorld([REQUESTS]);
    await applyOps(joined.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(requestFacts(storedRows(joined), REF)).toEqual([]);
  });
});
