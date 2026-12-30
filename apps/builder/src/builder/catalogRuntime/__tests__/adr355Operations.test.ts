import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { operationFacts } from "../../panels/datatable/presets/world/__tests__/support/operationFacts";
import { SampleAppendError } from "../../panels/datatable/presets/world/build";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { OPERATIONS } from "../../panels/datatable/presets/world/operations";
import { bindCatalogDataStore } from "../catalogDataStore";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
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

/** ADR-355 G2 — operations and maintenance in a real document (breakdown §4.1 · §3.4). */
const REF = "2026-12-31";
const SEEDS = [1, 2, 3, 20261231, 987654321];
beforeAll(async () => {
  await loadFormulaEngine();
});

describe.each(SAMPLE_READY_INDUSTRIES)(
  "ADR-355 G2 — %s in a document",
  (industry) => {
    it.each(
      (["small", "medium", "large"] as const).flatMap((size) =>
        (["ko", "en"] as const).map((locale) => [size, locale] as const),
      ),
    )(
      "%s · %s: the check passes with every seed",
      async (size, locale) => {
        for (const seed of SEEDS) {
          await openWorkspace("adr355-ops");
          const made = buildWorld({ industry, size, locale, seed }, [
            OPERATIONS,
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

    it("joining the world gives the rows of making both at once, and touches no row there", async () => {
      for (const size of ["small", "large"] as const) {
        await openWorkspace("adr355-both");
        const both = buildWorld({ industry, size }, [OPERATIONS]);
        await applyOps(both.ops);
        const expected = storedRows(both);

        const workspace = await openWorkspace("adr355-join");
        const base = buildWorld({ industry, size }, []);
        await applyOps(base.ops);
        const before = JSON.stringify(tables().map((table) => table.mockData));
        const revision = workspace.runtime.graph.revision;
        const joined = joinWorld([OPERATIONS]);
        await applyOps(joined.ops);
        expect(workspace.runtime.graph.revision).toBe(revision + 1);
        expect(storedRows(joined)).toEqual(expected);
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
        expect(Object.keys(worlds()[0]!.tables)).toHaveLength(22);
        workspace.undo();
        await workspace.runtime.settled();
        expect(collectionsOf(workspace)).toHaveLength(14);
        expect(
          tables()
            .flatMap((table) => table.schema)
            .some((field) => field.key === "openWorkCount"),
        ).toBe(false);
      }
    }, 120_000);

    it("「구조만」 joins with no rows", async () => {
      await openWorkspace("adr355-join-structure");
      await applyOps(buildWorld({ industry, size: "structure" }, []).ops);
      await applyOps(joinWorld([OPERATIONS]).ops);
      expect(tables()).toHaveLength(22);
      expect(tables().every((table) => !table.mockData.length)).toBe(true);
      expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    });
  },
);

it("the derived cells on the shared tables read as the rows say", async () => {
  await openWorkspace("adr355-ops-derived");
  const made = buildWorld({ size: "medium" }, [OPERATIONS]);
  await applyOps(made.ops);
  const read = (name: string) => readRows(made.tables[name]!.collectionId);
  const [work, records, inspections, mounts, placements] = [
    "workOrders",
    "opRecords",
    "inspections",
    "mounts",
    "placements",
  ].map(read) as Record<string, unknown>[][];
  for (const asset of read("assets")) {
    expect(asset.openWorkCount).toBe(
      work!.filter((row) => row.asset === asset.code && row.status !== "done")
        .length,
    );
    const last = (rows: Record<string, unknown>[], key: string) =>
      rows
        .filter((row) => row.asset === asset.code)
        .map((row) => String(row[key]))
        .sort()
        .at(-1);
    expect(asset.lastUsedOn).toBe(last(records!, "date"));
    const latest = last(inspections!, "date");
    if (latest)
      expect(
        inspections!
          .filter((row) => row.asset === asset.code && row.date === latest)
          .map((row) => row.condition),
      ).toContain(asset.lastCondition);
  }
  for (const component of read("components"))
    expect(component.mountCount).toBe(
      mounts!.filter((row) => row.component === component.serial).length,
    );
  for (const spot of read("locations"))
    expect(spot.assetsNow).toBe(
      placements!.filter((row) => row.spot === spot.code && !row.end).length,
    );
  for (const row of work!)
    if (row.actualHours === undefined || row.actualHours === null)
      expect(row.hoursGap ?? null).toBeNull();
    else
      expect(row.hoursGap).toBe(
        (row.actualHours as number) - (row.plannedHours as number),
      );
});

it("one broken value is one violation where it is", async () => {
  for (const [table, field, code] of [
    ["placements", "asset", "missing"],
    ["mounts", "host", "missing"],
    ["opRecords", "schedule", "maximum"],
    ["opSchedules", "operator", "missing"],
    ["workOrders", "place", "missing"],
  ] as const) {
    await openWorkspace("adr355-ops-broken");
    const made = buildWorld({}, [OPERATIONS]);
    const op = (made.ops as Create[]).find(
      (item) => item.id === made.tables[table]!.collectionId,
    )!;
    op.rows![3]![field] = code === "maximum" ? op.rows![4]![field] : "nobody";
    await applyOps(made.ops);
    const result = checked();
    expect([table, result.violation]).toEqual([table, 1]);
    expect(result.items[0]).toMatchObject({
      code,
      fieldId: made.tables[table]!.fieldIds[field],
    });
  }
});

describe("ADR-355 G2 — a document someone edited (breakdown §3.4)", () => {
  /** A world with no model, edited; the join from it. */
  const edited = async (
    edit: (
      made: ReturnType<typeof buildWorld>,
      rows: (table: string) => Record<string, unknown>[],
    ) => DataOp[],
  ) => {
    const workspace = await openWorkspace("adr355-edited");
    const made = buildWorld({}, []);
    await applyOps(made.ops);
    const rows = (table: string) =>
      tables().find((item) => item.id === made.tables[table]!.collectionId)!
        .mockData as Record<string, unknown>[];
    await applyOps(edit(made, rows));
    return { workspace, made, rows };
  };
  const cell = (
    made: ReturnType<typeof buildWorld>,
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
      joinWorld([OPERATIONS]);
    } catch (error) {
      if (error instanceof SampleAppendError) return error.mismatches;
      throw error;
    }
    return undefined;
  };

  it.each([
    [
      "a component's hours",
      "value",
      "components",
      "hours",
      (rows: Record<string, unknown>[]) => (rows[2]!.hours as number) + 5,
    ],
    ["an asset's place", "value", "assets", "location", () => "L-1"],
    [
      "a person's qualification",
      "value",
      "people",
      "qualification",
      () => "inspector",
    ],
    ["a key", "key", "assets", "code", () => "OTHER-1"],
  ] as const)(
    "%s changed → refused, nothing made",
    async (_name, kind, table, field, value) => {
      const { workspace, made } = await edited((made, rows) => {
        const at =
          table === "people"
            ? rows("people").findIndex(
                (row) => row.jobFamily === "operations" && row.qualification,
              )
            : table === "components"
              ? 2
              : 0;
        return [cell(made, table, at, field, value(rows(table)))];
      });
      const revision = workspace.runtime.graph.revision;
      expect(refusal()).toEqual([
        expect.objectContaining({ kind, table: made.tables[table]!.name }),
      ]);
      expect(workspace.runtime.graph.revision).toBe(revision);
      expect(tables()).toHaveLength(14);
    },
  );

  it("a row with the same key → refused; with a new key → joined, and the facts hold", async () => {
    const copy =
      (code?: string) =>
      (
        made: ReturnType<typeof buildWorld>,
        rows: (table: string) => Record<string, unknown>[],
      ) => [
        {
          op: "insert_rows",
          collectionId: made.tables.assets!.collectionId,
          rows: [
            {
              ...rows("assets")[0]!,
              ...(code ? { code, root: undefined } : {}),
            },
          ],
        } as DataOp,
      ];
    await edited(copy());
    expect(refusal()).toEqual([
      expect.objectContaining({
        kind: "key",
        rows: 2,
        key: expect.any(String),
      }),
    ]);

    await edited(copy("ZZ-900"));
    const joined = joinWorld([OPERATIONS]);
    await applyOps(joined.ops);
    expect(tables()).toHaveLength(22);
    expect(operationFacts(storedRows(joined), REF)).toEqual([]);
  });

  it("control: joined without the comparison, the copied key leaves references unread", async () => {
    const { made, rows } = await edited((made, rows) => [
      {
        op: "insert_rows",
        collectionId: made.tables.assets!.collectionId,
        rows: [{ ...rows("assets")[0]! }],
      } as DataOp,
    ]);
    const original = rows("assets").slice(0, -1);
    const joined = (
      await import("../../panels/datatable/presets/world/build")
    ).buildSampleChange(worldInput(), [OPERATIONS], {
      newId: () => crypto.randomUUID(),
      existing: {
        found: worlds()[0]!,
        // (Shown the table as it was: the comparison sees nothing.)
        tables: tables().map((table) =>
          table.id === made.tables.assets!.collectionId
            ? { ...table, mockData: original }
            : table,
        ),
      },
    });
    await applyOps(joined.ops);
    expect(checked().items.some((item) => item.code === "ambiguous")).toBe(
      true,
    );
  });

  it("what the model does not rest on may differ: names, texts, a field added or renamed", async () => {
    await edited((made) => [
      cell(made, "assets", 0, "name", "우리 1호기"),
      cell(made, "locations", 0, "address", "서울"),
      cell(made, "items", 0, "price", 1),
      {
        op: "update_collection",
        collectionId: made.tables.assets!.collectionId,
        patch: { name: "우리 항공기" },
      } as DataOp,
      {
        op: "update_field",
        collectionId: made.tables.assets!.collectionId,
        fieldId: made.tables.assets!.fieldIds.location!,
        patch: { key: "whereNow" },
      } as DataOp,
      {
        op: "add_field",
        collectionId: made.tables.assets!.collectionId,
        field: { id: "mine", key: "memo", type: "string" },
      } as DataOp,
    ]);
    const joined = joinWorld([OPERATIONS]);
    await applyOps(joined.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(operationFacts(storedRows(joined), REF)).toEqual([]);
    expect(joined.tables.assets).toMatchObject({
      name: "우리 항공기",
      created: false,
    });
  });

  it("a unit declared another way · a choice removed · a field gone · a key taken → refused", async () => {
    const field = (
      made: ReturnType<typeof buildWorld>,
      table: string,
      key: string,
      patch: object,
    ) =>
      ({
        op: "update_field",
        collectionId: made.tables[table]!.collectionId,
        fieldId: made.tables[table]!.fieldIds[key]!,
        patch,
      }) as DataOp;
    for (const [kind, ops] of [
      [
        "declaration",
        (made) => [
          field(made, "components", "initialHours", { unit: { text: "min" } }),
        ],
      ],
      [
        "declaration",
        (made) => {
          const table = tables().find(
            (item) => item.id === made.tables.people!.collectionId,
          )!;
          const options = table.schema.find(
            (item) => item.key === "availability",
          )!.options!;
          return [
            field(made, "people", "availability", {
              options: options.slice(1),
            }),
          ];
        },
      ],
      [
        "field",
        (made) => [
          {
            op: "remove_field",
            collectionId: made.tables.components!.collectionId,
            fieldId: made.tables.components!.fieldIds.initialCycles!,
          } as DataOp,
        ],
      ],
      [
        "keyTaken",
        (made) => [
          {
            op: "add_field",
            collectionId: made.tables.assets!.collectionId,
            field: { id: "mine", key: "openWorkCount", type: "number" },
          } as DataOp,
        ],
      ],
    ] as [string, (made: ReturnType<typeof buildWorld>) => DataOp[]][]) {
      await edited(ops);
      expect(refusal()?.map((item) => item.kind)).toEqual([kind]);
    }
  });

  it("a stored field made a computed one → refused (its old values are still in the rows)", async () => {
    await edited((made) => {
      const { collectionId, fieldIds } = made.tables.components!;
      return [
        {
          op: "update_field",
          collectionId,
          fieldId: fieldIds.hours!,
          patch: { formula: `'${fieldIds.initialHours}' * 2` },
        } as DataOp,
      ];
    });
    expect(refusal()?.map((item) => item.kind)).toEqual(["declaration"]);
  });

  it("the same model again → refused; a second world's tables take its number", async () => {
    await openWorkspace("adr355-again");
    await applyOps(buildWorld({}, [OPERATIONS]).ops);
    expect(new Set(refusal()?.map((item) => item.kind))).toEqual(
      new Set(["present"]),
    );
    await applyOps(buildWorld({}, []).ops);
    const at = worlds().findIndex(
      (world) => Object.keys(world.tables).length === 14,
    );
    const joined = joinWorld([OPERATIONS], at);
    await applyOps(joined.ops);
    expect(joined.tables.placements!.name).toMatch(/ 2$/);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
  });

  it("after save and reopen it still fits", async () => {
    const storage = new CatalogStorage(indexedDB, `adr355-${Math.random()}`);
    const workspace = await openWorkspace("adr355-reopen", { storage });
    const library = await buildCodeCatalogLibrary();
    await storage.create(workspace.runtime.graph.exportDocument(), library);
    await applyOps(buildWorld({ size: "medium", locale: "en" }, []).ops);
    await workspace.runtime.save();
    const reopened = new CatalogWorkspace(
      new CatalogGraph(
        await storage.load(workspace.runtime.graph.projectId, library),
        library,
      ),
      storage,
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1200, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    bindCatalogDataStore(reopened);
    const joined = joinWorld([OPERATIONS]);
    await applyOps(joined.ops);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(operationFacts(storedRows(joined), REF)).toEqual([]);
  });
});
