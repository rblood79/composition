// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  copyNodes,
  insertNodes,
  moveNodes,
  pasteNodes,
  setFields,
  setSlotDeclaration,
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
import {
  parseCatalogClipboard,
  serializeCatalogClipboard,
} from "../clipboardText";
import { catalogComponentCommands } from "../componentActions";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogInsertParent } from "../insertParent";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { runCatalogShortcut } from "../shortcuts";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-29: a Tab's content is its TabPanel, a node beside the TabList paired by key. ⌘X took both
 * away and the copy held the Tab alone: pasted, it came back empty (a Step and its StepPanel too).
 */
const BODY = "project:node:home-body" as NodeId;
const LIST = "project:node:list" as NodeId;
const OTHER = "project:node:other" as NodeId;
const ROWS = ["r1", "r2"].map((key) => ({
  key,
  values: { id: key, label: `L-${key}`, content: `C-${key}` },
}));

async function open(owner = "Tabs", project = "tab-panels") {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: `project:project:${project}` as EntryId<"project">,
        name: "Tab panels",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `tab-panels-${Math.random()}`),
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
  const place = (
    type: string,
    id: NodeId,
    parent = BODY,
    props: Record<string, unknown> = {},
  ) =>
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: parent },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, type),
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
          } as unknown as NodeEntry,
        ],
        rootIds: [id],
        newId,
      }),
    );
  place(owner, LIST);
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
    const record = [...workspace.root.domInputs.values()].find(
      ({ sourceId }) => sourceId === entry.id,
    );
    return record && workspace.root.typeOf(record);
  };
  const ofType = (type: string, id = LIST) =>
    under(id)
      .filter((entry) => typeName(entry) === type)
      .map((entry) => entry.id);
  const prop = (id: NodeId, key: string) => {
    const written = node(id).props[key];
    return written?.kind === "set" ? written.value : undefined;
  };
  const siblings = (id: NodeId) => {
    const draft = new CommandDraft(graph);
    return childList(draft, locate(draft, id).parent)!;
  };
  /** `key:mark` of each panel in document order (the mark = the Text put in it). */
  const panels = (id = LIST, type = "TabPanel") =>
    ofType(type, id).map((panel) => {
      const mark = under(panel).find((entry) =>
        String(prop(entry.id, "children")).startsWith("mark-"),
      );
      return `${prop(panel, "itemId")}:${mark ? prop(mark.id, "children") : ""}`;
    });
  const keys = (id = LIST, type = "Tab") =>
    ofType(type, id).map((tab) => prop(tab, "id"));
  /** Put `mark-<key>` in every panel. */
  const mark = (id = LIST, type = "TabPanel", prefix = "mark") =>
    ofType(type, id).forEach((panel) =>
      place("Text", newId("node") as NodeId, panel, {
        children: `${prefix}-${prop(panel, "itemId")}`,
      }),
    );
  const select = (...ids: NodeId[]) =>
    workspace.selectRecords(ids.map((id) => workspace.recordsOfNode(id)[0]!));
  const press = (key: "copy" | "cut" | "paste" | "undo" | "duplicate") =>
    runCatalogShortcut(workspace, key);
  return {
    workspace,
    graph,
    newId,
    node,
    place,
    under,
    ofType,
    prop,
    siblings,
    panels,
    keys,
    mark,
    select,
    press,
    steps: () => workspace.runtime.historyDepth.undo,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("a cut Tab pasted back", () => {
  it.each([["the in-app copy"], ["the system clipboard"]])(
    "brings its content, in its place, in one step (%s)",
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
      const t = await open();
      t.select(t.ofType("Tab")[0]!);
      t.press("duplicate");
      t.mark();
      const keys = t.keys();
      const panels = t.panels();
      expect(keys).toHaveLength(3);
      expect(panels).toEqual(keys.map((key) => `${key}:mark-${key}`));
      t.select(t.ofType("Tab")[1]!);
      t.press("cut");
      expect(t.panels()).toEqual([panels[0], panels[2]]);
      const steps = t.steps();
      t.press("paste");
      await vi.waitFor(() => expect(t.keys()).toEqual(keys));
      expect(t.panels()).toEqual(panels);
      expect(t.steps()).toBe(steps + 1);
      t.press("undo");
      expect(t.panels()).toEqual([panels[0], panels[2]]);
    },
  );

  it("the first and the last too; two at once keep their own", async () => {
    const t = await open();
    t.select(t.ofType("Tab")[0]!);
    t.press("duplicate");
    t.mark();
    const keys = t.keys();
    const panels = t.panels();
    for (const at of [[0], [2], [0, 1]]) {
      t.select(...at.map((index) => t.ofType("Tab")[index]!));
      t.press("cut");
      expect(t.panels()).toHaveLength(3 - at.length);
      t.press("paste");
      expect(t.keys(), String(at)).toEqual(keys);
      expect(t.panels(), String(at)).toEqual(panels);
    }
  });

  it("with its panel selected too: one pair", async () => {
    const t = await open();
    t.mark();
    const [keys, panels] = [t.keys(), t.panels()];
    t.select(t.ofType("Tab")[0]!, t.ofType("TabPanel")[0]!);
    t.press("cut");
    t.press("paste");
    expect(t.keys()).toEqual(keys);
    expect(t.panels()).toEqual(panels);
  });

  it("of a bound Tabs: both still the rows' templates; a copy beside them, both plain", async () => {
    const t = await open();
    t.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: LIST }],
        { collectionId: "data:collection:c1", fieldMap: {} } as DataBindingRef,
        t.newId,
      ),
    );
    const repeats = (type: string) =>
      t.ofType(type).filter((id) => t.node(id).repeat);
    const [panel] = repeats("TabPanel");
    t.place("Text", t.newId("node") as NodeId, panel, {
      children: "mark-{content}",
    });
    const drawn = () =>
      [...t.workspace.root.domInputs.values()].flatMap(({ props }) =>
        String(props.children).startsWith("mark-") ? [props.children] : [],
      );
    const counts = () => [t.ofType("Tab").length, t.ofType("TabPanel").length];
    const [before, texts] = [counts(), drawn()];
    expect(texts).toEqual(["mark-C-r1", "mark-C-r2"]);
    t.select(repeats("Tab")[0]!);
    t.press("cut");
    t.press("paste");
    expect(repeats("Tab")).toHaveLength(1);
    expect(repeats("TabPanel")).toHaveLength(1);
    expect(counts()).toEqual(before);
    expect(drawn()).toEqual(texts);
    t.select(repeats("Tab")[0]!);
    t.press("copy");
    t.press("paste");
    expect(repeats("Tab")).toHaveLength(1);
    expect(repeats("TabPanel")).toHaveLength(1);
    expect(counts()).toEqual(before.map((count) => count + 1));
    expect(drawn().join()).not.toContain("{");
  });

  it("a Tabs inside the panel keeps its own keys", async () => {
    const t = await open();
    const [panel] = t.ofType("TabPanel");
    t.place("Tabs", OTHER, panel);
    const inner = () => {
      const [tabs] = t.ofType("Tabs", t.ofType("TabPanel")[0]!);
      return [t.keys(tabs), t.panels(tabs)];
    };
    const before = inner();
    // (Its keys are the outer one's own: `tab-1`, `tab-2`.)
    expect(before[0]).toEqual(["tab-1", "tab-2"]);
    t.select(t.ofType("Tab")[0]!);
    t.press("cut");
    t.press("paste");
    expect(inner()).toEqual(before);
  });
});

describe("a copied Tab", () => {
  it("goes into another Tabs under a new key, the pairs there untouched", async () => {
    const t = await open();
    t.mark();
    t.place("Tabs", OTHER);
    t.mark(OTHER, "TabPanel", "mark-other");
    const there = t.panels(OTHER);
    t.select(t.ofType("Tab")[0]!);
    t.press("copy");
    t.select(t.ofType("Tab", OTHER)[0]!);
    t.press("paste");
    const [first, fresh, last] = t.keys(OTHER);
    expect([first, last]).toEqual(["tab-1", "tab-2"]);
    expect(fresh).not.toBe("tab-1");
    expect(t.panels(OTHER)).toEqual([
      there[0],
      `${fresh}:mark-tab-1`,
      there[1],
    ]);
    expect(t.panels()).toHaveLength(2);
  });

  it("brings its content to another project: a component in it is there as plain nodes", async () => {
    const from = await open();
    const [panel] = from.ofType("TabPanel");
    from.place("Button", OTHER, panel, { children: "mark-made" });
    from.workspace.execute(
      catalogComponentCommands.create(OTHER, "Made", from.newId),
    );
    const text = serializeCatalogClipboard(
      copyNodes(from.graph, [from.ofType("Tab")[0]!]),
    );
    const to = await open("Tabs", "another");
    const parent = locate(
      new CommandDraft(to.graph),
      to.ofType("Tab")[0]!,
    ).parent;
    to.workspace.execute(
      pasteNodes({
        clipboard: parseCatalogClipboard(text)!,
        parent,
        newId: to.newId,
      }),
    );
    expect(to.panels().at(-1)).toBe(`${to.keys().at(-1)}:mark-made`);
  });
});

describe("a Step", () => {
  it("comes back with its StepPanel; into a StepList with no panels, alone", async () => {
    const t = await open("Stepper");
    t.mark(LIST, "StepPanel");
    const [keys, panels] = [t.keys(LIST, "Step"), t.panels(LIST, "StepPanel")];
    t.select(t.ofType("Step")[1]!);
    t.press("cut");
    expect(t.panels(LIST, "StepPanel")).toHaveLength(2);
    t.press("paste");
    expect(t.keys(LIST, "Step")).toEqual(keys);
    expect(t.panels(LIST, "StepPanel")).toEqual(panels);
    t.place("StepList", OTHER);
    const nodes = () =>
      Object.values(t.graph.exportDocument().entries).filter(
        (entry) => entry.kind === "node",
      ).length;
    t.select(t.ofType("Step")[0]!);
    t.press("copy");
    const step = t.under(t.ofType("Step")[0]!).length;
    const before = nodes();
    t.select(t.ofType("Step", OTHER)[0]!);
    t.press("paste");
    expect(t.keys(OTHER, "Step")).toHaveLength(4);
    expect(nodes()).toBe(before + step);
  });
});

describe("a Tab moved into another Tabs", () => {
  it("takes its content along, under a new key where its key is taken", async () => {
    const t = await open();
    t.mark();
    t.place("Tabs", OTHER);
    const [first] = t.ofType("Tab");
    const { parent } = locate(
      new CommandDraft(t.graph),
      t.ofType("Tab", OTHER)[0]!,
    );
    const steps = t.steps();
    t.workspace.execute(
      moveNodes({ ids: [first!], parent, index: 1, newId: t.newId }),
    );
    expect(t.steps()).toBe(steps + 1);
    expect(t.panels()).toEqual(["tab-2:mark-tab-2"]);
    const [, fresh] = t.keys(OTHER);
    expect(fresh).not.toBe("tab-1");
    expect(t.panels(OTHER)).toEqual([
      "tab-1:",
      `${fresh}:mark-tab-1`,
      "tab-2:",
    ]);
    t.press("undo");
    expect(t.panels()).toEqual(["tab-1:mark-tab-1", "tab-2:mark-tab-2"]);
    // (A reorder takes the panel along: the panels are in the Tabs' order.)
    t.workspace.execute(
      moveNodes({
        ids: [first!],
        parent: locate(new CommandDraft(t.graph), first!).parent,
        index: 1,
        newId: t.newId,
      }),
    );
    expect(t.keys()).toEqual(["tab-2", "tab-1"]);
    expect(t.panels()).toEqual(["tab-2:mark-tab-2", "tab-1:mark-tab-1"]);
  });

  it("keeps a key that is free there", async () => {
    const t = await open();
    t.select(t.ofType("Tab")[0]!);
    t.press("duplicate");
    t.mark();
    t.place("Tabs", OTHER);
    const copy = t.ofType("Tab")[1]!;
    const key = t.prop(copy, "id");
    const { parent } = locate(
      new CommandDraft(t.graph),
      t.ofType("Tab", OTHER)[0]!,
    );
    t.workspace.execute(moveNodes({ ids: [copy], parent, newId: t.newId }));
    expect(t.keys(OTHER)).toEqual(["tab-1", "tab-2", key]);
    expect(t.panels(OTHER).at(-1)).toBe(`${key}:mark-${key}`);
    // (Before the first Tab there, too.)
    t.press("undo");
    t.workspace.execute(
      moveNodes({ ids: [copy], parent, index: 0, newId: t.newId }),
    );
    expect(t.keys(OTHER)).toEqual([key, "tab-1", "tab-2"]);
    expect(t.panels(OTHER)[0]).toBe(`${key}:mark-${key}`);
  });

  /** Two Tabs in a component's origin, and an instance of it on the page. */
  const origin = async () => {
    const t = await open("frame");
    const [A, B] = ["a", "b"].map((id) => `project:node:tabs-${id}` as NodeId);
    t.place("Tabs", A!, LIST);
    t.place("Tabs", B!, LIST);
    t.mark(A);
    t.workspace.execute(catalogComponentCommands.create(LIST, "Made", t.newId));
    const definitionId = t.graph.definitionOfTemplateRoot(LIST)!;
    t.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: OTHER,
            definitionId,
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [OTHER],
        newId: t.newId,
      }),
    );
    return {
      ...t,
      A: A!,
      B: B!,
      listOf: (id: NodeId) =>
        locate(new CommandDraft(t.graph), t.ofType("Tab", id)[0]!).parent,
    };
  };

  it("inside a component keeps what an instance wrote in its content", async () => {
    const t = await origin();
    const [tab] = t.ofType("Tab", t.A);
    const [panel] = t.ofType("TabPanel", t.A);
    const text = t
      .under(panel!)
      .find((entry) => t.prop(entry.id, "children") === "mark-tab-1")!.id;
    const drawn = () =>
      [...t.workspace.root.domInputs.values()].find(
        (record) =>
          record.sourceId === text && record.instancePath?.includes(OTHER),
      );
    t.workspace.execute(
      setFields({
        targets: [t.workspace.itemOfRecord(drawn()!.id)!.target],
        props: { children: { kind: "set", value: "written" } } as never,
      }),
    );
    expect(drawn()!.props.children).toBe("written");
    t.workspace.execute(
      moveNodes({ ids: [tab!], parent: t.listOf(t.B), newId: t.newId }),
    );
    expect(t.panels(t.B).at(-1)).toBe(`${t.keys(t.B).at(-1)}:mark-tab-1`);
    expect(drawn()!.props.children).toBe("written");
    t.press("undo");
    expect(drawn()!.props.children).toBe("written");
  });

  it("into an instance's own tab list: its content is there", async () => {
    const t = await origin();
    const [list] = t.ofType("TabList", t.B);
    t.workspace.execute(
      setSlotDeclaration({
        id: list!,
        slot: { name: "Tabs", required: false },
      }),
    );
    const MORE = "project:node:more" as NodeId;
    t.place("Tabs", MORE);
    t.mark(MORE);
    const record = [...t.workspace.root.domInputs.values()].find(
      ({ sourceId, instancePath }) =>
        sourceId === list && instancePath?.includes(OTHER),
    )!;
    const parent = catalogInsertParent(
      t.graph,
      t.workspace.itemOfRecord(record.id)!.target,
    )!;
    expect(parent.kind).toBe("descendant");
    t.workspace.execute(
      moveNodes({ ids: [t.ofType("Tab", MORE)[0]!], parent, newId: t.newId }),
    );
    expect(t.panels(MORE)).toEqual(["tab-2:mark-tab-2"]);
    const own = t.panels(OTHER).at(-1);
    expect(own).toBe(`${t.keys(OTHER).at(-1)}:mark-tab-1`);
  });
});
