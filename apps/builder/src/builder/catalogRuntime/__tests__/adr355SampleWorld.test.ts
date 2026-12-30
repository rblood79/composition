import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type { CollectionEntry } from "../../../../../../packages/shared/src/catalog/document/types";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { COVER_MODEL } from "../../panels/datatable/presets/world/__tests__/support/coverModel";
import {
  buildSampleChange,
  leftName,
  SAMPLE_NAME_PLACES,
  type SampleNamePlace,
} from "../../panels/datatable/presets/world/build";
import {
  SAMPLE_CONCEPT_TABLES,
  SAMPLE_CONCEPTS,
} from "../../panels/datatable/presets/world/concepts";
import {
  SAMPLE_READY_INDUSTRIES,
  sampleContent,
} from "../../panels/datatable/presets/world/industries";
import { findSampleWorlds } from "../../panels/datatable/presets/world/mark";
import { SAMPLE_MODELS } from "../../panels/datatable/presets/world/models";
import type {
  SampleModel,
  SampleWorldInput,
} from "../../panels/datatable/presets/world/types";
import { CatalogStorage } from "../storage";
import {
  applyOps,
  checked,
  collectionsOf,
  openWorkspace,
  readRows,
  tables,
} from "./support/sampleWorldHarness";

/** ADR-355 G1 — the shared concepts' 14 tables in a real document. */
type Create = Extract<DataOp, { op: "create_collection" }>;
const input = (
  overrides: Partial<SampleWorldInput> = {},
): SampleWorldInput => ({
  industry: "defense",
  size: "small",
  seed: 1,
  refDate: "2026-12-31",
  locale: "ko",
  ...overrides,
});
const newId = () => crypto.randomUUID();
const build = (
  overrides: Partial<SampleWorldInput> = {},
  models: readonly SampleModel[] = [],
) =>
  buildSampleChange(input(overrides), models, {
    newId,
    takenNames: new Set(tables().map((table) => table.name)),
  });
const found = () => findSampleWorlds(tables(), SAMPLE_CONCEPT_TABLES);

beforeAll(async () => {
  await loadFormulaEngine();
});

describe.each(SAMPLE_READY_INDUSTRIES)(
  "ADR-355 G1 — %s in a document",
  (industry) => {
    it.each([
      ["small", "ko"],
      ["medium", "en"],
      ["large", "ko"],
    ] as const)(
      "%s · %s: one step, the check passes, one undo",
      async (size, locale) => {
        const workspace = await openWorkspace("adr355-world");
        const before = workspace.runtime.graph.revision;
        const made = build({ industry, size, locale });
        expect(leftName(made)).toBeUndefined();
        await applyOps(made.ops);
        expect(workspace.runtime.graph.revision).toBe(before + 1);
        expect(collectionsOf(workspace)).toHaveLength(14);
        const result = checked();
        expect(result.items.slice(0, 5)).toEqual([]);
        expect(result).toMatchObject({ violation: 0, unknown: 0 });
        // (Every reference was judged: as many rules as references, and none passed over.)
        const references = (made.ops as Create[]).flatMap((op) =>
          op.schema.filter((field) => field.reference),
        );
        expect(references.every((field) => field.reference!.constraints)).toBe(
          true,
        );
        expect(result.valid).toBeGreaterThanOrEqual(references.length);
        workspace.undo();
        await workspace.runtime.settled();
        expect(collectionsOf(workspace)).toHaveLength(0);
        workspace.redo();
        await workspace.runtime.settled();
        expect(collectionsOf(workspace)).toHaveLength(14);
        expect(found()).toHaveLength(1);
      },
    );

    it("the derived cells read as the rows say", async () => {
      await openWorkspace("adr355-derived");
      const { ops, tables: made } = build({ industry, size: "medium" });
      await applyOps(ops);
      const rows = (name: string) => readRows(made[name]!.collectionId);
      const people = rows("people");
      const orgs = rows("orgs");
      for (const org of orgs)
        expect(org.headcount).toBe(
          people.filter((p) => p.org === org.code && p.status === "active")
            .length,
        );
      expect(new Set(orgs.map((org) => org.capacityLevel))).toContain("over");
      const components = rows("components");
      const items = new Map(rows("items").map((item) => [item.code, item]));
      for (const component of components) {
        const life = items.get(component.item)!.lifeHours as number | undefined;
        expect(component.hoursLevel).toEqual(
          life === undefined
            ? null
            : expect.stringMatching(/normal|warn|action|over/),
        );
        if (life !== undefined)
          expect(component.hoursLeft as number).toBeCloseTo(
            life - (component.hours as number),
            6,
          );
      }
      const mounted = components.filter((row) => row.status === "mounted");
      for (const level of ["normal", "warn", "action"])
        expect(mounted.some((row) => row.hoursLevel === level)).toBe(true);
      expect(mounted.some((row) => row.hoursLevel === "over")).toBe(false);
      expect(
        components.some(
          (row) => row.status === "scrapped" && row.hoursLevel === "over",
        ),
      ).toBe(true);
      for (const asset of rows("assets"))
        expect(asset.inspectionLevel).toMatch(/normal|warn|action/);
      for (const item of items.values())
        expect(item.unitCount).toBe(
          components.filter((row) => row.item === item.code).length,
        );
    });

    it("「구조만」 makes the same tables with no rows", async () => {
      const workspace = await openWorkspace("adr355-structure");
      const { ops } = build({ industry, size: "structure" });
      await applyOps(ops);
      expect(collectionsOf(workspace)).toHaveLength(14);
      expect(tables().every((table) => table.mockData.length === 0)).toBe(true);
      expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
      expect(found()[0]!.input).toEqual(input({ industry, size: "structure" }));
    });
  },
);

describe("ADR-355 G1 — a broken row is found where it is", () => {
  it.each([
    ["people", "org", "missing"],
    ["users", "person", "maximum"],
    ["assets", "root", "missing"],
    ["components", "item", "missing"],
    ["orgs", "head", "missing"],
    ["partnerContacts", "partner", "missing"],
  ] as const)("%s.%s → %s", async (table, field, code) => {
    await openWorkspace("adr355-broken");
    const { ops, tables: made } = build();
    const op = (ops as Create[]).find(
      (item) => item.id === made[table]!.collectionId,
    )!;
    op.rows![3]![field] = code === "maximum" ? op.rows![4]![field] : "nobody";
    await applyOps(ops);
    const result = checked();
    expect(result.violation).toBe(1);
    expect(result.items[0]).toMatchObject({
      code,
      collectionId: made[table]!.collectionId,
      fieldId: made[table]!.fieldIds[field],
    });
  });
});

describe("ADR-355 G1 — names become ids", () => {
  it("every place a name can stand is used and none is left", async () => {
    const used = new Set<SampleNamePlace>();
    const workspace = await openWorkspace("adr355-names");
    const made = buildSampleChange(input(), [COVER_MODEL], {
      newId,
      onPlace: (place) => used.add(place),
    });
    expect([...SAMPLE_NAME_PLACES].filter((place) => !used.has(place))).toEqual(
      [],
    );
    expect(JSON.stringify(made)).not.toContain("§");
    await applyOps(made.ops);
    expect(collectionsOf(workspace)).toHaveLength(15);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    const [asset] = readRows(made.tables.assets!.collectionId);
    expect(asset).toMatchObject({ taskAmount: 63, lastTask: "task 0-1" });
    const task = tables().find(
      (table) => table.id === made.tables.tasks!.collectionId,
    )!;
    const place = task.schema.find((field) => field.key === "place")!;
    expect(place.titleField).toBe(place.children![0]!.id);
    expect(made.uses).toEqual([
      {
        component: "Timeline",
        collectionId: made.tables.tasks!.collectionId,
        roles: {
          start: made.tables.tasks!.fieldIds.start,
          value: [
            made.tables.tasks!.fieldIds.asset,
            made.tables.assets!.fieldIds.name,
          ],
        },
        template: {
          title: [
            made.tables.tasks!.fieldIds.item,
            made.tables.items!.fieldIds.name,
          ],
        },
        groupBy: made.tables.tasks!.fieldIds.unit,
      },
    ]);
  });

  it("an unknown name · another table's field · a derived value stops it before anything is made", () => {
    const tasks = COVER_MODEL.tables.tasks!;
    const withField = (field: (typeof tasks.fields)[string]): SampleModel => ({
      ...COVER_MODEL,
      tables: {
        tasks: { ...tasks, fields: { ...tasks.fields, extra: field } },
      },
    });
    for (const [code, model] of [
      [
        "NAME_UNKNOWN",
        withField({
          type: "reference",
          label: ["x", "x"],
          reference: {
            collectionId: "§nowhere",
            keyField: "§nowhere.id",
            constraints: {},
          },
        }),
      ],
      [
        "NAME_UNKNOWN",
        withField({
          type: "number",
          label: ["x", "x"],
          formula: "'§items.price' * 2",
        }),
      ],
      [
        "NAME_UNKNOWN",
        withField({
          type: "number",
          label: ["x", "x"],
          formula: "'§tasks.toString' * 2",
        }),
      ],
      ["NAME_LEFT", withField({ type: "string", label: ["§x", "§x"] })],
      [
        "ROW_FIELD_DERIVED",
        {
          ...COVER_MODEL,
          rows: () => ({ tasks: [{ id: "T-1", amount: 3 }] }),
        } satisfies SampleModel,
      ],
      [
        "ROW_FIELD_UNKNOWN",
        {
          ...COVER_MODEL,
          rows: () => ({ tasks: [{ id: "T-1", nothing: 3 }] }),
        } satisfies SampleModel,
      ],
      ["NAME_UNKNOWN", { ...COVER_MODEL, rows: () => ({ taks: [] }) }],
      ["NAME_UNKNOWN", { ...COVER_MODEL, rows: () => ({ items: [] }) }],
      [
        "FIELD_DUPLICATE",
        {
          ...COVER_MODEL,
          sharedFields: { items: { price: tasks.fields.price! } },
        },
      ],
      ["INDUSTRY_MISMATCH", { ...COVER_MODEL, industries: ["logistics"] }],
      ["TABLE_DUPLICATE", { ...COVER_MODEL, tables: { items: tasks } }],
    ] as const)
      expect(() => build({}, [model])).toThrow(
        expect.objectContaining({ code }),
      );
  });

  it("every name an industry gives stands on a table, a field or a choice there is", () => {
    const fieldsOf = (table: string) => {
      const all = [SAMPLE_CONCEPTS, ...SAMPLE_MODELS];
      const own = all.find((model) => Object.hasOwn(model.tables, table));
      return (
        own && {
          ...own.tables[table]!.fields,
          ...Object.assign(
            {},
            ...SAMPLE_MODELS.map((model) => model.sharedFields?.[table]),
          ),
        }
      );
    };
    for (const industry of SAMPLE_READY_INDUSTRIES) {
      const { names, options } = sampleContent(industry);
      const unknown = Object.keys(names).filter((name) => {
        const [, table, key, value] =
          /^§(\w+)(?:\.(\w+))?(?:=(\w+))?$/.exec(name) ?? [];
        const fields = fieldsOf(table ?? "");
        if (!fields || !key) return !fields;
        const own = fields[key]?.options;
        const choices =
          own && typeof own === "object" && "content" in own
            ? options[own.content as keyof typeof options]
            : own;
        return value
          ? !Array.isArray(choices) ||
              !choices.some(
                (choice: { value: string }) => choice.value === value,
              )
          : !fields[key];
      });
      expect(unknown).toEqual([]);
    }
  });

  it("a refused change leaves no table", async () => {
    const workspace = await openWorkspace("adr355-refused");
    const { ops } = build();
    const last = ops.at(-1) as Create;
    last.keyField = "none";
    await expect(applyOps(ops)).rejects.toMatchObject({
      code: "KEY_FIELD_MISSING",
    });
    expect(collectionsOf(workspace)).toHaveLength(0);
  });

  it("the industries' tables have one structure — the names and the listed choices differ", () => {
    // (The choices an industry fills — `SampleContentOptions`.)
    const CONTENT = new Set([
      "orgs.kind",
      "people.grade",
      "people.qualification",
      "items.model",
      "items.system",
      "assets.kind",
      "partners.industry",
    ]);
    const shape = (industry: SampleWorldInput["industry"]) => {
      const { ops, world } = build({ industry, size: "structure" });
      return (ops as Create[]).map((op) => {
        const table = op.id!.slice(world.length + 1);
        return JSON.stringify(
          {
            keyField: op.keyField,
            titleField: op.titleField,
            periods: op.periods?.map(({ label: _label, ...rest }) => rest),
            schema: op.schema.map((field) => ({
              ...field,
              label: undefined,
              semantic: field.semantic
                ? Object.keys(field.semantic)
                : undefined,
              options: CONTENT.has(`${table}.${field.key}`)
                ? "content"
                : field.options?.map((option) => ({
                    ...option,
                    label: undefined,
                  })),
            })),
          },
          null,
          1,
        ).replaceAll(world, "world");
      });
    };
    expect(shape("defense")).toEqual(shape("manufacturing"));
    const names = (industry: SampleWorldInput["industry"]) =>
      (build({ industry, size: "structure" }).ops as Create[]).map(
        (op) => op.name,
      );
    expect(names("defense")).not.toEqual(names("manufacturing"));
  });
});

describe("ADR-355 G1 — the world is found again", () => {
  it("after save and reopen, with what it was made from", async () => {
    const storage = new CatalogStorage(indexedDB, `adr355-${Math.random()}`);
    const workspace = await openWorkspace("adr355-find", { storage });
    const library = await buildCodeCatalogLibrary();
    await storage.create(workspace.runtime.graph.exportDocument(), library);
    const made = build({ seed: 42, locale: "en" }, [COVER_MODEL]);
    await applyOps(made.ops);
    await workspace.runtime.save();
    const reopened = new CatalogGraph(
      await storage.load(workspace.runtime.graph.projectId, library),
      library,
    );
    const collections = Object.values(reopened.exportDocument().entries).filter(
      (entry): entry is CollectionEntry => entry.kind === "collection",
    );
    expect(findSampleWorlds(collections, SAMPLE_CONCEPT_TABLES)).toEqual([
      {
        world: made.world,
        input: input({ seed: 42, locale: "en" }),
        version: "1",
        tables: Object.fromEntries(
          Object.entries(made.tables).map(([name, table]) => [
            name,
            table.collectionId,
          ]),
        ),
      },
    ]);
  });

  it("not once a shared table's mark or the table itself is gone", async () => {
    await openWorkspace("adr355-lost");
    const { ops, tables: made } = build();
    await applyOps(ops);
    const { collectionId, fieldIds } = made.items!;
    await applyOps([
      {
        op: "update_field",
        collectionId,
        fieldId: fieldIds.code!,
        patch: { semantic: { name: "품목 코드", source: "우리 회사 용어집" } },
      },
    ]);
    expect(found()).toEqual([]);
  });

  it("two worlds from the same input are two, their names numbered together", async () => {
    await openWorkspace("adr355-two");
    const first = build();
    await applyOps(first.ops);
    const second = build();
    await applyOps(second.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    const worlds = found();
    expect(worlds.map((world) => world.world).sort()).toEqual(
      [first.world, second.world].sort(),
    );
    const ids = worlds.flatMap((world) => Object.values(world.tables));
    expect(new Set(ids).size).toBe(28);
    for (const [name, table] of Object.entries(first.tables))
      expect(second.tables[name]!.name).toBe(`${table.name} 2`);
    // (Neither points into the other.)
    for (const table of tables())
      for (const field of table.schema)
        if (field.reference)
          expect(field.reference.collectionId.split("-")[0]).toBe(
            table.id.split("-")[0],
          );
  });

  it("a person's copy of a table does not take the original's place", () => {
    const { ops, world } = build({ size: "structure" });
    const made = (ops as Create[]).map((op) => ({
      id: op.id!,
      keyField: op.keyField!,
      schema: op.schema,
    }));
    const copy = { ...made[0]!, id: "copied" };
    for (const list of [
      [copy, ...made],
      [...made, copy],
    ]) {
      const [only, ...rest] = findSampleWorlds(list, SAMPLE_CONCEPT_TABLES);
      expect(rest).toEqual([]);
      expect(only!.tables.orgs).toBe(`${world}-orgs`);
    }
  });

  it("a mark that does not read is no mark", () => {
    const { ops } = build({ size: "structure" });
    const made = (ops as Create[]).map((op) => ({
      id: op.id!,
      keyField: op.keyField!,
      schema: op.schema.map((field) => ({
        ...field,
        semantic: field.semantic?.source
          ? {
              ...field.semantic,
              source: field.semantic.source.replace("seed=1", "seed=x"),
            }
          : field.semantic,
      })),
    }));
    expect(findSampleWorlds(made, SAMPLE_CONCEPT_TABLES)).toEqual([]);
  });
});
