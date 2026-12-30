// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  copyNodes,
  duplicateNodes,
  insertNodes,
  moveNodes,
  pasteNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  childList,
  CommandDraft,
  locate,
} from "../../../../../../packages/shared/src/catalog/commands/context";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  NodeParent,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogConsumerNode } from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { catalogCanvasMenuItems } from "../canvasMenu";
import { CatalogCanvasGestures } from "../canvasGesture";
import { pickTopmostRecord } from "../canvasPick";
import { CatalogCanvasScene } from "../canvasScene";
import {
  CatalogLayerTreeStore,
  catalogLayerDropCommand,
  type CatalogLayerNode,
} from "../layerTree";
import { catalogMenuHost, runCatalogShortcut } from "../shortcuts";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-29: an item dropped among a ListBox's items in Layers went last, whichever row it was
 * dropped beside. A placed collection holds its items in its root slot (`fillSlot`); the drop wrote
 * the ListBox's own `children`, drawn after them, at an index counted over what is drawn. And of
 * several nodes duplicated together only the first copy stood beside its original: the others went
 * where their originals had been before the copies.
 */
const BODY = "project:node:home-body" as NodeId;
const [A, B, C] = ["a", "b", "c"].map((id) => `project:node:${id}` as NodeId);

/** Group (palette type) → its item type. */
const FAMILIES: ReadonlyArray<[string, string]> = [
  ["Tabs", "Tab"],
  ["Stepper", "Step"],
  ["StepList", "Step"],
  ["SegmentedControl", "SegmentedControlItem"],
  ["Select", "ListBoxItem"],
  ["ListBox", "ListBoxItem"],
  ["GridList", "GridListItem"],
  ["Table", "Row"],
  ["Tree", "TreeItem"],
  ["SideNav", "SideNavItem"],
  ["TagGroup", "Tag"],
  ["Menu", "MenuItem"],
  ["CardView", "Card"],
  ["ToggleButtonGroup", "ToggleButton"],
  ["SelectBoxGroup", "SelectBox"],
  ["RadioGroup", "Radio"],
  ["CheckboxGroup", "Checkbox"],
  ["Accordion", "Disclosure"],
];

let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
});

function open(...groups: [NodeId, string][]) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:item-place" as EntryId<"project">,
        name: "Item place",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `item-place-${Math.random()}`),
    {
      engine,
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const { newId, root } = workspace;
  const graph = workspace.runtime.graph;
  const place = (
    type: string,
    id: NodeId,
    parent: NodeId | CatalogConsumerNode = BODY,
    props: Record<string, unknown> = {},
  ) =>
    workspace.execute(
      insertNodes({
        parent:
          typeof parent === "string"
            ? { kind: "node", id: parent }
            : (workspace.itemOfRecord(parent.id)!.target as NodeParent),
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
  for (const [id, type] of groups) place(type, id);
  const nodeOf = (record: CatalogConsumerNode) =>
    record.id.split("::").pop() as NodeId;
  const recordOf = (id: NodeId) =>
    [...root.domInputs.values()].find((record) => nodeOf(record) === id)!;
  const HOME = "project:page:home" as EntryId<"page">;
  /** The Layers tree with every row open, its row of a node. */
  const layers = () => {
    const tree = new CatalogLayerTreeStore(
      {
        readModel: workspace.readModel,
        graph,
        subscribeSteps: (listener) =>
          workspace.runtime.subscribeSteps(listener),
        boundRows: (position) => workspace.boundRowsOf(position),
        absentByValue: (position) => workspace.rowAbsentByValue(position),
        collectionRowHidden: (position, parentType) =>
          workspace.collectionRowHidden(position, parentType),
      },
      HOME,
    );
    tree.connect();
    const rows = new Map<string, CatalogLayerNode>();
    const read = (node: CatalogLayerNode) => {
      rows.set(node.id, node);
      node.children?.forEach(read);
    };
    for (let size = -1; size !== rows.size;) {
      size = rows.size;
      tree.getSnapshot().forEach(read);
      tree.setExpanded(new Set(rows.keys()));
    }
    const rowOf = (id: NodeId) =>
      [...rows.values()].find(
        ({ position }) =>
          position.target.kind === "node" && position.target.id === id,
      )!;
    return { tree, rowOf, rows };
  };
  const drop = (
    ids: readonly NodeId[],
    target: NodeId,
    at: "before" | "after" | "on",
  ) => {
    const { tree, rowOf } = layers();
    workspace.execute(
      catalogLayerDropCommand(
        tree,
        graph,
        ids.map((id) => rowOf(id).id),
        rowOf(target).id,
        at,
        newId,
      )!,
    );
  };
  const listOf = (id: NodeId) => {
    const draft = new CommandDraft(graph);
    return childList(draft, locate(draft, id).parent)!;
  };
  /** The records of `type` under a node, in document order. */
  const ofType = (type: string, id: NodeId) => {
    const out: CatalogConsumerNode[] = [];
    const visit = (record: CatalogConsumerNode) => {
      for (const child of record.children) {
        const next = root.domInputs.get(child);
        if (!next) continue;
        if (root.typeOf(next) === type) out.push(next);
        visit(next);
      }
    };
    visit(recordOf(id));
    return out;
  };
  const items = (type: string, id: NodeId) => ofType(type, id).map(nodeOf);
  const parentOf = (id: NodeId) => locate(new CommandDraft(graph), id).parent;
  return {
    workspace,
    graph,
    newId,
    place,
    recordOf,
    ofType,
    items,
    parentOf,
    layers,
    drop,
    listOf,
  };
}
type Scene = ReturnType<typeof open>;
const typeIn = (t: Scene, id: NodeId) =>
  (t.graph.getEntry(id) as NodeEntry).definitionId;
/** A ListBox that has items in both lists: its slot's, then `own` in its own `children`. */
function mixedListBox() {
  const t = open([A!, "ListBox"], [B!, "ListBox"]);
  const own = t.items("ListBoxItem", B!).slice(0, 2);
  t.workspace.execute(
    moveNodes({
      ids: own,
      parent: { kind: "node", id: A! },
      newId: t.newId,
      asWritten: true,
    }),
  );
  const items = t.items("ListBoxItem", A!);
  expect(items).toHaveLength(5);
  expect(items.slice(3)).toEqual(own);
  expect((t.graph.getEntry(A!) as NodeEntry).children).toEqual(own);
  return { t, items };
}

/** A page column of three 40 px boxes, and the Canvas gestures over it. */
function canvas() {
  const t = open();
  const { workspace } = t;
  const boxes = [A!, B!, C!];
  const targets = boxes.map((id) => ({ kind: "node" as const, id }));
  for (const id of boxes) t.place("Button", id);
  workspace.execute(
    setFields({
      targets,
      sizing: {
        width: { kind: "set", value: 200 },
        height: { kind: "set", value: 40 },
      },
    }),
  );
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: BODY }],
      layout: {
        display: { kind: "set", value: "flex" },
        flexDirection: { kind: "set", value: "column" },
      },
    }),
  );
  const scene = new CatalogCanvasScene(workspace.root);
  const gestures = new CatalogCanvasGestures({
    get records() {
      return workspace.root.domInputs;
    },
    graph: t.graph,
    bounds: (record) => scene.stream.boundsMap.get(record),
    pick: (px, py) =>
      pickTopmostRecord(scene.stream, px, py, scene.stream.hitBoundsMap.keys()),
    selection: () => workspace.session.getSnapshot().selection,
    itemOfRecord: (record) => workspace.itemOfRecord(record),
    editingContext: () => workspace.session.getSnapshot().editingContext,
    selectRecords: (ids, options) => workspace.selectRecords(ids, options),
    breakpoint: () => workspace.session.getSnapshot().breakpoint,
    execute: (command) => {
      workspace.execute(command);
      scene.sync();
    },
    newId: workspace.newId,
  });
  const drag = (
    ids: readonly NodeId[],
    over: NodeId,
    dx: number,
    dy: number,
    copy = false,
  ) => {
    scene.sync();
    const boxOf = (id: NodeId) =>
      scene.stream.boundsMap.get(t.recordOf(id).id)!;
    const from = boxOf(ids[0]!);
    const to = boxOf(over);
    workspace.selectRecords(ids.map((id) => t.recordOf(id).id));
    expect(
      gestures.beginMove(
        from.x + from.width / 2,
        from.y + from.height / 2,
        t.recordOf(ids[0]!).id,
        { copy },
      ),
    ).toBe(true);
    gestures.update(to.x + to.width / 2 + dx, to.y + to.height / 2 + dy, 1);
    gestures.finish();
  };
  return { t, drag, boxes };
}

describe("an item dropped in Layers goes where it was dropped", () => {
  it.each(FAMILIES)("%s: into another list", (type, item) => {
    const t = open([A!, type], [B!, type]);
    // (The list's own items: a TreeItem holds others.)
    const inB = () => {
      const all = t.items(item, B!);
      const list = t.listOf(all[0]!);
      return all.filter((id) => list.includes(id));
    };
    // (A second item to drop between — a placed Table has one row.)
    if (inB().length < 2)
      t.workspace.execute(duplicateNodes({ ids: inB(), newId: t.newId }));
    const there = inB();
    const moved = t.items(item, A!)[0]!;
    t.drop([moved], there[0]!, "after");
    expect(inB()).toEqual([there[0], moved, ...there.slice(1)]);
    t.drop([moved], there[0]!, "before");
    expect(inB()).toEqual([moved, ...there]);
    t.drop([moved], there.at(-1)!, "after");
    expect(inB()).toEqual([...there, moved]);
    for (let step = 0; step < 3; step++) t.workspace.undo();
    expect(inB()).toEqual(there);
  });

  it("several items keep their order between two rows", () => {
    const t = open([A!, "ListBox"], [B!, "ListBox"]);
    const [a, b] = t.items("ListBoxItem", A!);
    const [x, y, z] = t.items("ListBoxItem", B!);
    t.drop([a!, b!], x!, "after");
    expect(t.items("ListBoxItem", B!)).toEqual([x, a, b, y, z]);
    // Within the list, a dragged row between the others.
    t.drop([x!, b!], y!, "after");
    expect(t.items("ListBoxItem", B!)).toEqual([a, y, x, b, z]);
  });

  it("dropped on the list: after its items, before its empty state", () => {
    const t = open([A!, "ListBox"], [B!, "ListBox"]);
    const moved = t.items("ListBoxItem", A!)[0]!;
    const there = t.items("ListBoxItem", B!);
    t.drop([moved], B!, "on");
    expect(t.items("ListBoxItem", B!)).toEqual([...there, moved]);
    const list = t.listOf(moved);
    expect(list.slice(0, 4)).toEqual([...there, moved]);
    expect(list).toHaveLength(5);
    expect(typeIn(t, list[4]!)).toContain("illustratedmessage");
    expect((t.graph.getEntry(B!) as NodeEntry).children).toEqual([]);
  });

  it("pasted into the list: the same", () => {
    const t = open([A!, "ListBox"], [B!, "ListBox"]);
    const there = t.items("ListBoxItem", B!);
    t.workspace.execute(
      pasteNodes({
        clipboard: copyNodes(t.graph, t.items("ListBoxItem", A!).slice(0, 1)),
        parent: { kind: "node", id: B! },
        newId: t.newId,
      }),
    );
    const now = t.items("ListBoxItem", B!);
    expect(now.slice(0, 3)).toEqual(there);
    expect(t.listOf(there[0]!).slice(0, 4)).toEqual(now);
  });

  it("a list with items in both its slot and its own children", () => {
    const { t, items } = mixedListBox();
    const [a, b, c, x, y] = items;
    t.drop([y!], a!, "after");
    expect(t.items("ListBoxItem", A!)).toEqual([a, y, b, c, x]);
    t.drop([a!], x!, "after");
    expect(t.items("ListBoxItem", A!)).toEqual([y, b, c, x, a]);
    t.drop([a!], x!, "before");
    expect(t.items("ListBoxItem", A!)).toEqual([y, b, c, a, x]);
  });

  // (Parts not drawn there — an Icon with no glyph — have no row in Layers, but a place in the list.)
  it.each([
    ["ListBox", "ListBoxItem"],
    ["Menu", "MenuItem"],
    ["SelectBoxGroup", "SelectBox"],
    ["GridList", "GridListItem"],
  ])("%s: beside an item's own label", (type, itemType) => {
    for (const at of ["before", "after"] as const) {
      const t = open([A!, type]);
      t.place("Text", C!);
      const item = t.items(itemType, A!)[0]!;
      const { tree, rowOf } = t.layers();
      const label = rowOf(item).children!.find(
        ({ typeName }) => typeName === "Text",
      )!;
      const text = t.workspace.root.domInputs.get(label.id)!.props.children;
      t.workspace.execute(
        catalogLayerDropCommand(
          tree,
          t.graph,
          [rowOf(C!).id],
          label.id,
          at,
          t.newId,
        )!,
      );
      const drawn = t.recordOf(item).children;
      const placed = drawn.findIndex((id) => id.endsWith(C!));
      const beside = drawn[at === "before" ? placed + 1 : placed - 1]!;
      expect(t.workspace.root.domInputs.get(beside)!.props.children).toBe(text);
    }
  });

  it("the one item of a list's own children, cut and pasted back: last again", () => {
    const t = open([A!, "ListBox"], [B!, "ListBox"]);
    const own = t.items("ListBoxItem", B!)[0]!;
    t.workspace.execute(
      moveNodes({
        ids: [own],
        parent: { kind: "node", id: A! },
        newId: t.newId,
        asWritten: true,
      }),
    );
    const there = t.items("ListBoxItem", A!).slice(0, 3);
    t.workspace.selectRecords([t.recordOf(own).id]);
    expect(runCatalogShortcut(t.workspace, "cut")).toBe(true);
    expect(t.items("ListBoxItem", A!)).toEqual(there);
    expect(runCatalogShortcut(t.workspace, "paste")).toBe(true);
    const now = t.items("ListBoxItem", A!);
    expect(now).toHaveLength(4);
    expect(now.slice(0, 3)).toEqual(there);
  });
});

describe("the other reorders read the same place", () => {
  it("arrow keys and the z-order menu cross from one list to the other", async () => {
    const { t, items } = mixedListBox();
    const [a, b, c, x, y] = items;
    const press = (id: NodeId, key: "arrowUp" | "arrowDown") => {
      t.workspace.selectRecords([t.recordOf(id).id]);
      return runCatalogShortcut(t.workspace, key);
    };
    expect(press(x!, "arrowUp")).toBe(true);
    expect(t.items("ListBoxItem", A!)).toEqual([a, b, x, c, y]);
    expect(press(c!, "arrowDown")).toBe(true);
    expect(t.items("ListBoxItem", A!)).toEqual([a, b, x, y, c]);
    expect(press(c!, "arrowDown")).toBe(false);
    expect(press(a!, "arrowUp")).toBe(false);
    t.workspace.selectRecords([t.recordOf(c!).id]);
    const back = catalogCanvasMenuItems(
      catalogMenuHost(t.workspace),
      "canvas-element",
      t.recordOf(c!).id,
    ).find((entry) => entry.kind === "action" && entry.id === "send-to-back");
    if (back?.kind !== "action") throw new Error("no send-to-back");
    await back.run();
    expect(t.items("ListBoxItem", A!)).toEqual([c, a, b, x, y]);
  });

  it("the action bar's list looks no sibling up — a pick lists the four steps, a run reads its place", async () => {
    const { t, items } = mixedListBox();
    const [a, b, c, x, y] = items;
    t.workspace.selectRecords([t.recordOf(c!).id]);
    const host = catalogMenuHost(t.workspace);
    let looked = 0;
    const list = catalogCanvasMenuItems(
      {
        ...host,
        nodeOf: (identity) => {
          looked++;
          return host.nodeOf!(identity);
        },
      },
      "action-bar",
      undefined,
    );
    const steps = list.filter(
      (entry) => entry.kind === "action" && /^(bring|send)-/.test(entry.id),
    );
    expect(steps).toHaveLength(4);
    // (The pasted-row place looks the selection's own chain up when rows are copied — not here.)
    expect(looked).toBe(0);
    const back = steps.find((entry) => entry.id === "send-backward");
    if (back?.kind !== "action") throw new Error("no send-backward");
    await back.run();
    expect(looked).toBeGreaterThan(0);
    expect(t.items("ListBoxItem", A!)).toEqual([a, c, b, x, y]);
  });

  it("the menu of a plain element reads no more records for more siblings", () => {
    const reads = (siblings: number) => {
      const ids = Array.from(
        { length: siblings },
        (_, index) => `project:node:s${index}` as NodeId,
      );
      const t = open();
      for (const id of ids) t.place("Button", id);
      t.workspace.selectRecords([t.recordOf(ids[1]!).id]);
      const host = catalogMenuHost(t.workspace);
      const { graph } = t.workspace.runtime;
      const spy = vi.spyOn(graph, "getEntry");
      catalogCanvasMenuItems(host, "action-bar", undefined);
      const { length } = spy.mock.calls;
      spy.mockRestore();
      return length;
    };
    expect(reads(24)).toBe(reads(4));
  });

  it("a Canvas drag: beside the box it is dropped at; back where it was, nothing", () => {
    const { t, drag, boxes } = canvas();
    const [a, b, c] = boxes;
    drag([c!], a!, 0, 15);
    expect(t.listOf(a!)).toEqual([a, c, b]);
    const { undo } = t.workspace.runtime.historyDepth;
    drag([c!], c!, 0, 4);
    expect(t.workspace.runtime.historyDepth.undo).toBe(undo);
  });

  it("Alt drag of several absolute boxes: each copy right after its original", () => {
    const { t, drag, boxes } = canvas();
    t.workspace.execute(
      setFields({
        targets: boxes.map((id) => ({ kind: "node" as const, id })),
        layout: {
          position: { kind: "set", value: "absolute" },
          insetLeft: { kind: "set", value: "10px" },
          insetTop: { kind: "set", value: "10px" },
        },
      }),
    );
    drag(boxes, boxes[0]!, 30, 20, true);
    const list = t.listOf(boxes[0]!);
    expect(list).toHaveLength(6);
    expect(list.filter((_, index) => index % 2 === 0)).toEqual(boxes);
  });
});

describe("several nodes keep the document's order, whatever order they were picked in", () => {
  it("moved within a list, from both of a list's lists, and from two lists", () => {
    const { t, items } = mixedListBox();
    const [a, b, c, x, y] = items;
    t.drop([y!, c!, a!], b!, "after");
    expect(t.items("ListBoxItem", A!)).toEqual([b, a, c, y, x]);
    t.place("ListBox", C!);
    const there = t.items("ListBoxItem", C!);
    // (B is after A on the page.)
    const own = t.items("ListBoxItem", B!)[0]!;
    t.drop([own, x!, a!], there[0]!, "before");
    expect(t.items("ListBoxItem", C!)).toEqual([a, x, own, ...there]);
  });

  it("a slot's content is before the node's own children", () => {
    const t = open([A!, "Card"], [B!, "ListBox"]);
    const parts = t.recordOf(A!).children;
    const slots = parts.flatMap((id) => {
      const target = t.workspace.itemOfRecord(id)?.target;
      return target?.kind === "descendant" ? [target as NodeParent] : [];
    });
    expect(slots.length).toBeGreaterThan(1);
    // (The last position is filled first: its override is written before the first one's.)
    const texts = ["last", "first"].map((id) => `project:node:${id}` as NodeId);
    [slots.at(-1)!, slots[0]!].forEach((parent, index) => {
      t.place("Text", texts[index]!);
      t.workspace.execute(
        moveNodes({ ids: [texts[index]!], parent, newId: t.newId }),
      );
    });
    t.workspace.execute(
      moveNodes({
        ids: texts,
        parent: { kind: "node", id: BODY },
        newId: t.newId,
      }),
    );
    expect(t.listOf(texts[0]!).slice(-2)).toEqual([texts[1], texts[0]]);
  });

  it("copied: pasted in the document's order", () => {
    const t = open([A!, "ListBox"], [B!, "ListBox"]);
    const picked = t.items("ListBoxItem", A!);
    const mark = (id: NodeId) =>
      (t.graph.getEntry(id) as NodeEntry).visual.opacity;
    picked.forEach((id, index) =>
      t.workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          visual: { opacity: { kind: "set", value: (index + 1) / 10 } },
        }),
      ),
    );
    t.workspace.execute(
      pasteNodes({
        clipboard: copyNodes(t.graph, [picked[2]!, picked[0]!, picked[1]!]),
        parent: { kind: "node", id: B! },
        newId: t.newId,
      }),
    );
    expect(t.items("ListBoxItem", B!).slice(-3).map(mark)).toEqual(
      picked.map(mark),
    );
  });

  it("the moved nodes stay selected as they were picked", () => {
    const { t, drag, boxes } = canvas();
    const [a, b, c] = boxes;
    const selected = () =>
      t.workspace.session
        .getSnapshot()
        .selection.map(({ target }) => (target as { id: NodeId }).id);
    drag([b!, a!], c!, 0, 15);
    expect(t.listOf(a!)).toEqual([c, a, b]);
    expect(selected()).toEqual([b, a]);
    t.drop([b!, a!], c!, "before");
    expect(t.listOf(a!)).toEqual([a, b, c]);
    expect(selected()).toEqual([b, a]);
  });

  it("Alt-dropped copies: in order, each with its original's cells", () => {
    const { t, drag, boxes } = canvas();
    const [a, b, c] = boxes;
    t.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: BODY }],
        layout: {
          display: { kind: "set", value: "grid" },
          gridTemplateColumns: { kind: "set", value: "200px 200px 200px" },
          gridTemplateRows: { kind: "set", value: "60px 60px 60px 60px" },
        },
      }),
    );
    t.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: b! }],
        layout: { gridColumnEnd: { kind: "set", value: "span 2" } },
      }),
    );
    drag([b!, a!], c!, 0, 130, true);
    const layouts = t
      .listOf(a!)
      .filter((id) => !boxes.includes(id))
      .map((id) => (t.graph.getEntry(id) as NodeEntry).layout ?? {});
    expect(layouts.map(({ gridColumnEnd }) => gridColumnEnd)).toEqual([
      undefined,
      { kind: "set", value: "span 2" },
    ]);
  });
});

describe("a node put back where it was is no edit", () => {
  const still = (t: Scene, run: () => void) => {
    const { runtime } = t.workspace;
    const before = [runtime.historyDepth.undo, t.graph.revision];
    run();
    expect([runtime.historyDepth.undo, t.graph.revision]).toEqual(before);
  };

  it.each(FAMILIES)("%s: beside its neighbour", (type, item) => {
    const t = open([A!, type]);
    const all = t.items(item, A!);
    const list = t.listOf(all[0]!);
    const items = all.filter((id) => list.includes(id));
    if (items.length < 2) {
      t.workspace.execute(duplicateNodes({ ids: items, newId: t.newId }));
      items.push(t.items(item, A!).find((id) => !items.includes(id))!);
    }
    still(t, () => t.drop([items[0]!], items[1]!, "before"));
    still(t, () => t.drop([items[1]!], items[0]!, "after"));
    still(t, () => t.drop([items[1]!, items[0]!], items[0]!, "before"));
    expect(t.listOf(items[0]!)).toEqual(expect.arrayContaining(items));
  });

  it("the last one onto its list", () => {
    const t = open([A!, "ListBox"]);
    const items = t.items("ListBoxItem", A!);
    still(t, () => t.drop([items[2]!], A!, "on"));
  });

  it("a real move after it is one step", () => {
    const t = open([A!, "ListBox"]);
    const items = t.items("ListBoxItem", A!);
    const { undo } = t.workspace.runtime.historyDepth;
    t.drop([items[0]!], items[1]!, "before");
    t.drop([items[0]!], items[1]!, "after");
    expect(t.workspace.runtime.historyDepth.undo).toBe(undo + 1);
    t.workspace.undo();
    expect(t.items("ListBoxItem", A!)).toEqual(items);
  });
});

describe("nodes duplicated together each stand beside their original", () => {
  const isCopy = (before: readonly NodeId[], after: readonly NodeId[]) =>
    after.map((id) => (before.includes(id) ? before.indexOf(id) : "copy"));

  it.each(FAMILIES)("%s", (type, item) => {
    const t = open([A!, type]);
    const before = t.items(item, A!);
    if (item === "Row") {
      t.workspace.execute(duplicateNodes({ ids: before, newId: t.newId }));
      before.splice(0, before.length, ...t.items(item, A!));
    }
    // (In any order picked. A nested item goes with the item it is in.)
    const { plan } = t.workspace.execute(
      duplicateNodes({ ids: [...before].reverse(), newId: t.newId }),
    );
    // Each original is followed by its own copy (`selectAfter` is in the order picked).
    const tops = [...before]
      .reverse()
      .filter((id) => !before.includes(t.graph.ownerOf(id) as NodeId));
    expect(plan.selectAfter).toHaveLength(tops.length);
    tops.forEach((id, index) => {
      const list = t.listOf(id);
      expect(list[list.indexOf(id) + 1]).toBe(plan.selectAfter![index]);
    });
  });

  it("Tabs: the panels stand in their Tabs' order", () => {
    const t = open([A!, "Tabs"]);
    t.workspace.execute(
      duplicateNodes({ ids: t.items("Tab", A!), newId: t.newId }),
    );
    const read = (type: string, prop: string) =>
      t.ofType(type, A!).map((record) => record.props[prop]);
    const panels = t
      .listOf(t.items("TabPanel", A!)[0]!)
      .map((id) => t.graph.getEntry(id) as NodeEntry)
      .flatMap(({ props }) =>
        props.itemId?.kind === "set" ? [props.itemId.value] : [],
      );
    expect(read("Tab", "id")).toHaveLength(4);
    expect(panels).toEqual(read("Tab", "id"));
  });

  it("across two lists", () => {
    const t = open([A!, "ListBox"], [B!, "ListBox"]);
    const [here, there] = [A!, B!].map((id) => t.items("ListBoxItem", id));
    t.workspace.execute(
      duplicateNodes({
        ids: [here![1]!, there![0]!, here![2]!, there![1]!],
        newId: t.newId,
      }),
    );
    expect(isCopy(here!, t.items("ListBoxItem", A!))).toEqual([
      0,
      1,
      "copy",
      2,
      "copy",
    ]);
    expect(isCopy(there!, t.items("ListBoxItem", B!))).toEqual([
      0,
      "copy",
      1,
      "copy",
      2,
    ]);
  });
});
