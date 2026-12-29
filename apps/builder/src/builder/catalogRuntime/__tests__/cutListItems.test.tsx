// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  insertNodes,
  removeTargets,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  childList,
  CommandDraft,
  locate,
} from "../../../../../../packages/shared/src/catalog/commands/context";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  DataBindingRef,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { useToastStore } from "../../stores/toast";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { runCatalogShortcut } from "../shortcuts";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-29: ⌘X on a Table's row leaves nothing selected, and ⌘V put the row on the page — no item
 * of anything there: RAC threw and the whole Preview was blank.
 */
const BODY = "project:node:home-body" as NodeId;
const LIST = "project:node:list" as NodeId;
const OTHER = "project:node:other" as NodeId;
const ROWS = ["r1", "r2"].map((key) => ({
  key,
  values: { id: key, label: `L-${key}`, name: `N-${key}` },
}));

async function open(owner: string) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:cut-items" as EntryId<"project">,
        name: "Cut items",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `cut-items-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: { rows: () => ROWS },
    },
  );
  const { newId } = workspace;
  const graph = workspace.runtime.graph;
  const node = (id: NodeId) => graph.getEntry(id) as NodeEntry;
  const place = (type: string, id: NodeId, parent = BODY) =>
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: parent },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, type),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as NodeEntry,
        ],
        rootIds: [id],
        newId,
      }),
    );
  place(owner, LIST);
  const bind = () =>
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: LIST }],
        {
          collectionId: "data:collection:c1",
          fieldMap: {},
        } as DataBindingRef,
        newId,
      ),
    );
  const under = (id: NodeId): NodeEntry[] => [
    node(id),
    ...[
      ...node(id).children,
      ...node(id).descendantOverrides.flatMap((item) =>
        item.kind === "fillSlot" ? item.childIds : [],
      ),
    ].flatMap(under),
  ];
  const typeName = (entry: NodeEntry) => {
    const record = workspace.root.domInputs.get(
      workspace.recordsOfNode(entry.id)[0]!,
    );
    return record && workspace.root.typeOf(record);
  };
  const ofType = (type: string, id = LIST) =>
    under(id)
      .filter((entry) => typeName(entry) === type)
      .map((entry) => entry.id);
  const select = (id: NodeId) =>
    workspace.selectRecords([workspace.recordsOfNode(id)[0]!]);
  const press = (key: "copy" | "cut" | "paste" | "undo" | "duplicate") =>
    runCatalogShortcut(workspace, key);
  const siblings = (id: NodeId) => {
    const draft = new CommandDraft(graph);
    return childList(draft, locate(draft, id).parent)!;
  };
  const selected = () => {
    const target = workspace.session.getSnapshot().selection[0]?.target;
    return target?.kind === "node" ? target.id : undefined;
  };
  const texts = () =>
    [...workspace.root.canvasInputs.values()].flatMap(({ props }) =>
      typeof props.children === "string" ? [props.children] : [],
    );
  return {
    workspace,
    node,
    place,
    bind,
    ofType,
    select,
    press,
    siblings,
    selected,
    texts,
  };
}
const toasts = () =>
  useToastStore.getState().toasts.map((toast) => toast.messageKey);

afterEach(() => {
  vi.unstubAllGlobals();
  useToastStore.setState({ toasts: [] });
});

describe("a cut list item pasted with nothing selected", () => {
  it.each([["the in-app copy"], ["the system clipboard"]])(
    "a bound Table's only row goes back, still its template (%s)",
    async (path) => {
      let system = "";
      if (path !== "the in-app copy")
        vi.stubGlobal("navigator", {
          ...globalThis.navigator,
          clipboard: {
            writeText: async (text: string) => void (system = text),
            readText: async () => system,
          },
        });
      const { node, bind, ofType, select, press, texts } = await open("Table");
      bind();
      const [row] = ofType("Row");
      select(row!);
      press("cut");
      expect(ofType("Row")).toEqual([]);
      press("paste");
      await vi.waitFor(() => expect(ofType("Row")).toHaveLength(1));
      expect(node(ofType("Row")[0]!).repeat).toBe(true);
      expect(node(BODY).children).toEqual([LIST]);
      expect(texts()).toEqual(expect.arrayContaining(["N-r1", "N-r2"]));
      expect(texts().join()).not.toMatch(/\{[a-z]/i);
    },
  );

  it("goes back to its place among the rows; after an Undo, beside itself", async () => {
    const { ofType, select, press, siblings, selected, workspace } =
      await open("Table");
    const [first] = ofType("Row");
    select(first!);
    press("duplicate");
    press("duplicate");
    const rows = siblings(first!);
    select(rows[1]!);
    press("cut");
    press("paste");
    const back = selected()!;
    expect(siblings(first!)).toEqual([rows[0], back, rows[2]]);
    press("undo");
    press("undo");
    expect(siblings(first!)).toEqual(rows);
    workspace.session.clearSelection();
    press("paste");
    expect(siblings(first!)).toEqual([rows[0], rows[1], selected(), rows[2]]);
  });

  it.each([
    ["ListBox", "ListBoxItem"],
    ["Tree", "TreeItem"],
    ["CardView", "Card"],
    ["TagGroup", "Tag"],
    ["RadioGroup", "Radio"],
  ])("%s: its %s goes back too", async (owner, item) => {
    const { node, ofType, select, press, siblings, selected } =
      await open(owner);
    const [first] = ofType(item);
    const list = siblings(first!);
    select(first!);
    press("cut");
    press("paste");
    expect(siblings(selected()!)).toEqual([selected(), ...list.slice(1)]);
    expect(node(BODY).children).toEqual([LIST]);
  });

  it("goes back after a click on the page too; not onto another selected element", async () => {
    const { node, place, ofType, select, press } = await open("Table");
    place("Button", OTHER);
    select(ofType("Row")[0]!);
    press("cut");
    select(OTHER);
    press("paste");
    expect(ofType("Row")).toEqual([]);
    expect(toasts()).toContain("errors.nestingOwnerRejected");
    select(BODY);
    press("paste");
    expect(ofType("Row")).toHaveLength(1);
    expect(node(BODY).children).toEqual([LIST, OTHER]);
  });

  it("a Tab does not come back without its panel: refused, and it says so", async () => {
    const { ofType, select, press } = await open("Tabs");
    select(ofType("Tab")[0]!);
    press("cut");
    press("paste");
    expect(ofType("Tab")).toHaveLength(1);
    expect(toasts()).toContain("errors.nestingOwnerRejected");
  });

  it("another element goes to the page, as before", async () => {
    const { node, place, select, press } = await open("frame");
    place("Text", OTHER, LIST);
    select(OTHER);
    press("cut");
    press("paste");
    expect(node(LIST).children).toEqual([]);
    expect(node(BODY).children).toHaveLength(2);
  });
});

describe("copied rows", () => {
  it("are refused on the page after a cut of the same row was undone, too", async () => {
    const { workspace, ofType, select, press } = await open("Table");
    const [row] = ofType("Row");
    select(row!);
    press("cut");
    press("undo");
    select(row!);
    press("copy");
    workspace.session.clearSelection();
    press("paste");
    expect(ofType("Row")).toEqual([row]);
    expect(toasts()).toContain("errors.nestingOwnerRejected");
  });

  it("are refused in a Table with other columns: the cells are the reason", async () => {
    const { workspace, node, place, ofType, select, press } =
      await open("Table");
    place("Table", OTHER);
    const [row] = ofType("Row");
    const [column] = ofType("Column", OTHER);
    workspace.execute(
      removeTargets({
        targets: [{ kind: "node", id: column! }],
        newId: workspace.newId,
      }),
    );
    expect(node(ofType("Row", OTHER)[0]!).children).toHaveLength(
      node(row!).children.length - 1,
    );
    select(row!);
    press("copy");
    select(OTHER);
    press("paste");
    expect(ofType("Row", OTHER)).toHaveLength(1);
    expect(toasts()).toEqual(["operation.tableCellsAligned"]);
  });

  it("are refused on the page, and it says so", async () => {
    const { node, workspace, ofType, select, press } = await open("Table");
    select(ofType("Row")[0]!);
    press("copy");
    workspace.session.clearSelection();
    const steps = workspace.runtime.historyDepth.undo;
    press("paste");
    expect(workspace.runtime.historyDepth.undo).toBe(steps);
    expect(node(BODY).children).toEqual([LIST]);
    expect(toasts()).toContain("errors.nestingOwnerRejected");
  });

  it("go into the Table that is selected, or the one a selected part is in", async () => {
    const { node, workspace, place, ofType, select, press, siblings } =
      await open("Table");
    place("Table", OTHER);
    const [row] = ofType("Row");
    select(row!);
    press("copy");
    select(OTHER);
    press("paste");
    const rows = () => ofType("Row", OTHER);
    expect(rows()).toHaveLength(2);
    // (A cell: after its row, not a detail row in it.)
    const [cell] = node(rows()[0]!).children;
    select(cell!);
    press("paste");
    expect(rows()).toHaveLength(3);
    expect(siblings(rows()[0]!)).toEqual(rows());
    // (The rows' own box — a part of the Table's origin.)
    const record = workspace.root.domInputs.get(
      workspace.recordsOfNode(rows()[0]!)[0]!,
    )!;
    workspace.selectRecords([record.parentId]);
    press("paste");
    expect(rows()).toHaveLength(4);
    expect(ofType("Row")).toEqual([row]);
  });
});

it("a bound list's item copied onto the page is a plain one: no field names in it", async () => {
  for (const [owner, item] of [
    ["Tree", "TreeItem"],
    ["CardView", "Card"],
  ] as const) {
    const { node, workspace, bind, ofType, select, press, texts } =
      await open(owner);
    bind();
    select(ofType(item)[0]!);
    press("copy");
    workspace.session.clearSelection();
    press("paste");
    const [, copy] = node(BODY).children;
    expect(node(copy!).repeat, item).toBeUndefined();
    expect(texts().join(), item).not.toMatch(/\{[a-z]/i);
  }
});
