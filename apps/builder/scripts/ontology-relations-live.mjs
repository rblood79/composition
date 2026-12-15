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
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(10000);
try {
  await page.goto(base + "/dashboard");
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("ontology relation live");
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
            id: "data:collection:places",
            name: "Places",
            keyField: "id",
            schema: [{ id: "id", key: "id", type: "string" }],
            mockData: [{ id: "A" }],
            useMockData: true,
          },
          {
            kind: "collection",
            id: "data:collection:leases",
            name: "Leases",
            keyField: "id",
            schema: [
              {
                id: "place",
                key: "place",
                type: "reference",
                reference: { collectionId: "places", keyField: "id" },
              },
              { id: "id", key: "id", type: "string" },
            ],
            mockData: [
              { id: "1", place: "A" },
              { id: "2", place: "A" },
            ],
            useMockData: true,
          },
        ],
      }),
    );
  });
  await page.getByRole("button", { name: "Data", exact: true }).first().click();
  await page.getByText("Leases", { exact: true }).first().click();
  await page.locator(".datagrid-column-label").first().click();
  await page
    .locator("fieldset")
    .filter({ hasText: "대상별 최대 개수" })
    .last()
    .locator("input")
    .fill("1");
  await page.keyboard.press("Tab");
  await page
    .getByRole("list", { name: "관계 점검" })
    .getByText(/최대 개수 초과/)
    .waitFor();
  const diagnostics = await page
    .getByRole("list", { name: "관계 점검" })
    .innerText();
  await page.screenshot({ path: out + "/relation-constraints.png" });
  const stored = await page.evaluate(
    () =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "data:collection:leases",
      ).schema[0].reference.constraints,
  );
  writeFileSync(
    out + "/relation-constraints.json",
    JSON.stringify({ stored, diagnostics, errors }, null, 2),
  );
  if (stored.max !== 1 || !diagnostics.includes("위반") || errors.length)
    throw new Error("relation live failed");
  console.log("PASS relation authoring / stored constraint / violation notice");
  await page.keyboard.press("Escape");
  await page
    .locator('input[type="file"][accept*=".csv"]')
    .last()
    .setInputFiles({
      name: "leases.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify([
          {
            id: "3",
            PLACE_ID: "A",
            STATUS_CD: "B",
            STATUS_NM: "Booked",
            CREATED_BY: "system",
          },
        ]),
      ),
    });
  const choose = async (column, label) => {
    const row = page
      .locator(".datatable-import-col")
      .filter({ hasText: column });
    await row.locator(".datatable-compact-select button").first().click();
    await page.getByRole("option", { name: label }).first().click();
  };
  await choose("PLACE_ID", /Places/);
  await choose("STATUS_CD", /choices/i);
  await page
    .locator('.datatable-import-actions [data-variant="primary"]')
    .click();
  await page.waitForFunction(() =>
    window.__COMPOSITION_CATALOG__.workspace.runtime.graph
      .getEntry("data:collection:leases")
      .schema.some((f) => f.key === "STATUS_CD"),
  );
  const schema = await page.evaluate(
    () =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "data:collection:leases",
      ).schema,
  );
  writeFileSync(
    out + "/import.json",
    JSON.stringify({ schema, errors }, null, 2),
  );
  if (
    schema.find((f) => f.key === "PLACE_ID")?.reference?.collectionId !==
      "places" ||
    schema.find((f) => f.key === "STATUS_CD")?.options?.[0]?.label !==
      "Booked" ||
    schema.find((f) => f.key === "CREATED_BY")?.role ||
    errors.length
  )
    throw new Error("import selection failed");
  console.log("PASS import selected suggestions only");
} catch (error) {
  console.error(error);
  await page.screenshot({ path: out + "/relation-error.png" });
  writeFileSync(
    out + "/relation-dom.txt",
    await page.locator("body").innerText(),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
