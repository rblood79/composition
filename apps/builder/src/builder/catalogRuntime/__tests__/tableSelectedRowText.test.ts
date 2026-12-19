import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderCatalogDom } from "../domBinding";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { COMPONENT_RULES_TABLE } from "../../../../../../packages/shared/src/catalog/generated/componentRulesTable";
import {
  catalogPaletteDefinitionId,
  catalogPaletteInsertCommand,
} from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A selected row's words take the row's text color (the accent pair) — on the Canvas when the document
 * selects the row, and in the DOM whenever RAC marks the row selected.
 */
const BODY = "project:node:home-body" as NodeId;

async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:row-text" as EntryId<"project">,
        name: "row text",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `row-text-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  const command = catalogPaletteInsertCommand(
    {
      graph: workspace.runtime.graph,
      get records() {
        return workspace.root.domInputs;
      },
      selection: () => [],
      itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
      pageContent: () => ({ kind: "node" as const, id: BODY }),
      newId: workspace.newId,
    },
    "Table",
  );
  if (!command) throw new Error("no place for Table");
  workspace.execute(command);
  const records = () => [...workspace.root.canvasInputs.values()];
  const of = (type: string) =>
    records().filter((record) => workspace.root.typeOf(record) === type);
  const table = () => of("Table")[0]!;
  const set = (props: Record<string, unknown>) =>
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(table().id)!.target],
        props: Object.fromEntries(
          Object.entries(props).map(([key, value]) => [
            key,
            { kind: "set" as const, value: value as string },
          ]),
        ),
      }),
    );
  /** The color the Canvas draws the first body cell's words with. */
  const canvasText = () => {
    const parent = (id: string) => records().find((record) => record.id === id);
    const text = of("Text").find((record) => {
      const cell = parent(record.parentId);
      if (!cell) return false;
      return workspace.root.typeOf(cell) === "Cell";
    });
    if (!text)
      throw new Error(
        records()
          .map(
            (r) =>
              `${workspace.root.typeOf(r)} ${r.id.slice(-30)} < ${r.parentId.slice(-30)}`,
          )
          .join("\n"),
      );
    return (text.derivedProps?.color ?? text.visual.color) as string;
  };
  const markup = () =>
    renderToStaticMarkup(renderCatalogDom(workspace.root, table().id));
  const rowKey = () => {
    const row = of("Row")[0]!;
    return String(row.props.id ?? row.id);
  };
  /** An Icon put into the first body cell, and the color the Canvas draws it with. */
  const addIcon = () => {
    const cell = of("Cell")[0]!;
    const target = workspace.itemOfRecord(cell.id)!.target;
    if (target.kind !== "node") throw new Error("the cell is not a node");
    const id = "project:node:cell-icon" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: target.id },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(
              workspace.runtime.graph.library,
              "Icon",
            ),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
  };
  const canvasIcon = () => {
    const icon = of("Icon").find((record) =>
      record.sourceId.includes("cell-icon"),
    )!;
    return (icon.derivedProps?.color ?? icon.visual.color) as string;
  };
  return { set, canvasText, markup, rowKey, addIcon, canvasIcon };
}

describe("a selected table row's words", () => {
  it("the Canvas draws them with the row's selected color, and back when unselected", async () => {
    const app = await open();
    const resting = app.canvasText();
    app.set({ selectionMode: "multiple" });
    app.set({ defaultSelectedKeys: [app.rowKey()] });
    expect(app.canvasText()).not.toBe(resting);
    app.set({ defaultSelectedKeys: [] });
    expect(app.canvasText()).toBe(resting);
  });

  it("a cell's glyph follows its row too", async () => {
    const app = await open();
    app.addIcon();
    const resting = app.canvasIcon();
    app.set({ selectionMode: "multiple" });
    app.set({ defaultSelectedKeys: [app.rowKey()] });
    expect(app.canvasIcon()).not.toBe(resting);
    expect(app.markup()).toMatch(
      /color:var\(--catalog-row-text, currentColor\)[^"]*"[^>]*class="react-aria-Icon"/,
    );
  });

  it("the DOM lets a selected row recolor them: their color is a variable the row sets", async () => {
    const app = await open();
    expect(app.markup()).toMatch(/color:var\(--catalog-row-text, [^;"]+\)/);
    const tree = COMPONENT_RULES_TABLE.Table.partStateStyles as Record<
      string,
      Record<string, unknown>
    >;
    expect(tree["& .react-aria-Row%"]!["--catalog-row-text"]).toEqual({
      default: "initial",
      isSelected: "currentColor",
    });
  });
});
