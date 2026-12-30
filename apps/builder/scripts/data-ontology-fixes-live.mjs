#!/usr/bin/env node
// docs/explanation/research/DATA_ONTOLOGY_2026-12.md 「먼저 고칠 세 가지」 — live in a real Builder.
// 1. A related-rows aggregate keeps the input field's constraints (ADR-341 Decision 1):
//   f1.canvas   — Engines sums its Mounts' qty (paired with each row's unit): e1 (2 kg + 3 L) is empty,
//                 e2 (5 kg) is 5, e3 (no mounts) is empty; a sum over a field that blocks aggregates is
//                 empty on every row; the count stays 2 · 1 · 0 (Canvas)
//   f1.preview  — the same cells in the Preview
//   f1.panel    — the list's Properties panel says how many related-row cells were left empty
// 2. A caution step read through a reference whose target is still loading is not 「normal」 (ADR-343
//    Decision 8): Store A (90 of 100) reads its caution from the Policies API, held back by the server:
//   f2.loading  — while it is held the grade is empty and the remaining 10 (Preview)
//   f2.loaded   — once it comes the grade is the caution (warn)
// 3. A server's children by parent carry the derived cells (ADR-342 §4.3 · ADR-343 Decision 6 · 8):
//    Locations from an API that answers a parent's children; W's children S (plain) and T (the server
//    gave its remaining · grade · count). A Tree's row label is a formula over those cells:
//   f3.children — opening W asks `parentOf=W`; S reads 15 · warn · 2 (computed), T 8 · action · 9 (the
//                 server's) — as W, read from the top answer, reads 15 · warn · 1
// 4. A Meter on an API row takes its colour from the row's grade cell — the server's (ADR-343 Decision 8):
//   f4.meter    — a Gauges list's Meter for G (85 of 100, caution at 80 %, server grade action) is negative,
//                 not notice
// 5. The same Locations read by a plain list beside the Tree (ADR-342 · ADR-325 Decision 6, user
//    decision 2026-12-14): the list shows every row (its own load), the Tree still asks by parent:
//   f5.shared   — the list reads W · S · T; the Tree's W is expandable and opening it asks parentOf=W
//   page errors 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/data-ontology-fixes-live.mjs [out-dir] [--headed]
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/data-ontology-fixes-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
// (The API: Policies answers when released; Locations answers the top level and W's children.)
let releasePolicies;
const policiesHeld = new Promise((resolve) => (releasePolicies = resolve));
const LOCATIONS = [
  { id: "W", parent: null, hasKids: true, qty: 85 },
  { id: "S", parent: "W", hasKids: false, qty: 85 },
  {
    id: "T",
    parent: "W",
    hasKids: false,
    qty: 85,
    left: 8,
    level: "action",
    count: 9,
  },
];
const asked = [];
const server = createServer(async (req, res) => {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
  };
  if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
  const url = new URL(req.url, "http://x");
  asked.push(`${url.pathname}${url.search}`);
  let items = [];
  if (url.pathname === "/policies") {
    await policiesHeld;
    items = [{ id: "P", warn: 80 }];
  } else if (url.pathname === "/gauges") {
    // (The grade is the server's: action — worked out here it would be warn.)
    items = [{ id: "G", qty: 85, level: "action" }];
  } else if (url.pathname === "/locations") {
    // (A plain request: every row. The top level · a parent's children: by parent.)
    const of = url.searchParams.get("parentOf");
    const top = url.searchParams.get("level") === "top";
    items =
      of || top
        ? LOCATIONS.filter((row) => (row.parent ?? null) === (of ?? null))
        : LOCATIONS;
  }
  res.writeHead(200, { "content-type": "application/json", ...cors });
  res.end(JSON.stringify({ items, total: items.length }));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const REMOTE = `http://127.0.0.1:${server.address().port}`;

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

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("data ontology fixes live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  // --- 1. Engines ← Mounts: a sum over a unit-paired qty, a sum over a blocked field, a count ---
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const C = h.commands;
    const from = { collectionId: "mounts", field: "f-mengine" };
    ws.execute(
      C.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:engines",
            name: "Engines",
            schema: [
              { id: "f-eid", key: "id", type: "string" },
              { id: "f-ename", key: "name", type: "string" },
              {
                id: "f-esum",
                key: "qtySum",
                type: "number",
                rollup: { from, fn: "sum", field: "f-mqty" },
              },
              {
                id: "f-ecode",
                key: "codeSum",
                type: "number",
                rollup: { from, fn: "sum", field: "f-mcode" },
              },
              {
                id: "f-en",
                key: "mountCount",
                type: "number",
                rollup: { from, fn: "count" },
              },
            ],
            mockData: [
              { id: "e1", name: "Alpha" },
              { id: "e2", name: "Beta" },
              { id: "e3", name: "Gamma" },
            ],
            useMockData: true,
          },
          {
            kind: "collection",
            id: "data:collection:mounts",
            name: "Mounts",
            schema: [
              { id: "f-mid", key: "id", type: "string" },
              {
                id: "f-mengine",
                key: "engine",
                type: "reference",
                reference: { collectionId: "engines", keyField: "f-eid" },
              },
              {
                id: "f-mqty",
                key: "qty",
                type: "number",
                unit: { fieldId: "f-munit" },
              },
              { id: "f-munit", key: "unit", type: "string" },
              { id: "f-mcode", key: "code", type: "number", aggregate: "none" },
            ],
            mockData: [
              { id: "m1", engine: "e1", qty: 2, unit: "kg", code: 11 },
              { id: "m2", engine: "e1", qty: 3, unit: "L", code: 12 },
              { id: "m3", engine: "e2", qty: 5, unit: "kg", code: 13 },
            ],
            useMockData: true,
          },
        ],
      }),
    );
    const homeId = g.getEntry(g.projectId).pageIds[0];
    const bodyId = g.getEntry(homeId).children[0];
    ws.execute(
      C.insertNodes({
        parent: { kind: "node", id: bodyId },
        entries: [
          {
            kind: "node",
            id: "project:node:sum-list",
            definitionId: h.palette.catalogPaletteDefinitionId(
              g.library,
              "GridList",
            ),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            binding: {
              collectionId: "data:collection:engines",
              fieldMap: {
                label: "data:field:f-ename",
                value: "data:field:f-eid",
              },
            },
          },
        ],
        rootIds: ["project:node:sum-list"],
        newId: ws.newId,
      }),
    );
    const item = g
      .getEntry("project:node:sum-list")
      .descendantOverrides.find((o) => o.kind === "fillSlot")
      .childIds.find((id) => g.getEntry(id).repeat === true);
    ws.execute(
      C.insertNodes({
        parent: { kind: "node", id: item },
        entries: [
          {
            kind: "node",
            id: "project:node:sum-text",
            definitionId: h.palette.catalogPaletteDefinitionId(
              g.library,
              "Text",
            ),
            children: [],
            props: {
              children: {
                kind: "set",
                value: "sum={#f-esum} code={#f-ecode} n={#f-en}",
              },
            },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: ["project:node:sum-text"],
        newId: ws.newId,
      }),
    );
  });
  await page.waitForTimeout(1200);
  const expected = ["sum= code= n=2", "sum=5 code= n=1", "sum= code= n=0"];
  const canvas = await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    // (Each row's copy of the Text — in row order, the records' order.)
    return [...ws.root.canvasInputs.values()]
      .filter((record) => String(record.sourceId).endsWith("sum-text"))
      .map((record) => String(record.props?.children ?? "").trim());
  });
  check(
    "f1.canvas",
    JSON.stringify(canvas) === JSON.stringify(expected),
    canvas,
  );

  // The list's Properties panel names the cells a constraint left empty.
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const list = [...ws.root.canvasInputs.values()].find(
      (record) => record.sourceId === "project:node:sum-list",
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
  const notice = page.getByText(/related-row calculations were left empty/);
  const noticeText = (await notice.count())
    ? await notice.first().textContent()
    : null;
  check(
    "f1.panel",
    !!noticeText && noticeText.startsWith("5 related-row"),
    noticeText,
  );
  await page.screenshot({ path: `${OUT}/f1-panel.png` });

  // --- 2 · 3. API collections: Policies (held) behind Store's caution, Locations by parent ---
  const ids = await page.evaluate(
    ({ remote }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const g = () => ws.runtime.graph;
      const C = h.commands;
      const endpoint = (id, path, target, extra = {}) => ({
        kind: "endpoint",
        id: `data:endpoint:${id}`,
        name: id,
        method: "GET",
        serverId: "data:apiServer:api",
        path,
        headers: [],
        queryParams: [],
        bodyType: "none",
        bodyTemplate: "",
        responseMapping: { dataPath: "items", totalPath: "total" },
        targetCollectionId: `data:collection:${target}`,
        executionMode: "client",
        ...extra,
      });
      const levelOptions = ["normal", "warn", "action", "unknown", "over"].map(
        (value) => ({ value }),
      );
      ws.execute(
        C.setDataEntries({
          puts: [
            {
              kind: "apiServer",
              id: "data:apiServer:api",
              name: "api",
              key: "api",
              baseUrl: remote,
              credentials: "same-origin",
            },

            {
              kind: "collection",
              id: "data:collection:policies",
              name: "Policies",
              keyField: "f-pid",
              schema: [
                { id: "f-pid", key: "id", type: "string" },
                { id: "f-pwarn", key: "warn", type: "number" },
              ],
              mockData: [],
              useMockData: false,
            },
            endpoint("policies", "/policies", "policies"),
            {
              kind: "collection",
              id: "data:collection:store",
              name: "Store",
              keyField: "f-sid",
              schema: [
                { id: "f-sid", key: "id", type: "string" },
                {
                  id: "f-spolicy",
                  key: "policy",
                  type: "reference",
                  reference: { collectionId: "policies", keyField: "f-pid" },
                },
                {
                  id: "f-sqty",
                  key: "qty",
                  type: "number",
                  limit: { max: 100, warn: { at: ["f-spolicy", "f-pwarn"] } },
                },
                {
                  id: "f-slevel",
                  key: "level",
                  type: "string",
                  options: levelOptions,
                  limitPart: { of: "f-sqty", part: "level" },
                },
                {
                  id: "f-sleft",
                  key: "left",
                  type: "number",
                  limitPart: { of: "f-sqty", part: "remaining" },
                },
              ],
              mockData: [{ id: "A", policy: "P", qty: 90 }],
              useMockData: true,
            },
            {
              kind: "collection",
              id: "data:collection:locations",
              name: "Locations",
              keyField: "f-lid",
              schema: [
                { id: "f-lid", key: "id", type: "string" },
                {
                  id: "f-lparent",
                  key: "parent",
                  type: "reference",
                  reference: {
                    collectionId: "locations",
                    keyField: "f-lid",
                    hierarchy: {
                      name: "Location",
                      kind: "containment",
                      hasChildren: "f-lkids",
                    },
                  },
                },
                { id: "f-lkids", key: "hasKids", type: "boolean" },
                {
                  id: "f-lqty",
                  key: "qty",
                  type: "number",
                  limit: { max: 100, warn: { at: 80, as: "percent" } },
                },
                {
                  id: "f-lleft",
                  key: "left",
                  type: "number",
                  limitPart: { of: "f-lqty", part: "remaining" },
                },
                {
                  id: "f-llevel",
                  key: "level",
                  type: "string",
                  options: levelOptions,
                  limitPart: { of: "f-lqty", part: "level" },
                },
                {
                  id: "f-lcount",
                  key: "count",
                  type: "number",
                  rollup: {
                    from: { collectionId: "packages", field: "f-kloc" },
                    fn: "count",
                  },
                },
                // (The row's label: id · remaining · grade · count — a formula reads them after them.)
                {
                  id: "f-llabel",
                  key: "label",
                  type: "string",
                  formula:
                    "'f-lid' & \" \" & 'f-lleft' & \" \" & 'f-llevel' & \" \" & 'f-lcount'",
                },
              ],
              mockData: [],
              useMockData: false,
            },
            {
              kind: "collection",
              id: "data:collection:gauges",
              name: "Gauges",
              keyField: "f-gid",
              schema: [
                { id: "f-gid", key: "id", type: "string" },
                {
                  id: "f-gqty",
                  key: "qty",
                  type: "number",
                  limit: { max: 100, warn: { at: 80, as: "percent" } },
                },
                {
                  id: "f-glevel",
                  key: "level",
                  type: "string",
                  options: levelOptions,
                  limitPart: { of: "f-gqty", part: "level" },
                },
              ],
              mockData: [],
              useMockData: false,
            },
            endpoint("gauges", "/gauges", "gauges"),
            endpoint("locations", "/locations", "locations", {
              responseMapping: {
                dataPath: "items",
                totalPath: "total",
                keysUnique: true,
              },
              querySerialization: {
                kind: "suffix",
                pageSize: 50,
                childParentParams: { parent: "parentOf" },
                childTopParam: { name: "level", value: { parent: "top" } },
              },
            }),
            {
              kind: "collection",
              id: "data:collection:packages",
              name: "Packages",
              keyField: "f-kid",
              schema: [
                { id: "f-kid", key: "id", type: "string" },
                {
                  id: "f-kloc",
                  key: "loc",
                  type: "reference",
                  reference: { collectionId: "locations", keyField: "f-lid" },
                },
              ],
              mockData: [
                { id: "1", loc: "W" },
                { id: "2", loc: "S" },
                { id: "3", loc: "S" },
              ],
              useMockData: true,
            },
          ],
        }),
      );
      const home = g().getEntry(g().getEntry(g().projectId).pageIds[0]);
      const add = (type) => {
        const plan = h.palette.catalogPaletteInsertPlan(
          {
            graph: g(),
            records: ws.root.domInputs,
            selection: () => [],
            itemOfRecord: (i) => ws.itemOfRecord(i),
            pageContent: () => ({ kind: "node", id: home.children[0] }),
            newId: ws.newId,
          },
          type,
        );
        ws.execute(plan.command);
        return plan.id;
      };
      const bind = (id, collectionId, name, fieldMap) =>
        ws.execute(
          h.binding.catalogBindingCommand(
            [{ kind: "node", id }],
            h.binding.catalogBindingRef({
              source: "dataTable",
              collectionId,
              name,
              ...(fieldMap ? { fieldMap } : {}),
            }),
            ws.newId,
          ),
        );
      // Store: a list whose row text reads the grade and the remaining.
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: home.children[0] },
          entries: [
            {
              kind: "node",
              id: "project:node:store-list",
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
                collectionId: "data:collection:store",
                fieldMap: { value: "data:field:f-sid" },
              },
            },
          ],
          rootIds: ["project:node:store-list"],
          newId: ws.newId,
        }),
      );
      const storeItem = g()
        .getEntry("project:node:store-list")
        .descendantOverrides.find((o) => o.kind === "fillSlot")
        .childIds.find((id) => g().getEntry(id).repeat === true);
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: storeItem },
          entries: [
            {
              kind: "node",
              id: "project:node:store-text",
              definitionId: h.palette.catalogPaletteDefinitionId(
                g().library,
                "Text",
              ),
              children: [],
              props: {
                children: {
                  kind: "set",
                  value: "grade=[{#f-slevel}] left={#f-sleft}",
                },
              },
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: ["project:node:store-text"],
          newId: ws.newId,
        }),
      );
      // Locations: a Tree bound to it — a row's label is the formula over its derived cells.
      const table = add("Tree");
      ws.execute(
        h.binding.catalogBindingCommand(
          [{ kind: "node", id: table }],
          h.binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "locations",
            name: "Locations",
            fieldMap: {
              value: "f-lid",
              label: "f-llabel",
              parentId: "f-lparent",
            },
          }),
          ws.newId,
        ),
      );
      // Gauges: a list whose row holds a Meter of the value field.
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: home.children[0] },
          entries: [
            {
              kind: "node",
              id: "project:node:loc-list",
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
                collectionId: "data:collection:gauges",
                fieldMap: { value: "data:field:f-gid" },
              },
            },
          ],
          rootIds: ["project:node:loc-list"],
          newId: ws.newId,
        }),
      );
      const locItem = g()
        .getEntry("project:node:loc-list")
        .descendantOverrides.find((o) => o.kind === "fillSlot")
        .childIds.find((id) => g().getEntry(id).repeat === true);
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: locItem },
          entries: [
            {
              kind: "node",
              id: "project:node:loc-meter",
              definitionId: h.palette.catalogPaletteDefinitionId(
                g().library,
                "Meter",
              ),
              children: [],
              props: { value: { kind: "set", value: "{#f-gqty}" } },
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: ["project:node:loc-meter"],
          newId: ws.newId,
        }),
      );
      // Locations again: a plain list beside the Tree (the collection's own load).
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: home.children[0] },
          entries: [
            {
              kind: "node",
              id: "project:node:loc-plain",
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
                collectionId: "data:collection:locations",
                fieldMap: {
                  value: "data:field:f-lid",
                  label: "data:field:f-lid",
                },
              },
            },
          ],
          rootIds: ["project:node:loc-plain"],
          newId: ws.newId,
        }),
      );
      return { table };
    },
    { remote: REMOTE },
  );
  await page.waitForTimeout(1200);

  await page
    .getByRole("button", { name: /Compare mode/i })
    .first()
    .click();
  await page.locator("iframe#previewFrame").waitFor();
  await page.waitForTimeout(2500);
  const preview = await page
    .frame({ url: /preview\.html/ })
    .evaluate(() =>
      [
        ...document.querySelectorAll(
          '[data-catalog-id*="project:node:sum-text"]',
        ),
      ].map((r) => r.textContent.trim()),
    );
  check(
    "f1.preview",
    JSON.stringify(preview) === JSON.stringify(expected),
    preview,
  );
  await page.screenshot({ path: `${OUT}/f1-compare.png` });

  const frame = page.frame({ url: /preview\.html/ });
  const storeText = () =>
    frame.evaluate(() =>
      [
        ...document.querySelectorAll(
          '[data-catalog-id*="project:node:store-text"]',
        ),
      ].map((r) => r.textContent.trim()),
    );
  const loading = await storeText();
  check(
    "f2.loading",
    JSON.stringify(loading) === JSON.stringify(["grade=[] left=10"]),
    loading,
  );
  releasePolicies();
  await page.waitForTimeout(2500);
  const loaded = await storeText();
  check(
    "f2.loaded",
    JSON.stringify(loaded) === JSON.stringify(["grade=[warn] left=10"]),
    loaded,
  );

  const tableRows = () =>
    frame.evaluate(
      (id) =>
        [
          ...document.querySelectorAll(
            `[data-catalog-id$="::${id}"] [role="row"]`,
          ),
        ].map((row) => [row.getAttribute("data-key"), row.textContent.trim()]),
      ids.table,
    );
  const top = await tableRows();
  await page.screenshot({ path: `${OUT}/f3-before.png` });
  await frame
    .locator(
      `[data-catalog-id$="::${ids.table}"] [role="row"][data-key="W"] [slot="chevron"]`,
    )
    .click({ timeout: 8000 })
    .catch((error) => {
      throw new Error(
        `${error.message}\nrows before: ${JSON.stringify(top)}\nasked: ${JSON.stringify(asked)}`,
      );
    });
  await page.waitForTimeout(2000);
  const rows = await tableRows();
  const of = (key) => rows.find((row) => row[0] === key)?.[1] ?? "";
  const plain = await frame.evaluate(() =>
    [
      ...document.querySelectorAll(
        '[data-catalog-id*="project:node:loc-plain"] [role="row"]',
      ),
    ].map((row) => row.textContent.trim()),
  );
  check(
    "f5.shared",
    // (A row's text is its title — the formula field `label`: its first word is the id.)
    JSON.stringify(plain.map((text) => text.split(" ")[0])) ===
      JSON.stringify(["W", "S", "T"]) &&
      asked.includes("/locations?parentOf=W&_page=1&_limit=50") &&
      rows.length === 3,
    { plain, rows: rows.map((row) => row[0]) },
  );
  check(
    "f3.children",
    of("W") === "W 15 warn 1" &&
      of("S") === "S 15 warn 2" &&
      of("T") === "T 8 action 9",
    { S: of("S"), T: of("T"), rows, asked },
  );
  await page.screenshot({ path: `${OUT}/f2-f3-compare.png` });

  const meters = await frame.evaluate(() =>
    [
      ...document.querySelectorAll(
        '[data-catalog-id*="project:node:loc-meter"]',
      ),
    ]
      .map((el) =>
        el.matches('[role="meter"]') ? el : el.querySelector('[role="meter"]'),
      )
      .filter(Boolean)
      .map((m) => ({
        now: m.getAttribute("aria-valuenow"),
        max: m.getAttribute("aria-valuemax"),
        variant: (/data-variant="([^"]*)"/.exec(m.outerHTML) ?? [])[1] ?? null,
      })),
  );
  check(
    "f4.meter",
    meters.length === 1 &&
      meters[0].now === "85" &&
      meters[0].max === "100" &&
      meters[0].variant === "negative",
    meters,
  );
} catch (error) {
  check("run", false, String(error?.stack ?? error));
} finally {
  check("errors", errors.length === 0, errors);
  await browser.close();
  server.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} PASS`);
  process.exit(failed.length ? 1 : 0);
}
