// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import {
  copyNodes,
  createComponent,
  duplicateNodes,
  insertNodes,
  pasteNodes,
  removeTargets,
  setFields,
  setRowTemplate,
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
import type { CatalogBoundRow } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { catalogCanvasMenuItems, type CatalogMenuHost } from "../canvasMenu";
import { catalogBindingCommand } from "../dataBindingCommand";
import { renderCatalogDom } from "../domBinding";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-29: a copy of a bound list's row template is a static item (`duplicateRowTemplate`) — no
 * row fills its `{field}`s, and it showed 「{name}」. They go: a Table's cells are empty, a text keeps
 * its other words, an item without a text of its own reads like the "+"'s.
 */
const BODY = "project:node:home-body" as NodeId;
const LIST = "project:node:list" as NodeId;
const PAGES = "data:collection:pages";
const ROWS: CatalogBoundRow[] = ["r1", "r2"].map((key) => ({
  key,
  values: {
    id: key,
    label: `Row ${key}`,
    name: `N-${key}`,
    type: `T-${key}`,
    status: `S-${key}`,
    route: `/${key}`,
    value: key,
  },
}));
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
const set = (value: string) => ({ kind: "set" as const, value });

async function open(
  owner: string,
  collectionId = "data:collection:c1",
  rows = ROWS,
) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:row-fields" as EntryId<"project">,
        name: "Row fields",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `row-fields-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: { rows: () => rows },
    },
  );
  const graph = workspace.runtime.graph;
  const { newId } = workspace;
  const node = (id: NodeId) => graph.getEntry(id) as NodeEntry;
  const entry = (
    type: string,
    over: Partial<NodeEntry> = {},
    id = newId("node") as NodeId,
  ) =>
    ({
      kind: "node",
      id,
      definitionId: catalogPaletteDefinitionId(library, type),
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...over,
    }) as NodeEntry;
  const place = (parent: NodeId, placed: NodeEntry) =>
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: parent },
        entries: [placed],
        rootIds: [placed.id],
        newId,
      }),
    );
  const bind = (id = LIST, mode?: "template" | "keep") =>
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id }],
        { collectionId, fieldMap: {} } as DataBindingRef,
        newId,
        mode,
      ),
    );
  place(BODY, entry(owner, {}, LIST));
  /** Every node under `id`, slot fills included. */
  const under = (id: NodeId): NodeEntry[] => [
    node(id),
    ...[
      ...node(id).children,
      ...node(id).descendantOverrides.flatMap((item) =>
        item.kind === "fillSlot" ? item.childIds : [],
      ),
    ].flatMap(under),
  ];
  const template = () => under(LIST).find((item) => item.repeat)!.id;
  const duplicate = (id = template()) =>
    workspace.execute(duplicateNodes({ ids: [id], newId })).plan
      .selectAfter![0] as NodeId;
  const { root } = workspace;
  /** The texts the Canvas draws in an item (each of its rows). */
  const drawn = (id: NodeId): string[][] =>
    root.recordsOfSource(id).map((first) => {
      const walk = (recordId: string): string[] => {
        const record = root.canvasInputs.get(recordId)!;
        const text = record.props.children;
        return record.children.length
          ? record.children.flatMap(walk)
          : typeof text === "string" && text
            ? [text]
            : [];
      };
      return walk(first);
    });
  const html = () => {
    const host = document.body.appendChild(document.createElement("div"));
    const react = createRoot(host);
    try {
      act(() =>
        react.render(
          renderCatalogDom(
            root,
            root.recordsOfSource(LIST)[0]!,
          ) as ReactElement,
        ),
      );
      return host.innerHTML;
    } finally {
      act(() => react.unmount());
      host.remove();
    }
  };
  const write = (id: NodeId, props: Record<string, string>) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: Object.fromEntries(
          Object.entries(props).map(([key, value]) => [key, set(value)]),
        ),
      }),
    );
  /** ⌘C · ⌘V on a drawn item: the Canvas menu's own items (the shortcuts run them). */
  const press = (id: NodeId, itemId: "copy" | "paste") => {
    const record = root.recordsOfSource(id)[0]!;
    workspace.selectRecords([record]);
    const host: CatalogMenuHost = {
      graph,
      records: root.domInputs,
      selection: () => workspace.session.getSnapshot().selection,
      execute: (command) => workspace.execute(command),
      newId,
      clipboard: {
        get: () => workspace.clipboard,
        set: (value) => {
          workspace.clipboard = value;
        },
      },
    };
    const item = catalogCanvasMenuItems(host, "canvas-element", record).find(
      (entry) => entry.id === itemId,
    );
    if (item?.kind !== "action") throw new Error(`no ${itemId}`);
    void item.run();
  };
  /** The list's own items, in the document's order. */
  const siblings = (id: NodeId) => {
    const draft = new CommandDraft(graph);
    return childList(draft, locate(draft, id).parent)!;
  };
  return {
    press,
    siblings,
    workspace,
    graph,
    newId,
    node,
    entry,
    place,
    bind,
    under,
    template,
    duplicate,
    drawn,
    html,
    write,
  };
}
type Opened = Awaited<ReturnType<typeof open>>;

/** A Table row's data cells (not S2's selection cell). */
const cells = ({ node }: Opened, row: NodeId) =>
  node(row).children.filter((id) => !node(id).children.length);
const cellText = (opened: Opened, row: NodeId) =>
  cells(opened, row).map((id) => {
    const text = opened.node(id).props.children;
    return text?.kind === "set" ? text.value : undefined;
  });
const FIELDS = ["{name}", "{type}", "{status}"];

describe("a bound Table's copied row", () => {
  it("duplicated: its cells are empty, on the Canvas and in the Preview; the rows stay", async () => {
    const opened = await open("Table");
    opened.bind();
    const template = opened.template();
    const copy = opened.duplicate();
    expect(opened.drawn(copy)).toEqual([[]]);
    expect(opened.node(copy).children).toHaveLength(
      opened.node(template).children.length,
    );
    expect(cellText(opened, template)).toEqual(FIELDS);
    expect(opened.drawn(template)).toEqual([
      ["N-r1", "T-r1", "S-r1"],
      ["N-r2", "T-r2", "S-r2"],
    ]);
    const html = opened.html();
    expect(html).toContain("N-r2");
    expect(html).not.toMatch(/\{[a-z]/i);
    opened.workspace.undo();
    expect(opened.graph.getEntry(copy)).toBeUndefined();
  });

  it("pasted beside itself: empty; cut and pasted back: the template, its fields kept", async () => {
    const opened = await open("Table");
    const { workspace, graph, newId } = opened;
    opened.bind();
    const template = opened.template();
    const { parent } = locate(new CommandDraft(graph), template);
    const clipboard = copyNodes(graph, [template]);
    const paste = () =>
      workspace.execute(pasteNodes({ parent, clipboard, newId })).plan
        .selectAfter![0] as NodeId;
    expect(opened.drawn(paste())).toEqual([[]]);
    workspace.undo();
    workspace.execute(
      removeTargets({ targets: [{ kind: "node", id: template }] }),
    );
    expect(cellText(opened, paste())).toEqual(FIELDS);
  });

  it("⌘C · ⌘V on a row: an empty row right after it, not a detail row inside it", async () => {
    const opened = await open("Table");
    const { press, siblings } = opened;
    opened.bind();
    const template = opened.template();
    const last = opened.duplicate();
    press(template, "copy");
    press(template, "paste");
    const [, pasted] = siblings(template);
    expect(siblings(template)).toEqual([template, pasted, last]);
    expect(opened.drawn(pasted!)).toEqual([[]]);
    // (After a fixed row: its place in the document, not among the rows drawn.)
    press(pasted!, "paste");
    expect(siblings(template)).toEqual([
      template,
      pasted,
      expect.any(String),
      last,
    ]);
    expect(opened.node(template).children).toHaveLength(4);
    expect(opened.html()).not.toMatch(/\{[a-z]/i);
  });

  it("a text keeps its other words, a state text and a Badge's own look; a list over its own data keeps its fields", async () => {
    const opened = await open("Table");
    const { node, entry, place, write } = opened;
    opened.bind();
    const [first, second, third] = cells(opened, opened.template());
    write(first!, { children: "Name: {name}" });
    write(second!, { children: "{{ count }}" });
    const badge = entry("Badge", {
      props: { children: set("{status}"), variant: set("{status}") },
    });
    place(third!, badge);
    const list = entry("ListBox");
    place(third!, list);
    opened.bind(list.id);
    const inner = opened.under(list.id).find((item) => item.repeat)!;
    write(inner.id, { href: "{route}" });
    const copy = opened.duplicate();
    const copied = opened.under(copy);
    expect(cellText(opened, copy)).toEqual(["Name: ", "{{ count }}"]);
    const copiedBadge = copied.find(
      (item) => item.definitionId === badge.definitionId,
    )!;
    expect(copiedBadge.props).toEqual({});
    expect(copied.find((item) => item.repeat)!.props.href).toEqual(
      set("{route}"),
    );
    expect(node(badge.id).props.variant).toEqual(set("{status}"));
  });

  it("a row made a component: the copy is empty in its own place, the component keeps its fields", async () => {
    const opened = await open("Table");
    const { workspace, newId } = opened;
    opened.bind();
    const instance = workspace.execute(
      createComponent({ id: opened.template(), name: "Person row", newId }),
    ).plan.selectAfter![0] as NodeId;
    workspace.execute(setRowTemplate({ itemId: instance }));
    const template = opened.template();
    expect(opened.node(template).definitionId).toMatch(/^project:definition:/);
    const rows = [
      ["N-r1", "T-r1", "S-r1"],
      ["N-r2", "T-r2", "S-r2"],
    ];
    expect(opened.drawn(template)).toEqual(rows);
    const copy = opened.duplicate();
    expect(opened.drawn(copy)).toEqual([[]]);
    expect(opened.drawn(template)).toEqual(rows);
  });

  it("「Use as row template」 on the copy: it reads the columns' fields, the row it took over from is empty", async () => {
    const opened = await open("Table");
    opened.bind();
    const template = opened.template();
    const copy = opened.duplicate();
    opened.workspace.execute(setRowTemplate({ itemId: copy }));
    expect(opened.template()).toBe(copy);
    expect(opened.drawn(copy)).toEqual([
      ["N-r1", "T-r1", "S-r1"],
      ["N-r2", "T-r2", "S-r2"],
    ]);
    expect(opened.drawn(template)).toEqual([[]]);
    opened.workspace.undo();
    expect(opened.template()).toBe(template);
    expect(cellText(opened, template)).toEqual(FIELDS);
  });
});

/** Rows with no key column: `row-1`, `row-2` — the key the Table origin's own Row has. */
const KEYLESS = ROWS.map((row, index) => ({ ...row, key: `row-${index + 1}` }));
describe("a fixed row beside rows without a key column", () => {
  it("the starter row, its template mark handed to a copy: the Preview draws both", async () => {
    const opened = await open("Table", undefined, KEYLESS);
    opened.bind();
    const template = opened.template();
    expect(opened.node(template).props.id).toEqual(set("row-1"));
    opened.workspace.execute(setRowTemplate({ itemId: opened.duplicate() }));
    expect(opened.node(template).props.id).toBeUndefined();
    expect(opened.html()).toContain("N-r2");
  });

  it("the starter row kept as a fixed item when the data is connected", async () => {
    const opened = await open("Table", undefined, KEYLESS);
    opened.bind(LIST, "keep");
    expect(opened.siblings(opened.template())).toHaveLength(2);
    expect(opened.html()).toContain("N-r2");
  });
});

describe("a bound list's copied item", () => {
  it.each([
    ["ListBox", "Item"],
    ["GridList", "Item"],
    ["Tree", "Item"],
    ["TagGroup", "Tag"],
  ])(
    "a %s connected while empty: each copy reads like a new item",
    async (owner, word) => {
      const opened = await open(owner);
      const { workspace, graph } = opened;
      const items = opened
        .under(LIST)
        .slice(1)
        .filter(
          (item) =>
            graph.ownerOf(item.id) === LIST && /-item/.test(item.definitionId),
        );
      workspace.execute(
        removeTargets({
          targets: items.map(({ id }) => ({ kind: "node" as const, id })),
        }),
      );
      opened.bind();
      const template = opened.template();
      const copies = [opened.duplicate(template), opened.duplicate(template)];
      expect(copies.map(opened.drawn)).toEqual([
        [[`${word} 2`]],
        [[`${word} 3`]],
      ]);
      const html = opened.html();
      expect(html).toContain("Row r2");
      expect(html).not.toMatch(/\{(label|description|icon|avatar)\}/);
    },
  );

  it("a Breadcrumbs over the pages: the copy has no link; as the row template it takes the page link over", async () => {
    const opened = await open("Breadcrumbs", PAGES);
    opened.bind();
    const template = opened.template();
    expect(opened.node(template).props.href).toEqual(set("{route}"));
    const copy = opened.duplicate();
    expect(opened.node(copy).props.href).toBeUndefined();
    opened.workspace.execute(setRowTemplate({ itemId: copy }));
    expect(opened.node(copy).props.href).toEqual(set("{route}"));
    expect(opened.node(template).props.href).toBeUndefined();
  });
});
