import {
  insertNodes,
  type NewId,
} from "../../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogLibrary,
  DataBindingRef,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { catalogBoundRows } from "../../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import { ROW_TEMPLATE_BINDABLE_PROP_KEYS } from "../../../../../../../packages/shared/src/collections/rowTemplateBindableProps";
import { getPaletteItems } from "../../../panels/components/paletteItems";
import { catalogBindingCommand } from "../../dataBindingCommand";
import { catalogPaletteInsertPlan } from "../../paletteInsert";
import { newCatalogProjectDocument } from "../../project";
import { CatalogStorage } from "../../storage";
import { CatalogWorkspace } from "../../workspace";
import type { nodeLayoutEngine } from "./nodeLayoutEngine";

export const LIST_BODY = "project:node:home-body" as NodeId;
const COLLECTIONS = [
  {
    id: "c1",
    name: "Aircraft",
    schema: [
      { id: "f1", key: "id" },
      { id: "f2", key: "name" },
      { id: "f3", key: "description" },
      { id: "f4", key: "icon" },
    ],
    mockData: [
      { id: "a", name: "KF-21", description: "Fighter", icon: "plane" },
      { id: "b", name: "FA-50", description: "Light attack", icon: "rocket" },
      { id: "c", name: "KUH-1", description: "Utility", icon: "wind" },
    ],
    useMockData: true,
  },
];
export const LIST_BINDING: DataBindingRef = {
  collectionId: "data:collection:c1" as DataBindingRef["collectionId"],
  fieldMap: { label: "data:field:f2", value: "data:field:f1" } as never,
};

/** A project with one collection placed from the palette (bound to three rows, or not). */
export function listWorkspace(
  library: CatalogLibrary,
  engine: Awaited<ReturnType<typeof nodeLayoutEngine>>,
  owner: string,
  item: string,
  bound: boolean,
) {
  const make = (graph: CatalogGraph) =>
    new CatalogWorkspace(
      graph,
      new CatalogStorage(indexedDB, `list-${Math.random()}`),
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
  const workspace = make(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:list" as EntryId<"project">,
        name: "List",
      }),
      library,
    ),
  );
  /** Place a palette component where the selection says (nothing selected: on the page). */
  const place = (type: string): NodeId => {
    const plan = catalogPaletteInsertPlan(
      {
        graph: workspace.runtime.graph,
        records: workspace.root.domInputs,
        selection: () => workspace.session.getSnapshot().selection,
        itemOfRecord: (id: string) => workspace.itemOfRecord(id),
        pageContent: () => ({ kind: "node", id: LIST_BODY }),
        newId: workspace.newId as NewId,
      },
      type,
      getPaletteItems().find((entry) => entry.type === type)?.initialProps,
    );
    if (!plan.command) throw new Error(`${type} refused`);
    workspace.execute(plan.command);
    return plan.id;
  };
  workspace.selectRecords([]);
  const list = place(owner);
  if (bound)
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: list }],
        LIST_BINDING,
        workspace.newId,
      ),
    );
  const record = (id: string, of = workspace) => of.root.canvasInputs.get(id);
  const typeOf = (id: string, of = workspace) =>
    of.root.typeOf(record(id, of)!);
  const items = (of = workspace): string[] => {
    const out: string[] = [];
    const visit = (id: string) => {
      const at = record(id, of);
      if (!at) return;
      if (typeOf(id, of) === item) out.push(id);
      else at.children.forEach(visit);
    };
    visit([...of.recordsOfNode(LIST_BODY)][0]!);
    return out;
  };
  /** What each part of a record's subtree shows: `Text KF-21`. */
  const shown = (id: string, of = workspace): string[] => {
    const at = record(id, of);
    if (!at || at.hidden) return [];
    const type = typeOf(id, of);
    return [
      ...ROW_TEMPLATE_BINDABLE_PROP_KEYS.flatMap((key) => {
        const value = at.props[key];
        return type !== item && typeof value === "string" && value !== ""
          ? [`${type} ${value}`]
          : [];
      }),
      ...at.children.flatMap((child) => shown(child, of)),
    ];
  };
  const rows = (of = workspace) => items(of).map((id) => shown(id, of));
  return {
    workspace,
    list,
    place,
    record,
    typeOf,
    items,
    shown,
    rows,
    /** The node an item record draws. */
    nodeOf: (id: string): NodeId => {
      const target = workspace.itemOfRecord(id)?.target;
      if (target?.kind !== "node") throw new Error("not a node");
      return target.id;
    },
    /** The same document opened again. */
    reopened: () =>
      make(
        new CatalogGraph(
          structuredClone(workspace.runtime.graph.exportDocument()),
          library,
        ),
      ),
    insert: (parent: NodeId, entry: Partial<NodeEntry> & { id: NodeId }) =>
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: parent },
          entries: [
            {
              kind: "node",
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
              ...entry,
            } as NodeEntry,
          ],
          rootIds: [entry.id],
          newId: workspace.newId,
        }),
      ),
  };
}
