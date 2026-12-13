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
import { catalogBuilderBoundRows } from "../catalogDataRead";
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
 * ADR-341 Phase 4 — a Table's group rows and totals row show the fields' meaning on the Canvas (the
 * resolver reads the same as the Preview): a Column without its own aggregate takes its field's default,
 * a quantity paired with a unit field shows its format and the unit when every row of the group has the
 * one unit, 「Mixed units」 when the group holds two, and a blocked field shows its words, never a number.
 */
const BODY = "project:node:home-body" as NodeId;
const TABLE = "project:node:table" as NodeId;
const COLLECTION = "data:collection:users" as DataBindingRef["collectionId"];
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const PEOPLE = "data:collection:people" as DataBindingRef["collectionId"];

async function open(
  status: Record<string, unknown> = {},
  state?: Record<string, unknown>,
) {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:groups" as EntryId<"project">,
      name: "Groups",
    }),
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `adr315-canvas-groups-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: {
        // (The Builder's root — `CatalogBuilderCore`.)
        rowSample: true,
        ...(state ? { tableState: () => state as never } : {}),
        rows: (binding, kind, ownerId, _instancePath, slices) =>
          catalogBuilderBoundRows(graph, binding, kind, ownerId, slices),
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
          schema: [
            { id: "f-id", key: "id", type: "string" },
            { id: "f-type", key: "type", type: "string" },
            {
              id: "f-status",
              key: "status",
              type: "number",
              numberFormat: { maximumFractionDigits: 1 },
              unit: { fieldId: "f-uom" },
              aggregate: "sum",
              ...status,
            },
            { id: "f-uom", key: "uom", type: "string" },
          ],
          mockData: [
            { id: "p1", type: "B", status: 1.25, uom: "kg", sn: 1 },
            { id: "p2", type: "A", status: 1, uom: "kg", sn: 2 },
            { id: "p3", type: "B", status: 2, uom: "kg", sn: 3 },
            { id: "p4", type: "A", status: 5, uom: "EA", sn: 4 },
            { id: "p5", type: "A", status: 3, uom: "kg", sn: 5 },
          ],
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
  const records = () => [...workspace.root.canvasInputs.values()];
  const column = (key: string) =>
    records().find(
      (record) =>
        typeOf(record.definitionId) === "Column" && record.props.key === key,
    )!;
  /** The Canvas's body rows: each one's cell texts (the selection cell is none). */
  const rows = () =>
    records()
      .filter(
        (record) =>
          record.rowIndex !== undefined &&
          typeOf(record.definitionId) === "Row",
      )
      .map((row) => ({
        row,
        nested: row.children.filter(
          (id) =>
            typeOf(workspace.root.canvasInputs.get(id)?.definitionId ?? "") ===
            "Row",
        ),
        cells: row.children
          .map((id) => workspace.root.canvasInputs.get(id)!)
          .filter(
            (cell) =>
              typeOf(cell.definitionId) === "Cell" &&
              typeof cell.props.children === "string",
          ),
      }));
  return { workspace, typeOf, records, column, rows };
}

describe("ADR-341 Phase 4 — group rows · totals row on the Canvas", () => {
  const texts = (t: Awaited<ReturnType<typeof open>>, id: string) =>
    t.rows().map((row) => row.cells.map((cell) => cell.props.children));
  it("group rows: the field's default aggregate with unit · mixed units · blocked field", async () => {
    const t = await open();
    t.workspace.execute(
      setFields({
        targets: [t.workspace.positionOfRecord(t.column("type").id)!.target],
        props: { defaultGrouped: { kind: "set", value: true } },
      }),
    );
    await settle();
    const drawn = t.rows().map((row) => row.cells.map((c) => c.props.children));
    // B: 1.25 + 2 (kg, kg) → 「3.3 kg」 (format max 1 digit) · A: kg, kg, EA → mixed.
    const flat = JSON.stringify(drawn);
    expect(flat).toContain("3.3 kg");
    expect(flat).toContain("Mixed units");
  }, 120_000);

  it("a field that blocks aggregates: its group row shows the words, never a number", async () => {
    const t = await open({ aggregate: "none" });
    t.workspace.execute(
      setFields({
        targets: [t.workspace.positionOfRecord(t.column("type").id)!.target],
        props: { defaultGrouped: { kind: "set", value: true } },
      }),
    );
    // (the Column names its own aggregate — the field's block is a constraint, the author cannot lift it)
    t.workspace.execute(
      setFields({
        targets: [t.workspace.positionOfRecord(t.column("status").id)!.target],
        props: { aggregate: { kind: "set", value: "sum" } },
      }),
    );
    await settle();
    const flat = JSON.stringify(
      t.rows().map((row) => row.cells.map((c) => c.props.children)),
    );
    expect(flat).toContain("Blocked by field");
    expect(flat).not.toContain("3.3");
  }, 120_000);

  it("totals row: all rows hold two units → 「Mixed units」, never a summed number", async () => {
    const t = await open();
    t.workspace.execute(
      catalogTableTotalsCommand(
        t.workspace.runtime.graph,
        TABLE,
        true,
        t.workspace.newId,
      ),
    );
    await settle();
    const footer = t
      .records()
      .find((record) => t.typeOf(record.definitionId) === "TableFooter")!;
    const totals = footer.children
      .map((id) => t.workspace.root.canvasInputs.get(id)!)
      .find((record) => t.typeOf(record.definitionId) === "Row")!;
    const cells = totals.children
      .map((id) => t.workspace.root.canvasInputs.get(id)!)
      .filter((record) => t.typeOf(record.definitionId) === "Cell")
      .map((cell) => cell.props.children);
    expect(JSON.stringify(cells)).toContain("Mixed units");
    expect(JSON.stringify(cells)).not.toContain("12.25");
  }, 120_000);

  it("a Table with a state (a sort): the field's meaning still reads — totals · group rows (the state path)", async () => {
    const t = await open(
      {},
      { sort: [{ column: "type", direction: "ascending" }] },
    );
    t.workspace.execute(
      catalogTableTotalsCommand(
        t.workspace.runtime.graph,
        TABLE,
        true,
        t.workspace.newId,
      ),
    );
    await settle();
    const footer = t
      .records()
      .find((record) => t.typeOf(record.definitionId) === "TableFooter")!;
    const totals = footer.children
      .map((id) => t.workspace.root.canvasInputs.get(id)!)
      .find((record) => t.typeOf(record.definitionId) === "Row")!;
    const cells = totals.children
      .map((id) => t.workspace.root.canvasInputs.get(id)!)
      .filter((record) => t.typeOf(record.definitionId) === "Cell")
      .map((cell) => cell.props.children);
    expect(JSON.stringify(cells)).toContain("Mixed units");
  }, 120_000);

  it("a blocked field under a state: the Column's own Sum is refused too", async () => {
    const t = await open(
      { aggregate: "none" },
      { sort: [{ column: "type", direction: "ascending" }] },
    );
    t.workspace.execute(
      setFields({
        targets: [t.workspace.positionOfRecord(t.column("status").id)!.target],
        props: { aggregate: { kind: "set", value: "sum" } },
      }),
    );
    t.workspace.execute(
      catalogTableTotalsCommand(
        t.workspace.runtime.graph,
        TABLE,
        true,
        t.workspace.newId,
      ),
    );
    await settle();
    const footer = t
      .records()
      .find((record) => t.typeOf(record.definitionId) === "TableFooter")!;
    const totals = footer.children
      .map((id) => t.workspace.root.canvasInputs.get(id)!)
      .find((record) => t.typeOf(record.definitionId) === "Row")!;
    const cells = JSON.stringify(
      totals.children
        .map((id) => t.workspace.root.canvasInputs.get(id)!)
        .filter((record) => t.typeOf(record.definitionId) === "Cell")
        .map((cell) => cell.props.children),
    );
    expect(cells).toContain("Blocked by field");
    expect(cells).not.toContain("12.25");
  }, 120_000);
});

describe("ADR-341 Phase 5 — an editable cell's input follows its field (Decision 8)", () => {
  const edit = async (
    editor: Parameters<typeof catalogColumnEditableCommand>[5],
    status: Record<string, unknown> = {},
  ) => {
    const t = await open(status);
    const target = t.workspace.positionOfRecord(t.column("status").id)!.target;
    t.workspace.execute(
      catalogColumnEditableCommand(
        t.workspace.runtime.graph,
        target as never,
        true,
        t.workspace.newId,
        { edit: (name) => `Edit ${name}` },
        editor,
      ),
    );
    await settle();
    const graph = t.workspace.runtime.graph;
    return { t, graph };
  };
  const typesIn = (t: Awaited<ReturnType<typeof open>>) =>
    new Set(t.records().map((record) => t.typeOf(record.definitionId)));

  it("does not offer an editor or the Editable switch on an audit field", async () => {
    const t = await open({ role: "audit" });
    const target = t.workspace.positionOfRecord(t.column("status").id)!.target;
    const graph = t.workspace.runtime.graph;
    expect(catalogColumnEditorOf(graph, target)).toBeUndefined();
    expect(catalogColumnEditableOn(graph, target)).toBeUndefined();
  });

  it("a number field edits in a NumberField", async () => {
    const { t } = await edit({ kind: "number" });
    expect(typesIn(t).has("NumberField")).toBe(true);
    expect(typesIn(t).has("TextField")).toBe(false);
  }, 120_000);

  it("a field with no kind keeps the TextField (as before)", async () => {
    const { t } = await edit(undefined);
    expect(typesIn(t).has("TextField")).toBe(true);
  }, 120_000);

  it("a choice field edits in a Select connected to its choices", async () => {
    const { t } = await edit(
      {
        kind: "select",
        collectionId: COLLECTION,
        fieldId: "data:field:f-status" as never,
      },
      {
        options: [
          { value: 1, label: "One" },
          { value: 2, label: "Two" },
        ],
      },
    );
    expect(typesIn(t).has("Select")).toBe(true);
    const bound = t
      .records()
      .filter((record) => t.typeOf(record.definitionId) === "Select")
      .map(
        (record) =>
          (
            t.workspace.runtime.graph.getEntry(record.sourceId as never) as {
              binding?: { options?: string };
            }
          )?.binding?.options,
      );
    expect(bound).toContain("data:field:f-status");
  }, 120_000);
});

describe("ADR-341 Phase 5 — a Column's 「Cell display」", () => {
  it("text → StatusLight → Badge → text: the cells hold the node (text and variant = the field token) and give the text back", async () => {
    const t = await open({
      options: [{ value: 1, label: "One", tone: "positive" }],
    });
    const column = () =>
      t.workspace.positionOfRecord(t.column("status").id)!.target as never;
    const read = () => tableColumnDisplay(t.workspace.runtime.graph, column());
    const go = async (display: "text" | "statusLight" | "badge") => {
      t.workspace.execute(
        catalogColumnDisplayCommand(
          t.workspace.runtime.graph,
          column(),
          display,
          t.workspace.newId,
        ),
      );
      await settle();
    };
    expect(read()).toBe("text");
    await go("statusLight");
    expect(read()).toBe("statusLight");
    const types = () =>
      new Set(t.records().map((record) => t.typeOf(record.definitionId)));
    expect(types().has("StatusLight")).toBe(true);
    await go("badge");
    expect(read()).toBe("badge");
    expect(types().has("StatusLight")).toBe(false);
    expect(types().has("Badge")).toBe(true);
    await go("text");
    expect(read()).toBe("text");
    expect(types().has("Badge")).toBe(false);
    // (the same display again is a no-op: refused)
    await expect(go("text")).rejects.toBeDefined();
  }, 120_000);
});

describe("ADR-341 Phase 5 — the columns a quick connect makes (사용자 결정 10 · 6)", () => {
  it("a detail-only field is a hidden Column, a choice with a grade shows as a StatusLight", async () => {
    const t = await open();
    const header = [...t.workspace.root.canvasInputs.values()].find(
      (record) => t.typeOf(record.definitionId) === "TableHeader",
    )!;
    const position = t.workspace.positionOfRecord(header.id)!.target as never;
    const graph = t.workspace.runtime.graph;
    const def = (type: string) =>
      graph.library.definitions &&
      catalogPaletteDefinitionId(graph.library, type);
    const entry = (id: string, type: string, props = {}) =>
      ({
        kind: "node",
        id,
        definitionId: def(type),
        children: [],
        props,
        visual: {},
        sizing: {},
        descendantOverrides: [],
      }) as never;
    const set = (value: unknown) => ({ kind: "set", value });
    t.workspace.execute(
      insertTableColumns({
        header: position,
        replace: true,
        columns: [
          { key: "name", label: "Name" },
          { key: "type", label: "Type", hidden: true },
          { key: "status", label: "Status", display: "statusLight" },
        ],
        buildColumn: () => {
          const id = t.workspace.newId("node");
          return { entries: [entry(id, "Column")], rootId: id as never };
        },
        buildCell: () => {
          const id = t.workspace.newId("node");
          return { entries: [entry(id, "Cell")], rootId: id as never };
        },
        buildDisplay: (type, token) => {
          const id = t.workspace.newId("node");
          return {
            entries: [
              entry(id, type, { children: set(token), variant: set(token) }),
            ],
            rootId: id as never,
          };
        },
        newId: t.workspace.newId,
      }),
    );
    await settle();
    const columns = t
      .records()
      .filter((record) => t.typeOf(record.definitionId) === "Column");
    const hidden = (key: string) =>
      columns.find((record) => record.props.key === key)?.props.defaultHidden;
    expect(hidden("type")).toBe(true);
    expect(hidden("name")).toBeUndefined();
    const lights = t
      .records()
      .filter((record) => t.typeOf(record.definitionId) === "StatusLight");
    expect(lights.length).toBeGreaterThan(0);
  }, 120_000);
});

describe("ADR-341 Phase 5 — a new detail row starts with the detail-only fields (사용자 결정 10)", () => {
  const detailText = async (status: Record<string, unknown>) => {
    const t = await open(status);
    t.workspace.execute(
      catalogTableDetailCommand(
        t.workspace.runtime.graph,
        TABLE,
        true,
        t.workspace.newId,
      ),
    );
    await settle();
    // (The detail row is a template node — not drawn until a row opens: read the document.)
    const graph = t.workspace.runtime.graph as unknown as {
      table: Map<string, unknown>;
    };
    const texts = JSON.stringify(
      [...graph.table.values()]
        .map(
          (entry) =>
            (entry as { props?: Record<string, { value?: unknown }> })?.props
              ?.children?.value,
        )
        .filter((text) => typeof text === "string"),
    );
    return texts;
  };
  it("a detail-only field reads in the detail row's cell", async () => {
    expect(await detailText({ visibility: "detail" })).toContain(
      "status: {status}",
    );
  }, 120_000);
  it("a table that declares none starts with an empty cell, as before", async () => {
    expect(await detailText({})).not.toContain("status: {status}");
  }, 120_000);
});

describe("ADR-341 Phase 5 — a connection to choices needs a list that can disable an item (판독 수리)", () => {
  const bind = async (type: string) => {
    const t = await open({
      options: [{ value: 1, label: "One", inactive: true }],
    });
    const id = `project:node:choice-${type}`;
    t.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(
              t.workspace.runtime.graph.library,
              type,
            ),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            binding: {
              collectionId: COLLECTION,
              fieldMap: {},
              options: "data:field:f-status",
            },
          } as never,
        ],
        rootIds: [id as NodeId],
        newId: t.workspace.newId,
      }),
    );
  };
  it("a Select takes it", async () => {
    await expect(bind("Select")).resolves.toBeUndefined();
  }, 120_000);
  it("a RadioGroup does not (its inactive choice could be picked)", async () => {
    await expect(bind("RadioGroup")).rejects.toMatchObject({
      code: "OPTIONS_TYPE_UNSUPPORTED",
    });
  }, 120_000);
});
