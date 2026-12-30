#!/usr/bin/env node
// ADR-343 수리 확인 live — 요청이 실패한 목록이 「No results」 가 아니라 오류 안내를 그린다.
//   v1.table — 보기 없는 Table (처음 읽기 실패 → loadingState error)
//   v2.view  — 보기 (`name = x`) 가 있는 GridList (보기 하나의 요청 실패)
//   v2b.view — 보기의 요청만 실패하면 Table 은 행을, 보기 목록은 오류 안내를 그린다
//   v3.ok    — 같은 구성이 성공하면 행을 그린다 (오류 안내 없음 — 대조군)
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr343-failed-load-live.mjs [out-dir]
import { createServer } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr343-failed-load";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

/** Which requests the server refuses: every one · only the view's (`?name=`) · none. */
let mode = "all";
const refuses = (url) =>
  mode === "all" || (mode === "view" && url.searchParams.has("name"));
const requests = [];
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
  };
  if (req.method === "OPTIONS") {
    res.writeHead(204, cors);
    res.end();
    return;
  }
  const refused = refuses(url);
  requests.push(`${refused ? "500" : "200"} ${url.pathname}${url.search}`);
  if (refused) {
    res.writeHead(500, cors);
    res.end("down");
    return;
  }
  res.writeHead(200, { "content-type": "application/json", ...cors });
  res.end(
    JSON.stringify({
      items: [
        { id: "u1", name: "Kim" },
        { id: "u2", name: "Park" },
      ],
    }),
  );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const REMOTE = `http://127.0.0.1:${server.address().port}`;

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  console.log(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 600)}`,
  );
};

const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  storageState: state,
  locale: "en-US",
  viewport: { width: 1200, height: 900 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const SETUP = `
async (REMOTE) => {
  const h = window.__COMPOSITION_CATALOG__;
  const ws = h.workspace;
  const g = ws.runtime.graph;
  const C = h.commands;
  const ctx = () => ({
    graph: ws.runtime.graph,
    records: ws.root.domInputs,
    selection: () => ws.session.getSnapshot().selection,
    itemOfRecord: (i) => ws.itemOfRecord(i),
    pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
    newId: ws.newId,
  });
  ws.execute(
    C.setDataEntries({
      puts: [
        {
          kind: "collection",
          id: "data:collection:people",
          name: "People",
          schema: [
            { id: "f-id", key: "id", type: "string" },
            { id: "f-name", key: "name", type: "string" },
          ],
          mockData: [],
          useMockData: false,
        },
        { kind: "apiServer", id: "data:apiServer:api", name: "api", key: "api", baseUrl: REMOTE, credentials: "same-origin" },
{
          kind: "endpoint",
          id: "data:endpoint:people",
          name: "listPeople",
          method: "GET",
          serverId: "data:apiServer:api",
          path: "/people",
          headers: [],
          queryParams: [],
          bodyType: "none",
          querySerialization: { kind: "suffix" },
          responseMapping: { dataPath: "items" },
          targetCollectionId: "data:collection:people",
          executionMode: "client",
        },
      ],
      label: "failed load data",
    }),
  );
  // v1 — a Table bound to the collection, no view.
  ws.selectRecords([]);
  ws.execute(h.palette.catalogPaletteInsertPlan(ctx(), "Table").command);
  const table = [...ws.root.domInputs.values()]
    .filter((r) => ws.root.typeOf(r) === "Table")
    .at(-1);
  ws.execute(
    h.binding.catalogBindingCommand(
      [{ kind: "node", id: table.sourceId }],
      h.binding.catalogBindingRef({
        source: "dataTable",
        collectionId: "people",
        name: "People",
      }),
    ),
  );
  // v2 — a GridList whose binding has a view (name = Kim).
  ws.selectRecords([]);
  ws.execute(h.palette.catalogPaletteInsertPlan(ctx(), "GridList").command);
  const list = [...ws.root.domInputs.values()]
    .filter((r) => ws.root.typeOf(r) === "GridList")
    .at(-1);
  ws.execute(
    h.binding.catalogBindingCommand(
      [{ kind: "node", id: list.sourceId }],
      {
        ...h.binding.catalogBindingRef({
          source: "dataTable",
          collectionId: "people",
          name: "People",
        }),
        fieldMap: { label: "data:field:f-name", value: "data:field:f-id" },
        view: {
          where: {
            id: "where",
            op: "and",
            items: [
              { id: "c", fields: [["data:field:f-name"]], op: "equals", value: "Kim" },
            ],
          },
        },
      },
    ),
  );
  return { table: table.sourceId, list: list.sourceId };
}
`;

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr343 failed load");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    {
      timeout: 30000,
    },
  );
  await page.waitForTimeout(1500);

  const ids = await page.evaluate(`(${SETUP})(${JSON.stringify(REMOTE)})`);
  record("setup", !!ids.table && !!ids.list, ids);
  await page.waitForTimeout(1000);

  const openPreview = async () => {
    const popup = context.waitForEvent("page", { timeout: 30000 });
    await page.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((b) =>
          ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
        )
        ?.click(),
    );
    const pub = await popup;
    pub.on("pageerror", (e) => errors.push(`preview: ${e.message}`));
    await pub.waitForURL((url) => String(url) !== "about:blank", {
      timeout: 30000,
    });
    await pub.waitForSelector(".react-aria-Table, .react-aria-GridList", {
      timeout: 60000,
    });
    await pub.waitForTimeout(2500);
    return pub;
  };
  const probe = (pub) =>
    pub.evaluate(() => {
      const of = (selector) => {
        const el = document.querySelector(selector);
        return {
          alert: el?.querySelector('[role="alert"]')?.textContent ?? null,
          noResults: /No results/.test(el?.textContent ?? ""),
          text: (el?.textContent ?? "").slice(0, 80),
        };
      };
      return {
        table: of(".react-aria-Table"),
        list: of(".react-aria-GridList"),
      };
    });

  // v1 · v2 — the server is down.
  const pub = await openPreview();
  const failed = await probe(pub);
  record(
    'v1.table — failed first load shows the failure, not "No results"',
    failed.table.alert === "Couldn't load the data" && !failed.table.noResults,
    failed.table,
  );
  record(
    'v2.view — a failed view request shows the failure, not "No results"',
    failed.list.alert === "Couldn't load the data" && !failed.list.noResults,
    failed.list,
  );
  await pub.screenshot({ path: `${OUT}/failed.png` });
  await pub.close();

  // v2b — only the view's request fails: the Table keeps its rows, the view's list says so.
  mode = "view";
  const some = await openPreview();
  const partial = await probe(some);
  record(
    "v2b.view — only the view request failed: its list shows the failure, the Table its rows",
    partial.list.alert === "Couldn't load the data" &&
      !partial.list.noResults &&
      partial.table.alert === null &&
      /Kim/.test(partial.table.text),
    partial,
  );
  await some.screenshot({ path: `${OUT}/view-only.png` });
  await some.close();

  // v3 — the server answers: rows, no failure notice.
  mode = "none";
  const ok = await openPreview();
  const loaded = await probe(ok);
  record(
    "v3.ok — answered: the Table shows its rows, no failure notice",
    loaded.table.alert === null && /Kim/.test(loaded.table.text),
    loaded.table,
  );
  record(
    "v3.ok — answered: the view's list shows Kim, no failure notice",
    loaded.list.alert === null && /Kim/.test(loaded.list.text),
    loaded.list,
  );
  await ok.screenshot({ path: `${OUT}/ok.png` });
} finally {
  writeFileSync(
    `${OUT}/result.json`,
    JSON.stringify({ results, errors, requests }, null, 2),
  );
  console.log(`requests: ${requests.join(" | ")}`);
  console.log(`errors ${errors.length}: ${errors.slice(0, 5).join(" | ")}`);
  await browser.close();
  server.close();
}
