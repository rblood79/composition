import "fake-indexeddb/auto";
import {
  CHART_ROLE_KEYS,
  CHART_TYPES,
  reconcileChartRoles,
} from "@composition/rendering";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { SAMPLE_READY_INDUSTRIES } from "../../panels/datatable/presets/world/industries";
import { sampleModelsOf } from "../../panels/datatable/presets/world/models";
import { chartBindingColumns } from "../chartRoleReconcile";
import type {
  DataBindingRef,
  NodeEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  addView,
  insertNodes,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { applyOps, buildWorld, type Create } from "./support/sampleWorldBuild";
import { collectionsOf, openWorkspace } from "./support/sampleWorldHarness";

/** ADR-355 G5 — no kind of Chart takes a sample table's key by itself (breakdown §10). */
describe.each(SAMPLE_READY_INDUSTRIES)("ADR-355 — %s", (industry) => {
  it("every kind over every table: the roles it takes are no key · identifier · audit", () => {
    const { ops } = buildWorld(
      { industry, size: "structure" },
      sampleModelsOf(industry),
    );
    let taken = 0;
    for (const op of (ops as Create[]).filter(
      (one) => one.op === "create_collection",
    )) {
      const collection = { ...op, kind: "collection", mockData: [] };
      const columns = chartBindingColumns(
        { getEntry: () => collection } as never,
        { collectionId: op.id, fieldMap: {} } as never,
      )!.filter((column) => !column.label);
      const kept = new Set(
        op.schema.flatMap((field) =>
          field.id === op.keyField || field.role ? [`#${field.id}`] : [],
        ),
      );
      for (const chartType of CHART_TYPES) {
        const patch = reconcileChartRoles({ props: { chartType }, columns });
        for (const role of CHART_ROLE_KEYS)
          for (const ref of [patch[role] ?? []].flat()) {
            taken += 1;
            expect([op.name, chartType, role, kept.has(String(ref))]).toEqual([
              op.name,
              chartType,
              role,
              false,
            ]);
          }
      }
    }
    expect(taken).toBeGreaterThan(1_000);
  });
});

/** A new Chart carries its origin's default names: what is stored after it is connected. */
describe("ADR-355 — a new Chart connected in a document", () => {
  const NODE = "project:node:chart";
  const start = async (props: Record<string, unknown> = {}) => {
    const workspace = await openWorkspace("adr355-chart-auto");
    const { graph } = workspace.runtime;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: "project:node:home-body" as never },
        entries: [
          {
            kind: "node",
            id: NODE,
            definitionId: catalogPaletteDefinitionId(graph.library, "Chart"),
            children: [],
            props: Object.fromEntries(
              Object.entries(props).map(([key, value]) => [
                key,
                { kind: "set", value },
              ]),
            ),
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as never,
        ],
        rootIds: [NODE as never],
        newId: workspace.newId,
      }),
    );
    const connect = (binding: Partial<DataBindingRef>) => {
      workspace.execute(
        catalogBindingCommand(
          [{ kind: "node", id: NODE as never }],
          { fieldMap: {}, ...binding } as DataBindingRef,
          workspace.newId,
        ),
      );
      const { metric, dimension } = (graph.getEntry(NODE as never) as NodeEntry)
        .props as Record<string, { value?: unknown } | undefined>;
      return { metric: metric?.value, dimension: dimension?.value };
    };
    return { workspace, connect };
  };
  const table = (id: string, keyField: string | undefined, numbers: string[]) =>
    ({
      op: "create_collection",
      id,
      name: id,
      ...(keyField ? { keyField } : {}),
      schema: [
        ...numbers.map((key) => ({ id: `n-${key}`, key, type: "number" })),
        { id: "n-category", key: "category", type: "string" },
      ],
      rows: [
        Object.fromEntries([...numbers, "category"].map((key) => [key, 1])),
      ],
    }) as never;
  const connected = async (
    keyField: string | undefined,
    numbers: string[],
    props?: Record<string, unknown>,
  ) => {
    const { workspace, connect } = await start(props);
    await applyOps([table("t", keyField, numbers)]);
    return connect({ collectionId: collectionsOf(workspace)[0]!.id });
  };

  it("a key called `value` is let go, or another number is taken", async () => {
    expect((await connected("n-value", ["value"])).metric).toBe("");
    expect((await connected("n-value", ["value", "amount"])).metric).toBe(
      "#n-amount",
    );
    // (The author wrote it: it stays.)
    expect(
      (await connected("n-value", ["value", "amount"], { metric: "value" }))
        .metric,
    ).toBe("value");
  });

  // (The case table's axis the first live check missed: what it was connected to before.)
  it("connected to another table after one: as if it had been the first, and again the same", async () => {
    const NAMES = ["value", "id", "amount", "cost"];
    const drawn = fc.record({
      numbers: fc.uniqueArray(fc.constantFrom(...NAMES), { minLength: 1 }),
      key: fc.option(fc.nat(3), { nil: undefined }),
    });
    await fc.assert(
      fc.asyncProperty(
        fc.array(drawn, { minLength: 2, maxLength: 3 }),
        fc.constantFrom("bar", "line", "pie", "scatter", "treemap"),
        async (tables, chartType) => {
          const make = (
            { numbers, key }: (typeof tables)[number],
            id: string,
          ) => {
            const op = structuredClone(
              table(id, undefined, numbers),
            ) as unknown as {
              keyField?: string;
              schema: { id: string }[];
            };
            for (const field of op.schema) field.id = `${id}-${field.id}`;
            if (key !== undefined)
              op.keyField = op.schema[key % numbers.length]!.id;
            return op as never;
          };
          const end = tables.length - 1;
          const run = async (order: readonly number[]) => {
            const { workspace, connect } = await start({ chartType });
            await applyOps(tables.map((one, at) => make(one, `t${at}`)));
            let last: ReturnType<typeof connect> | undefined;
            for (const at of order)
              last = connect({
                collectionId: collectionsOf(workspace).find((one) =>
                  one.id.endsWith(`t${at}`),
                )!.id,
              });
            // (No name and the default column's id are one column: what is read is compared.)
            const own = (name: string, value: unknown) =>
              value ??
              (name === "category" || tables[end]!.numbers.includes(name)
                ? `#t${end}-n-${name}`
                : undefined);
            return {
              metric: own("value", last!.metric),
              dimension: own("category", last!.dimension),
            };
          };
          const direct = await run([end]);
          expect(await run(tables.map((_, at) => at))).toEqual(direct);
          expect(await run([...tables.keys(), end])).toEqual(direct);
        },
      ),
      { numRuns: Number(process.env.RUNS ?? 60) },
    );
  }, 60_000);

  it("an API's table: `id` is no value, a `value` that is no key is", async () => {
    expect((await connected(undefined, ["id", "amount"])).metric).toBe(
      "#n-amount",
    );
    expect(
      (await connected(undefined, ["id", "value"])).metric,
    ).toBeUndefined();
  });

  it("a view that adds a rate and hours up: the hours", async () => {
    const { workspace, connect } = await start();
    await applyOps([
      {
        op: "create_collection",
        id: "m",
        name: "m",
        schema: [
          { id: "m-org", key: "org", type: "string" },
          { id: "m-rate", key: "rate", type: "number", aggregate: "none" },
          { id: "m-hours", key: "hours", type: "number" },
        ],
        rows: [{ org: "A", rate: 0.8, hours: 30 }],
      } as never,
    ]);
    const collectionId = collectionsOf(workspace)[0]!.id;
    const viewId = "project:view:by-org";
    workspace.execute(
      addView({
        entry: {
          kind: "view",
          id: viewId,
          name: "by org",
          source: { collectionId },
          where: { id: "where", op: "and", items: [] },
          groupBy: [["data:field:m-org"]],
          aggregates: [
            { fn: "sum", field: ["data:field:m-rate"], as: "rates" },
            { fn: "sum", field: ["data:field:m-hours"], as: "hours" },
          ],
        } as never,
      }),
    );
    expect(connect({ collectionId, viewId: viewId as never })).toEqual({
      dimension: "#m-org",
      metric: "hours",
    });
  });
});
