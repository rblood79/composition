// All registered chart types: Data presets -> QuickConnect -> Canvas scene / Preview SVG.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { loadStorageState } from "./perf-baseline.mjs";
const out =
  process.env.CHART_OUT ?? ".agent/runs/20261210-chart-presets/baseline";
mkdirSync(out, { recursive: true });
const base = process.env.BUILDER_URL ?? "http://localhost:5173";
const browser = await chromium.launch({ channel: "chrome", headless: false });
const ctx = await browser.newContext({
  storageState: loadStorageState(
    `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
    base,
  ),
  viewport: { width: 1500, height: 1000 },
  locale: "en-US",
});
const page = await ctx.newPage(),
  errors = [],
  results = [];
let types = [],
  selected = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(`${base}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.locator("#new-project-name").fill("All chart preset verification");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//);
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
  await page.waitForTimeout(1800);
  types = await page.evaluate(async () => {
    const { CHART_TYPES } =
      await import("/@fs/Users/admin/work/composition/packages/rendering/src/chart/types.ts");
    return CHART_TYPES;
  });
  selected = types.filter(
    (t) =>
      !process.env.CHART_TYPES ||
      process.env.CHART_TYPES.split(",").includes(t),
  );
  if (!selected.length) throw new Error("No registered chart types selected");
  for (const type of selected) {
    let id;
    try {
      const setup = await page.evaluate(async (type) => {
        const h = window.__COMPOSITION_CATALOG__,
          ws = h.workspace,
          g = ws.runtime.graph;
        const { DATATABLE_PRESETS } =
          await import("/src/builder/panels/datatable/presets/dataTablePresets.ts");
        const { resolvePresetSchema } =
          await import("/src/builder/panels/datatable/presets/types.ts");
        const { resolvePresetTranslate } =
          await import("/src/builder/panels/datatable/presets/presetStrings.ts");
        const { createCatalogQuickConnectHost } =
          await import("/src/builder/panels/datatable/usage/catalogQuickConnectHost.ts");
        const main = await (
          await fetch("/src/builder/main/CatalogBuilderCore.tsx")
        ).text();
        const storeURL = main.match(
          /import \{ useDataStore \} from "([^"]+)"/,
        )[1];
        const { useDataStore } = await import(storeURL);
        const chartApi =
          await import("/@fs/Users/admin/work/composition/packages/rendering/src/chart/index.ts");
        const descriptor = chartApi.CHART_DESCRIPTORS.find(
          (d) => d.chartType === type,
        );
        const plan = h.palette.catalogPaletteInsertPlan(
          {
            graph: g,
            records: ws.root.domInputs,
            selection: () => [],
            itemOfRecord: (id) => ws.itemOfRecord(id),
            pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
            newId: ws.newId,
          },
          "Chart",
          chartApi.createChartInitialProps(type, descriptor.paletteId),
        );
        ws.execute(plan.command);
        const set = (value) => ({ kind: "set", value });
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: plan.id }],
            props: { chartType: set(type), isAnimationActive: set(false) },
            sizing: { width: set(640), height: set(400) },
          }),
        );
        const preset =
          type === "map"
            ? "profiles"
            : ["slope", "dumbbell", "gauge", "bullet", "meter"].includes(type)
              ? "invoices"
              : ["calendar", "candlestick"].includes(type)
                ? "projects"
                : "products";
        const p = DATATABLE_PRESETS[preset],
          t = resolvePresetTranslate("en-US");
        const rows = p.generateSampleData(12, t, { seed: "all-chart-types" });
        const qc = createCatalogQuickConnectHost(
          ws,
          {
            apply: (c, o) => useDataStore.getState().applyDataChange(c, o),
            collection: (id) => useDataStore.getState().collections.get(id),
          },
          (n) => n,
        );
        const target = qc.capture(ws.root.recordsOfSource(plan.id)[0]);
        const projectId = location.pathname.split("/builder/")[1];
        const table = await qc.execute({
          target,
          projectId,
          input: {
            project_id: projectId,
            name: `${type} ${preset}`,
            schema: resolvePresetSchema(p.schema, t),
            mockData: rows,
            useMockData: true,
          },
        });
        // Explicit role choices mirror the source-field pickers, using actual persisted field IDs.
        const chart =
          await import("/@fs/Users/admin/work/composition/packages/rendering/src/chart/index.ts");
        const roleModule =
          await import("/@fs/Users/admin/work/composition/packages/rendering/src/chart/roles.ts");
        const explicit =
          type === "map"
            ? {
                dimension: "longitude",
                metric: "latitude",
                labelField: "fullName",
              }
            : type === "slope"
              ? { color: "customer", startField: "subtotal", endField: "total" }
              : type === "dumbbell"
                ? {
                    dimension: "customer",
                    startField: "subtotal",
                    endField: "total",
                  }
                : preset === "invoices"
                  ? {
                      dimension: "customer",
                      metric: "subtotal",
                      goalField: "total",
                    }
                  : preset === "projects"
                    ? { dimension: "startDate", metric: "budget" }
                    : type === "scatter"
                      ? {
                          dimension: "price",
                          metric: "stock",
                          sizeField: "weight",
                          labelField: "title",
                        }
                      : ["sankey", "chord"].includes(type)
                        ? {
                            sourceField: "brand",
                            targetField: "category",
                            metric: "price",
                          }
                        : type === "parallel"
                          ? { valueFields: ["price", "stock", "weight"] }
                          : ["treemap", "sunburst"].includes(type)
                            ? {
                                pathFields: ["category", "brand"],
                                metric: "price",
                              }
                            : type === "heatmap"
                              ? {
                                  dimension: "category",
                                  rowField: "brand",
                                  metric: "price",
                                }
                              : {
                                  dimension:
                                    type === "wordCloud" ? "title" : "category",
                                  metric: "price",
                                  color: "brand",
                                };
        const mode =
          type === "slope" ? "pair" : type === "bump" ? "group" : undefined;
        const active = roleModule
          .chartActiveForm({
            chartType: type,
            ...(mode ? { dataMode: mode } : {}),
          })
          .roles.map((r) => r.role);
        const roles = Object.fromEntries(
          Object.entries(explicit).filter(([key]) => active.includes(key)),
        );
        const ref = (key) => "#" + table.schema.find((f) => f.key === key).id;
        const props = Object.fromEntries(
          Object.entries(roles).map(([role, key]) => [
            role,
            set(Array.isArray(key) ? key.map(ref) : ref(key)),
          ]),
        );
        if (mode) props.dataMode = set(mode);
        if (Object.keys(props).length)
          ws.execute(
            h.commands.setFields({
              targets: [{ kind: "node", id: plan.id }],
              props,
            }),
          );
        return {
          id: plan.id,
          preset,
          table: table.id,
          readBack: qc.readBack(plan.id, table.id),
          roles,
        };
      }, type);
      id = setup.id;
      await page.waitForTimeout(900);
      await page.bringToFront();
      const canvas = await page.evaluate(async (id) => {
        const ws = window.__COMPOSITION_CATALOG__.workspace;
        const record = ws.root.canvasInputs.get(ws.root.recordsOfSource(id)[0]);
        const p = { ...record.props, ...record.derivedProps };
        const m =
          await import("/@fs/Users/admin/work/composition/packages/rendering/src/chart/index.ts");
        const family = m.chartFamilyOf(p.chartType);
        if (family) await m.loadChartFamily(family);
        const scene = m.computeChartScene(p, p.data ?? [], {
          width: 640,
          height: 400,
        });
        return {
          props: p,
          empty: scene.empty,
          marks: scene.marks.length,
          diagnostics: scene.diagnostics ?? [],
          geometry: ws.root.getGeometry([record.id]).get(record.id),
        };
      }, id);
      await page.screenshot({ path: `${out}/${type}-canvas.png` });
      await page
        .getByRole("button", { name: /Compare mode/i })
        .first()
        .click();
      await page.locator("iframe#previewFrame").waitFor();
      await page.waitForTimeout(1000);
      const frame = page.frame({ url: /preview\.html/ });
      const dom = await frame.evaluate((id) => {
        const root = document.querySelector(`[data-catalog-id$="::${id}"]`);
        return root
          ? {
              status: root.getAttribute("data-chart-status"),
              rows: root.getAttribute("data-chart-row-count"),
              diagnostics: root.getAttribute("data-chart-diagnostics"),
              text: root.textContent,
              paths: root.querySelectorAll(
                "svg path[d],svg rect,svg circle,svg text",
              ).length,
              invalidGeometry: [
                ...root.querySelectorAll("svg path,svg rect,svg circle"),
              ].some((n) =>
                [...n.attributes].some(
                  (a) =>
                    /^(d|x|y|cx|cy|r|width|height)$/.test(a.name) &&
                    /NaN|Infinity/.test(a.value),
                ),
              ),
              html: root.outerHTML.slice(0, 100000),
            }
          : null;
      }, id);
      await page.screenshot({ path: `${out}/${type}-preview.png` });
      const pass =
        setup.readBack &&
        !canvas.empty &&
        !canvas.diagnostics.some((d) => d.severity === "error") &&
        canvas.marks > 0 &&
        dom?.status === "ready" &&
        dom.rows === "12" &&
        dom.paths > 0 &&
        !dom.invalidGeometry;
      results.push({ type, setup, canvas, dom, pass });
      console.log(
        pass ? "PASS" : "FAIL",
        type,
        JSON.stringify({
          empty: canvas.empty,
          marks: canvas.marks,
          diagnostics: canvas.diagnostics,
          status: dom?.status,
          paths: dom?.paths,
        }),
      );
      await page
        .getByRole("button", { name: /Skia only mode/i })
        .first()
        .click();
    } catch (e) {
      results.push({ type, pass: false, error: String(e) });
      console.log("ERROR", type, String(e));
      if (await page.getByRole("button", { name: /Skia only mode/i }).count())
        await page
          .getByRole("button", { name: /Skia only mode/i })
          .first()
          .click();
    }
    if (id)
      await page.evaluate((id) => {
        const h = window.__COMPOSITION_CATALOG__;
        h.workspace.execute(
          h.commands.removeTargets({ targets: [{ kind: "node", id }] }),
        );
      }, id);
    writeFileSync(
      `${out}/results.json`,
      JSON.stringify({ types, results, errors }, null, 2),
    );
  }
} catch (e) {
  console.error(e);
  writeFileSync(`${out}/failure.txt`, String(e.stack));
  process.exitCode = 1;
} finally {
  writeFileSync(
    `${out}/results.json`,
    JSON.stringify({ types, selected, results, errors }, null, 2),
  );
  await browser.close();
  if (
    !selected.length ||
    results.length !== selected.length ||
    new Set(results.map((r) => r.type)).size !== selected.length ||
    results.some((r) => !r.pass) ||
    errors.length
  )
    process.exitCode = 1;
}
