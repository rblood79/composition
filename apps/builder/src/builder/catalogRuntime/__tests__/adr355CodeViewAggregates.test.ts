import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  addView,
  insertNodes,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  DataBindingRef,
  ViewEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CodeViewCollection } from "../../../../../../packages/shared/src/codeView/types";
import {
  runViewQueries,
  viewRunSchema,
} from "../../../../../../packages/shared/src/collections/view/evaluate";
import { catalogCodeViewPlan, catalogCodeViewSession } from "../codeViewEdit";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import {
  applyOps,
  collectionsOf,
  openWorkspace,
  tables,
} from "./support/sampleWorldHarness";

/**
 * ADR-355 R20 — the code of a view that adds up says what the screen shows: an aggregate its field
 * refuses is `null`, one of mixed units too; and the code pasted back is the same document.
 */
const HOME = "project:page:home" as never;
const VIEW = "project:view:by-org";
const field = (key: string) => [`data:field:${key}`];
const AGGREGATES = [
  { fn: "sum", field: field("rate"), as: "rates" },
  { fn: "sum", field: field("hours"), as: "hoursTotal" },
  { fn: "sum", field: field("qty"), as: "qtyTotal" },
  { fn: "max", field: field("qty"), as: "qtyMost" },
  { fn: "count", as: "count" },
];
const ROWS = [
  { org: "A", rate: 0.8, hours: 30, qty: 2, unit: "EA" },
  { org: "A", rate: 0.9, hours: 40, qty: 3, unit: "EA" },
  { org: "B", rate: 0.5, hours: 10, qty: 2, unit: "EA" },
  { org: "B", rate: 0.5, hours: 10, qty: 5, unit: "kg" },
];
const open = async () => {
  const workspace = await openWorkspace("adr355-code-view");
  const { graph } = workspace.runtime;
  await applyOps([
    {
      op: "create_collection",
      id: "months",
      name: "months",
      schema: [
        { id: "org", key: "org", type: "string" },
        { id: "rate", key: "rate", type: "number", aggregate: "none" },
        { id: "hours", key: "hours", type: "number" },
        { id: "qty", key: "qty", type: "number", unit: { fieldId: "unit" } },
        { id: "unit", key: "unit", type: "string" },
      ],
      rows: ROWS,
    } as never,
  ]);
  const collectionId = collectionsOf(workspace)[0]!.id;
  const id = "project:node:list";
  workspace.execute(
    addView({
      entry: {
        kind: "view",
        id: VIEW,
        name: "by org",
        source: { collectionId },
        where: { id: "where", op: "and", items: [] },
        groupBy: [field("org")],
        aggregates: AGGREGATES,
      } as never,
    }),
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as never },
      entries: [
        {
          kind: "node",
          id,
          definitionId: catalogPaletteDefinitionId(graph.library, "ListBox"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as never,
      ],
      rootIds: [id as never],
      newId: workspace.newId,
    }),
  );
  workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: id as never }],
      { collectionId, viewId: VIEW, fieldMap: {} } as unknown as DataBindingRef,
      workspace.newId,
    ),
  );
  const data = {
    collections: tables() as unknown as CodeViewCollection[],
    endpoints: [],
  };
  const plan = (edited: string, strict = false) => {
    const session = catalogCodeViewSession(graph, HOME, data)!;
    const { code } = session.baseline;
    return catalogCodeViewPlan({
      reader: graph.commandReader,
      session,
      edited,
      changes: [{ fromA: 0, toA: code.length, insert: edited }],
      data,
      newId: workspace.newId,
      strict,
    });
  };
  const code = () => catalogCodeViewSession(graph, HOME, data)!.baseline.code;
  const aggregates = () =>
    (graph.getEntry(VIEW as never) as ViewEntry).aggregates;
  return { workspace, plan, code, aggregates };
};

describe("ADR-355 — a view's refused aggregates in the code view", () => {
  it("the code gives what the run gives", async () => {
    const { code } = await open();
    const fields = /\.map\(\(\[org, rows\]\) => (\(\{[\s\S]*?\}\))\)/.exec(
      code(),
    )![1]!;
    const written = new Function("org", "rows", `return ${fields}`) as (
      org: string,
      rows: unknown[],
    ) => Record<string, unknown>;
    const shown = runViewQueries(ROWS, {
      queries: [
        {
          where: { id: "where", op: "and", items: [] },
          groupBy: [["org"]],
          aggregates: AGGREGATES.map((one) => ({
            ...one,
            ...(one.field ? { field: [one.field[0]!.slice(11)] } : {}),
          })),
        } as never,
      ],
      schema: viewRunSchema(tables()[0]!.schema as never),
      resolve: (value) => ({ value }),
    }).rows as Record<string, unknown>[];
    expect(shown).toEqual([
      {
        org: "A",
        rates: null,
        hoursTotal: 70,
        qtyTotal: 5,
        qtyMost: 3,
        count: 2,
      },
      {
        org: "B",
        rates: null,
        hoursTotal: 20,
        qtyTotal: null,
        qtyMost: null,
        count: 2,
      },
    ]);
    for (const row of shown) {
      const { id: _id, ...own } = written(
        String(row.org),
        ROWS.filter((one) => one.org === row.org),
      );
      void _id;
      expect(own).toEqual(row);
    }
  });

  it("pasted back whole it is the same document, and another aggregate can be edited beside them", async () => {
    const { workspace, plan, code, aggregates } = await open();
    const before = code();
    const same = plan(before, true);
    expect(same.rejected).toEqual([]);
    if (same.command) workspace.execute(same.command);
    expect(code()).toBe(before);
    expect(aggregates()).toEqual(AGGREGATES);
    const edited = before.replace("hoursTotal: ", "hoursSum: ");
    expect(edited).not.toBe(before);
    const renamed = plan(edited);
    expect(renamed.rejected).toEqual([]);
    workspace.execute(renamed.command!);
    expect(aggregates()!.map((one) => [one.as, one.fn])).toEqual([
      ["rates", "sum"],
      ["hoursSum", "sum"],
      ["qtyTotal", "sum"],
      ["qtyMost", "max"],
      ["count", "count"],
    ]);
  });
});
