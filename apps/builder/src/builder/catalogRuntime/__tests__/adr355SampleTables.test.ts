import "fake-indexeddb/auto";
import { writeFileSync } from "node:fs";
import { CHART_ROLE_DEFS } from "@composition/rendering";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import type { DataBindingRef } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBoundRows } from "../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import {
  dateAxisRoleAccepts,
  dateAxisRolesOf,
} from "../../../../../../packages/shared/src/collections/dateAxisRoles";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import {
  ALL_MODELS,
  INVENTORY,
  LARGE_ROWS,
  OPERATIONS,
} from "../../panels/datatable/presets/world/__tests__/support/modelTables";
import { withSyntheticRows } from "../../panels/datatable/presets/world/__tests__/support/syntheticRows";
import { buildSampleChange } from "../../panels/datatable/presets/world/build";
import { SAMPLE_CONCEPT_TABLES } from "../../panels/datatable/presets/world/concepts";
import type {
  SampleIndustryId,
  SampleModel,
} from "../../panels/datatable/presets/world/types";
import { chartBindingColumns } from "../chartRoleReconcile";
import {
  applyOps,
  checked,
  collectionsOf,
  formulaField,
  openWorkspace,
  tables,
} from "./support/sampleWorldHarness";

/**
 * ADR-355 Phase 0 (G0) — the 79 tables' declarations through the real document check, and what
 * making them costs. Rows are synthetic: they say how much, never what (`syntheticRows.ts`).
 */
type Create = Extract<DataOp, { op: "create_collection" }>;
const build = (
  industry: SampleIndustryId,
  models: readonly SampleModel[] = ALL_MODELS.filter((model) =>
    model.industries.includes(industry),
  ),
) =>
  buildSampleChange(
    {
      industry,
      size: "structure",
      seed: 1,
      refDate: "2026-12-31",
      locale: "ko",
    },
    models,
    { newId: () => "a1b2c3d4-0000-4000-8000-000000000000" },
  );
const creates = (ops: readonly DataOp[]) => ops as Create[];

// (Without it a formula's definition is not checked and the graph takes it for a leaf: the check
//  would pass without looking.)
beforeAll(async () => {
  await loadFormulaEngine();
});

describe("ADR-355 G0 — every declaration, no rows", () => {
  it.each([
    ["manufacturing", 79],
    ["enterprise", 72],
    ["logistics", 72],
    ["infrastructure", 65],
    ["defense", 65],
  ] as const)("%s: %i tables in one step", async (industry, count) => {
    const workspace = await openWorkspace(`adr355-${industry}`);
    const before = workspace.runtime.graph.revision;
    const { ops } = build(industry);
    await applyOps(ops);
    expect(workspace.runtime.graph.revision).toBe(before + 1);
    expect(collectionsOf(workspace)).toHaveLength(count);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    // (A reference without rules is not checked — every one has them.)
    const references = creates(ops).flatMap((op) =>
      op.schema.filter((field) => field.reference),
    );
    expect(references.length).toBeGreaterThan(80);
    expect(references.filter((field) => !field.reference!.constraints)).toEqual(
      [],
    );
    workspace.undo();
    await workspace.runtime.settled();
    expect(collectionsOf(workspace)).toHaveLength(0);
  });

  it("the shared tables are 14 and the models' are 65", () => {
    expect(SAMPLE_CONCEPT_TABLES).toHaveLength(14);
    const names = ALL_MODELS.flatMap((model) => Object.keys(model.tables));
    expect(names).toHaveLength(65);
    expect(Object.keys(LARGE_ROWS).sort()).toEqual(
      [...SAMPLE_CONCEPT_TABLES, ...names].sort(),
    );
    expect(Math.max(...Object.values(LARGE_ROWS))).toBeLessThanOrEqual(1000);
  });

  it("a reference shows a name or a number, never a unit: every table has its title", () => {
    for (const op of creates(build("manufacturing").ops)) {
      const title = op.schema.find((field) => field.id === op.titleField);
      const key = op.schema.find((field) => field.id === op.keyField);
      const targeted = creates(build("manufacturing").ops).some((other) =>
        other.schema.some((field) => field.reference?.collectionId === op.id),
      );
      if (targeted) expect([op.name, !!title]).toEqual([op.name, true]);
      expect(title?.id === key?.id || title?.key !== "unit").toBe(true);
    }
  });

  it("a table's number is called after the table, as the industry calls it", () => {
    const keyOf = (industry: "manufacturing" | "defense", table: string) => {
      const op = creates(build(industry).ops).find((item) =>
        item.id!.endsWith(`-${table}`),
      )!;
      return op.schema.find((field) => field.id === op.keyField)!.label;
    };
    expect(keyOf("manufacturing", "stockDocs")).toBe("입출고 문서 번호");
    expect(keyOf("defense", "stockDocs")).toBe("수불 문서 번호");
    expect(keyOf("defense", "opRecords")).toBe("비행 기록 번호");
    expect(keyOf("defense", "people")).toBe("군번");
  });

  it("controls: an aggregate over two steps · of an aggregate · a sum of what a limit leaves is refused", async () => {
    const lines = INVENTORY.tables.stockLines!;
    const changed = (
      name: string,
      rollup: NonNullable<(typeof lines.fields)[string]["rollup"]>,
    ): SampleModel => ({
      ...INVENTORY,
      sharedFields: {
        ...INVENTORY.sharedFields,
        partners: { [name]: { type: "number", label: ["x", "x"], rollup } },
      },
    });
    for (const [code, model] of [
      [
        // The lines point at the document, not at the document's partner.
        "ROLLUP_REFERENCE_INVALID",
        changed("lineTotal", {
          from: { collectionId: "§stockLines", field: "§stockLines.doc" },
          fn: "sum",
          field: "§stockLines.amount",
        }),
      ],
      [
        "ROLLUP_OF_ROLLUP",
        changed("docTotal", {
          from: { collectionId: "§stockDocs", field: "§stockDocs.partner" },
          fn: "sum",
          field: "§stockDocs.total",
        }),
      ],
      [
        "ROLLUP_LIMIT_FN",
        {
          ...INVENTORY,
          sharedFields: {
            items: {
              leftTotal: {
                type: "number",
                label: ["x", "x"],
                rollup: {
                  from: { collectionId: "§stock", field: "§stock.item" },
                  fn: "sum",
                  field: "§stock.left",
                },
              },
            },
          },
        } satisfies SampleModel,
      ],
    ] as const) {
      const workspace = await openWorkspace("adr355-control");
      await expect(
        applyOps(build("defense", [model]).ops),
      ).rejects.toMatchObject({ code });
      expect(collectionsOf(workspace)).toHaveLength(0);
    }
  });

  it("no key · identifier field is named like a chart role's default column (breakdown §10)", () => {
    const defaults = new Set(
      Object.values(CHART_ROLE_DEFS).flatMap((def) =>
        def.defaultField ? [def.defaultField] : [],
      ),
    );
    expect(defaults.has("value")).toBe(true);
    const named = creates(build("manufacturing").ops).flatMap((op) =>
      op.schema
        .filter((field) => field.id === op.keyField || field.role)
        .filter((field) => defaults.has(field.key))
        .map((field) => `${op.name}.${field.key}`),
    );
    expect(named).toEqual([]);
  });
});

describe("ADR-355 G0 — what a component reads of them", () => {
  it("a chart's columns hold derived fields and a reference's path", async () => {
    const workspace = await openWorkspace("adr355-chart");
    const { ops, tables: made } = build("defense", [OPERATIONS]);
    await applyOps(ops);
    const columns = chartBindingColumns(workspace.runtime.graph, {
      collectionId: `data:collection:${made.assets!.collectionId}`,
      fieldMap: {},
    } as unknown as DataBindingRef)!;
    const keys = columns.map((column) => column.key);
    expect(keys).toEqual(
      expect.arrayContaining(["openWorkCount", "inspectionLevel"]),
    );
    expect(columns.find((column) => column.key === "openWorkCount")!.type).toBe(
      "number",
    );
    expect(
      columns.some(
        (column) =>
          column.id?.startsWith(made.assets!.fieldIds.org!) &&
          column.id.endsWith(made.orgs!.fieldIds.name!),
      ),
    ).toBe(true);
  });

  it("maintenance work fills every Gantt role the design names", () => {
    const work = creates(build("defense", [OPERATIONS]).ops).find((op) =>
      op.id!.endsWith("-workOrders"),
    )!;
    const typeOf = (key: string) =>
      work.schema.find((field) => field.key === key)!;
    const roles = {
      start: "start",
      end: "end",
      title: "name",
      color: "status",
      resource: "owner",
      progress: "progress",
      predecessors: "predecessors",
      baselineStart: "baselineStart",
      baselineEnd: "baselineEnd",
    } as const;
    for (const [role, key] of Object.entries(roles)) {
      expect(dateAxisRolesOf("Gantt")).toContain(role);
      const field = typeOf(key);
      expect(
        dateAxisRoleAccepts(
          role as keyof typeof roles,
          field.type,
          !!field.options,
        ),
        role,
      ).toBe(true);
    }
    expect(typeOf("parent").reference!.hierarchy).toBeDefined();
  });

  it("derived columns are grouped and summed again by a view", async () => {
    await openWorkspace("adr355-regroup");
    await applyOps([
      {
        op: "create_collection",
        id: "docs",
        name: "docs",
        keyField: "d-id",
        schema: [
          { id: "d-id", key: "id", type: "string" },
          { id: "d-kind", key: "kind", type: "string" },
          {
            id: "d-total",
            key: "total",
            type: "number",
            rollup: {
              from: { collectionId: "lines", field: "l-doc" },
              fn: "sum",
              field: "l-amount",
            },
          },
          formulaField("d-twice", "twice", "'d-total' * 2"),
        ],
        rows: [
          { id: "d1", kind: "in" },
          { id: "d2", kind: "in" },
          { id: "d3", kind: "out" },
        ],
      },
      {
        op: "create_collection",
        id: "lines",
        name: "lines",
        keyField: "l-id",
        schema: [
          { id: "l-id", key: "id", type: "string" },
          {
            id: "l-doc",
            key: "doc",
            type: "reference",
            reference: {
              collectionId: "docs",
              keyField: "d-id",
              constraints: {},
            },
          },
          { id: "l-amount", key: "amount", type: "number" },
        ],
        rows: [
          { id: "l1", doc: "d1", amount: 10 },
          { id: "l2", doc: "d2", amount: 5 },
          { id: "l3", doc: "d3", amount: 7 },
        ],
      },
    ]);
    const bound = catalogBoundRows(
      {
        collectionId: "data:collection:docs",
        fieldMap: {},
        query: {
          values: {},
          queries: [
            {
              where: { id: "w", op: "and", items: [] },
              groupBy: [["data:field:d-kind"]],
              aggregates: [
                { fn: "sum", field: ["data:field:d-total"], as: "total" },
                { fn: "sum", field: ["data:field:d-twice"], as: "twice" },
              ],
            },
          ],
        },
      } as never,
      tables() as never,
      "records",
    );
    expect(JSON.stringify(bound)).toContain('"total":15');
    expect(JSON.stringify(bound)).toContain('"twice":30');
  });
});

describe("ADR-355 G0 — the cost of 「크게」", () => {
  it("makes and checks 79 tables with the target rows (times go to `ADR355_G0`, not judged)", async () => {
    const workspace = await openWorkspace("adr355-large");
    const { ops } = build("manufacturing");
    const times: Record<string, number[]> = {
      apply: [],
      check: [],
      cells: [],
      undo: [],
    };
    const filled = withSyntheticRows(ops, (table) => LARGE_ROWS[table]!);
    const rows = creates(filled).reduce((sum, op) => sum + op.rows!.length, 0);
    for (let run = 0; run < 5; run += 1) {
      const timed = async (name: string, work: () => unknown) => {
        const start = performance.now();
        await work();
        times[name]!.push(Math.round(performance.now() - start));
      };
      await timed("apply", () => applyOps(filled));
      let result!: ReturnType<typeof checked>;
      await timed("check", () => (result = checked()));
      expect(result.items.slice(0, 5)).toEqual([]);
      expect(result).toMatchObject({ violation: 0, unknown: 0 });
      expect(result.valid).toBeGreaterThan(80);
      // (사용자 결정 11 (b) — a value on each row of a table that is already there.)
      const lines = creates(filled).find((op) =>
        op.id!.endsWith("-stockDocs"),
      )!;
      await timed("cells", () =>
        applyOps(
          lines.rows!.map((_, rowIndex) => ({
            op: "set_cell",
            collectionId: lines.id!,
            rowIndex,
            fieldId: lines.schema.find((field) => field.key === "date")!.id!,
            value: "2026-01-01",
          })),
        ),
      );
      await timed("undo", async () => {
        workspace.undo();
        workspace.undo();
        await workspace.runtime.settled();
      });
      expect(collectionsOf(workspace)).toHaveLength(0);
    }
    const report = JSON.stringify({
      tables: ops.length,
      rows,
      megabytes: +(JSON.stringify(filled).length / 1e6).toFixed(1),
      ...times,
    });
    if (process.env.ADR355_G0) writeFileSync(process.env.ADR355_G0, report);
    expect(rows).toBeGreaterThan(30_000);
  }, 120_000);
});
