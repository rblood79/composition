// @vitest-environment jsdom
/**
 * 2026-12-29: a Text put in a bound list's item emptied every row's name. The edit makes the item's
 * content owned copies, whose literal texts are the item's sample — a data row drops them, and nothing
 * said what stood under them. A copy names its origin position (`textsOf`), and a row shows that.
 */
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  createComponent,
  detachInstances,
  duplicateNodes,
  insertNodes,
  removeTargets,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  DataBindingRef,
  EntryId,
  NodeEntry,
  NodeId,
  NodeParent,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBoundRows } from "../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import { ROW_TEMPLATE_BINDABLE_PROP_KEYS } from "../../../../../../packages/shared/src/collections/rowTemplateBindableProps";
import { generateCodeView } from "../../../../../../packages/shared/src/codeView/generate";
import { codeViewDataOf } from "../codeView";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const LIST = "project:node:list" as NodeId;
const ADDED = "project:node:added" as NodeId;
const COLLECTIONS = [
  {
    id: "c1",
    name: "Aircraft",
    schema: [
      { id: "f1", key: "id" },
      { id: "f2", key: "name" },
      { id: "f3", key: "description" },
      { id: "f4", key: "icon" },
      { id: "f5", key: "unit" },
    ],
    mockData: [
      {
        id: "a",
        name: "KF-21",
        description: "Fighter",
        icon: "plane",
        unit: "1st Wing",
      },
      {
        id: "b",
        name: "FA-50",
        description: "Light attack",
        icon: "rocket",
        unit: "8th Wing",
      },
    ],
    useMockData: true,
  },
];
const BINDING: DataBindingRef = {
  collectionId: "data:collection:c1" as DataBindingRef["collectionId"],
  fieldMap: { label: "data:field:f2", value: "data:field:f1" } as never,
};

let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
});

function open(owner: string, bound = true) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:row-item" as EntryId<"project">,
        name: "Row item",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `row-item-${Math.random()}`),
    {
      engine,
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: { rows: (binding) => catalogBoundRows(binding, COLLECTIONS) },
      textMeasure: (value, font) => ({
        width: value.length * font.fontSize * 0.5,
        exactWidth: value.length * font.fontSize * 0.5,
        minWidth: value.length * font.fontSize * 0.5,
        height: font.fontSize * (font.lineHeight || 1.2),
      }),
    },
  );
  const { root } = workspace;
  const place = (id: NodeId, of: string, parent: NodeParent) =>
    workspace.execute(
      insertNodes({
        parent,
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, of),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
  place(LIST, owner, { kind: "node", id: BODY });
  const bind = (binding: DataBindingRef | undefined) =>
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: LIST }],
        binding,
        workspace.newId,
      ),
    );
  if (bound) bind(BINDING);
  /** The records of a repeated item, one per data row. */
  const rowItems = () => {
    const out: string[] = [];
    const visit = (id: string) => {
      const record = root.canvasInputs.get(id);
      if (!record) return;
      const source = workspace.runtime.graph.getEntry(
        record.sourceId as NodeId,
      );
      if (source?.kind === "node" && source.repeat) out.push(id);
      else record.children.forEach(visit);
    };
    visit(root.recordsOfSource(LIST)[0]!);
    return out;
  };
  /** What an item's parts show (type and content), the added node left out. */
  const parts = (item: string) => {
    const out: string[] = [];
    const visit = (id: string) => {
      const record = root.canvasInputs.get(id);
      if (!record || id.includes(ADDED)) return;
      const shown = ROW_TEMPLATE_BINDABLE_PROP_KEYS.flatMap((key) =>
        record.props[key] === undefined
          ? []
          : [`${key}=${String(record.props[key])}`],
      );
      out.push(
        [
          root.typeOf(record),
          record.props.slot,
          record.hidden ? "hidden" : "",
          ...shown,
        ]
          .filter(Boolean)
          .join(" "),
      );
      record.children.forEach(visit);
    };
    visit(item);
    return out;
  };
  const rows = () => rowItems().map(parts);
  const target = (id: string) => workspace.itemOfRecord(id)!.target;
  const add = () => place(ADDED, "Text", target(rowItems()[0]!) as NodeParent);
  const run = (command: Parameters<typeof workspace.execute>[0]) =>
    workspace.execute(command);
  const code = () =>
    generateCodeView({
      reader: workspace.runtime.graph as never,
      pageId: "project:page:home" as EntryId<"page">,
      ...codeViewDataOf(COLLECTIONS as never, []),
    }).code;
  return {
    workspace,
    root,
    place,
    rowItems,
    parts,
    rows,
    target,
    bind,
    add,
    run,
    code,
  };
}

/** The props of a record and all it holds. */
function all(
  workspace: CatalogWorkspace,
  id: string,
  keep: (id: string) => boolean = () => true,
) {
  const out: Readonly<Record<string, unknown>>[] = [];
  const visit = (at: string) => {
    if (!keep(at)) return;
    const record = workspace.root.canvasInputs.get(at)!;
    out.push(record.props);
    record.children.forEach(visit);
  };
  visit(id);
  return out;
}

const ITEM_TYPES = [
  "ListBox",
  "GridList",
  "Menu",
  "Select",
  "ComboBox",
  "TagGroup",
  "Tabs",
  "Breadcrumbs",
  "SelectBoxGroup",
  "Timeline",
  "Carousel",
  "ToggleButtonGroup",
  "SegmentedControl",
];

describe("a node put in a bound list's item leaves the rows as they were", () => {
  it.each(ITEM_TYPES)("%s — bound, then added", (owner) => {
    const { rows, add, root } = open(owner);
    const before = rows();
    expect(before.length).toBeGreaterThanOrEqual(2);
    expect(before[0]!.join()).toContain("KF-21");
    expect(before[1]!.join()).toContain("FA-50");
    add();
    expect([...root.canvasInputs.keys()].some((id) => id.includes(ADDED))).toBe(
      true,
    );
    expect(rows()).toEqual(before);
  });

  it.each(["ListBox", "GridList", "SelectBoxGroup", "Breadcrumbs"])(
    "%s — added, then bound",
    (owner) => {
      const bound = open(owner).rows();
      const { workspace, root, place, target, bind, rows } = open(owner, false);
      const item = [...root.canvasInputs.values()].find((record) =>
        /Item$|^SelectBox$|^Breadcrumb$/.test(root.typeOf(record) ?? ""),
      )!;
      place(ADDED, "Text", target(item.id) as NodeParent);
      bind(BINDING);
      expect(rows()).toEqual(bound);
      expect(workspace.runtime.graph.getEntry(ADDED)).toBeTruthy();
    },
  );

  it("ListBox: name, icon, description from the row; the check glyph from the origin", () => {
    const { rows, add } = open("ListBox");
    add();
    expect(rows()[1]).toEqual(
      expect.arrayContaining([
        "Icon icon iconName=rocket",
        "Text label children=FA-50",
        "Text description children=Light attack",
        "Icon selection hidden iconName=check",
      ]),
    );
  });

  it("taking the added node out, or the data off, brings back what stood there", () => {
    const { rows, add, run, bind, root } = open("ListBox");
    const before = rows();
    add();
    run(removeTargets({ targets: [{ kind: "node", id: ADDED }] }));
    expect(rows()).toEqual(before);
    bind(undefined);
    const texts = [...root.canvasInputs.values()].flatMap((record) =>
      record.props.slot === "label" ? [record.props.children] : [],
    );
    expect(texts).toEqual(["Inbox"]);
  });

  it("the item's own values reach the copies: an icon it sets, a label set to a field", () => {
    const { rows, add, rowItems, target, run } = open("SelectBoxGroup");
    run(
      setFields({
        targets: [target(rowItems()[0]!)],
        props: {
          icon: { kind: "set", value: "star" },
          label: { kind: "set", value: "{unit}" },
        },
      }),
    );
    const before = rows();
    expect(before[0]).toContain("Text label children=1st Wing");
    expect(before[0]).toContain("Icon illustration iconName=star");
    add();
    expect(rows()).toEqual(before);
    // (Incremental: the item's icon still reaches every row after the copy.)
    run(
      setFields({
        targets: [target(rowItems()[0]!)],
        props: { icon: { kind: "set", value: "moon" } },
      }),
    );
    for (const row of rows())
      expect(row).toContain("Icon illustration iconName=moon");
  });

  it("a copy of the row's item is one static item: no row field left in it", () => {
    const { run, add, rowItems, target, workspace, root } = open("ListBox");
    add();
    const item = target(rowItems()[0]!) as { kind: "node"; id: NodeId };
    const { plan } = run(
      duplicateNodes({ ids: [item.id], newId: workspace.newId }),
    );
    const copy = root.recordsOfSource(plan.selectAfter![0]!)[0]!;
    const shown = JSON.stringify(
      [...root.canvasInputs.values()]
        .filter((record) => record.parentId === copy)
        .map((record) => record.props),
    );
    expect(shown).not.toMatch(/\{\w+\}/);
    expect(shown).toContain("Inbox");
  });

  it("a copy of an item that never had a sample reads as a new item, not blank", () => {
    const { run, add, bind, rowItems, target, workspace, root } = open(
      "ListBox",
      false,
    );
    const items = [...root.canvasInputs.values()].filter(
      (record) => root.typeOf(record) === "ListBoxItem",
    );
    run(removeTargets({ targets: items.map(({ id }) => target(id)) }));
    bind(BINDING);
    add();
    const item = target(rowItems()[0]!) as { kind: "node"; id: NodeId };
    const { plan } = run(
      duplicateNodes({ ids: [item.id], newId: workspace.newId }),
    );
    const copy = root.recordsOfSource(plan.selectAfter![0]!)[0]!;
    const shown = [...root.canvasInputs.values()].filter(
      (record) => record.parentId === copy && !record.hidden,
    );
    expect(
      shown.flatMap((record) =>
        record.props.slot === "label" ? [record.props.children] : [],
      ),
    ).toEqual(["Item 2"]);
    expect(shown.map((record) => record.props.slot)).not.toContain("icon");
  });

  it("the Code view keeps the row's fields", () => {
    const { add, code } = open("ListBox");
    add();
    expect(code()).toContain(
      "<Text slot=\"label\">{`${item?.name ?? ''}`}</Text>",
    );
    expect(code()).toContain('iconName="check"');
  });

  it("a component detached inside the item does not read the row", () => {
    const { run, place, target, rowItems, rows, workspace } = open("GridList");
    const before = rows();
    const inItem = target(rowItems()[0]!) as NodeParent;
    for (const type of ["Button", "TextField", "SearchField"]) {
      const id = `project:node:added-${type}` as NodeId;
      place(id, type, inItem);
      const shown = () =>
        workspace.root
          .recordsOfSource(id)
          .map((record) => JSON.stringify(all(workspace, record)));
      const placeholder = /"placeholder":"[^"]*"/.exec(shown()[0]!)?.[0];
      run(detachInstances({ ids: [id], newId: workspace.newId }));
      for (const text of shown())
        expect(text).not.toMatch(/KF-21|FA-50|Fighter|Light attack/);
      if (placeholder) expect(shown()[0]).toContain(placeholder);
    }
    expect(rows()).toEqual(before);
  });

  it("a list inside the item that is not bound keeps its own texts", () => {
    const { place, target, rowItems, workspace } = open("GridList");
    const inner = "project:node:added-list" as NodeId;
    place(inner, "ListBox", target(rowItems()[0]!) as NodeParent);
    const extra = "project:node:added-text" as NodeId;
    const texts = () =>
      workspace.root
        .recordsOfSource(inner)
        .map((record) =>
          all(workspace, record, (id) => !id.includes(extra)).flatMap(
            (props) =>
              props.slot === "label" || props.slot === "description"
                ? [props.children]
                : [],
          ),
        );
    const before = texts();
    expect(before[0]).toEqual(
      expect.arrayContaining(["Inbox", "Unread messages"]),
    );
    const { canvasInputs } = workspace.root;
    const item = canvasInputs
      .get(workspace.root.recordsOfSource(inner)[0]!)!
      .children.find(
        (id) => workspace.root.typeOf(canvasInputs.get(id)!) === "ListBoxItem",
      )!;
    place(extra, "Text", target(item) as NodeParent);
    expect(texts()).toEqual(before);
  });

  it.each(["ListBox", "GridList", "Timeline"])(
    "%s made a component after the edit still shows its rows",
    (owner) => {
      const { add, run, workspace } = open(owner);
      add();
      run(createComponent({ id: LIST, name: "Mine", newId: workspace.newId }));
      const shown = JSON.stringify(
        [...workspace.root.canvasInputs.values()].map(
          (record) => record.props.children,
        ),
      );
      expect(shown).toContain("KF-21");
      expect(shown).toContain("FA-50");
      expect(shown).not.toMatch(/Inbox|Documents|Order placed/);
    },
  );
});
