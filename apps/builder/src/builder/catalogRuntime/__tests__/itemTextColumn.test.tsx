// @vitest-environment jsdom
/**
 * 2026-12-29: a Text put in a ListBox item was under the item's icon on the Canvas and under its
 * label in the Preview — `ListBox.css` `:has(> [slot="icon"]) > :not([slot="icon"])` puts all the
 * item holds but its icon in the text's column, the Canvas only the label and description.
 */
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  insertNodes,
  removeTargets,
  setFields,
  setShowWhen,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  NodeParent,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const LIST = "project:node:list" as NodeId;
const ADDED = "project:node:added" as NodeId;

let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
});

/** A list with `type` added to its first item. */
function open(
  type: string,
  list = "ListBox",
  props: Record<string, string | boolean> = {},
) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:item-text" as EntryId<"project">,
        name: "Item text",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `item-text-${Math.random()}`),
    {
      engine,
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: (value, font) => ({
        width: value.length * font.fontSize * 0.5,
        exactWidth: value.length * font.fontSize * 0.5,
        minWidth: value.length * font.fontSize * 0.5,
        height: font.fontSize * (font.lineHeight || 1.2),
      }),
    },
  );
  const { root } = workspace;
  const place = (
    id: NodeId,
    of: string,
    parent: NodeParent,
    given: Record<string, string | boolean> = {},
  ) =>
    workspace.execute(
      insertNodes({
        parent,
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, of),
            children: [],
            props: Object.fromEntries(
              Object.entries(given).map(([key, value]) => [
                key,
                { kind: "set", value },
              ]),
            ),
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
  place(LIST, list, { kind: "node", id: BODY }, props);
  const itemId = [...root.canvasInputs.values()].find(
    (record) => root.typeOf(record) === "ListBoxItem",
  )!.id;
  const target = (id: string) => workspace.itemOfRecord(id)!.target;
  place(ADDED, type, target(itemId) as NodeParent);
  const parts = () =>
    root.canvasInputs
      .get(itemId)!
      .children.map((id) => root.canvasInputs.get(id)!);
  const part = (slot: string) =>
    parts().find((record) => record.props.slot === slot)!;
  const added = () => parts().find((record) => record.id.endsWith(ADDED))!;
  const x = (record: { id: string }) =>
    root.getGeometry([record.id]).get(record.id)!.x;
  /** Where each part but the icon starts (its label, its description, what was added). */
  const texts = () =>
    parts()
      .filter((record) => !record.hidden && record.props.slot !== "icon")
      .map(x);
  /** The column a part is given (the engine's input is serialized). */
  const column = (id: string): unknown =>
    JSON.parse(root.getAppliedLayoutInput(id) as string).gridColumnStart;
  return { workspace, root, target, part, added, x, texts, column };
}

describe("what is added to a ListBox item with an icon is in the text's column", () => {
  it.each(["Text", "Button", "Badge"])("%s", (type) => {
    const { part, x, texts } = open(type);
    const column = x(part("label"));
    expect(column).toBeGreaterThan(x(part("icon")));
    expect(texts()).toEqual([column, column, column]);
  });

  it("follows the icon as it is hidden, removed and brought back", () => {
    const { workspace, root, target, part, x, texts, column } = open("Text");
    const inText = texts();
    const icon = target(part("icon").id);
    const columns = () =>
      root.canvasInputs
        .get(part("label").parentId)!
        .children.filter((id) => !root.canvasInputs.get(id)!.hidden)
        .map((id) => column(id));
    expect(columns()).toEqual(["1", "2", "2", "2"]);
    const width = x(part("label")) - x(part("icon"));
    workspace.execute(
      removeTargets({ targets: [icon], newId: workspace.newId }),
    );
    expect(columns()).toEqual([undefined, undefined, undefined]);
    expect(texts()).toEqual(inText.map((at) => at - width));
    workspace.undo();
    expect(columns()).toEqual(["1", "2", "2", "2"]);
    expect(texts()).toEqual(inText);
  });

  it("follows the icon's slot", () => {
    const { workspace, target, part, texts, column } = open("Text");
    const inText = texts();
    const label = part("label").id;
    const icon = target(part("icon").id);
    const slot = (value: string) =>
      workspace.execute(
        setFields({
          targets: [icon],
          props: { slot: { kind: "set", value } },
        }),
      );
    slot("other");
    expect(column(label)).toBeUndefined();
    slot("icon");
    expect(column(label)).toBe("2");
    expect(texts()).toEqual(inText);
  });

  it("follows a condition put on the icon, with the item's own grid", () => {
    const { workspace, root, target, part, texts, column } = open("Text");
    const inText = texts();
    const label = part("label");
    const icon = target(part("icon").id);
    const tracks = () =>
      JSON.parse(root.getAppliedLayoutInput(label.parentId) as string)
        .gridTemplateColumns;
    expect(tracks()).toBeDefined();
    workspace.execute(
      setShowWhen({
        id: (icon as { id: NodeId }).id,
        showWhen: { all: ["isSelected"] },
      }),
    );
    expect(tracks()).toBeUndefined();
    expect(column(label.id)).toBeUndefined();
    expect(new Set(texts()).size).toBe(1);
    workspace.undo();
    expect(tracks()).toBeDefined();
    expect(texts()).toEqual(inText);
  });

  it("the author's own column stays", () => {
    const { workspace, part, added, x } = open("Text");
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: ADDED }],
        layout: { gridColumnStart: { kind: "set", value: "1" } },
      }),
    );
    expect(x(added())).toBe(x(part("icon")));
  });

  it("a picker's option keeps its own grid", () => {
    const { column, added } = open("Text", "Select", { isOpen: true });
    expect(column(added().id)).toBeUndefined();
  });
});
