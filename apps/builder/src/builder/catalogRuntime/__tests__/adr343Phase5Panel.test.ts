import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CollectionEntry,
  DataCollectionId,
  EntryId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { addCollection } from "../../../../../../packages/shared/src/catalog/commands";
import { useDataStore } from "../../stores/data";
import {
  bindCatalogDataStore,
  catalogCollectionTables,
} from "../catalogDataStore";
import { useToastStore } from "../../stores/toast";
import { notifyEditError } from "../operationNotice";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { isReadonlyField } from "../../panels/datatable/grid/DataGrid.runtime";
import {
  limitFieldPatch,
  limitPartOps,
  limitPartsOf,
  limitPathOptions,
  rollupFnLabelKey,
  rollupFnsFor,
  uniqueFieldKey,
} from "../../panels/datatable/grid/fieldLimit";
import { CatalogValidationError } from "../../../../../../packages/shared/src/catalog/document/validation";
import type { DataField } from "../../../types/builder/data.types";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-343 Phase 5 — the Data panel's 「한계」 form: what it writes (one `update_field`, one undo), the
 * derived fields one action creates (one command, names free in the table), the closed folds of a
 * rollup over a limit part, and the refusals that read as sentences.
 */
const MODELS = "data:collection:models" as DataCollectionId;
const PARTS = "data:collection:parts" as DataCollectionId;
const models: CollectionEntry = {
  kind: "collection",
  id: MODELS,
  name: "Models",
  schema: [
    { id: "m-id", key: "id", type: "string" },
    { id: "m-life", key: "life", type: "number" },
    { id: "m-rollup", key: "n", type: "number" },
  ],
  mockData: [{ id: "m1", life: 1000 }],
  useMockData: true,
};
const parts: CollectionEntry = {
  kind: "collection",
  id: PARTS,
  name: "Parts",
  schema: [
    { id: "p-id", key: "id", type: "string" },
    {
      id: "p-model",
      key: "model",
      type: "reference",
      reference: { collectionId: "models", keyField: "m-id" },
    },
    { id: "p-hours", key: "hours", type: "number" },
    { id: "p-cap", key: "cap", type: "number" },
    { id: "p-hoursLevel", key: "hoursLevel", type: "string" },
  ],
  mockData: [{ id: "p1", model: "m1", hours: 500, cap: 900 }],
  useMockData: true,
};

async function setup() {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:phase5" as EntryId<"project">,
      name: "p",
    }),
    library,
  );
  const ws = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `phase5-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  useDataStore.getState().reset();
  bindCatalogDataStore(ws);
  ws.execute(addCollection({ entry: models }));
  ws.execute(addCollection({ entry: parts }));
  const table = () =>
    catalogCollectionTables(graph).find((item) => item.id === "parts")!;
  return { ws, graph, table };
}
const apply = (ops: unknown[]) =>
  useDataStore.getState().applyDataChange({ ops, origin: "user" } as never);
const hours = (table: { schema: DataField[] }) =>
  table.schema.find((field) => field.id === "p-hours")!;

describe("ADR-343 Phase 5 — the limit form's commands", () => {
  it("a limit is one `update_field`: written, read back from the table, undone in one step", async () => {
    const { ws, table } = await setup();
    const depth = ws.runtime.historyDepth.undo;
    await apply([
      {
        op: "update_field",
        collectionId: "parts",
        fieldId: "p-hours",
        patch: limitFieldPatch({
          max: ["p-model", "m-life"],
          warn: { at: 80, as: "percent" },
        }),
      },
    ]);
    expect(hours(table()).limit).toEqual({
      max: ["p-model", "m-life"],
      warn: { at: 80, as: "percent" },
    });
    expect(ws.runtime.historyDepth.undo).toBe(depth + 1);
    ws.undo();
    expect(hours(table()).limit).toBeUndefined();
  });

  it("the switch off clears the limit (`null`)", async () => {
    const { table } = await setup();
    await apply([
      {
        op: "update_field",
        collectionId: "parts",
        fieldId: "p-hours",
        patch: limitFieldPatch({ max: 100 }),
      },
    ]);
    await apply([
      {
        op: "update_field",
        collectionId: "parts",
        fieldId: "p-hours",
        patch: limitFieldPatch(null),
      },
    ]);
    expect(hours(table()).limit).toBeUndefined();
  });

  it("the grade field and the others are created in one command, the key `hoursLevel` taken → `hoursLevel2`", async () => {
    const { ws, table } = await setup();
    await apply([
      {
        op: "update_field",
        collectionId: "parts",
        fieldId: "p-hours",
        patch: limitFieldPatch({ max: 1000 }),
      },
    ]);
    const before = ws.runtime.historyDepth.undo;
    const ops = limitPartOps(
      { id: "parts", schema: table().schema },
      hours(table()),
      ["level", "remaining", "ratio"],
      { normal: "정상", over: "초과" },
    );
    expect(ops.map((op) => (op as { field: DataField }).field.key)).toEqual([
      "hoursLevel2",
      "hoursLeft",
      "hoursRatio",
    ]);
    await apply(ops);
    expect(ws.runtime.historyDepth.undo).toBe(before + 1);
    const level = table().schema.find((field) => field.key === "hoursLevel2")!;
    expect(level.limitPart).toEqual({ of: "p-hours", part: "level" });
    expect(level.options?.map((option) => option.value)).toEqual([
      "normal",
      "warn",
      "action",
      "unknown",
      "over",
    ]);
    expect(level.options?.[0]?.label).toBe("정상");
    expect(isReadonlyField(level)).toBe(true);
    // (A second press creates nothing it has already.)
    expect(
      limitPartOps(
        { id: "parts", schema: table().schema },
        hours(table()),
        ["level", "remaining"],
        {},
      ),
    ).toHaveLength(0);
    expect(limitPartsOf(table(), hours(table()))).toEqual(
      new Set(["level", "remaining", "ratio"]),
    );
    ws.undo();
    expect(table().schema.some((field) => field.limitPart)).toBe(false);
  });

  it("a field without a limit gets no parts", async () => {
    const { table } = await setup();
    expect(
      limitPartOps(
        { id: "parts", schema: table().schema },
        hours(table()),
        ["level"],
        {},
      ),
    ).toEqual([]);
  });

  it.each([
    [
      "a ceiling not above the floor",
      { max: 10, min: 10 },
      "LIMIT_NOT_ABOVE_FLOOR",
    ],
    ["a path that is not there", { max: ["p-nope"] }, "LIMIT_PATH_INVALID"],
  ])(
    "%s is refused with a reason a sentence names (%s)",
    async (_name, limit, code) => {
      await setup();
      const error = await apply([
        {
          op: "update_field",
          collectionId: "parts",
          fieldId: "p-hours",
          patch: limitFieldPatch(limit as never),
        },
      ]).then(
        () => undefined,
        (caught: unknown) => caught,
      );
      expect(error).toBeInstanceOf(CatalogValidationError);
      expect((error as CatalogValidationError).code).toBe(code);
      const showToast = vi.spyOn(useToastStore.getState(), "showToast");
      notifyEditError(error);
      expect(showToast.mock.calls[0]![0]).toBe("info");
      showToast.mockRestore();
    },
  );
});

describe("ADR-343 Phase 5 — where a limit can be read from", () => {
  it("this table's other number fields, then one reference step into number fields of its target", async () => {
    const { table, graph } = await setup();
    const tables = new Map(
      catalogCollectionTables(graph).map((item) => [item.id, item]),
    );
    const options = limitPathOptions(table(), tables as never, hours(table()));
    expect(options.map((option) => option.steps.join(" › "))).toEqual([
      "model › life",
      "model › n",
      "cap",
    ]);
    expect(options.find((option) => option.steps[1] === "life")?.path).toEqual([
      "p-model",
      "m-life",
    ]);
  });
  it("a limit part is never offered (a limit never reads a limit)", () => {
    const self = { id: "a", key: "a", type: "number" } as DataField;
    const table = {
      id: "t",
      schema: [
        self,
        {
          id: "b",
          key: "b",
          type: "number",
          limitPart: { of: "a", part: "ratio" },
        },
        { id: "c", key: "c", type: "number" },
      ],
    } as never;
    expect(limitPathOptions(table, new Map(), self).map((o) => o.path)).toEqual(
      [["c"]],
    );
  });
  it("keys: free as asked, else numbered", () => {
    expect(uniqueFieldKey(new Set(["x"]), "y")).toBe("y");
    expect(uniqueFieldKey(new Set(["x", "x2"]), "x")).toBe("x3");
  });
});

describe("ADR-343 Phase 5 — a rollup over a limit part folds by the closed list", () => {
  const part = (p: "level" | "ratio" | "remaining") => ({
    limitPart: { of: "v", part: p },
  });
  it("grade: least · most · kinds · first · last; ratio · remaining: no kinds; any sum is out", () => {
    expect(rollupFnsFor(part("level"))).toEqual([
      "min",
      "max",
      "uniqueCount",
      "first",
      "last",
    ]);
    for (const p of ["ratio", "remaining"] as const)
      expect(rollupFnsFor(part(p))).toEqual(["min", "max", "first", "last"]);
    for (const fns of [
      rollupFnsFor(part("level")),
      rollupFnsFor(part("ratio")),
    ])
      for (const fn of ["sum", "mean", "median", "count"] as const)
        expect(fns).not.toContain(fn);
  });
  it("any other input keeps the whole list", () => {
    expect(rollupFnsFor(undefined)).toHaveLength(9);
    expect(rollupFnsFor({})).toHaveLength(9);
  });
  it("an input that blocks aggregates · an identifier offers no number fold (ADR-341 결정 1)", () => {
    for (const input of [
      { aggregate: "none" as const },
      { role: "identifier" as const },
    ])
      expect(rollupFnsFor(input)).toEqual([
        "count",
        "uniqueCount",
        "first",
        "last",
      ]);
    // A choice field's least · most are by the choices' order — they stay.
    expect(
      rollupFnsFor({
        aggregate: "none",
        options: [{ value: "a", label: "A" }],
      }),
    ).toEqual(["count", "min", "max", "uniqueCount", "first", "last"]);
  });
  it("a grade's max · min read as the most · least urgent", () => {
    expect(rollupFnLabelKey("max", part("level"))).toBe("rollup.fn.max.level");
    expect(rollupFnLabelKey("min", part("level"))).toBe("rollup.fn.min.level");
    expect(rollupFnLabelKey("max", part("ratio"))).toBe("rollup.fn.max");
    expect(rollupFnLabelKey("first", part("level"))).toBe("rollup.fn.first");
  });
});
