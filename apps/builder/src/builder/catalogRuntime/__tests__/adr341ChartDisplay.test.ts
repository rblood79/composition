import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import {
  addCollection,
  insertNodes,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { catalogBuilderBoundRows } from "../catalogDataRead";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import {
  formatChartNumber,
  resolveChartModel,
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
} from "../../../../../../packages/rendering/src/chart/index";
it("Chart consumes field labels and number format", async () => {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:probe",
      name: "probe",
    }),
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, "chart-probe-" + Math.random()),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: {
        rows: (b, k, id, _p, s) => catalogBuilderBoundRows(graph, b, k, id, s),
      },
    },
  );
  workspace.execute(
    addCollection({
      entry: {
        kind: "collection",
        id: "data:collection:c",
        name: "parts",
        schema: [
          {
            id: "f-x",
            key: "x",
            type: "string",
            options: [
              { value: "B", label: "Working", tone: "positive" },
              { value: "A", label: "Open", tone: "negative" },
            ],
          },
          {
            id: "f-y",
            key: "y",
            type: "string",
            options: [
              { value: "Z", label: "Last" },
              { value: "K", label: "First" },
            ],
          },
          {
            id: "f-m",
            key: "m",
            type: "number",
            numberFormat: { style: "percent", maximumFractionDigits: 1 },
          },
        ],
        mockData: [
          { x: "A", y: "K", m: 0.1234 },
          { x: "B", y: "Z", m: 0.2345 },
        ],
        useMockData: true,
      },
    }),
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" },
      entries: [
        {
          kind: "node",
          id: "project:node:chart",
          definitionId: catalogPaletteDefinitionId(library, "Chart"),
          children: [],
          props: Object.fromEntries(
            Object.entries({
              chartType: "bar",
              dimension: "x",
              color: "y",
              metric: "m",
              valueFormat: "auto",
            }).map(([k, v]) => [k, { kind: "set" as const, value: v }]),
          ),
          visual: {},
          sizing: {},
          descendantOverrides: [],
          binding: { collectionId: "data:collection:c", fieldMap: {} },
        },
      ],
      rootIds: ["project:node:chart"],
      newId: workspace.newId,
    }),
  );
  const id = workspace.root.recordsOfSource("project:node:chart")[0]!;
  const props = workspace.root.canvasInputs.get(id)!.props as unknown as {
    data: { x: string; m: number }[];
    dataFieldRules?: string[];
  };
  const model = resolveChartModel(
    props.data,
    { ...CHART_DEFAULT_PROPS, ...props },
    { size: { width: 500, height: 300 }, metrics: CHART_DEFAULT_METRICS },
  );
  expect(props.data.map((row) => row.x)).toEqual(["A", "B"]);
  expect.soft(model.visible.categories).toEqual(["Working", "Open"]);
  expect(model.visible.series.map(({ key, label }) => [key, label])).toEqual([
    ["Z", "Last"],
    ["K", "First"],
  ]);
  expect(model.layout.formatValue(0.1234)).toBe("12.3%");
  expect.soft(model.visible.rowsAt).toEqual([[1], [0]]);
  expect.soft(model.visible.series[0]?.values.get(0)).toBe(0.2345);
  expect(
    formatChartNumber(0.1234, model.presentation.numberFormat, "raw"),
  ).toBe("12.3%");
  const override = resolveChartModel(
    props.data,
    { ...CHART_DEFAULT_PROPS, ...props, valueFormat: "decimal" },
    { size: { width: 500, height: 300 }, metrics: CHART_DEFAULT_METRICS },
  );
  expect(
    formatChartNumber(0.1234, override.presentation.numberFormat, "raw"),
  ).toBe("0.12");
});
