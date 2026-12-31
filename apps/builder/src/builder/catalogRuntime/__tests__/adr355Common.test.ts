import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { commonFacts } from "../../panels/datatable/presets/world/__tests__/support/commonFacts";
import { SampleAppendError } from "../../panels/datatable/presets/world/build";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { INVENTORY } from "../../panels/datatable/presets/world/inventory";
import { COMMON } from "../../panels/datatable/presets/world/common";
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

/** ADR-355 G4 — the common model in a real document (breakdown §4.9). */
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
          await openWorkspace("adr355-board");
          const made = buildWorld({ industry, size, locale, seed }, [COMMON]);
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
      await openWorkspace("adr355-board-structure");
      await applyOps(buildWorld({ industry, size: "structure" }, []).ops);
      await applyOps(joinWorld([COMMON]).ops);
      expect(tables()).toHaveLength(25);
      expect(tables().every((table) => !table.mockData.length)).toBe(true);
      expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    });
  },
);

const MADE = { industry: "manufacturing", size: "medium" } as const;

it("the derived cells read as the rows say", async () => {
  await openWorkspace("adr355-board-derived");
  const made = buildWorld(MADE, [COMMON]);
  await applyOps(made.ops);
  const read = (name: string) =>
    readRows(made.tables[name]!.collectionId) as Row[];
  const contents = read("contents");
  const comments = read("comments");
  const todos = read("todos");
  for (const category of read("contentCategories"))
    expect([category.code, category.contentCount]).toEqual([
      category.code,
      contents.filter((row) => row.category === category.code).length,
    ]);
  for (const content of contents)
    expect([content.id, content.commentCount]).toEqual([
      content.id,
      comments.filter((row) => row.content === content.id).length,
    ]);
  const pairs = read("contentTags");
  for (const tag of read("tags"))
    expect([tag.code, tag.used]).toEqual([
      tag.code,
      pairs.filter((row) => row.tag === tag.code).length,
    ]);
  for (const person of read("people"))
    expect([person.id, person.publishedCount, person.openTodos]).toEqual([
      person.id,
      contents.filter(
        (row) => row.author === person.id && row.status === "live",
      ).length,
      todos.filter((row) => row.owner === person.id && row.status !== "done")
        .length,
    ]);
});

it("one broken value is one violation where it is", async () => {
  for (const [table, field] of [
    ["contents", "author"],
    ["contentTags", "tag"],
    ["comments", "content"],
    ["reviews", "reviewer"],
    ["weeklyVisits", "content"],
    ["auditLogs", "actor"],
    ["todos", "owner"],
    ["commonCodes", "parent"],
  ] as const) {
    await openWorkspace("adr355-board-broken");
    const made = buildWorld(MADE, [COMMON]);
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
    const workspace = await openWorkspace("adr355-board-edited");
    const made = buildWorld(MADE, [INVENTORY]);
    await applyOps(made.ops);
    await applyOps(edit(made));
    return { workspace, made };
  };
  /** The first row the common model points at, or — of a role's grants — any. */
  const cell = (made: Made, table: string, field: string, value: unknown) => {
    const planned = buildWorld(MADE, [COMMON]);
    const rows = (name: string) =>
      (planned.ops as Create[]).find(
        (op) => op.id === planned.tables[name]!.collectionId,
      )!.rows as Row[];
    const key = {
      people: rows("contents")[0]!.author,
      users: rows("auditLogs")[0]!.actor,
      orgs: rows("auditLogs").find((row) => String(row.org).length > 5)!.org,
      userRoles: rows("userRoles").at(-1)!.id,
      rolePermissions: rows("rolePermissions").at(-1)!.id,
    }[table];
    const stored = tables().find(
      (item) => item.id === made.tables[table]!.collectionId,
    )!.mockData as Row[];
    return {
      op: "set_cell",
      collectionId: made.tables[table]!.collectionId,
      rowIndex: stored.findIndex((row) => (row.code ?? row.id) === key),
      fieldId: made.tables[table]!.fieldIds[field]!,
      value,
    } as DataOp;
  };
  const refusal = () => {
    try {
      joinWorld([COMMON]);
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };

  it.each([
    ["people", "status", "leave"],
    ["people", "org", "U-000"],
    ["orgs", "parent", "U-000"],
    ["users", "createdAt", "2026-12-30T09:00"],
    ["userRoles", "expiresOn", "2020-01-01"],
    ["rolePermissions", "permission", "people.read"],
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

  it("an address changed → joined to the inventory there, and the facts hold", async () => {
    await edited((made) => [cell(made, "people", "email", "me@ours.example")]);
    const joined = joinWorld([COMMON]);
    await applyOps(joined.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(commonFacts(storedRows(joined), REF)).toEqual([]);
  });
});
