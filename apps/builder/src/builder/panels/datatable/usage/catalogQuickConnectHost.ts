import type { DataChange, DataOp } from "@composition/shared";
import {
  insertTableColumns,
  setFields,
  tableHeaderColumns,
  tableHeaderPosition,
} from "../../../../../../../packages/shared/src/catalog/commands";
import { type CatalogCommand } from "../../../../../../../packages/shared/src/catalog/commands/compose";
import { readTargetProp } from "../../../../../../../packages/shared/src/catalog/resolution/fieldSource";
import { catalogItemTextsCommand } from "../../../catalogRuntime/rowTemplate";
import type {
  DataFieldId,
  NodeEntry,
  NodeId,
  NodeParent,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import type {
  DataField,
  DataTable,
  DataTableCreate,
} from "../../../../types/builder/data.types";
import {
  catalogCollectionId,
  catalogTargetBinding,
} from "../../../catalogRuntime/dataBinding";
import { presetQuickConnectRoles } from "./presetQuickConnectRoles";
import { withOwnTable } from "../utils/ownTableReference";
import {
  fieldOptionsOf,
  fieldVisibilityOf,
} from "../../../../../../../packages/shared/src/collections/fieldMeaning";
import { catalogPaletteDefinitionId } from "../../../catalogRuntime/paletteInsert";
import { catalogCellDisplayBuild } from "../../../catalogRuntime/tableCellDisplay";
import { catalogBindingCommand } from "../../../catalogRuntime/dataBindingCommand";
import { catalogTargetTypeName } from "../../../catalogRuntime/interactions";
import { catalogRouteIdOf } from "../../../catalogRuntime/project";
import type { CatalogWorkspace } from "../../../catalogRuntime/workspace";
import type { QuickConnectTarget } from "../types/editorTypes";
import {
  resolveColumnMode,
  targetHasBinding,
  type QuickConnectMade,
  type TableColumnPlan,
} from "../utils/quickConnectPlan";
import type { QuickConnectHost } from "./quickConnectHost";

const COLUMN_ORIGIN =
  "lib:definition:origin-component-table-column" as NodeEntry["definitionId"];

interface DataStoreAccess {
  apply(
    change: DataChange,
    options: {
      projectId?: string;
      document?: readonly unknown[];
      rebuild?: () => { change: DataChange; document?: readonly unknown[] };
    },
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
  const chartTypeOf = (id: string) =>
    String(
      readTargetProp(
        graph(),
        { kind: "node", id: id as NodeId },
        "chartType",
      ) ?? "bar",
    );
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

  /** A Table's columns, the binding, a Chart's roles and the item's texts — in one step. */
  const connectCommands = (
    target: QuickConnectTarget,
    made: QuickConnectMade,
    replaceColumns: boolean,
  ): CatalogCommand[] => {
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
          columns: made.schema.flatMap((field) => {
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
          buildDisplay: catalogCellDisplayBuild(
            workspace.runtime.graph,
            workspace.newId,
          ),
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
    const node = { kind: "node" as const, id: target.elementId as NodeId };
    // (Before the binding: what the Chart is given stands as written — `reconcileChartRoles`.)
    if (made.chart)
      commands.push(
        setFields({
          targets: [node],
          props: Object.fromEntries(
            Object.entries(made.chart).map(([key, value]) => [
              key,
              value === undefined
                ? { kind: "remove" as const }
                : { kind: "set" as const, value },
            ]),
          ),
        }),
      );
    commands.push(
      catalogBindingCommand(
        [node],
        {
          collectionId: catalogCollectionId(made.collectionId),
          fieldMap: Object.fromEntries(
            Object.entries(made.roles).map(([role, id]) => [
              role,
              `data:field:${id}` as DataFieldId,
            ]),
          ),
          ...(made.view ? { view: made.view } : {}),
          ...(made.itemKey !== undefined ? { key: made.itemKey } : {}),
        },
        workspace.newId,
      ),
    );
    if (made.texts) commands.push(catalogItemTextsCommand(node.id, made.texts));
    return commands;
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
        ...(type === "Chart" ? { chartType: chartTypeOf(node.id) } : {}),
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
          JSON.stringify(target.binding) ||
        (target.chartType !== undefined &&
          chartTypeOf(target.elementId) !== target.chartType)
      )
        return { ok: false, reason: "binding-changed" };
      return { ok: true };
    },
    planColumns: plan,
    async execute(run) {
      const { target, projectId, replaceColumns = false } = run;
      const make = "make" in run ? run.make : newTableOf(run.input, target);
      let made!: QuickConnectMade;
      const step = (): {
        change: DataChange;
        document: readonly CatalogCommand[];
      } => {
        const recheck = host.precheck(target, projectId);
        if (!recheck.ok) throw new Error(`QUICK_CONNECT_${recheck.reason}`);
        made = make();
        return {
          change: {
            ops: [...made.ops],
            origin: "user",
            ...(made.ops.length ? { label: label(made.name) } : {}),
          },
          document: connectCommands(target, made, replaceColumns),
        };
      };
      const { change, document } = step();
      await store.apply(change, { projectId, document, rebuild: step });
      const table = store.collection(made.collectionId);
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

/** One new table with what was read or picked: its roles are its fields' names. */
function newTableOf(
  input: DataTableCreate,
  target: QuickConnectTarget,
): () => QuickConnectMade {
  const collectionId = crypto.randomUUID();
  const schema = withOwnTable(
    ((input.schema ?? []) as DataField[]).map((field) => ({
      ...field,
      id: field.id || crypto.randomUUID(),
    })),
    collectionId,
  );
  const roles = Object.fromEntries(
    Object.entries(presetQuickConnectRoles(target.elementType, schema)).map(
      ([role, id]) => [role, id.replace(/^data:field:/, "")],
    ),
  );
  return () => ({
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
    collectionId,
    name: input.name,
    schema,
    roles,
  });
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
