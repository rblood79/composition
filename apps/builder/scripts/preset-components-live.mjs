// Data preset -> production QuickConnect -> Canvas and Preview consumer exercise.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { loadStorageState } from "./perf-baseline.mjs";
const out =
  process.env.PRESET_OUT ?? ".agent/runs/20261210-preset-components/live-final";
mkdirSync(out, { recursive: true });
const base = process.env.BUILDER_URL ?? "http://localhost:5173";
const browser = await chromium.launch({ channel: "chrome", headless: false });
const context = await browser.newContext({
  storageState: loadStorageState(
    `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
    base,
  ),
  viewport: { width: 1600, height: 1000 },
  locale: "en-US",
});
const page = await context.newPage();
const errors = [];
const results = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(`${base}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.locator("#new-project-name").fill("Preset component verification");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//);
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
  await page.waitForTimeout(1500);
  for (const [type, preset] of [
    ["Table", "users"],
    ["ListBox", "users"],
    ["GridList", "products"],
    ["Select", "users"],
    ["ComboBox", "users"],
    ["Menu", "categories"],
    ["Tree", "categories"],
    ["SideNav", "categories"],
    ["Cascader", "categories"],
    ["Breadcrumbs", "categories"],
    ["Chart", "products"],
    ["Timeline", "projects"],
    ["EventCalendar", "projects"],
    ["Gantt", "projects"],
    ["Tabs", "users"],
    ["TagGroup", "categories"],
    ["SelectBoxGroup", "users"],
    ["CardView", "products"],
    ["RadioGroup", "categories"],
    ["CheckboxGroup", "categories"],
    ["ToggleButtonGroup", "categories"],
    ["SegmentedControl", "categories"],
    ["ActionButtonGroup", "categories"],
    ["Nav", "categories"],
    ["Autocomplete", "users"],
  ].filter(
    ([type]) =>
      !process.env.PRESET_TYPES ||
      process.env.PRESET_TYPES.split(",").includes(type),
  )) {
    const setup = await page.evaluate(
      async ({ type, preset }) => {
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
        const mainSource = await (
          await fetch("/src/builder/main/CatalogBuilderCore.tsx")
        ).text();
        const storeUrl = mainSource.match(
          /import \{ useDataStore \} from "([^"]+)"/,
        )[1];
        const { useDataStore } = await import(storeUrl);
        const host = {
          graph: g,
          records: ws.root.domInputs,
          selection: () => [],
          itemOfRecord: (id) => ws.itemOfRecord(id),
          pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
          newId: ws.newId,
        };
        const plan = h.palette.catalogPaletteInsertPlan(host, type);
        ws.execute(plan.command);
        const qc = createCatalogQuickConnectHost(
          ws,
          {
            apply: (c, o) => useDataStore.getState().applyDataChange(c, o),
            collection: (id) => useDataStore.getState().collections.get(id),
          },
          (n) => `Create ${n}`,
        );
        const target = qc.capture(ws.root.recordsOfSource(plan.id)[0]);
        const t = resolvePresetTranslate("en-US"),
          p = DATATABLE_PRESETS[preset];
        const rows = p.generateSampleData(8, t, { seed: "live-components" });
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
        if (["Gantt", "EventCalendar"].includes(type))
          ws.execute(
            h.commands.setFields({
              targets: [{ kind: "node", id: plan.id }],
              props: {
                defaultDate: {
                  kind: "set",
                  value: String(rows[0].startDate).slice(0, 10),
                },
              },
            }),
          );
        return {
          id: plan.id,
          table: table.id,
          readBack: qc.readBack(plan.id, table.id),
          rows,
        };
      },
      { type, preset },
    );
    await page.waitForTimeout(1200);
    const canvas = await page.evaluate((id) => {
      const w = window.__COMPOSITION_CATALOG__.workspace;
      const root = w.root.recordsOfSource(id)[0];
      const records = [];
      const walk = (i) => {
        const r = w.root.canvasInputs.get(i);
        if (!r) return;
        records.push({
          rule: r.ruleId,
          props: { ...r.props, ...r.derivedProps },
        });
        for (const c of r.children) walk(c);
      };
      walk(root);
      return records;
    }, setup.id);
    await page.screenshot({ path: `${out}/${type}-canvas.png` });
    await page
      .getByRole("button", { name: /Compare mode/i })
      .first()
      .click();
    await page.locator("iframe#previewFrame").waitFor();
    await page.waitForTimeout(1800);
    const frame = page.frame({ url: /preview\.html/ });
    let interaction = null;
    if (["Select", "ComboBox", "Cascader", "Menu"].includes(type)) {
      const trigger = frame
        .locator(
          type === "Menu"
            ? "button"
            : `[data-catalog-id$="::${setup.id}"] button`,
        )
        .first();
      if (await trigger.count()) {
        await trigger.press("Enter");
        await page.waitForTimeout(500);
      }
      interaction = await frame.locator("body").innerText();
    }
    if (["Tree", "SideNav"].includes(type)) {
      const expander = frame
        .locator(
          type === "Tree"
            ? 'button[slot="chevron"]'
            : '[aria-expanded="false"]',
        )
        .first();
      if (await expander.count()) {
        await expander.dispatchEvent("click");
        await page.waitForTimeout(400);
      }
      interaction = await frame.locator("body").innerText();
    }
    let dom = await frame.evaluate((id) => {
      const r = document.querySelector(`[data-catalog-id$="::${id}"]`);
      return r
        ? {
            text: r.textContent,
            html: r.outerHTML.slice(0, 60000),
            rect: {
              width: r.getBoundingClientRect().width,
              height: r.getBoundingClientRect().height,
            },
          }
        : null;
    }, setup.id);
    if (type === "Autocomplete") {
      const input = frame.locator("input").first();
      const before = await frame.getByRole("option").count();
      await input.fill(String(setup.rows[0].name));
      await page.waitForTimeout(500);
      interaction = {
        before,
        after: await frame.getByRole("option").count(),
        text: await frame.locator("body").innerText(),
      };
      dom = await frame.locator("body").evaluate((r) => ({
        text: r.textContent,
        html: r.innerHTML.slice(0, 60000),
      }));
    }
    await page.screenshot({ path: `${out}/${type}-preview.png` });
    const label = String(setup.rows[0].name ?? setup.rows[0].title ?? "");
    const rendered =
      (dom?.text ?? "") +
      (typeof interaction === "string"
        ? interaction
        : (interaction?.text ?? ""));
    const checks = {
      readBack: setup.readBack,
      canvasData: JSON.stringify(canvas).includes(label),
      rendered:
        type === "Chart"
          ? dom?.html.includes('data-chart-status="ready"')
          : type === "EventCalendar"
            ? rendered.includes("Project ")
            : rendered.includes(label),
      filter:
        type !== "Autocomplete" ||
        (interaction.before === 8 && interaction.after === 1),
    };
    const result = {
      type,
      preset,
      setup,
      canvas,
      dom,
      interaction,
      checks,
      pass: Object.values(checks).every(Boolean),
    };
    results.push(result);
    writeFileSync(
      `${out}/results.json`,
      JSON.stringify({ results, errors }, null, 2),
    );
    console.log(
      type,
      JSON.stringify({
        readBack: setup.readBack,
        records: canvas.length,
        rect: dom?.rect,
        text: dom?.text?.slice(0, 120),
      }),
    );
    await page
      .getByRole("button", { name: /Skia only|Skia-only|Canvas only/i })
      .first()
      .click();
    await page.evaluate((id) => {
      const h = window.__COMPOSITION_CATALOG__;
      h.workspace.execute(
        h.commands.removeTargets({ targets: [{ kind: "node", id }] }),
      );
    }, setup.id);
  }
} catch (e) {
  console.error(e);
  console.log(
    await page
      .evaluate(async () => {
        const mainSource = await (
          await fetch("/src/builder/main/CatalogBuilderCore.tsx")
        ).text();
        const storeUrl = mainSource.match(
          /import \{ useDataStore \} from "([^"]+)"/,
        )[1];
        const { useDataStore } = await import(storeUrl);
        const s = useDataStore.getState();
        return {
          collections: [...s.collections.keys()],
          errors: s.errors,
          project: s.currentProjectId,
        };
      })
      .catch((e) => String(e)),
  );
  writeFileSync(`${out}/failure.txt`, String(e.stack));
  await page.screenshot({ path: `${out}/failure.png` });
  process.exitCode = 1;
} finally {
  writeFileSync(
    `${out}/results.json`,
    JSON.stringify({ results, errors }, null, 2),
  );
  await browser.close();
}
