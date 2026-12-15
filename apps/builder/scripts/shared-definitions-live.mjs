import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
const base = process.env.BUILDER_URL ?? "http://localhost:5173";
const out = ".agent/runs/2026-12-16-ontology-remaining/artifacts";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: false });
const context = await browser.newContext({
  storageState: loadStorageState(
    `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
    base,
  ),
  viewport: { width: 1600, height: 1100 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error("PAGEERROR", e.message);
});
page.on("console", (msg) => {
  if (msg.type() === "error") console.error("CONSOLE", msg.text());
});
page.setDefaultTimeout(10000);
try {
  await page.goto(base + "/dashboard");
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("shared definitions live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//);
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
      h.commands.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:shared-source",
            name: "SharedSource",
            schema: [
              {
                id: "mass",
                key: "mass",
                type: "number",
                semantic: { name: "총중량", version: "1" },
                unit: { text: "kg" },
              },
            ],
            mockData: [{ mass: 10 }],
            useMockData: true,
          },
          {
            kind: "collection",
            id: "data:collection:shared-consumer",
            name: "SharedConsumer",
            schema: [
              {
                id: "weight",
                key: "weight",
                type: "number",
                sharedDefinition: {
                  collectionId: "shared-source",
                  fieldId: "mass",
                },
              },
            ],
            mockData: [{ weight: 20 }],
            useMockData: true,
          },
        ],
      }),
    );
  });
  await page.getByRole("button", { name: "Data", exact: true }).first().click();
  await page.waitForTimeout(1000);
  await page.getByText("SharedSource", { exact: true }).first().click();
  await page.waitForTimeout(800);
  await page.locator(".datagrid-column-label").first().click();
  await page.waitForTimeout(500);
  console.log("AFTER COLUMN", await page.locator("body").innerText());
  await page
    .locator("fieldset")
    .filter({ hasText: "정의 버전" })
    .last()
    .locator("input")
    .fill("2");
  await page.keyboard.press("Tab");
  await page.waitForTimeout(500);
  const state = await page.evaluate(async (repo) => {
    const h = window.__COMPOSITION_CATALOG__;
    const { catalogRuntimeData } = await import(
      `/@fs${repo}/packages/shared/src/catalog/runtime/catalogData.ts`
    );
    const g = h.workspace.runtime.graph;
    return {
      stored: g.getEntry("data:collection:shared-source"),
      projected: catalogRuntimeData(g).collections.find(
        (c) => c.id === "shared-consumer",
      ),
    };
  }, process.cwd());
  await page.screenshot({ path: out + "/shared-definition.png" });
  writeFileSync(
    out + "/shared-definition.json",
    JSON.stringify({ state, errors }, null, 2),
  );
  console.log(
    JSON.stringify({
      version: state.stored.schema[0].semantic.version,
      unit: state.projected.schema[0].unit,
      errors,
    }),
  );
  if (
    state.stored.schema[0].semantic.version !== "2" ||
    state.projected.schema[0].unit.text !== "kg" ||
    errors.length
  )
    process.exitCode = 1;
} catch (e) {
  console.error(e, errors);
  await page.screenshot({ path: out + "/shared-definition-error.png" });
  writeFileSync(
    out + "/shared-definition-dom.txt",
    await page.locator("body").innerText(),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
