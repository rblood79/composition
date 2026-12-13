import type { DataChange, DataOp } from "@composition/shared";
import {
  insertTableColumns,
  tableHeaderColumns,
  tableHeaderPosition,
} from "../../../../../../../packages/shared/src/catalog/commands";
import { type CatalogCommand } from "../../../../../../../packages/shared/src/catalog/commands/compose";
import type {
  NodeEntry,
  NodeId,
  NodeParent,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import type {
  DataField,
  DataTable,
} from "../../../../types/builder/data.types";
import {
  catalogCollectionId,
  catalogTargetBinding,
} from "../../../catalogRuntime/dataBinding";
import { presetQuickConnectRoles } from "./presetQuickConnectRoles";
import {
  fieldOptionsOf,
  fieldVisibilityOf,
} from "../../../../../../../packages/shared/src/collections/fieldMeaning";
import { catalogPaletteDefinitionId } from "../../../catalogRuntime/paletteInsert";
import { catalogBindingCommand } from "../../../catalogRuntime/dataBindingCommand";
import { catalogTargetTypeName } from "../../../catalogRuntime/interactions";
import { catalogRouteIdOf } from "../../../catalogRuntime/project";
import type { CatalogWorkspace } from "../../../catalogRuntime/workspace";
import type { QuickConnectTarget } from "../types/editorTypes";
import {
  resolveColumnMode,
  targetHasBinding,
  type TableColumnPlan,
} from "../utils/quickConnectPlan";
import type { QuickConnectHost } from "./quickConnectHost";

const COLUMN_ORIGIN =
  "lib:definition:origin-component-table-column" as NodeEntry["definitionId"];

interface DataStoreAccess {
  apply(
    change: DataChange,
    options: { projectId?: string; document?: readonly unknown[] },
  ): Promise<{ applied: DataOp[]; inverse: DataOp[] }>;
  collection(id: string): DataTable | undefined;
}

/**
 * ADR-248 Phase 4e-4e: quick connect over the catalog document — the target is an owned node
 * (the record the Properties panel shows); create + connect is **one document step** (ADR-286):
 * the new collection entry, the Table columns (`insertTableColumns` on the table's header
 * position) and the typed binding. A refused part refuses the whole step (nothing is written).
 */
export function createCatalogQuickConnectHost(
  workspace: CatalogWorkspace,
  store: DataStoreAccess,
  label: (name: string) => string,
): QuickConnectHost {
  const graph = () => workspace.runtime.graph;
  const nodeOf = (id: string) => {
    const entry = graph().getEntry(id);
    return entry?.kind === "node" ? entry : undefined;
  };
  const pageOf = (id: string): string | null => {
    for (let at: string | undefined = id; at; at = graph().ownerOf(at))
      if (graph().getEntry(at)?.kind === "page") return at;
    return null;
  };
  const bindingSnapshot = (id: string) => ({
    props: catalogTargetBinding(graph(), { kind: "node", id: id as NodeId }),
  });
  const header = (target: QuickConnectTarget): NodeParent | undefined =>
    target.elementType === "Table"
      ? tableHeaderPosition(graph(), target.elementId as NodeId)
      : undefined;
  const plan = (target: QuickConnectTarget): TableColumnPlan | null => {
    const position = header(target);
    if (!position) return null;
    return {
      tableId: target.elementId,
      tableHeaderId:
        position.kind === "descendant"
          ? position.address.templatePath.at(-1)!
          : position.id,
      pageId: target.pageId,
      existing: tableHeaderColumns(graph(), position).map((column) => ({
        id: column.key,
        ...column,
      })),
      ...(position.kind === "descendant" ? { instance: true } : {}),
    };
  };

  const host: QuickConnectHost = {
    capture(identity) {
      const target = workspace.itemOfRecord(identity)?.target;
      if (target?.kind !== "node") return null;
      const node = nodeOf(target.id);
      if (!node) return null;
      const type = catalogTargetTypeName(graph(), target);
      return {
        elementId: node.id,
        pageId: pageOf(node.id),
        elementType: type,
        elementLabel: node.name || type,
        binding: bindingSnapshot(node.id),
      };
    },
    precheck(target, projectId) {
      if (!nodeOf(target.elementId)) return { ok: false, reason: "missing" };
      if (
        pageOf(target.elementId) !== target.pageId ||
        catalogRouteIdOf(workspace.projectId) !== projectId
      )
        return { ok: false, reason: "context" };
      if (
        JSON.stringify(bindingSnapshot(target.elementId)) !==
        JSON.stringify(target.binding)
      )
        return { ok: false, reason: "binding-changed" };
      return { ok: true };
    },
    planColumns: plan,
    async execute({ input, target, projectId, replaceColumns = false }) {
      const schema = ((input.schema ?? []) as DataField[]).map((field) => ({
        ...field,
        id: field.id || crypto.randomUUID(),
      }));
      const collectionId = crypto.randomUUID();
      const recheck = host.precheck(target, projectId);
      if (!recheck.ok) throw new Error(`QUICK_CONNECT_${recheck.reason}`);
      const position = header(target);
      const mode = resolveColumnMode(
        plan(target),
        replaceColumns,
        targetHasBinding(target),
      );
      const commands: CatalogCommand[] = [];
      if (position && (mode === "create" || mode === "replace"))
        commands.push(
          insertTableColumns({
            header: position,
            // (ADR-341 사용자 결정 10 · 6 — a hidden field has no column, a detail-only · audit field a
            //  hidden one, a choice with a color · grade a StatusLight.)
            columns: schema.flatMap((field) => {
              const { visibility } = fieldVisibilityOf(field);
              if (visibility === "hidden") return [];
              const choices = fieldOptionsOf(field);
              return [
                {
                  key: field.key,
                  label: field.label ?? field.key,
                  ...(visibility === "detail" ? { hidden: true } : {}),
                  ...(choices?.options.some(
                    (option) => option.tone || option.color,
                  )
                    ? { display: "statusLight" as const }
                    : {}),
                },
              ];
            }),
            replace: mode === "replace",
            buildColumn: () => {
              const id = workspace.newId("node") as NodeId;
              return {
                entries: [column(id, COLUMN_ORIGIN)],
                rootId: id,
              };
            },
            buildDisplay: (type, token) => {
              const id = workspace.newId("node") as NodeId;
              const set = <T>(value: T) => ({ kind: "set" as const, value });
              return {
                entries: [
                  {
                    ...column(
                      id,
                      catalogPaletteDefinitionId(
                        workspace.runtime.graph.library,
                        type,
                      ) as NodeEntry["definitionId"],
                    ),
                    props: { children: set(token), variant: set(token) },
                  },
                ],
                rootId: id,
              };
            },
            buildCell: () => {
              const id = workspace.newId("node") as NodeId;
              return {
                entries: [
                  column(
                    id,
                    catalogPaletteDefinitionId(
                      workspace.runtime.graph.library,
                      "Cell",
                    ) as NodeEntry["definitionId"],
                  ),
                ],
                rootId: id,
              };
            },
            newId: workspace.newId,
          }),
        );
      commands.push(
        catalogBindingCommand(
          [{ kind: "node", id: target.elementId as NodeId }],
          {
            collectionId: catalogCollectionId(collectionId),
            fieldMap: presetQuickConnectRoles(target.elementType, schema),
          },
          workspace.newId,
        ),
      );
      await store.apply(
        {
          ops: [
            {
              op: "create_collection",
              id: collectionId,
              projectId: input.project_id,
              name: input.name,
              schema,
              rows: input.mockData ?? [],
              source: (input.useMockData ?? true) ? "manual" : "api",
              ...(input.keyField ? { keyField: input.keyField } : {}),
            },
          ],
          origin: "user",
          label: label(input.name),
        },
        { projectId, document: commands },
      );
      const table = store.collection(collectionId);
      if (!table) throw new Error("QUICK_CONNECT_COLLECTION_MISSING");
      return table;
    },
    readBack(elementId, collectionId) {
      return (
        catalogTargetBinding(graph(), { kind: "node", id: elementId as NodeId })
          ?.collectionId === catalogCollectionId(collectionId)
      );
    },
  };
  return host;
}

function column(
  id: NodeId,
  definitionId: NodeEntry["definitionId"],
): NodeEntry {
  return {
    kind: "node",
    id,
    definitionId,
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
}
