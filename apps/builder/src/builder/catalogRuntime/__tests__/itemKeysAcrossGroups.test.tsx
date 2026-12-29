// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  copyNodes,
  duplicateNodes,
  insertNodes,
  moveNodes,
  pasteNodes,
  removeTargets,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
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
import { catalogComponentCommands } from "../componentActions";
import { catalogItemInsertChoices } from "../itemInsert";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { catalogSlotCommands } from "../slots";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-29: items of the same key picked in two groups went into a third with that key twice (a
 * paste compared them with the group's items only, not with each other), and an item moved into a
 * group that has its key kept it — RAC throws for the whole Preview on a repeated key.
 */
const BODY = "project:node:home-body" as NodeId;
const [A, B, C] = ["a", "b", "c"].map((id) => `project:node:${id}` as NodeId);

/** Group (palette type) → its item type and the prop holding the item's key. */
const FAMILIES: ReadonlyArray<[string, string, "id" | "value"]> = [
  ["Tabs", "Tab", "id"],
  ["Stepper", "Step", "id"],
  ["StepList", "Step", "id"],
  ["SegmentedControl", "SegmentedControlItem", "id"],
  ["Select", "ListBoxItem", "id"],
  ["ListBox", "ListBoxItem", "id"],
  ["GridList", "GridListItem", "id"],
  ["Table", "Row", "id"],
  ["Tree", "TreeItem", "id"],
  ["SideNav", "SideNavItem", "id"],
  ["TagGroup", "Tag", "id"],
  ["Menu", "MenuItem", "id"],
  ["CardView", "Card", "id"],
  ["ToggleButtonGroup", "ToggleButton", "id"],
  ["SelectBoxGroup", "SelectBox", "id"],
  ["RadioGroup", "Radio", "value"],
  ["CheckboxGroup", "Checkbox", "value"],
  ["Accordion", "Disclosure", "id"],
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
        projectId: "project:project:item-keys" as EntryId<"project">,
        name: "Item keys",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `item-keys-${Math.random()}`),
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
  const keys = (type: string, id: NodeId, prop = "id") =>
    ofType(type, id).map((record) => String(record.props[prop]));
  const parentOf = (id: NodeId) => locate(new CommandDraft(graph), id).parent;
  return {
    workspace,
    graph,
    newId,
    place,
    recordOf,
    ofType,
    items,
    keys,
    parentOf,
  };
}
type Scene = ReturnType<typeof open>;

const paste = (t: Scene, ids: NodeId[], beside: NodeId) =>
  t.workspace.execute(
    pasteNodes({
      clipboard: copyNodes(t.graph, ids),
      parent: t.parentOf(beside),
      newId: t.newId,
    }),
  );
const move = (t: Scene, ids: NodeId[], beside: NodeId, index?: number) =>
  t.workspace.execute(
    moveNodes({
      ids,
      parent: t.parentOf(beside),
      ...(index === undefined ? {} : { index }),
      newId: t.newId,
    }),
  );
const unique = (keys: readonly string[]) =>
  expect(new Set(keys).size, keys.join()).toBe(keys.length);

describe("items of the same key from two groups, put into a third", () => {
  describe.each([
    ["pasted", paste],
    ["moved", move],
  ] as const)("%s", (_how, put) => {
    it.each(FAMILIES)("%s: each %s has its own key", (group, item, prop) => {
      const t = open([A!, group], [B!, group], [C!, group]);
      const [a, b, c] = [A!, B!, C!].map((id) => t.items(item, id)[0]!);
      const before = t.keys(item, C!, prop);
      const gone = t.keys(item, A!, prop);
      put(t, [a!, b!], c!);
      const after = t.keys(item, C!, prop);
      expect(after.length).toBeGreaterThan(before.length + 1);
      unique(after);
      // (The items that were there keep theirs.)
      expect(after.slice(0, before.length)).toEqual(before);
      if (put === move) {
        t.workspace.undo();
        expect(t.keys(item, C!, prop)).toEqual(before);
        expect(t.keys(item, A!, prop)).toEqual(gone);
      }
    });

    it.each([
      ["Tabs", "Tab", "TabPanel"],
      ["Stepper", "Step", "StepPanel"],
    ])("%s: each %s keeps its own content", (group, item, panel) => {
      const t = open([A!, group], [B!, group], [C!, group]);
      for (const id of [A!, B!])
        t.place("Text", t.newId("node") as NodeId, t.items(panel, id)[0]!, {
          children: `mark-${id}`,
        });
      put(
        t,
        [A!, B!].map((id) => t.items(item, id)[0]!),
        t.items(item, C!)[0]!,
      );
      const fresh = t.keys(item, C!).slice(-2);
      const content = fresh.map((key) =>
        t
          .items(panel, C!)
          .filter((_, at) => t.keys(panel, C!, "itemId")[at] === key)
          .map((id) =>
            t
              .keys("Text", id, "children")
              .filter((text) => text.startsWith("mark-")),
          ),
      );
      expect(content).toEqual([[[`mark-${A}`]], [[`mark-${B}`]]]);
      expect([...t.keys(panel, C!, "itemId")].sort()).toEqual(
        [...t.keys(item, C!)].sort(),
      );
    });

    it("a key the group lacks: the first keeps it", () => {
      const t = open([A!, "ListBox"], [B!, "ListBox"], [C!, "ListBox"]);
      const [a, b, c] = [A!, B!, C!].map((id) => t.items("ListBoxItem", id));
      const key = t.keys("ListBoxItem", C!)[0]!;
      t.workspace.execute(
        removeTargets({ targets: [{ kind: "node", id: c![0]! }] }),
      );
      const rest = t.keys("ListBoxItem", C!);
      expect(rest).not.toContain(key);
      put(t, [a![0]!, b![0]!], c![1]!);
      const after = t.keys("ListBoxItem", C!);
      expect(after.slice(0, -1)).toEqual([...rest, key]);
      unique(after);
    });

    it("a field inside the items keeps its value", () => {
      const [group, item] = ["Accordion", "Disclosure"];
      const t = open([A!, group], [B!, group], [C!, group]);
      const picked = [A!, B!].map((id) => t.items(item, id)[0]!);
      for (const id of picked)
        t.place(
          "Checkbox",
          t.newId("node") as NodeId,
          t.ofType("DisclosurePanel", id)[0]!,
          { value: "yes" },
        );
      put(t, picked, t.items(item, C!)[0]!);
      unique(t.keys(item, C!));
      expect(t.keys("Checkbox", C!, "value")).toEqual(["yes", "yes"]);
    });

    it("a group inside the items keeps its keys", () => {
      const [group, item] = ["Accordion", "Disclosure"];
      const t = open([A!, group], [B!, group], [C!, group]);
      const own = t.keys(item, C!).length;
      const picked = [A!, B!].map((id) => t.items(item, id)[0]!);
      for (const id of picked) {
        const panel = () => t.ofType("DisclosurePanel", id)[0]!;
        t.place("ListBox", t.newId("node") as NodeId, panel());
        // (A group of the same kind, with the outer one's keys.)
        t.place(group, t.newId("node") as NodeId, panel());
      }
      const [list, inner] = [
        t.keys("ListBoxItem", A!),
        t.keys(item, picked[0]!),
      ];
      expect(list.length).toBeGreaterThan(1);
      expect(inner).toEqual(t.keys(item, C!));
      put(t, picked, t.items(item, C!)[0]!);
      expect(t.keys("ListBoxItem", C!)).toEqual([...list, ...list]);
      const after = t.keys(item, C!);
      const [first, second] = [
        after.slice(own, own + 1 + inner.length),
        after.slice(own + 1 + inner.length),
      ];
      expect([first.slice(1), second.slice(1)]).toEqual([inner, inner]);
      unique([...after.slice(0, own), first[0]!, second[0]!]);
    });
  });
});

describe("a moved item", () => {
  it("keeps its key within its group: another place, another parent item", () => {
    const t = open([A!, "ListBox"], [B!, "Tree"]);
    const before = t.keys("ListBoxItem", A!);
    const [first] = t.items("ListBoxItem", A!);
    move(t, [first!], first!, 1);
    const after = t.keys("ListBoxItem", A!);
    expect(after).not.toEqual(before);
    expect([...after].sort()).toEqual([...before].sort());
    const tree = [...t.keys("TreeItem", B!)].sort();
    const top = t
      .items("TreeItem", B!)
      .filter(
        (id) =>
          JSON.stringify(t.parentOf(id)) ===
          JSON.stringify(t.parentOf(t.items("TreeItem", B!)[0]!)),
      );
    t.workspace.execute(
      moveNodes({
        ids: [top.at(-1)!],
        parent: { kind: "node", id: top[0]! },
        newId: t.newId,
      }),
    );
    expect([...t.keys("TreeItem", B!)].sort()).toEqual(tree);
  });

  it("out of any group keeps its key", () => {
    const t = open([A!, "CardView"]);
    const [card] = t.items("Card", A!);
    const [key] = t.keys("Card", A!);
    t.workspace.execute(
      moveNodes({
        ids: [card!],
        parent: { kind: "node", id: BODY },
        newId: t.newId,
      }),
    );
    expect(t.keys("Card", BODY).at(-1)).toBe(key);
  });
});

describe("an item that is a component's instance", () => {
  it.each([["duplicated"], ["pasted"], ["moved"]])(
    "%s beside its component's other instance: a key of its own",
    (how) => {
      const t = open([A!, "ListBox"], [B!, "ListBox"]);
      const [item] = t.items("ListBoxItem", A!);
      t.workspace.execute(
        catalogComponentCommands.create(item!, "Made", t.newId),
      );
      const [made] = t.items("ListBoxItem", A!);
      if (how === "duplicated")
        t.workspace.execute(duplicateNodes({ ids: [made!], newId: t.newId }));
      else if (how === "pasted") paste(t, [made!], made!);
      else {
        paste(t, [made!], t.items("ListBoxItem", B!)[0]!);
        move(t, [t.items("ListBoxItem", B!).at(-1)!], made!);
      }
      expect(t.keys("ListBoxItem", A!).length).toBeGreaterThan(2);
      unique(t.keys("ListBoxItem", A!));
    },
  );
});

describe("items inside an item", () => {
  it.each([["duplicated"], ["pasted"]])(
    "a component's own child items, %s twice: keys of their own",
    (how) => {
      const t = open([A!, "Tree"]);
      const parent = () =>
        t.items("TreeItem", A!).find((id) => t.items("TreeItem", id).length)!;
      t.workspace.execute(
        catalogComponentCommands.create(parent(), "Made", t.newId),
      );
      const before = t.keys("TreeItem", A!);
      const made = parent();
      for (let n = 0; n < 2; n += 1)
        if (how === "pasted") paste(t, [made], made);
        else
          t.workspace.execute(duplicateNodes({ ids: [made], newId: t.newId }));
      const after = t.keys("TreeItem", A!);
      expect(after).toHaveLength(before.length + 4);
      unique(after);
    },
  );

  it.each([
    ["ListBox", "ListBoxSection", "ListBoxItem"],
    ["GridList", "GridListSection", "GridListItem"],
    ["Menu", "MenuSection", "MenuItem"],
  ])("%s: a %s added twice and duplicated", (group, section, item) => {
    const t = open([A!, group]);
    // (An item with no key is keyed by its own node.)
    const keys = () => t.keys(item, A!).filter((key) => key !== "undefined");
    const add = () => {
      const list = [t.recordOf(A!), ...t.ofType(group, A!)].find(
        (record) => t.workspace.root.typeOf(record) === group,
      )!;
      const choice = catalogItemInsertChoices(
        {
          graph: t.graph,
          readModel: t.workspace.readModel,
          newId: t.newId,
        },
        t.workspace.positionOfRecord(list.id)!,
      ).find(({ type }) => type === section)!;
      t.workspace.execute(choice.build());
    };
    add();
    add();
    unique(keys());
    const count = t.items(item, A!).length;
    t.workspace.execute(
      duplicateNodes({ ids: [t.items(section, A!)[0]!], newId: t.newId }),
    );
    expect(t.items(item, A!).length).toBeGreaterThan(count);
    unique(keys());
  });

  it("an item put into an item, then its parent duplicated", () => {
    const t = open([A!, "Tree"]);
    const all = t.items("TreeItem", A!);
    const leaf = all.at(-1)!;
    expect(t.items("TreeItem", leaf)).toHaveLength(0);
    t.workspace.execute(
      pasteNodes({
        clipboard: copyNodes(t.graph, [all[0]!]),
        parent: { kind: "node", id: leaf },
        newId: t.newId,
      }),
    );
    expect(t.items("TreeItem", leaf).length).toBeGreaterThan(0);
    t.workspace.execute(duplicateNodes({ ids: [leaf], newId: t.newId }));
    unique(t.keys("TreeItem", A!));
  });
});

it("a component of an item, placed twice in a list: keys of their own", () => {
  const t = open([A!, "ListBox"]);
  const [item] = t.items("ListBoxItem", A!);
  t.workspace.execute(catalogComponentCommands.create(item!, "Made", t.newId));
  const [made] = t.items("ListBoxItem", A!);
  const { definitionId } = t.graph.getEntry(made!) as NodeEntry;
  t.workspace.execute(
    catalogSlotCommands.insert({ kind: "node", id: A! }, definitionId, t.newId),
  );
  expect(t.keys("ListBoxItem", A!)).toHaveLength(4);
  unique(t.keys("ListBoxItem", A!));
});

it.each([
  ["Tabs", "Tab", "TabPanel"],
  ["Stepper", "Step", "StepPanel"],
])(
  "%s: every %s duplicated at once, each with its content",
  (group, item, panel) => {
    const t = open([A!, group]);
    const sources = t.items(item, A!);
    t.items(panel, A!).forEach((id, at) =>
      t.place("Text", t.newId("node") as NodeId, id, {
        children: `mark-${at}`,
      }),
    );
    t.workspace.execute(duplicateNodes({ ids: sources, newId: t.newId }));
    const keys = t.keys(item, A!);
    expect(keys).toHaveLength(sources.length * 2);
    unique(keys);
    const panels = t.keys(panel, A!, "itemId");
    expect([...panels].sort()).toEqual([...keys].sort());
    const marks = keys.map((key) =>
      t
        .keys("Text", t.items(panel, A!)[panels.indexOf(key)]!, "children")
        .find((text) => text.startsWith("mark-")),
    );
    expect([...marks].sort()).toEqual(
      sources.flatMap((_, at) => [`mark-${at}`, `mark-${at}`]),
    );
  },
);
