/**
 * A bound Cascader scene (ADR-326) — its document, a fresh root over the same document, and what each
 * record draws. Shared by `adr326ValueWriteScale.test.ts` and `cascaderRefresh.property.test.ts`.
 */
import "fake-indexeddb/auto";
import {
  insertCollectionItem,
  insertNodes,
  setFields,
} from "../../../../../../../packages/shared/src/catalog/commands";
import { setProjectVariable } from "../../../../../../../packages/shared/src/catalog/commands/data";
import { buildCodeCatalogLibrary } from "../../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../../packages/shared/src/catalog/document/graph";
import type {
  DataBindingRef,
  EntryId,
  NodeEntry,
  NodeId,
  ProjectVariableId,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { catalogProjectVariableDefs } from "../../catalogDataRead";
import { catalogBoundRows } from "../../dataBinding";
import { catalogBindingCommand } from "../../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../../paletteInsert";
import { newCatalogProjectDocument } from "../../project";
import { CatalogStorage } from "../../storage";
import { CatalogWorkspace } from "../../workspace";
import { nodeLayoutEngine } from "./nodeLayoutEngine";

export const BODY = "project:node:home-body" as NodeId;
export const PLACED = "project:node:placed" as NodeId;
export const nested = (depth: number, width: number, prefix = "R"): unknown[] =>
  Array.from({ length: width }, (_, i) => ({
    id: `${prefix}${i}`,
    name: `${prefix}${i}`,
    ...(depth > 1 ? { sub: nested(depth - 1, width, `${prefix}${i}-`) } : {}),
  }));

export interface Options {
  /** A second level's own table (`t2` — each row's `parent` = its root's key). */
  readonly level2?: unknown[];
  /** The Builder's height sample (`CatalogBuilderCore`). */
  readonly rowSample?: boolean;
  /** The run's variable values (the Preview's — `refreshState`). */
  readonly read?: (id: string) => unknown;
}
export const col = (id: string) =>
  `data:collection:${id}` as DataBindingRef["collectionId"];
export const ref = (id: string) => `data:field:${id}` as never;

export async function open(
  rows: unknown[],
  props: Record<string, unknown> = {},
  options: Options = {},
) {
  const sources = [
    {
      id: "t",
      schema: [
        { id: "f-id", key: "id" },
        { id: "f-name", key: "name" },
        { id: "f-sub", key: "sub", type: "array" },
      ],
      mockData: rows,
      useMockData: true,
    },
    ...(options.level2
      ? [
          {
            id: "t2",
            schema: [
              { id: "f-id", key: "id" },
              { id: "f-name", key: "name" },
              { id: "f-parent", key: "parent" },
            ],
            mockData: options.level2,
            useMockData: true,
          },
        ]
      : []),
  ];
  const library = await buildCodeCatalogLibrary();
  const engine = await nodeLayoutEngine();
  const open = (graph: CatalogGraph) =>
    new CatalogWorkspace(
      graph,
      new CatalogStorage(indexedDB, `adr326-value-${Math.random()}`),
      {
        engine,
        viewport: { width: 1600, height: 900 },
        autosaveSchedule: () => {},
        root: {
          ...(options.rowSample ? { rowSample: true } : {}),
          rows: (binding, kind, _owner, _path, slices) =>
            catalogBoundRows(
              binding,
              sources as never,
              kind,
              undefined,
              undefined,
              slices,
            ),
          ...(options.read
            ? {
                state: {
                  projectVariables: () => catalogProjectVariableDefs(graph),
                  read: options.read,
                },
              }
            : {}),
        },
      },
    );
  const workspace = open(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr326-value" as EntryId<"project">,
        name: "ADR-326 value",
      }),
      library,
    ),
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: PLACED,
          definitionId: catalogPaletteDefinitionId(library, "Cascader"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [PLACED],
      newId: workspace.newId,
    }),
  );
  if (options.read)
    workspace.execute(
      setProjectVariable({
        entry: {
          kind: "projectVariable",
          id: "data:variable:chosen" as ProjectVariableId,
          name: "chosen",
          valueType: "string",
          defaultValue: "",
          persist: false,
        },
      }),
    );
  workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: PLACED }],
      {
        collectionId: col("t"),
        fieldMap: (options.level2
          ? { value: ref("f-id") }
          : {
              value: ref("f-id"),
              children: ref("f-sub"),
            }) as DataBindingRef["fieldMap"],
      },
      workspace.newId,
    ),
  );
  if (options.level2) {
    // (The level below: an item of the first level's own, bound to `t2` by its 「parent level」.)
    const graph = workspace.runtime.graph;
    const fill = (graph.getEntry(PLACED) as NodeEntry).descendantOverrides.find(
      (override) =>
        override.kind === "fillSlot" &&
        override.address.templatePath.at(-1) ===
          "lib:template:component-cascader__list",
    ) as { childIds: readonly NodeId[] };
    const level1 = fill.childIds[0]!;
    const level2 = "project:node:level2" as NodeId;
    workspace.execute(
      insertCollectionItem({
        host: { kind: "node", id: level1 },
        entries: [
          {
            kind: "node",
            id: level2,
            definitionId: (graph.getEntry(level1) as NodeEntry).definitionId,
            children: [],
            props: { id: { kind: "set", value: "level2" } },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootId: level2,
        key: "level2",
        newId: workspace.newId,
      }),
    );
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: level2 }],
        {
          collectionId: col("t2"),
          fieldMap: {
            value: ref("f-id"),
            levelParent: ref("f-parent"),
          } as DataBindingRef["fieldMap"],
        },
        workspace.newId,
      ),
    );
  }
  write(workspace, props);
  /** A fresh root over the document `of` holds now. */
  const freshOf = (of: CatalogWorkspace) =>
    open(
      new CatalogGraph(
        structuredClone(of.runtime.graph.exportDocument()),
        library,
      ),
    );
  const fresh = () => freshOf(workspace);
  return { workspace, fresh, freshOf };
}

export function write(
  workspace: CatalogWorkspace,
  props: Record<string, unknown>,
) {
  if (!Object.keys(props).length) return;
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: PLACED }],
      props: Object.fromEntries(
        Object.entries(props).map(([key, value]) => [
          key,
          { kind: "set", value },
        ]),
      ),
    } as never),
  );
}

/**
 * What a record draws: its props, derived values, visual, layout, hidden and its box — its words'
 * wrap with it (a fresh root's).
 */
export const drawn = (workspace: CatalogWorkspace) => {
  const boxes = workspace.root.getGeometry(workspace.root.canvasInputs.keys());
  return new Map(
    [...workspace.root.canvasInputs].map(([id, record]) => {
      const box = boxes.get(id);
      return [
        id,
        JSON.stringify([
          record.props,
          record.derivedProps,
          record.visual,
          record.layout,
          record.hidden,
          box && [box.x, box.y, box.width, box.height].map(Math.round),
        ]),
      ];
    }),
  );
};
