#!/usr/bin/env node
// ADR-347 G4 — live in a real Builder (Canvas · Preview · Design panel):
//   g1.canvas   — two warehouses share the code A (North · South), Bay has B. Receipts R1 R2 R3 → A,
//                 R4 → B. Each warehouse row reads its receipts' sum and count: North · South empty
//                 (the code is no one warehouse's — was 5 · 3 each), Bay 4 · 1. Each receipt row reads
//                 its warehouse's name and its limit grade: R1 ~ R3 no name · unknown, R4 Bay · normal
//   g1.preview  — the same texts in the Preview
//   g1.panel    — the receipts list's Design panel says which keys more than one row holds
//   g2.refused  — a kg quantity whose ceiling is moved to a field in L is refused by the document
//                 check (the step stays as it was), the notice names the field and both units
//   g3.meter    — a Tanks list's Meter: K1 (90 kg of 100 kg) reads its grade's colour (normal → positive),
//                 K2 (90 L against a kg ceiling — the row's own unit) is 「unknown」: no grade colour, the
//                 node's own (ADR-343 Decision 8 — informative) (Preview)
//   g4.picker   — the receipts row form's reference picker lists North's and South's A both, marked
//                 「Ambiguous · 2」, and Bay's B unmarked; g4.picked — picking South's A stores A and
//                 R4 reads no warehouse (the key stays no one row's); g4.escape — Esc with the list
//                 open closes the list, not the form
//   page errors 0.
//
//   BUILDER_URL=http://localhost:5174 AUTH_SESSION=<path> node apps/builder/scripts/adr347-key-unit-live.mjs [out-dir] [--headed]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { railButton } from "./railButton.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr347-key-unit-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = loadStorageState(
  process.env.AUTH_SESSION ??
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
const squash = (text) => text.replace(/\s+/g, " ").trim();

// (A sum carries its result unit since 72b968e97d — the receipts' kg.)
const WAREHOUSE_TEXTS = ["North sum= n=", "South sum= n=", "Bay sum=4 kg n=1"];
const RECEIPT_TEXTS = [
  "R1 at= lv=unknown",
  "R2 at= lv=unknown",
  "R3 at= lv=unknown",
  "R4 at=Bay lv=normal",
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr347 key unit live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = () => ws.runtime.graph;
    const C = h.commands;
    const levelOptions = ["normal", "warn", "action", "unknown", "over"].map(
      (value) => ({
        value,
        tone:
          value === "normal"
            ? "positive"
            : value === "unknown" || value === "warn"
              ? "notice"
              : "negative",
      }),
    );
    const from = { collectionId: "receipts", field: "r-wh" };
    ws.execute(
      C.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:warehouses",
            name: "Warehouses",
            schema: [
              { id: "w-id", key: "id", type: "string" },
              { id: "w-code", key: "code", type: "string" },
              { id: "w-name", key: "name", type: "string" },
              {
                id: "w-cap",
                key: "cap",
                type: "number",
                unit: { text: "kg" },
              },
              {
                id: "w-sum",
                key: "received",
                type: "number",
                rollup: { from, fn: "sum", field: "r-qty" },
              },
              {
                id: "w-n",
                key: "receipts",
                type: "number",
                rollup: { from, fn: "count" },
              },
            ],
            mockData: [
              { id: "W1", code: "A", name: "North", cap: 100 },
              { id: "W2", code: "A", name: "South", cap: 100 },
              { id: "W3", code: "B", name: "Bay", cap: 100 },
            ],
            useMockData: true,
          },
          {
            kind: "collection",
            id: "data:collection:receipts",
            name: "Receipts",
            schema: [
              { id: "r-id", key: "id", type: "string" },
              {
                id: "r-wh",
                key: "wh",
                type: "reference",
                reference: { collectionId: "warehouses", keyField: "w-code" },
              },
              {
                id: "r-qty",
                key: "qty",
                type: "number",
                unit: { text: "kg" },
                limit: { max: ["r-wh", "w-cap"] },
              },
              {
                id: "r-litres",
                key: "litres",
                type: "number",
                unit: { text: "L" },
              },
              {
                id: "r-level",
                key: "level",
                type: "string",
                options: levelOptions,
                limitPart: { of: "r-qty", part: "level" },
              },
            ],
            mockData: [
              { id: "R1", wh: "A", qty: 1, litres: 10 },
              { id: "R2", wh: "A", qty: 2, litres: 10 },
              { id: "R3", wh: "A", qty: 2, litres: 10 },
              { id: "R4", wh: "B", qty: 4, litres: 10 },
            ],
            useMockData: true,
          },
          {
            kind: "collection",
            id: "data:collection:tanks",
            name: "Tanks",
            schema: [
              { id: "t-id", key: "id", type: "string" },
              { id: "t-unit", key: "unit", type: "string" },
              {
                id: "t-cap",
                key: "cap",
                type: "number",
                unit: { text: "kg" },
              },
              {
                id: "t-qty",
                key: "qty",
                type: "number",
                unit: { fieldId: "t-unit" },
                limit: { max: ["t-cap"] },
              },
              {
                id: "t-level",
                key: "level",
                type: "string",
                options: levelOptions,
                limitPart: { of: "t-qty", part: "level" },
              },
            ],
            mockData: [
              { id: "K1", unit: "kg", cap: 100, qty: 90 },
              { id: "K2", unit: "L", cap: 100, qty: 90 },
            ],
            useMockData: true,
          },
        ],
      }),
    );
    const homeId = g().getEntry(g().projectId).pageIds[0];
    const bodyId = g().getEntry(homeId).children[0];
    const list = (id, collection, value) =>
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: bodyId },
          entries: [
            {
              kind: "node",
              id,
              definitionId: h.palette.catalogPaletteDefinitionId(
                g().library,
                "GridList",
              ),
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
              binding: {
                collectionId: `data:collection:${collection}`,
                fieldMap: { value: `data:field:${value}` },
              },
            },
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
    list("project:node:wh-list", "warehouses", "w-id");
    list("project:node:rc-list", "receipts", "r-id");
    list("project:node:tk-list", "tanks", "t-id");
  });
  // (The Text in each row: written once, read per row.)
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = () => ws.runtime.graph;
    const C = h.commands;
    const node = (id, type, props) => ({
      kind: "node",
      id,
      definitionId: h.palette.catalogPaletteDefinitionId(g().library, type),
      children: [],
      props,
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    const repeated = (listId) =>
      g()
        .getEntry(listId)
        .descendantOverrides.find((o) => o.kind === "fillSlot")
        .childIds.find((child) => g().getEntry(child).repeat === true);
    const put = (parent, entry) =>
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: parent },
          entries: [entry],
          rootIds: [entry.id],
          newId: ws.newId,
        }),
      );
    const text = (value) => ({ children: { kind: "set", value } });
    put(
      repeated("project:node:wh-list"),
      node(
        "project:node:wh-sum",
        "Text",
        text("{#w-name} sum={#w-sum} n={#w-n}"),
      ),
    );
    put(
      repeated("project:node:rc-list"),
      node(
        "project:node:rc-text",
        "Text",
        text("{#r-id} at={#r-wh.#w-name} lv={#r-level}"),
      ),
    );
    put(
      repeated("project:node:tk-list"),
      node("project:node:tk-meter", "Meter", {
        value: { kind: "set", value: "{#t-qty}" },
      }),
    );
  });
  await page.waitForTimeout(1500);

  const canvasTexts = (suffix) =>
    page.evaluate(
      (end) =>
        [...window.__COMPOSITION_CATALOG__.workspace.root.canvasInputs.values()]
          .filter((record) => String(record.sourceId).endsWith(end))
          .map((record) => String(record.props?.children ?? "")),
      suffix,
    );
  const canvasWh = (await canvasTexts("wh-sum")).map(squash);
  const canvasRc = (await canvasTexts("rc-text")).map(squash);
  check(
    "g1.canvas",
    JSON.stringify(canvasWh) === JSON.stringify(WAREHOUSE_TEXTS) &&
      JSON.stringify(canvasRc) === JSON.stringify(RECEIPT_TEXTS),
    { canvasWh, canvasRc },
  );
  await page.screenshot({ path: `${OUT}/g1-canvas.png` });

  // The receipts list's Design panel says which keys are more than one row's.
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const list = [...ws.root.canvasInputs.values()].find(
      (record) => record.sourceId === "project:node:rc-list",
    );
    ws.session.select([
      { identity: list.id, target: ws.positionOfRecord(list.id).target },
    ]);
  });
  await page.waitForTimeout(500);
  await page
    .getByRole("button", { name: /^Design/ })
    .first()
    .click()
    .catch(() => {});
  await page.waitForTimeout(1200);
  const notice = page.getByText(/Keys more than one row holds/);
  const noticeText = (await notice.count())
    ? squash(await notice.first().textContent())
    : null;
  check(
    "g1.panel",
    !!noticeText &&
      /A \(2 rows\)/.test(noticeText) &&
      /^.*— 3 rows/.test(noticeText),
    noticeText,
  );
  await page.screenshot({ path: `${OUT}/g1-panel.png` });

  // A kg quantity's ceiling moved to a field in L: refused, nothing written.
  const refused = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const entry = g.getEntry("data:collection:receipts");
    const schema = entry.schema.map((field) =>
      field.id === "r-qty" ? { ...field, limit: { max: ["r-litres"] } } : field,
    );
    try {
      ws.execute(h.commands.setDataEntries({ puts: [{ ...entry, schema }] }));
      return { thrown: null };
    } catch (error) {
      return {
        thrown: error?.code ?? String(error),
        at: error?.message,
        kept: JSON.stringify(
          g
            .getEntry("data:collection:receipts")
            .schema.find((field) => field.id === "r-qty").limit,
        ),
      };
    }
  });
  check(
    "g2.refused",
    refused.thrown === "LIMIT_UNIT_MISMATCH" &&
      /qty\.limit\.max · kg · L$/.test(refused.at ?? "") &&
      refused.kept === JSON.stringify({ max: ["r-wh", "w-cap"] }),
    refused,
  );

  await page
    .getByRole("button", { name: /Compare mode/i })
    .first()
    .click();
  await page.locator("iframe#previewFrame").waitFor();
  await page.waitForTimeout(2500);
  const frame = page.frame({ url: /preview\.html/ });
  const previewTexts = (suffix) =>
    frame.evaluate(
      (end) =>
        [...document.querySelectorAll(`[data-catalog-id*="${end}"]`)].map(
          (el) => el.textContent,
        ),
      suffix,
    );
  const previewWh = (await previewTexts("project:node:wh-sum")).map(squash);
  const previewRc = (await previewTexts("project:node:rc-text")).map(squash);
  check(
    "g1.preview",
    JSON.stringify(previewWh) === JSON.stringify(WAREHOUSE_TEXTS) &&
      JSON.stringify(previewRc) === JSON.stringify(RECEIPT_TEXTS),
    { previewWh, previewRc },
  );
  const meters = await frame.evaluate(() =>
    [...document.querySelectorAll('[data-catalog-id*="project:node:tk-meter"]')]
      .map((el) =>
        el.matches('[role="meter"]') ? el : el.querySelector('[role="meter"]'),
      )
      .filter(Boolean)
      .map((m) => ({
        now: m.getAttribute("aria-valuenow"),
        variant: (/data-variant="([^"]*)"/.exec(m.outerHTML) ?? [])[1] ?? null,
      })),
  );
  check(
    "g3.meter",
    meters.length === 2 &&
      meters[0].variant === "positive" &&
      meters[1].variant === "informative",
    meters,
  );
  await page.screenshot({ path: `${OUT}/g1-g3-compare.png` });

  // g4.picker — the row form's reference picker lists every row holding a key (North · South both
  // under A, marked 「Ambiguous · 2」 — not the first of them), Bay's B unmarked. Picking South's A
  // stores A and leaves R4 unresolved (ADR-347 Decision 2 · 사용자 결정 1). Last: it moves R4.
  const dataButton = railButton(page, "datatable");
  if ((await dataButton.getAttribute("aria-pressed")) !== "true") {
    await dataButton.click();
    await page.waitForTimeout(900);
  }
  const dataPanel = page.locator('.panel-wrapper[data-panel="datatable"]');
  await dataPanel
    .locator(".datatable-tree-item")
    .filter({ hasText: /^Receipts$/ })
    .first()
    .click();
  await dataPanel.locator(".datagrid").waitFor({ timeout: 15000 });
  // (R4's ↗ — a reference cell is typed in place; the form is the row's.)
  await dataPanel
    .locator('.datagrid [data-row-index="3"][data-field-key="wh"]')
    .hover();
  await dataPanel
    .getByRole("button", { name: "Open row" })
    .nth(3)
    .click({ force: true });
  const rowForm = dataPanel.locator(".datatable-row-form");
  await rowForm.waitFor({ timeout: 10000 });
  // (Opened from ▾ with R4's B in the cell: every row, not the ones B matches — typing narrows.)
  await rowForm
    .locator("fieldset")
    .filter({ hasText: /^wh/ })
    .getByRole("button")
    .first()
    .click();
  const options = page.locator(".datatable-reference-popover [role='option']");
  await options.first().waitFor({ timeout: 10000 });
  const optionTexts = (await options.allTextContents()).map(squash);
  check(
    "g4.picker",
    JSON.stringify(optionTexts) ===
      JSON.stringify(["ANorthAmbiguous · 2", "ASouthAmbiguous · 2", "BBay"]),
    optionTexts,
  );
  await page.screenshot({ path: `${OUT}/g4-picker.png` });
  // Esc with the list open closes the list only — the form stays; ▾ again for the pick.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  check(
    "g4.escape",
    (await rowForm.count()) === 1 && !(await options.count()),
    {
      form: await rowForm.count(),
      options: await options.count(),
    },
  );
  await rowForm
    .locator("fieldset")
    .filter({ hasText: /^wh/ })
    .getByRole("button")
    .first()
    .click();
  await options.first().waitFor({ timeout: 10000 });
  await options.nth(1).click();
  await rowForm.getByRole("button", { name: "Save" }).click();
  await page.waitForTimeout(1200);
  const stored = await page.evaluate(
    () =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "data:collection:receipts",
      ).mockData[3].wh,
  );
  const r4 = (await canvasTexts("rc-text")).map(squash)[3];
  check("g4.picked", stored === "A" && r4 === "R4 at= lv=unknown", {
    stored,
    r4,
  });
  await page.screenshot({ path: `${OUT}/g4-picked.png` });
} catch (error) {
  check("run", false, String(error?.stack ?? error));
} finally {
  check("errors", errors.length === 0, errors);
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} PASS`);
  process.exit(failed.length ? 1 : 0);
}
