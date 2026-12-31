import "fake-indexeddb/auto";
/**
 * ADR-355 G4 — the references between two models' documents (breakdown §5), joined to a document a
 * person has worked in. What has to hold, whatever the case:
 *
 *  I1 a reference is there exactly where both tables are, declared alike in either order
 *  I2 its values are those of the models made at once — but for a row that was taken away
 *  I3 nothing that was in the document changes: rows, cells, a person's own fields
 *  I4 a join is one step: undone, the document is as before
 *  I5 what does not fit is refused with nothing made: a key twice, a field gone or of the same key,
 *     a changed value the two rows agree on
 *  I6 the data check finds nothing
 *
 * Over: the industry · the seed · which models, in which order, in how many joins · before each join,
 * a person's edits — rows added · removed (from either side) · renamed columns · cells and columns
 * the references do not rest on.
 */
import type { DataOp } from "@composition/shared";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { SampleAppendError } from "../../panels/datatable/presets/world/build";
import { SAMPLE_CONCEPTS } from "../../panels/datatable/presets/world/concepts";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { SAMPLE_LINKS } from "../../panels/datatable/presets/world/links";
import {
  SAMPLE_MODELS,
  sampleModelsOf,
} from "../../panels/datatable/presets/world/models";
import { sampleFieldId } from "../../panels/datatable/presets/world/mark";
import { financeFacts } from "../../panels/datatable/presets/world/__tests__/support/financeFacts";
import { salesFacts } from "../../panels/datatable/presets/world/__tests__/support/salesFacts";
import { linkFacts } from "../../panels/datatable/presets/world/__tests__/support/linkFacts";
import {
  applyOps,
  buildWorld,
  joinWorld,
  storedRows,
  worldRows,
  worlds,
  type Create,
} from "./support/sampleWorldBuild";
import { checked, openWorkspace, tables } from "./support/sampleWorldHarness";

beforeAll(async () => {
  await loadFormulaEngine();
});
type Row = Record<string, unknown>;
const table = (name: string) =>
  tables().find((item) => item.id === worlds()[0]!.tables[name])!;
const fieldOf = (name: string, key: string) =>
  table(name).schema.find(
    (field) => field.id === sampleFieldId(worlds()[0]!.world, name, key),
  );
const LINKED = [
  ...new Set(SAMPLE_LINKS.flatMap(({ table, target }) => [table, target])),
];
/** The document as a person sees it: each table's rows, by what a row is. */
const snapshot = () =>
  Object.fromEntries(
    tables().map((item) => [item.id, structuredClone(item.mockData)]),
  );
/** The rows of the models made at once: a table's name → a row's key → the row. */
const atOnce = (
  industry: "defense" | "manufacturing",
  seed: number,
  size: "small" | "medium" = "small",
) => {
  const made = buildWorld({ industry, seed, size }, sampleModelsOf(industry));
  return Object.fromEntries(
    Object.entries(made.tables).map(([name, { collectionId }]) => [
      name,
      (made.ops as Create[]).find((op) => op.id === collectionId)!
        .rows as Row[],
    ]),
  );
};

/** A person's edit that takes nothing from the references: the table by a number, and the rows. */
const edit = fc.record({
  kind: fc.constantFrom("add", "remove", "rename", "cell", "field"),
  at: fc.nat(99),
  row: fc.nat(9999),
});
type Edit = typeof edit extends fc.Arbitrary<infer T> ? T : never;

describe("ADR-355 G4 — the references between models, in a document someone works in", () => {
  it("I1 ~ I4 · I6 over the order, the joins and the edits", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...SAMPLE_READY_INDUSTRIES),
        fc.integer({ min: 1, max: 1_000_000 }),
        fc.shuffledSubarray(
          SAMPLE_MODELS.map((model) => model.id),
          { minLength: 2 },
        ),
        fc.array(fc.nat(3), { minLength: 9, maxLength: 9 }),
        fc.array(fc.array(edit, { maxLength: 4 }), {
          minLength: 9,
          maxLength: 9,
        }),
        async (industry, seed, order, cuts, edits) => {
          await openWorkspace("adr355-links");
          const chosen = order.flatMap((id) =>
            sampleModelsOf(industry as never).filter((one) => one.id === id),
          );
          const expected = atOnce(industry as never, seed);
          await applyOps(buildWorld({ industry, seed } as never, []).ops);
          const removed = new Map<string, Set<string>>();
          let extra = 0;
          const apply = async ({ kind, at, row }: Edit) => {
            const there = LINKED.filter((name) =>
              Object.hasOwn(worlds()[0]!.tables, name),
            );
            const name = there[at % there.length];
            if (!name) return;
            const { id: collectionId, mockData, keyField } = table(name);
            const key = table(name).schema.find(
              (field) => field.id === keyField,
            )!.key;
            const rowIndex = row % Math.max(1, mockData.length);
            if (kind === "add")
              await applyOps([
                {
                  op: "insert_rows",
                  collectionId,
                  rows: [{ [key]: `MINE-${(extra += 1)}` }],
                } as DataOp,
              ]);
            else if (kind === "remove" && mockData.length) {
              const own = removed.get(name) ?? new Set();
              own.add(String(mockData[rowIndex]![key]));
              removed.set(name, own);
              await applyOps([
                {
                  op: "remove_rows",
                  collectionId,
                  rowIndexes: [rowIndex],
                } as DataOp,
              ]);
            } else if (kind === "rename")
              await applyOps([
                {
                  op: "update_field",
                  collectionId,
                  fieldId: keyField,
                  patch: { label: `번호 ${at}` },
                } as unknown as DataOp,
              ]);
            else if (kind === "field")
              await applyOps([
                {
                  op: "add_field",
                  collectionId,
                  field: {
                    id: `mine-${(extra += 1)}`,
                    key: `mine${extra}`,
                    type: "string",
                  },
                } as DataOp,
              ]);
          };
          for (let index = 0, join = 0; index < chosen.length; join += 1) {
            for (const one of edits[join % edits.length]!) await apply(one);
            const some = chosen.slice(index, index + 1 + cuts[join % 9]!);
            index += some.length;
            const before = snapshot();
            const joined = joinWorld(some);
            await applyOps(joined.ops);
            // I3
            const added = new Set(
              SAMPLE_LINKS.flatMap(({ table: name, key }) =>
                Object.hasOwn(worlds()[0]!.tables, name)
                  ? [`${worlds()[0]!.tables[name]} ${key}`]
                  : [],
              ),
            );
            for (const [id, rows] of Object.entries(before)) {
              const now = tables().find((item) => item.id === id)!.mockData;
              expect(
                now.map((row, at) =>
                  Object.fromEntries(
                    Object.entries(row).filter(
                      ([key]) => !added.has(`${id} ${key}`) || key in rows[at]!,
                    ),
                  ),
                ),
              ).toEqual(rows);
            }
          }
          const found = worlds()[0]!.tables;
          for (const link of SAMPLE_LINKS) {
            // I1
            if (!Object.hasOwn(found, link.table)) continue;
            const field = fieldOf(link.table, link.key);
            expect([link.table, link.key, !!field]).toEqual([
              link.table,
              link.key,
              Object.hasOwn(found, link.target),
            ]);
            if (!field) continue;
            expect(field.reference!.constraints).toEqual(
              link.field.reference!.constraints,
            );
            // I2
            const key = table(link.table).schema.find(
              (one) => one.id === table(link.table).keyField,
            )!.key;
            const wanted = new Map(
              expected[link.table]!.map((row) => [
                String(row.id),
                row[link.key],
              ]),
            );
            for (const row of table(link.table).mockData) {
              const source = wanted.get(String(row[key]));
              const value = row[field.key] ?? undefined;
              if (value !== source)
                expect([link.key, row[key], value, source]).toEqual([
                  link.key,
                  row[key],
                  undefined,
                  [...(removed.get(link.target) ?? [])].find(
                    (one) => one === source,
                  ),
                ]);
            }
          }
          // I6 (what a person took away after it was pointed at is theirs to see)
          if (!removed.size) {
            const { items } = checked();
            expect(
              items.filter((item) => !JSON.stringify(item).includes("MINE")),
            ).toEqual([]);
          }
        },
      ),
      { numRuns: 60 },
    );
  }, 180_000);

  it("I4 a join is undone in one step", async () => {
    for (const [first, then] of [
      ["requests", "purchasing"],
      ["purchasing", "requests"],
      ["inventory", "sales"],
      ["sales", "finance"],
    ] as const) {
      const workspace = await openWorkspace("adr355-links-undo");
      const one = (id: string) =>
        SAMPLE_MODELS.filter((model) => model.id === id);
      await applyOps(buildWorld({ industry: "manufacturing" }, one(first)).ops);
      const before = structuredClone(tables());
      await applyOps(joinWorld(one(then)).ops);
      expect(tables().length).toBeGreaterThan(before.length);
      workspace.undo();
      await workspace.runtime.settled();
      expect(
        tables().map(({ id, schema, mockData }) => ({ id, schema, mockData })),
      ).toEqual(
        before.map(({ id, schema, mockData }) => ({ id, schema, mockData })),
      );
    }
  });

  // I5 — for every reference, from either side
  const SIDES = SAMPLE_LINKS.flatMap((link) =>
    (["from", "to"] as const).map((side) => [link, side] as const),
  );
  const modelOf = (name: string) =>
    SAMPLE_MODELS.find((model) => Object.hasOwn(model.tables, name))!;
  const refusal = (ids: readonly string[]) => {
    try {
      joinWorld(SAMPLE_MODELS.filter((model) => ids.includes(model.id)));
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };
  it.each(
    SIDES.map(
      ([link, side]) => [`${link.table}.${link.key}`, side, link] as const,
    ),
  )("I5 %s, the %s side there first", async (_, side, link) => {
    const [held, joins] =
      side === "from" ? [link.table, link.target] : [link.target, link.table];
    // (A maintenance work's own issues are many where aircraft are.)
    const industry = link.key === "workOrder" ? "defense" : "manufacturing";
    const expected = atOnce(industry, 5, "medium");
    const pair = expected[link.table]!.find((row) => row[link.key])!;
    const about = String(side === "from" ? pair.id : pair[link.key]);
    const start = async () => {
      const workspace = await openWorkspace("adr355-links-refused");
      await applyOps(
        buildWorld({ industry, seed: 5, size: "medium" }, [modelOf(held)]).ops,
      );
      return workspace;
    };
    const at = () => table(held).mockData.findIndex((row) => row.id === about);
    const expectRefused = (kind: string) =>
      expect(refusal([modelOf(joins).id])).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ kind, table: table(held).name }),
        ]),
      );
    // A key twice.
    await start();
    const collectionId = table(held).id;
    await applyOps([
      {
        op: "insert_rows",
        collectionId,
        rows: [table(held).mockData[at()]!],
      } as DataOp,
    ]);
    expectRefused("key");
    // Each value the two agree on.
    for (const rest of link.rests) {
      const [owner, key] = rest.slice(1).split(".") as [string, string];
      if (owner !== held) continue;
      await start();
      const field = fieldOf(held, key)!;
      const now = table(held).mockData[at()]![field.key];
      await applyOps([
        {
          op: "set_cell",
          collectionId: table(held).id,
          rowIndex: at(),
          fieldId: field.id!,
          value:
            typeof now === "number"
              ? now + 1
              : field.options
                ? field.options.find((one) => one.value !== now)!.value
                : /^\d{4}-\d{2}-\d{2}/.test(String(now))
                  ? String(now).replace(/^\d{4}/, "2020")
                  : table(held)
                      .mockData.map((row) => row[field.key])
                      .find((one) => one && one !== now),
        } as DataOp,
      ]);
      expectRefused("value");
    }
    // A person's own field of that key.
    if (side === "from") {
      const workspace = await start();
      await applyOps([
        {
          op: "add_field",
          collectionId: table(held).id,
          field: { id: "mine", key: link.key, type: "string" },
        } as DataOp,
      ]);
      const revision = workspace.runtime.graph.revision;
      expectRefused("keyTaken");
      expect(workspace.runtime.graph.revision).toBe(revision);
    }
  });
});

describe("ADR-355 G4 — more of what a document may be", () => {
  const one = (name: string) =>
    SAMPLE_MODELS.find((model) => Object.hasOwn(model.tables, name))!;
  const MADE = { industry: "manufacturing", size: "medium", seed: 5 } as const;
  const refusal = (name: string) => {
    try {
      joinWorld([one(name)]);
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };

  it("I5 「구조만」: a person's field of the same key is refused before anything is made", async () => {
    for (const { table: name, key, target } of SAMPLE_LINKS) {
      await openWorkspace("adr355-links-structure");
      await applyOps(
        buildWorld({ ...MADE, size: "structure" }, [one(name)]).ops,
      );
      if (Object.hasOwn(one(name).tables, target)) continue;
      await applyOps([
        {
          op: "add_field",
          collectionId: table(name).id,
          field: { id: "mine", key, type: "string" },
        } as DataOp,
      ]);
      expect([name, key, refusal(target)]).toEqual([
        name,
        key,
        [expect.objectContaining({ kind: "keyTaken" })],
      ]);
    }
  });

  it("a model taken away and joined again: the references are as they were", async () => {
    for (const { table: name, target } of SAMPLE_LINKS) {
      await openWorkspace("adr355-links-again");
      await applyOps(buildWorld(MADE, [one(name), one(target)]).ops);
      const before = worldRows();
      const gone = one(target);
      const found = worlds()[0]!;
      await applyOps([
        ...Object.entries(gone.sharedFields ?? {}).flatMap(([shared, fields]) =>
          Object.keys(fields).map(
            (key) =>
              ({
                op: "remove_field",
                collectionId: found.tables[shared]!,
                fieldId: sampleFieldId(found.world, shared, key),
              }) as DataOp,
          ),
        ),
        ...Object.keys(gone.tables).map(
          (key) =>
            ({
              op: "delete_collection",
              collectionId: found.tables[key]!,
            }) as DataOp,
        ),
      ]);
      await applyOps(joinWorld([gone]).ops);
      expect(worldRows()).toEqual(before);
      expect([name, target, checked()]).toEqual([
        name,
        target,
        expect.objectContaining({ violation: 0, unknown: 0 }),
      ]);
    }
  }, 60_000);

  it("I5 a line of a document changed, added or taken away is refused", async () => {
    for (const [name, lines, parent, other] of [
      ["purchaseOrders", "purchaseLines", "order", "invoices"],
      ["purchaseOrders", "purchaseLines", "order", "requests"],
      ["stockDocs", "stockLines", "doc", "requests"],
      ["stockDocs", "stockLines", "doc", "salesOrders"],
      ["requests", "requestLines", "request", "purchaseOrders"],
      ["salesOrders", "salesLines", "order", "stockDocs"],
    ] as const) {
      const all = atOnce("manufacturing", 5, "medium");
      const link = SAMPLE_LINKS.find(
        (item) =>
          (item.table === name && item.target === other) ||
          (item.table === other && item.target === name),
      )!;
      const pair = all[link.table]!.find((row) => row[link.key])!;
      const about = link.table === name ? pair.id : pair[link.key];
      for (const change of ["set", "add", "remove"] as const) {
        await openWorkspace("adr355-links-lines");
        await applyOps(buildWorld(MADE, [one(name)]).ops);
        const { id: collectionId, mockData } = table(lines);
        const rowIndex = mockData.findIndex((row) => row[parent] === about);
        await applyOps([
          (change === "set"
            ? {
                op: "set_cell",
                collectionId,
                rowIndex,
                fieldId: fieldOf(lines, "quantity")!.id!,
                value: 99_999,
              }
            : change === "add"
              ? {
                  op: "insert_rows",
                  collectionId,
                  rows: [{ ...mockData[rowIndex]!, id: "MINE" }],
                }
              : {
                  op: "remove_rows",
                  collectionId,
                  rowIndexes: [rowIndex],
                }) as DataOp,
        ]);
        expect([name, other, change, refusal(other)]).toEqual([
          name,
          other,
          change,
          expect.arrayContaining([
            expect.objectContaining({
              kind: "value",
              table: table(lines).name,
              rows: 1,
            }),
          ]),
        ]);
      }
    }
  }, 60_000);
});

describe.each(SAMPLE_READY_INDUSTRIES)(
  "ADR-355 G4 — %s, two by two",
  (industry) => {
    it("every pair of models, either first: the same rows and nothing to check", async () => {
      const models = sampleModelsOf(industry);
      for (const [index, one] of models.entries())
        for (const other of models.slice(index + 1)) {
          await openWorkspace("adr355-pair");
          const made = buildWorld({ industry }, [one, other]);
          await applyOps(made.ops);
          expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
          const together = storedRows(made);
          expect(linkFacts(together)).toEqual([]);
          for (const [first, then] of [
            [one, other],
            [other, one],
          ]) {
            await openWorkspace("adr355-pair-joined");
            await applyOps(buildWorld({ industry }, [first!]).ops);
            await applyOps(joinWorld([then!]).ops);
            const world = worlds()[0]!;
            const names = Object.keys(world.tables).filter(
              (name) => !Object.hasOwn(SAMPLE_CONCEPTS.tables, name),
            );
            for (const name of names)
              expect([name, table(name).mockData]).toEqual([
                name,
                together[name],
              ]);
            expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
          }
        }
    }, 180_000);
  },
);

it("a model alone holds what it says of its months", () => {
  for (const [id, facts] of [
    ["sales", salesFacts],
    ["finance", financeFacts],
  ] as const)
    for (const seed of [1, 2, 3]) {
      const made = buildWorld(
        { industry: "manufacturing", size: "medium", seed },
        SAMPLE_MODELS.filter((model) => model.id === id),
      );
      const rows = Object.fromEntries(
        Object.entries(made.tables).map(([name, { collectionId }]) => [
          name,
          (made.ops as Create[]).find((op) => op.id === collectionId)!
            .rows as Row[],
        ]),
      );
      expect([id, seed, facts(rows, "2026-12-31")]).toEqual([id, seed, []]);
    }
});

it("a second contract of one opportunity is one violation", async () => {
  for (const order of [
    ["sales", "finance"],
    ["finance", "sales"],
  ]) {
    await openWorkspace("adr355-links-max");
    const [first, then] = order.map((id) =>
      SAMPLE_MODELS.filter((model) => model.id === id),
    );
    await applyOps(
      buildWorld({ industry: "manufacturing", size: "medium" }, first!).ops,
    );
    await applyOps(joinWorld(then!).ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    const contracts = table("contracts");
    const field = fieldOf("contracts", "opportunity")!;
    const { opportunity } = contracts.mockData.find((row) => row.opportunity)!;
    await applyOps([
      {
        op: "set_cell",
        collectionId: contracts.id,
        rowIndex: contracts.mockData.findIndex((row) => !row.opportunity),
        fieldId: field.id!,
        value: opportunity,
      } as DataOp,
    ]);
    const result = checked();
    expect(result.violation).toBe(1);
    expect(result.items[0]).toMatchObject({ code: "maximum" });
  }
});
