/** ADR-355 — a document with components in it and the quick connect host, for the connection tests. */
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { buildSampleChange } from "../../../panels/datatable/presets/world/build";
import { SAMPLE_CHART_TABLES } from "../../../panels/datatable/presets/world/chartTables";
import {
  connectSample,
  findChartTable,
} from "../../../panels/datatable/presets/world/connect";
import type {
  SampleIndustryId,
  SampleUse,
} from "../../../panels/datatable/presets/world/types";
import {
  sampleUseModels,
  sampleUseTable,
} from "../../../panels/datatable/presets/world/uses";
import { createCatalogQuickConnectHost } from "../../../panels/datatable/usage/catalogQuickConnectHost";
import { useDataStore } from "../../../stores/data";
import { catalogBindingTarget } from "../../dataBinding";
import { catalogPaletteInsertCommand } from "../../paletteInsert";
import { buildWorld, joinWorld, worldInput, worlds } from "./sampleWorldBuild";
import { openWorkspace, tables } from "./sampleWorldHarness";

export type ConnectSite = Awaited<ReturnType<typeof openConnect>>;

/** What a use needs made — of the document's world, or the one table a chart reads — and what is there. */
export function sampleFor(use: SampleUse, industry: SampleIndustryId) {
  const { name } = sampleUseTable(use);
  const base = SAMPLE_CHART_TABLES[name];
  const found = base ? findChartTable(use, tables()) : worlds()[0];
  const existing = found && { found, tables: tables() };
  if (base)
    return {
      existing,
      made: buildSampleChange(worldInput({ industry }), [], {
        newId: () => crypto.randomUUID(),
        takenNames: new Set(tables().map((table) => table.name)),
        base,
        ...(existing ? { existing } : {}),
      }),
    };
  const missing = sampleUseModels(use).filter(
    (model) =>
      !found || !Object.keys(model.tables).some((table) => found.tables[table]),
  );
  return {
    existing,
    made: found ? joinWorld(missing) : buildWorld({ industry }, missing),
  };
}

export async function openConnect(name: string) {
  const workspace = await openWorkspace(name, { rows: true });
  const graph = workspace.runtime.graph;
  const host = createCatalogQuickConnectHost(
    workspace,
    {
      apply: (change, options) =>
        useDataStore.getState().applyDataChange(change, options),
      collection: (id) => useDataStore.getState().collections.get(id),
    },
    (label) => label,
  );
  const add = (type: string, chartType?: string): NodeId => {
    const id = workspace.execute(
      catalogPaletteInsertCommand(
        {
          graph,
          get records() {
            return workspace.root.domInputs;
          },
          selection: () => [],
          itemOfRecord: (record) => workspace.itemOfRecord(record),
          pageContent: () => ({
            kind: "node",
            id: "project:node:home-body" as NodeId,
          }),
          newId: workspace.newId,
        },
        type,
      )!,
    ).plan.selectAfter![0] as NodeId;
    if (chartType)
      workspace.execute(() => ({
        label: "kind",
        ops: [
          {
            kind: "patchNodeProp",
            id,
            key: "chartType",
            write: { kind: "set", value: chartType },
          } as never,
        ],
      }));
    return id;
  };
  const target = (id: NodeId) =>
    host.capture(workspace.root.recordsOfSource(id)[0]!)!;
  const connect = (
    id: NodeId,
    use: SampleUse,
    industry: SampleIndustryId,
    at = target(id),
    replaceColumns = false,
  ) =>
    host.execute({
      target: at,
      projectId: name,
      replaceColumns,
      make: () => {
        const { made, existing } = sampleFor(use, industry);
        return connectSample(use, at.chartType, made, existing);
      },
    });
  const node = (id: NodeId) => graph.getEntry(id) as NodeEntry;
  const owner = (id: NodeId) =>
    node(
      (catalogBindingTarget(graph, { kind: "node", id }) as { id: NodeId }).id,
    );
  return { workspace, graph, host, add, target, connect, node, owner };
}

/** Every text and row the Canvas draws of a node. */
export const shown = ({ workspace }: ConnectSite, id: string) =>
  [...workspace.root.canvasInputs.values()]
    .filter((record) => String(record.id).includes(id))
    .flatMap((record) => {
      const { children, label, description } = record.props as Record<
        string,
        unknown
      >;
      return [children, label, description].filter(
        (value): value is string => typeof value === "string" && value !== "",
      );
    });
