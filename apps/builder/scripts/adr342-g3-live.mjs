#!/usr/bin/env node
// ADR-342 Phase 3 live — a parts hierarchy of 30,000 rows (top 200, depth 5) behind a parameter server
// (`GET /parts?level=top` · `?parentOf=<key>`, `_page` · `_limit`). A Table bound by `parentId` +
// `hasChildren` is opened in a real Preview tab; its requests are read from the server's own log:
//   1. the page asks the top level only — never the whole data
//   2. opening a parent asks that parent's children (one request, its key) and shows them one level in
//   3. opening a child asks that child's; a leaf is never asked, an unopened parent is never asked
//   4. the rows the server was asked to send stay a small part of the 30,000
//   page errors 0.
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr342-g3-live.mjs [out-dir]
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/adr342-g3-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
// 200 tops; each part has 4 children until 30,000 rows exist (depth ≤ 5).
const ROWS = [];
{
  const queue = [];
  for (let i = 0; i < 200; i += 1) {
    const row = {
      id: `n${ROWS.length}`,
      name: `Part ${ROWS.length}`,
      parent: null,
      kids: false,
      depth: 1,
    };
    ROWS.push(row);
    queue.push(row);
  }
  while (ROWS.length < 30000 && queue.length) {
    const parent = queue.shift();
    if (parent.depth >= 5) continue;
    for (let k = 0; k < 4 && ROWS.length < 30000; k += 1) {
      const row = {
        id: `n${ROWS.length}`,
        name: `Part ${ROWS.length}`,
        parent: parent.id,
        kids: false,
        depth: parent.depth + 1,
      };
      ROWS.push(row);
      queue.push(row);
      parent.kids = true;
    }
  }
}
const BY_PARENT = new Map();
for (const row of ROWS) {
  const list = BY_PARENT.get(row.parent ?? "") ?? [];
  list.push(row);
  BY_PARENT.set(row.parent ?? "", list);
}
const asked = [];
let sent = 0;
let failOnce = true;
const server = createServer((req, res) => {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
  };
  if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
  const url = new URL(req.url, "http://x");
  asked.push(url.search);
  const of = url.searchParams.get("parentOf");
  const top = url.searchParams.get("level") === "top" || !of;
  // Keep the normal branches intact. n1 fails once, n2 receives another parent's rows.
  if (of === "n1" && failOnce) {
    failOnce = false;
    return void res.writeHead(503, cors).end();
  }
  const pool = BY_PARENT.get(top ? "" : of === "n2" ? "n3" : of) ?? [];
  const page = Number(url.searchParams.get("_page") ?? 1);
  const size = Number(url.searchParams.get("_limit") ?? 50);
  const items = pool
    .slice((page - 1) * size, page * size)
    .map(({ depth, ...row }) => row);
  sent += items.length;
  res.writeHead(200, { "content-type": "application/json", ...cors });
  res.end(JSON.stringify({ items, total: pool.length }));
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
  await page.keyboard.type("adr342 hierarchy live");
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
      ws.execute(
        h.commands.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:parts",
              name: "Parts",
              keyField: "p-id",
              schema: [
                field("p-id", "id", "string"),
                field("p-name", "name", "string"),
                {
                  id: "p-parent",
                  key: "parent",
                  type: "reference",
                  reference: {
                    collectionId: "parts",
                    keyField: "p-id",
                    hierarchy: {
                      name: "Assembly",
                      kind: "containment",
                      hasChildren: "p-kids",
                    },
                  },
                },
                field("p-kids", "kids", "boolean"),
              ],
              mockData: [],
              useMockData: false,
            },
            {
              kind: "apiServer",
              id: "data:apiServer:api",
              name: "api",
              key: "api",
              baseUrl: remote,
              credentials: "same-origin",
            },
            {
              kind: "endpoint",
              id: "data:endpoint:parts",
              name: "parts",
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
                childParentParams: { parent: "parentOf" },
                childTopParam: { name: "level", value: "top" },
              },
              targetCollectionId: "data:collection:parts",
              executionMode: "client",
            },
          ],
          label: "data",
        }),
      );
      const g = () => ws.runtime.graph;
      const home = g().getEntry(g().getEntry(g().projectId).pageIds[0]);
      const plan = h.palette.catalogPaletteInsertPlan(
        {
          graph: g(),
          records: ws.root.domInputs,
          selection: () => [],
          itemOfRecord: (i) => ws.itemOfRecord(i),
          pageContent: () => ({ kind: "node", id: home.children[0] }),
          newId: ws.newId,
        },
        "Table",
      );
      ws.execute(plan.command);
      ws.execute(
        h.binding.catalogBindingCommand(
          [{ kind: "node", id: plan.id }],
          h.binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "parts",
            name: "Parts",
            fieldMap: {
              value: "p-id",
              parentId: "p-parent",
            },
          }),
          ws.newId,
        ),
      );
      const within = (rule) => {
        const out = [];
        const walk = (rid) => {
          const r = ws.root.domInputs.get(rid);
          if (!r) return;
          if (r.ruleId === rule) out.push(r);
          else r.children.forEach(walk);
        };
        walk(ws.root.recordsOfSource(plan.id)[0]);
        return out;
      };
      const edit = (record, props) =>
        ws.execute(
          h.commands.setFields({
            targets: [ws.positionOfRecord(record.id).target],
            props: Object.fromEntries(
              Object.entries(props).map(([k, value]) => [
                k,
                { kind: "set", value },
              ]),
            ),
            label: "edit",
          }),
        );
      const column = (at) => within("Column").slice(-3)[at];
      [
        ["name", "Name"],
        ["id", "Id"],
        ["parent", "Parent"],
      ].forEach(([key, children], at) => edit(column(at), { key, children }));
      const heads = within("Column").length;
      within("Cell")
        .slice(0, heads)
        .slice(-3)
        .map((r) => ws.positionOfRecord(r.id).target)
        .forEach((target, at) =>
          ws.execute(
            h.commands.setFields({
              targets: [target],
              props: {
                children: {
                  kind: "set",
                  value: `{#p-${["name", "id", "parent"][at]}}`,
                },
              },
              label: "Cell",
            }),
          ),
        );
      return { table: plan.id };
    },
    { remote: REMOTE },
  );
  await page.waitForTimeout(1500);
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  pub.on("pageerror", (e) => errors.push("publish: " + e.message));
  await pub.waitForURL(/\/publish\//, { timeout: 20000 }).catch(() => {});
  await pub.waitForTimeout(3000);
  const rows = () =>
    pub.evaluate(
      (id) =>
        [
          ...document.querySelectorAll(
            `[data-catalog-id$="::${id}"] tbody [role="row"]`,
          ),
        ].map((row) => [
          row.getAttribute("aria-level"),
          row.getAttribute("aria-expanded"),
          row
            .querySelector('[role="rowheader"],[role="gridcell"]')
            ?.textContent?.trim(),
        ]),
      ids.table,
    );
  const is = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const first = await rows();
  check(
    "1 the page asks the top level only (`?level=top&_page=1&_limit=50`) — the rows sent stay a small part of 30,000",
    asked[0] === "?level=top&_page=1&_limit=50" &&
      asked.every((q) => q.startsWith("?level=top")) &&
      sent <= 400 &&
      first.length > 0 &&
      first.every((row) => row[0] === "1"),
    { asked: [...asked], sent, rows: first.length },
  );
  await pub.screenshot({ path: `${OUT}/1-top.png` });

  const topWithKids = ROWS.find((row) => row.parent === null && row.kids);
  asked.length = 0;
  const before = sent;
  const started = Date.now();
  await pub
    .locator(
      `[data-catalog-id$="::${ids.table}"] tbody [role="row"][data-key="${topWithKids.id}"] [slot="chevron"]`,
    )
    .click();
  await pub.waitForTimeout(1500);
  const afterOpen = await rows();
  const kids = BY_PARENT.get(topWithKids.id);
  check(
    "2 opening a parent asks that parent's children once (`?parentOf=<key>`) and shows them one level in",
    is(asked, [`?parentOf=${topWithKids.id}&_page=1&_limit=50`]) &&
      sent - before === kids.length &&
      afterOpen.filter((row) => row[0] === "2").length === kids.length &&
      Date.now() - started < 4000,
    {
      asked: [...asked],
      sentNow: sent - before,
      level2: afterOpen.filter((r) => r[0] === "2").length,
      expected: kids.length,
    },
  );
  await pub.screenshot({ path: `${OUT}/2-opened.png` });

  const kidWithKids = kids.find((row) => row.kids);
  asked.length = 0;
  await pub
    .locator(
      `[data-catalog-id$="::${ids.table}"] tbody [role="row"][data-key="${kidWithKids.id}"] [slot="chevron"]`,
    )
    .click();
  await pub.waitForTimeout(1500);
  const deeper = await rows();
  check(
    "3 opening a child asks that child's only — a leaf · an unopened parent is never asked",
    is(asked, [`?parentOf=${kidWithKids.id}&_page=1&_limit=50`]) &&
      deeper.some((row) => row[0] === "3"),
    { asked: [...asked], levels: [...new Set(deeper.map((r) => r[0]))] },
  );
  await pub.screenshot({ path: `${OUT}/3-deeper.png` });
  const row = (key) =>
    pub.locator(
      `[data-catalog-id$="::${ids.table}"] tbody [role="row"][data-key="${key}"]`,
    );
  const expand = (key) => row(key).locator('[slot="chevron"]').click();
  asked.length = 0;
  await expand("n1");
  await row("n1").getByRole("status").waitFor();
  const failed = await row("n1").textContent();
  await expand("n1");
  await row("n204").waitFor();
  check(
    "a failed child request retries on the next click",
    /failed|실패/i.test(failed) &&
      asked.filter((q) => q.startsWith("?parentOf=n1&")).length === 2 &&
      (await row("n1").getByRole("status").count()) === 0,
    { failed, asked: [...asked] },
  );
  await expand("n2");
  await row("n2").getByRole("status").waitFor();
  const mismatch = await row("n2").textContent();
  check(
    "a foreign child is rejected on its requested parent",
    /hierarchy|계층/.test(mismatch) && (await row("n212").count()) === 0,
    { mismatch },
  );
  await pub.screenshot({ path: `${OUT}/4-mismatch.png` });
  check(
    "4 rows the server sent over the run are a small part of the data",
    sent < 1000,
    { sent, total: ROWS.length },
  );
} finally {
  check("page errors 0", errors.length === 0, errors);
  await browser.close();
  server.close();
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
