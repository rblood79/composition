import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { workforceFacts } from "../../panels/datatable/presets/world/__tests__/support/workforceFacts";
import { SampleAppendError } from "../../panels/datatable/presets/world/build";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { SAMPLE_MODELS } from "../../panels/datatable/presets/world/models";
import type { SampleRows } from "../../panels/datatable/presets/world/types";
import { WORKFORCE } from "../../panels/datatable/presets/world/workforce";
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

/** ADR-355 G4 — organization and people in a real document (breakdown §4.3). */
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
          await openWorkspace("adr355-people");
          const made = buildWorld({ industry, size, locale, seed }, [
            WORKFORCE,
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

    it("every model there is gives the same rows at once, one by one, and the other way round", async () => {
      const models = SAMPLE_MODELS.filter((model) =>
        model.industries.includes(industry),
      );
      for (const size of ["small", "large"] as const) {
        await openWorkspace("adr355-all-at-once");
        const all = buildWorld({ industry, size }, models);
        await applyOps(all.ops);
        const expected = storedRows(all);
        expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
        for (const order of [models, [...models].reverse()]) {
          await openWorkspace("adr355-people-order");
          const base = buildWorld({ industry, size }, []);
          await applyOps(base.ops);
          const before = storedRows(base);
          const rows: SampleRows = {};
          for (const model of order) {
            const joined = joinWorld([model]);
            await applyOps(joined.ops);
            Object.assign(rows, storedRows(joined));
          }
          expect(rows).toEqual(expected);
          for (const [table, list] of Object.entries(before))
            expect(rows[table]).toEqual(list);
          expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
        }
      }
    }, 120_000);

    it("「구조만」 joins with no rows", async () => {
      await openWorkspace("adr355-people-structure");
      await applyOps(buildWorld({ industry, size: "structure" }, []).ops);
      await applyOps(joinWorld([WORKFORCE]).ops);
      expect(tables()).toHaveLength(21);
      expect(tables().every((table) => !table.mockData.length)).toBe(true);
      expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    });
  },
);

it("the derived cells read as the rows say", async () => {
  await openWorkspace("adr355-people-derived");
  const made = buildWorld({ size: "medium" }, [WORKFORCE]);
  await applyOps(made.ops);
  const read = (name: string) =>
    readRows(made.tables[name]!.collectionId) as Row[];
  const [people, assignments, personSkills] = [
    "people",
    "assignments",
    "personSkills",
  ].map(read) as [Row[], Row[], Row[]];
  // (A job's people are those who hold it now: an ended assignment is not counted.)
  for (const job of read("jobs"))
    expect(job.people).toBe(
      assignments.filter((row) => row.job === job.code && !row.end).length,
    );
  for (const skill of read("skills"))
    expect(skill.holders).toBe(
      personSkills.filter((row) => row.skill === skill.code).length,
    );
  for (const person of people)
    expect(person.skillCount).toBe(
      personSkills.filter((row) => row.person === person.id).length,
    );
});

it("one broken value is one violation where it is", async () => {
  for (const [table, field, code] of [
    ["assignments", "job", "missing"],
    ["personSkills", "skill", "missing"],
    ["hiringPlans", "owner", "missing"],
    ["shifts", "person", "missing"],
    ["shifts", "start", "overlap"],
  ] as const) {
    await openWorkspace("adr355-people-broken");
    const made = buildWorld({}, [WORKFORCE]);
    const { rows } = (made.ops as Create[]).find(
      (item) => item.id === made.tables[table]!.collectionId,
    )!;
    if (code === "overlap") rows!.push({ ...rows![3]!, id: "X" });
    else rows![3]![field] = "nobody";
    await applyOps(made.ops);
    const result = checked();
    expect([table, result.violation]).toEqual([table, 1]);
    expect(result.items[0]).toMatchObject({ code });
  }
});

describe("ADR-355 G4 — a document someone edited", () => {
  const edited = async (edit: (made: Made, people: Row[]) => DataOp[]) => {
    const workspace = await openWorkspace("adr355-people-edited");
    const made = buildWorld({ size: "medium" }, []);
    await applyOps(made.ops);
    const people = tables().find(
      (item) => item.id === made.tables.people!.collectionId,
    )!.mockData as Row[];
    await applyOps(edit(made, people));
    return { workspace, made };
  };
  const cell = (
    made: Made,
    table: string,
    rowIndex: number,
    field: string,
    value: unknown,
  ) =>
    ({
      op: "set_cell",
      collectionId: made.tables[table]!.collectionId,
      rowIndex,
      fieldId: made.tables[table]!.fieldIds[field]!,
      value,
    }) as DataOp;
  const refusal = () => {
    try {
      joinWorld([WORKFORCE]);
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };

  it.each([
    ["people", "org", "U-000"],
    ["people", "availability", "training"],
    ["people", "hiredOn", "2020-02-02"],
    ["people", "jobFamily", "sales"],
    ["people", "grade", "g2"],
    ["orgs", "capacity", 999],
  ] as const)(
    "%s.%s changed → refused, nothing made",
    async (table, field, value) => {
      const { workspace, made } = await edited((made) => [
        cell(made, table, 5, field, value),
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
      expect(tables()).toHaveLength(14);
    },
  );

  it("a name changed and a person added → joined, and the facts hold", async () => {
    await edited((made, people) => [
      cell(made, "people", 5, "name", "우리 직원"),
      {
        op: "insert_rows",
        collectionId: made.tables.people!.collectionId,
        rows: [{ ...people[5]!, id: "MINE-1" }],
      } as DataOp,
    ]);
    const joined = joinWorld([WORKFORCE]);
    await applyOps(joined.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(workforceFacts(storedRows(joined), REF)).toEqual([]);
  });
});
