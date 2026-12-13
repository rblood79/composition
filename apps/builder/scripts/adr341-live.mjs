#!/usr/bin/env node
// ADR-341 Phase 6 live in a real Builder: an OpenAPI document's `enum` becomes choice candidates in the
// schema import preview (「선택지」 selected by default — decision 9), the created table stores the choices
// (values in document order, labels from `x-enum-descriptions`, tone suggested), a two-value `Y`/`N`
// stays plain text (its boolean candidate is the user's to pick), and more than 100 values are reported,
// not made choices. page errors 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr341-live.mjs [out-dir] [--headed]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr341-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({
  channel: "chrome",
  headless: !process.argv.includes("--headed"),
});
const context = await browser.newContext({
  storageState: state,
  locale: "en-US",
  viewport: { width: 1600, height: 1100 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("builder: " + e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};
const ready = () =>
  page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, {
    timeout: 30000,
  });

const SPEC = {
  openapi: "3.0.3",
  info: { title: "t", version: "1" },
  paths: {},
  components: {
    schemas: {
      Order: {
        type: "object",
        required: ["id"],
        properties: {
          id: { type: "integer" },
          status: {
            type: "string",
            enum: ["OPEN", "WORKING", "DONE"],
            "x-enum-descriptions": ["접수", "작업 중", "완료"],
          },
          level: { type: "integer", enum: [3, 1, 2] },
          use: { type: "string", enum: ["Y", "N"] },
          big: {
            type: "string",
            enum: Array.from({ length: 101 }, (_, i) => `V${i}`),
          },
        },
      },
    },
  },
};

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr341 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await ready();
  await page.waitForTimeout(1500);

  await page.getByRole("button", { name: "Data", exact: true }).first().click();
  await page.getByRole("button", { name: "New table", exact: true }).click();
  await page.waitForTimeout(800);
  await page.getByText("Schema", { exact: true }).first().click();
  await page
    .getByRole("textbox", { name: /paste the JSON/i })
    .fill(JSON.stringify(SPEC));
  await page.waitForTimeout(1200);
  const preview = await page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll(".datatable-intake-column")].map((el) => {
        const [key, shown] = el.innerText.split("\n").map((t) => t.trim());
        return [key, shown];
      }),
    ),
  );
  check(
    "p6.preview-default",
    preview.status === "String · Choices (3)" &&
      preview.level === "Number · Choices (3)" &&
      preview.use === "String" &&
      preview.big === "String",
    preview,
  );
  await page.screenshot({ path: `${OUT}/import-preview.png` });

  await page.getByRole("textbox", { name: /table name/i }).fill("Orders341");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.waitForTimeout(2000);
  const stored = await page.evaluate(() => {
    const g = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
    const project = g.getEntry(g.projectId);
    const id = (project.collectionIds ?? []).find(
      (item) => g.getEntry(item)?.name === "Orders341",
    );
    return Object.fromEntries(
      (g.getEntry(id)?.schema ?? []).map((f) => [f.key, f.options ?? null]),
    );
  });
  check(
    "p6.stored",
    JSON.stringify(stored.status) ===
      JSON.stringify([
        { value: "OPEN", label: "접수", tone: "informative" },
        { value: "WORKING", label: "작업 중" },
        { value: "DONE", label: "완료", tone: "positive" },
      ]) &&
      JSON.stringify(stored.level) ===
        JSON.stringify([{ value: 3 }, { value: 1 }, { value: 2 }]) &&
      stored.use === null &&
      stored.big === null,
    stored,
  );
  check("page-errors", errors.length === 0, errors);
} catch (error) {
  check("script", false, String(error));
} finally {
  await browser.close();
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
