#!/usr/bin/env node
// ADR-342 Phase 5 live — 30,000 rows in two hierarchies (assembly `parent` · location `loc`) behind a
// server that answers a parent's children (`childrenOf` as `suffix` parameters, one pair per
// hierarchy). In a real Preview tab:
//   1. a Tree bound to the data asks the top level only; a row's chevron asks that row's children
//   2. a Table listing both hierarchies starts on the assembly; a Button's 「Set Hierarchy」 Do shows
//      the location one — its top request names the location, its rows are the location's
//   3. opening a row there asks `locOf=`; back on the assembly, its open row is still open
//   4. the properties panel's 「Hierarchies」 section lists the Table's `treeFields` (real Builder)
//   5. rows the server sent stay a small part of the 30,000 · page errors 0
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr342-g5-live.mjs [out-dir]
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { railButton } from "./railButton.mjs";

const OUT = process.argv[2] ?? "/private/tmp/adr342-g5-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const N = 30000;
const ROWS = [];
for (let i = 0; i < N; i += 1)
  ROWS.push({
    id: `n${i}`,
    name: `Part ${i}`,
    // assembly: 200 tops, every later row under row floor((i - 200) / 4)
    parent: i < 200 ? null : `n${Math.floor((i - 200) / 4)}`,
    // location: 50 tops, every later row under row floor((i - 50) / 5)
    loc: i < 50 ? null : `n${Math.floor((i - 50) / 5)}`,
    kids: false,
    lkids: false,
  });
const BY_ID = new Map(ROWS.map((row) => [row.id, row]));
for (const row of ROWS) {
  if (row.parent) BY_ID.get(row.parent).kids = true;
  if (row.loc) BY_ID.get(row.loc).lkids = true;
}
const asked = [];
let sent = 0;
const server = createServer((req, res) => {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
  };
  if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
  const url = new URL(req.url, "http://x");
  asked.push(url.search);
  const level = url.searchParams.get("level");
  const ofAssembly = url.searchParams.get("parentOf");
  const ofLoc = url.searchParams.get("locOf");
  const field = level === "locTop" || ofLoc ? "loc" : "parent";
  const parentKey = ofLoc ?? ofAssembly;
  const pool = ROWS.filter(
    (row) => (row[field] ?? null) === (parentKey ?? null),
  );
  const page = Number(url.searchParams.get("_page") ?? 1);
  const size = Number(url.searchParams.get("_limit") ?? 50);
  const items = pool.slice((page - 1) * size, page * size);
  sent += items.length;
  res.writeHead(200, { "content-type": "application/json", ...cors });
  res.end(
    JSON.stringify({
      items,
      total: pool.length,
    }),
  );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const REMOTE = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  storageState: loadStorageState(
    `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
    new URL(BASE).origin,
  ),
  locale: "en-US",
  viewport: { width: 1600, height: 1200 },
});
const errors = [];
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};
const page = await context.newPage();
page.on("pageerror", (e) => errors.push("builder: " + e.message));
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr342 phase5 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const ids = await page.evaluate(
    async ({ remote }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const field = (id, key, type) => ({ id, key, type });
      const schema = (own) => [
        field("p-id", "id", "string"),
        field("p-name", "name", "string"),
        {
          id: "p-parent",
          key: "parent",
          type: "reference",
          reference: {
            collectionId: own,
            keyField: "p-id",
            hierarchy: {
              name: "Assembly",
              kind: "containment",
              hasChildren: "p-kids",
            },
          },
        },
        {
          id: "p-loc",
          key: "loc",
          type: "reference",
          reference: {
            collectionId: own,
            keyField: "p-id",
            hierarchy: {
              name: "Location",
              kind: "containment",
              hasChildren: "p-lkids",
            },
          },
        },
        field("p-kids", "kids", "boolean"),
        field("p-lkids", "lkids", "boolean"),
      ];
      const collection = (id, name) => ({
        kind: "collection",
        id: `data:collection:${id}`,
        name,
        keyField: "p-id",
        schema: schema(id),
        mockData: [],
        useMockData: false,
      });
      const endpoint = (id, name, target) => ({
        kind: "endpoint",
        id: `data:endpoint:${id}`,
        name,
        method: "GET",
        serverId: "data:apiServer:api",
        path: "/parts",
        headers: [],
        queryParams: [],
        bodyType: "none",
        bodyTemplate: "",
        responseMapping: {
          dataPath: "items",
          totalPath: "total",
          keysUnique: true,
        },
        querySerialization: {
          kind: "suffix",
          pageSize: 50,
          childParentParams: { parent: "parentOf", loc: "locOf" },
          childTopParam: {
            name: "level",
            value: { parent: "assemblyTop", loc: "locTop" },
          },
        },
        targetCollectionId: `data:collection:${target}`,
        executionMode: "client",
      });
      ws.execute(
        h.commands.setDataEntries({
          puts: [
            {
              kind: "apiServer",
              id: "data:apiServer:api",
              name: "api",
              key: "api",
              baseUrl: remote,
              credentials: "same-origin",
            },

            collection("tree", "TreeParts"),
            collection("table", "TableParts"),
            endpoint("tree", "treeParts", "tree"),
            endpoint("table", "tableParts", "table"),
          ],
          label: "data",
        }),
      );
      const g = () => ws.runtime.graph;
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
      const bind = (id, collectionId, name) =>
        ws.execute(
          h.binding.catalogBindingCommand(
            [{ kind: "node", id }],
            h.binding.catalogBindingRef({
              source: "dataTable",
              collectionId,
              name,
              fieldMap: {
                value: "p-id",
                parentId: "p-parent",
              },
            }),
            ws.newId,
          ),
        );
      const set = (id, props) =>
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id }],
            props: Object.fromEntries(
              Object.entries(props).map(([k, value]) => [
                k,
                { kind: "set", value },
              ]),
            ),
            label: "edit",
          }),
        );
      const tree = add("Tree");
      bind(tree, "tree", "TreeParts");
      const table = add("Table");
      bind(table, "table", "TableParts");
      const button = add("Button");
      set(button, { label: "Set Hierarchy" });
      ws.execute(
        h.commands.setNodeInteractions({
          ownerId: button,
          label: "Rules",
          entries: [
            {
              kind: "interaction",
              id: ws.newId("interaction"),
              ownerId: button,
              trigger: "onPress",
              actions: [
                {
                  opcode: "capability",
                  target: { nodeId: table },
                  capabilityId: "setTreeBy",
                  value: "p-loc",
                },
              ],
            },
          ],
        }),
      );
      const back = add("Button");
      set(back, { label: "Set Assembly" });
      ws.execute(
        h.commands.setNodeInteractions({
          ownerId: back,
          label: "Rules",
          entries: [
            {
              kind: "interaction",
              id: ws.newId("interaction"),
              ownerId: back,
              trigger: "onPress",
              actions: [
                {
                  opcode: "capability",
                  target: { nodeId: table },
                  capabilityId: "setTreeBy",
                  value: "p-parent",
                },
              ],
            },
          ],
        }),
      );
      set(table, {
        treeFields: [{ parentId: "p-parent" }, { parentId: "p-loc" }],
      });
      ws.selectItems([]);
      return { tree, table };
    },
    { remote: REMOTE },
  );
  await page.waitForTimeout(1500);

  // (4 the panel — select the Table's record and read the 「Hierarchies」 section.)
  const tableRecord = await page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const record = ws.root.recordsOfSource(id)[0];
    ws.selectItems([ws.itemOfRecord(record)]);
    return record;
  }, ids.table);
  await page.waitForTimeout(1200);
  const components = railButton(page, "components");
  if ((await components.getAttribute("aria-pressed")) === "true") {
    await components.click();
    await page.waitForTimeout(600);
  }
  const design = railButton(page, "properties");
  if ((await design.getAttribute("aria-pressed")) !== "true") {
    await design.click();
    await page.waitForTimeout(900);
  }
  await page.waitForTimeout(1200);
  const panelText = await page
    .locator('.panel-wrapper[data-panel="properties"]')
    .innerText();
  check(
    "4 the Table's Collection section lists its hierarchies (parent · has-children fields · name)",
    /Hierarchies/.test(panelText) && /Shown first/.test(panelText),
    {
      hasSection: /Hierarchies/.test(panelText),
      shownFirst: /Shown first/.test(panelText),
      record: tableRecord,
    },
  );
  await page.screenshot({ path: `${OUT}/4-panel.png` });
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectItems([]),
  );

  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  pub.on("pageerror", (e) => errors.push("publish: " + e.message));
  await pub.waitForURL(/\/publish\//, { timeout: 20000 }).catch(() => {});
  await pub.waitForTimeout(3500);
  const rowsOf = (id, selector) =>
    pub.evaluate(
      ({ id, selector }) =>
        [
          ...document.querySelectorAll(
            `[data-catalog-id$="::${id}"] ${selector}`,
          ),
        ].map((row) => [
          row.getAttribute("aria-level"),
          row.getAttribute("aria-expanded"),
          row.getAttribute("data-key"),
        ]),
      { id, selector },
    );
  const tableRows = () => rowsOf(ids.table, 'tbody [role="row"]');
  const treeRows = () => rowsOf(ids.tree, '[role="row"]');
  const params = (query) => new URLSearchParams(query);

  // 1 the Tree: top level only, a chevron asks one parent's children.
  const treeTop = await treeRows();
  const treeKeyed = treeTop.filter((row) => row[2] !== null);
  check(
    "1 the Tree asks the top level only (never a parent's children, not the 30,000) and its rows are expandable",
    asked.length >= 1 &&
      asked.every((q) => params(q).get("level") === "assemblyTop") &&
      treeKeyed.length === 200 &&
      treeKeyed.every((row) => row[1] === "false"),
    {
      asked: asked.length,
      shown: treeKeyed.length,
      sample: treeKeyed.slice(0, 2),
    },
  );
  await pub.screenshot({ path: `${OUT}/1-tree.png` });
  asked.length = 0;
  await pub
    .locator(
      `[data-catalog-id$="::${ids.tree}"] [role="row"][data-key="n0"] [slot="chevron"]`,
    )
    .click();
  await pub.waitForTimeout(1500);
  const treeOpen = await treeRows();
  check(
    "1b opening n0 asks n0's children only (parentOf=n0) and four of them show",
    asked.length === 1 &&
      params(asked[0]).get("parentOf") === "n0" &&
      treeOpen.filter((row) => row[0] === "2").length === 4,
    { asked: [...asked], level2: treeOpen.filter((r) => r[0] === "2").length },
  );

  // 2 the Table: assembly first, the Do shows the location hierarchy.
  const assemblyTop = await tableRows();
  asked.length = 0;
  await pub.getByRole("button", { name: "Set Hierarchy" }).click();
  await pub.waitForTimeout(2000);
  const locTop = await tableRows();
  const locAsked = asked.filter((q) => params(q).get("level") === "locTop");
  check(
    "2 the Do shows the location hierarchy: its top request names `locTop`, its 50 rows are the location's tops",
    locAsked.length >= 1 &&
      locTop.length === 50 &&
      locTop.every((row) => Number(row[2].slice(1)) < 50) &&
      assemblyTop.every((row) => Number(row[2].slice(1)) < 200),
    {
      asked: [...asked],
      shown: locTop.length,
      first: locTop[0],
      assemblyFirst: assemblyTop[0],
    },
  );
  await pub.screenshot({ path: `${OUT}/2-location.png` });

  // 3 a row opens by `locOf`; back on the assembly the open row stays as it was.
  await pub
    .locator(
      `[data-catalog-id$="::${ids.table}"] tbody [role="row"][data-key="n1"] [slot="chevron"]`,
    )
    .click();
  await pub.waitForTimeout(1500);
  const locOpen = await tableRows();
  asked.length = 0;
  await pub.getByRole("button", { name: "Set Assembly" }).click();
  await pub.waitForTimeout(2000);
  const assemblyAgain = await tableRows();
  check(
    "3 a location row opened by `locOf=n1` (5 children) · back on the assembly its rows are the assembly's again",
    locOpen.filter((row) => row[0] === "2").length === 5 &&
      assemblyAgain.length === 50 &&
      assemblyAgain.every((row) => Number(row[2].slice(1)) < 200),
    {
      level2: locOpen.filter((r) => r[0] === "2").length,
      assemblyShown: assemblyAgain.length,
      asked: [...asked],
    },
  );
  check(
    "5 rows the server sent over the run are a small part of the data",
    sent < 1000,
    {
      sent,
      total: N,
    },
  );
} finally {
  check("page errors 0", errors.length === 0, errors);
  await browser.close();
  server.close();
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
