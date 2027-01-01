/** ADR-355 — a real workspace with the data store bound, for the sample world's tests. */
import type { DataOp } from "@composition/shared";
import { CatalogGraph } from "../../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CollectionEntry,
  EntryId,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { catalogLimitCheckInputs } from "../../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import type { DataTable } from "../../../../types/builder/data.types";
import { dataCheck } from "../../../panels/datatable/utils/dataCheck";
import { useDataStore } from "../../../stores/data";
import {
  catalogBuilderBoundRows,
  catalogProjectVariableDefs,
} from "../../catalogDataRead";
import { bindCatalogDataStore } from "../../catalogDataStore";
import { newCatalogProjectDocument } from "../../project";
import { CatalogStorage } from "../../storage";
import { CatalogWorkspace } from "../../workspace";
import { nodeLayoutEngine } from "./nodeLayoutEngine";

export const TIME_ZONE = "Asia/Seoul";

export async function openWorkspace(
  name: string,
  options: { storage?: CatalogStorage; bind?: boolean; rows?: boolean } = {},
) {
  const workspace: CatalogWorkspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: `project:project:${name}` as EntryId<"project">,
        name,
      }),
      await buildCodeCatalogLibrary(),
    ),
    options.storage ??
      new CatalogStorage(indexedDB, `${name}-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      // (The Builder's row source — the document's collections, as `CatalogBuilderCore` wires it.)
      ...(options.rows
        ? {
            root: {
              rows: (binding, kind, ownerId, _path, slices) =>
                catalogBuilderBoundRows(
                  workspace.runtime.graph,
                  binding,
                  kind,
                  ownerId,
                  slices,
                ),
              state: {
                projectVariables: () =>
                  catalogProjectVariableDefs(workspace.runtime.graph),
              },
            },
          }
        : {}),
    },
  );
  if (options.bind !== false) {
    useDataStore.getState().reset();
    bindCatalogDataStore(workspace);
  }
  return workspace;
}

export const applyOps = (ops: readonly DataOp[], options = {}) =>
  useDataStore
    .getState()
    .applyDataChange({ ops: [...ops], origin: "user" }, options);

export const collectionsOf = (workspace: CatalogWorkspace): CollectionEntry[] =>
  Object.values(workspace.runtime.graph.exportDocument().entries).filter(
    (entry): entry is CollectionEntry =>
      entry.kind === "collection" &&
      (entry as CollectionEntry).system === undefined,
  );

/** The store's tables — the document's projection, as the Data panel's check reads them. */
export const tables = (): DataTable[] =>
  [...useDataStore.getState().collections.values()].filter(
    (table) => table.system === undefined,
  );
export const checked = () => dataCheck(tables(), TIME_ZONE);

/** A table's rows with every derived cell — references, rollups, limits and formulas as read. */
export function readRows(id: string): Record<string, unknown>[] {
  const all = tables();
  return catalogLimitCheckInputs(
    all.find((table) => table.id === id)!,
    all,
    Number.MAX_SAFE_INTEGER,
  ).rows as Record<string, unknown>[];
}

type OpField = Extract<DataOp, { op: "create_collection" }>["schema"][number];
/** A formula field in an op (`DataField` has it; the AI-facing op type does not). */
export const formulaField = (
  id: string,
  key: string,
  formula: string,
): OpField => ({ id, key, type: "number", formula }) as OpField;

/** Documents and lines: the total sums a computed amount, so its check needs the engine (F5). */
export const ORDERS: DataOp[] = [
  {
    op: "create_collection",
    id: "docs",
    name: "docs",
    keyField: "d-id",
    schema: [
      { id: "d-id", key: "id", type: "string" },
      {
        id: "d-total",
        key: "total",
        type: "number",
        rollup: {
          from: { collectionId: "lines", field: "l-doc" },
          fn: "sum",
          field: "l-amount",
        },
      },
    ],
    rows: [{ id: "d1" }],
  },
  {
    op: "create_collection",
    id: "lines",
    name: "lines",
    keyField: "l-id",
    schema: [
      { id: "l-id", key: "id", type: "string" },
      {
        id: "l-doc",
        key: "doc",
        type: "reference",
        reference: { collectionId: "docs", keyField: "d-id", constraints: {} },
      },
      { id: "l-qty", key: "qty", type: "number" },
      { id: "l-price", key: "price", type: "number" },
      formulaField("l-amount", "amount", "'l-qty' * 'l-price'"),
    ],
    rows: [{ id: "l1", doc: "d1", qty: 2, price: 30 }],
  },
];
