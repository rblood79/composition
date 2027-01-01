// ADR-355 — a component and the sample table declared for it, for the live scripts: runs in the
// Builder's page (`page.evaluate(connectSampleInPage, …)`), through the same modules as the
// creation screen: palette → declared use → tables → one step that makes and connects them.
export async function connectSampleInPage({
  type,
  chartType,
  table: wanted,
  industry = "manufacturing",
  size = "small",
}) {
  const h = window.__COMPOSITION_CATALOG__;
  const ws = h.workspace;
  const world = "/src/builder/panels/datatable/presets/world";
  const [build, chartTables, concepts, connect, mark, uses, host, main] =
    await Promise.all([
      import(`${world}/build.ts`),
      import(`${world}/chartTables.ts`),
      import(`${world}/concepts.ts`),
      import(`${world}/connect.ts`),
      import(`${world}/mark.ts`),
      import(`${world}/uses.ts`),
      import("/src/builder/panels/datatable/usage/catalogQuickConnectHost.ts"),
      fetch("/src/builder/main/CatalogBuilderCore.tsx").then((r) => r.text()),
    ]);
  // (The store the Builder itself imported, not a second copy of it.)
  const { useDataStore } = await import(
    main.match(/import \{ useDataStore \} from "([^"]+)"/)[1]
  );
  const all = () =>
    [...useDataStore.getState().collections.values()].filter((t) => !t.system);
  const offered = uses.sampleUsesOf(industry, type, chartType);
  const use = offered.find((one) => !wanted || one.table === `§${wanted}`);
  if (!use) throw new Error(`no sample for ${type} ${chartType ?? ""}`);

  const plan = h.palette.catalogPaletteInsertPlan(
    {
      graph: ws.runtime.graph,
      records: ws.root.domInputs,
      selection: () => [],
      itemOfRecord: (id) => ws.itemOfRecord(id),
      pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
      newId: ws.newId,
    },
    type,
  );
  ws.execute(plan.command);
  const set = (value) => ({ kind: "set", value });
  if (chartType)
    ws.execute(
      h.commands.setFields({
        targets: [{ kind: "node", id: plan.id }],
        props: { chartType: set(chartType), isAnimationActive: set(false) },
        sizing: { width: set(640), height: set(400) },
      }),
    );

  const quick = host.createCatalogQuickConnectHost(
    ws,
    {
      apply: (change, options) =>
        useDataStore.getState().applyDataChange(change, options),
      collection: (id) => useDataStore.getState().collections.get(id),
    },
    (name) => name,
  );
  const name = use.table.slice(1);
  const base = chartTables.SAMPLE_CHART_TABLES[name];
  const made = await quick.execute({
    replaceColumns: true,
    target: quick.capture(ws.root.recordsOfSource(plan.id)[0]),
    projectId: location.pathname.split("/builder/")[1],
    make: () => {
      const tables = all();
      const found = base
        ? connect.findChartTable(use, tables)
        : mark.findSampleWorlds(tables, concepts.SAMPLE_CONCEPT_TABLES)[0];
      const existing = found && { found, tables };
      const models = uses
        .sampleUseModels(use)
        .filter(
          (model) =>
            !found || !Object.keys(model.tables).some((t) => found.tables[t]),
        );
      return connect.connectSample(
        use,
        chartType,
        build.buildSampleChange(
          { industry, size, seed: 1, refDate: "2026-12-31", locale: "en" },
          base ? [] : models,
          {
            newId: () => crypto.randomUUID(),
            takenNames: new Set(tables.map((t) => t.name)),
            ...(base ? { base } : {}),
            ...(existing ? { existing } : {}),
          },
        ),
        existing,
      );
    },
  });
  const title = made.schema.find(
    (f) => f.id === (made.titleField ?? made.keyField),
  );
  return {
    id: plan.id,
    table: made.id,
    name,
    titles: made.mockData.map((row) => String(row[title.key])),
    readBack: quick.readBack(plan.id, made.id),
  };
}
