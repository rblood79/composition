// Declared sample table (ADR-355) -> production QuickConnect -> Canvas and Preview consumer exercise.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { loadStorageState } from "./perf-baseline.mjs";
import { connectSampleInPage } from "./sample-connect-page.mjs";
const out =
  process.env.PRESET_OUT ?? ".agent/runs/20261210-preset-components/live-final";
mkdirSync(out, { recursive: true });
const base = process.env.BUILDER_URL ?? "http://localhost:5173";
const browser = await chromium.launch({
  channel: "chrome",
  headless: process.env.HEADLESS === "1",
});
const context = await browser.newContext({
  storageState: loadStorageState(
    // (A worktree has none: the main checkout's, by its path.)
    process.env.AUTH_SESSION ??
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
  // (The name field has the focus.)
  await page.waitForTimeout(300);
  await page.keyboard.type("Preset component verification");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//);
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
  await page.waitForTimeout(1500);
  for (const [type, table] of [
    ["Table", "assets"],
    ["ListBox", "items"],
    ["GridList", "people"],
    ["Select", "partners"],
    ["ComboBox", "people"],
    ["Menu", "skills"],
    ["Tree", "locations"],
    ["SideNav", "orgs"],
    ["Cascader", "itemCategories"],
    ["Breadcrumbs", "locations"],
    ["Timeline", "activities"],
    ["EventCalendar", "opSchedules"],
    ["Gantt", "projects"],
    ["Tabs", "contents"],
    ["TagGroup", "tags"],
    ["SelectBoxGroup", "roles"],
    ["CardView", "assets"],
    ["Card", "people"],
    ["RadioGroup", "roles"],
    ["CheckboxGroup", "roles"],
    ["ToggleButtonGroup", "roles"],
    ["SegmentedControl", "locations"],
    ["Nav", "contentCategories"],
    ["Autocomplete", "items"],
    ["Carousel", "contents"],
  ].filter(
    ([type]) =>
      !process.env.PRESET_TYPES ||
      process.env.PRESET_TYPES.split(",").includes(type),
  )) {
    const setup = await page.evaluate(connectSampleInPage, { type, table });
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
      await input.fill(setup.titles[0]);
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
    const rendered =
      (dom?.text ?? "") +
      (typeof interaction === "string"
        ? interaction
        : (interaction?.text ?? ""));
    const checks = {
      readBack: setup.readBack,
      // (Which rows it shows is the declared view's to say: one of the table's, by its name.)
      canvasData: setup.titles.some((title) =>
        JSON.stringify(canvas).includes(title),
      ),
      rendered: setup.titles.some((title) => rendered.includes(title)),
      filter:
        type !== "Autocomplete" ||
        (interaction.after >= 1 && interaction.after < interaction.before),
    };
    const result = {
      type,
      table,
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
