import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  DataBindingRef,
  DefinitionId,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { setDataEntries } from "../../../../../../packages/shared/src/catalog/commands/data";
import { catalogBoxModel } from "../../../../../../packages/shared/src/catalog/runtime/boxModel";
import { catalogBindingRef } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogBoundRows } from "../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import { catalogReferenceMarkText } from "../../../../../../packages/shared/src/catalog/resolution/tableColumns";
import { catalogTableTotalsCommand } from "../tableTotals";
import {
  catalogColumnEditableCommand,
  catalogColumnEditableOn,
  catalogColumnEditorOf,
} from "../tableEditableCell";
import { catalogTableDetailCommand } from "../tableDetail";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { insertTableColumns } from "../../../../../../packages/shared/src/catalog/commands";
import { catalogColumnDisplayCommand } from "../tableCellDisplay";
import { tableColumnDisplay } from "../../../../../../packages/shared/src/catalog/commands";
import { newCatalogProjectDocument } from "../project";
import { catalogRuleShapes } from "../ruleShapes";
import { catalogCanvasNodeData } from "../canvasBinding";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-343 Decision 8 — a value this builder computes (a rollup · a limit part) over rows an API
 * filled carries a 「참고」 mark in its Table Column header on the running screen, unless the field
 * turned it off. Rows of a sample (converted) collection are the author's own — no mark. The Column
 * keeps its key (the Table state names Columns by it) · the expected texts are written by hand.
 */
const BODY = "project:node:home-body" as NodeId;
const TABLE = "project:node:table" as NodeId;
const COLLECTION = "data:collection:users" as DataBindingRef["collectionId"];
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

// (A new Table's template Columns are Name · Type · Status — keys `name` · `type` · `status`.)
const FIELDS = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-qty", key: "qty", type: "number", limit: { max: 100 } },
  {
    id: "f-type",
    key: "type",
    type: "number",
    rollup: { from: { collectionId: "parts", field: "f-pu" }, fn: "count" },
  },
  {
    id: "f-status",
    key: "status",
    type: "number",
    limitPart: { of: "f-qty", part: "ratio" },
  },
];
const PARTS = {
  id: "parts",
  name: "Parts",
  useMockData: true,
  schema: [
    { id: "f-pid", key: "id", type: "string" },
    {
      id: "f-pu",
      key: "user",
      type: "reference",
      reference: { collectionId: "users", keyField: "f-id" },
    },
  ],
  mockData: [{ id: "p1", user: "u1" }],
};

async function open(
  options: {
    api?: boolean;
    fields?: Record<string, unknown>[];
  } = {},
) {
  const api = options.api ?? true;
  const fields = options.fields ?? FIELDS;
  const rowsOf = [
    { id: "u1", qty: 40 },
    { id: "u2", qty: 70 },
  ];
  const users = {
    id: "users",
    name: "Users",
    schema: fields,
    useMockData: !api,
    ...(api ? { runtimeData: rowsOf } : { mockData: rowsOf }),
  };
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:marks" as EntryId<"project">,
      name: "Marks",
    }),
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `adr343-marks-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: {
        // (A running screen's row source: the collection as an API gave it.)
        rows: (binding, kind, _ownerId, _path, slices) =>
          catalogBoundRows(
            binding as never,
            [users, PARTS] as never,
            kind,
            undefined,
            0,
            slices,
          ),
      },
    },
  );
  workspace.execute(
    setDataEntries({
      puts: [
        {
          kind: "collection",
          id: COLLECTION,
          name: "Users",
          schema: fields,
          mockData: rowsOf,
          useMockData: true,
        } as never,
        {
          kind: "collection",
          id: "data:collection:parts",
          name: "Parts",
          schema: PARTS.schema,
          mockData: PARTS.mockData,
          useMockData: true,
        } as never,
      ],
    }),
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: TABLE,
          definitionId: catalogPaletteDefinitionId(library, "Table"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [TABLE],
      newId: workspace.newId,
    }),
  );
  workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: TABLE }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "users",
        name: "Users",
      })!,
    ),
  );
  await settle();
  const typeOf = (definitionId: string) =>
    workspace.runtime.graph.getDefinition(definitionId as DefinitionId)?.name ??
    "";
  // (The header a Column draws is the first Text of its subtree, not the Column's own `children`.)
  const visibleText = (id: string): string | undefined => {
    const record = workspace.root.canvasInputs.get(id);
    if (!record) return undefined;
    if (typeOf(record.definitionId) === "Text") {
      const text = record.props.children;
      return typeof text === "string" ? text : undefined;
    }
    for (const child of record.children) {
      const found = visibleText(child);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  const columns = () =>
    [...workspace.root.canvasInputs.values()]
      .filter(
        (record) =>
          typeOf(record.definitionId) === "Column" &&
          typeof record.props.children === "string",
      )
      .map((record) => ({
        key: record.props.key,
        text: visibleText(record.id),
      }));
  return { workspace, columns };
}

const textsOf = (columns: { key: unknown; text: unknown }[]) =>
  Object.fromEntries(
    columns.map((column) => [String(column.key), column.text]),
  );

describe("ADR-343 Decision 8 — the 「참고」 mark on a Column header", () => {
  it("API collection: a rollup field's and a limit part's Columns carry it; a plain one does not — the key stays", async () => {
    const { columns } = await open();
    // (`key` is read from the header text when none is written: it stays `type` · `status`.)
    expect(textsOf(columns())).toEqual({
      name: "Name",
      type: "Type ref.",
      status: "Status ref.",
    });
  }, 120_000);

  it("a sample collection (converted rows): no mark", async () => {
    const { columns } = await open({ api: false });
    expect(columns().map((column) => column.text)).toEqual([
      "Name",
      "Type",
      "Status",
    ]);
  }, 120_000);

  it("`referenceMark: false` turns the mark off for that field only", async () => {
    const { columns } = await open({
      fields: FIELDS.map((field) =>
        field.id === "f-type" ? { ...field, referenceMark: false } : field,
      ),
    });
    expect(columns().map((column) => column.text)).toEqual([
      "Name",
      "Type",
      "Status ref.",
    ]);
  }, 120_000);

  it("a non-derived field (a plain text one) has none", async () => {
    const { columns } = await open({
      fields: FIELDS.map((field) =>
        field.id === "f-type"
          ? { id: "f-type", key: "type", type: "string" }
          : field,
      ),
    });
    expect(columns().map((column) => column.text)).toEqual([
      "Name",
      "Type",
      "Status ref.",
    ]);
  }, 120_000);

  it("the mark's words follow the language", () => {
    expect(catalogReferenceMarkText("ko-KR")).toBe("참고");
    expect(catalogReferenceMarkText("en-US")).toBe("ref.");
    expect(catalogReferenceMarkText("fr")).toBe("ref.");
    expect(catalogReferenceMarkText()).toBe("ref.");
  });
});
