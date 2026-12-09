#!/usr/bin/env node
// Isolated Builder project: Data panel -> Categories preset -> 25 rows -> persisted reload.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { railButton } from "./railButton.mjs";

const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const OUT = resolve(
  process.env.PRESET_PANEL_OUT ??
    ".agent/runs/20261210-preset-components/data-panel",
);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  headless: !process.argv.includes("--headed"),
});
const context = await browser.newContext({
  storageState: loadStorageState(
    resolve("apps/builder/scripts/.auth-session.json"),
    new URL(BASE).origin,
  ),
  locale: "en-US",
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
await page.addInitScript(() =>
  localStorage.setItem("composition-locale", "en-US"),
);
const errors = [];
const findings = [];
page.on("pageerror", (e) => errors.push(e.message));
const record = (name, pass, detail) => {
  findings.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(detail)}`);
};
const ready = () =>
  page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, {
    timeout: 60000,
  });
const readCollection = () =>
  page.evaluate(() => {
    const graph = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
    const project = graph.getEntry(graph.projectId);
    const collections = (project.collectionIds ?? []).map((id) =>
      graph.getEntry(id),
    );
    return collections.find((entry) => entry.name === "Categories live");
  });
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page
    .locator("#new-project-name")
    .fill(`preset-data-panel-${Date.now()}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 60000 });
  await ready();
  await page.waitForTimeout(1500);
  const data = railButton(page, "datatable");
  if ((await data.getAttribute("aria-pressed")) !== "true") await data.click();
  const panel = page.locator(".datatable-panel");
  await panel.getByRole("button", { name: /New table/i }).click();
  const creator = page.locator(".datatable-creator");
  await creator.waitFor();
  await creator.locator(".creator-method").nth(1).click();
  await creator
    .locator(".preset-card")
    .filter({
      has: page.locator(".list-item-name", { hasText: /^Categories$/ }),
    })
    .click();
  await creator.locator('input[type="text"]').first().fill("Categories live");
  const rowCount = creator.locator(".creator-generate-options input").first();
  await rowCount.fill("25");
  await rowCount.press("Enter");
  await creator
    .getByRole("textbox", { name: "Seed", exact: true })
    .fill("hierarchy-live");
  await page.screenshot({ path: resolve(OUT, "01-preset-creator.png") });
  await creator.locator(".creator-footer button").last().click();
  await page.waitForFunction(() => {
    const graph = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
    return (graph.getEntry(graph.projectId).collectionIds ?? []).some(
      (id) => graph.getEntry(id)?.name === "Categories live",
    );
  });
  const before = await readCollection();
  const rows = before?.mockData ?? [];
  const keys = new Set(rows.map((row) => row.id));
  const children = rows.filter((row) => row.parentId != null);
  record(
    "UI preset generates 25 rows with valid hierarchy",
    rows.length === 25 &&
      children.length > 0 &&
      children.every((row) => keys.has(row.parentId)),
    { rows: rows.length, children: children.length },
  );
  record(
    "schema labels resolved",
    before.schema.every(
      (field) => field.label && !field.label.startsWith("presetField."),
    ),
    before.schema.map((field) => field.label),
  );
  await page.screenshot({ path: resolve(OUT, "02-data-editor.png") });
  await page.waitForTimeout(2500);
  await page.reload();
  await ready();
  await page.waitForTimeout(1500);
  const after = await readCollection();
  record(
    "reload preserves generated rows",
    JSON.stringify(after?.mockData) === JSON.stringify(rows),
    { rows: after?.mockData?.length },
  );
  await page.screenshot({ path: resolve(OUT, "03-after-reload.png") });
  record("page errors zero", errors.length === 0, errors);
} catch (error) {
  record("execution", false, String(error));
  await page.screenshot({ path: resolve(OUT, "failure.png") }).catch(() => {});
  writeFileSync(
    resolve(OUT, "failure-dom.txt"),
    await page
      .locator("body")
      .innerText()
      .catch(() => ""),
  );
} finally {
  writeFileSync(
    resolve(OUT, "results.json"),
    JSON.stringify(
      {
        url: page.url(),
        findings,
        errors,
        browser: "headed Playwright",
        cpuThrottle: "not applied",
      },
      null,
      2,
    ),
  );
  await browser.close();
  process.exitCode =
    findings.length && findings.every((finding) => finding.pass) ? 0 : 1;
}
