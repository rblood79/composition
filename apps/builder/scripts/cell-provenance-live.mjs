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
page.setDefaultTimeout(15000);
page.setDefaultNavigationTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(base + "/dashboard");
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("cell provenance live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 20000 });
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
      h.commands.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:unit-parent",
            name: "UnitParent",
            keyField: "id",
            schema: [
              { id: "id", key: "id", type: "string" },
              {
                id: "sum",
                key: "sum",
                type: "number",
                rollup: {
                  from: { collectionId: "unit-child", field: "parent" },
                  fn: "sum",
                  field: "qty",
                },
              },
            ],
            mockData: [{ id: "A" }],
            useMockData: true,
          },
          {
            kind: "collection",
            id: "data:collection:unit-child",
            name: "UnitChild",
            schema: [
              {
                id: "parent",
                key: "parent",
                type: "reference",
                reference: { collectionId: "unit-parent", keyField: "id" },
              },
              { id: "qty", key: "qty", type: "number", unit: { text: "kg" } },
            ],
            mockData: [
              { parent: "A", qty: 2 },
              { parent: "A", qty: 3 },
            ],
            useMockData: true,
          },
        ],
      }),
    );
  });
  await page.getByRole("button", { name: "Data", exact: true }).first().click();
  await page.waitForTimeout(1000);
  await page.getByText("UnitParent", { exact: true }).first().click();
  await page
    .getByRole("button", { name: /계산 근거|Calculation details/ })
    .first()
    .click();
  await page
    .getByRole("dialog", { name: /계산 근거|Calculation details/ })
    .waitFor();
  const details = await page
    .getByRole("dialog", { name: /계산 근거|Calculation details/ })
    .innerText();
  await page.screenshot({ path: out + "/cell-provenance.png" });
  writeFileSync(
    out + "/cell-provenance.json",
    JSON.stringify({ details, errors }, null, 2),
  );
  console.log(JSON.stringify({ details, errors }));
  if (!/Sum|합계/.test(details) || !details.includes("2") || errors.length)
    process.exitCode = 1;
} catch (e) {
  console.error(e, errors);
  await page.screenshot({ path: out + "/cell-provenance-error.png" });
  writeFileSync(
    out + "/cell-provenance-dom.txt",
    await page.locator("body").innerText(),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
