#!/usr/bin/env node
// ADR-327 G1 live — Phase 1 의 데이터 경로를 실제 Builder → Publish 에서:
//   1. F4 (Decision 10a): FilterBar 범위 (시작 조건 type = B) 에 든 Table 과 Chart (로컬 Users) — Chart 의 범주 =
//      Table 이 보이는 행 (oracle = Table 의 행, Chart 자신의 출력이 아니다).
//   2. F11 (Decision 9): cursor 로 쪽을 나누는 endpoint (2 행씩 · 5 행 · total) 를 읽는 Chart — 범주 5 (전에는 2).
//   3. 사용자 결정 2: total 도 쪽 선언도 없는 endpoint (2 행만 답함) 를 읽는 Chart — 받은 2 행 + 「May show part of the
//      data」 알림 (`role="status"`).
//   4. page error 0.
//   5. 수리 검증 2 H2: 쪽 번호 endpoint (`_page` · `_limit`, Page size 2 · 서버 기본 1) 를 읽는 Chart — 첫 요청부터
//      `_limit=2`, 범주 5.
//   6. 수리 검증 2 H4: 늘 실패하는 endpoint 를 읽는 Chart — 「Could not load every row」 알림 (전에는 알림 없음).
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr327-p1-live.mjs <out-dir> [--headless]
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr327-p1-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const HEADLESS = process.argv.includes("--headless");

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1200)}\n`,
  );
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ── The remote: /orders (pages of 2, `next` · `total`) · /bare (2 rows, nothing else).
const ORDERS = ["Kim", "Park", "Lee", "Choi", "Jung"].map((name, i) => ({
  id: `o${i + 1}`,
  name,
  price: (i + 1) * 3,
}));
const BARE = ["Ann", "Ben", "Cal", "Dee", "Eve"].map((name, i) => ({
  id: `b${i + 1}`,
  name,
  price: i + 1,
}));
const NUMBERED = ["Nia", "Oli", "Pat", "Quin", "Rae"].map((name, i) => ({
  id: `n${i + 1}`,
  name,
  price: i + 2,
}));
const requests = [];
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET, OPTIONS",
  };
  if (req.method === "OPTIONS") {
    res.writeHead(204, cors);
    res.end();
    return;
  }
  requests.push(`${url.pathname}${url.search}`);
  if (url.pathname === "/broken") {
    res.writeHead(500, { "content-type": "application/json", ...cors });
    res.end("{}");
    return;
  }
  res.writeHead(200, { "content-type": "application/json", ...cors });
  if (url.pathname === "/orders") {
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const items = ORDERS.slice((page - 1) * 2, page * 2);
    res.end(
      JSON.stringify({
        items,
        next: page * 2 < ORDERS.length ? String(page + 1) : null,
        total: ORDERS.length,
      }),
    );
    return;
  }
  if (url.pathname === "/numbered") {
    // (Its own page size is 1 — a request that names none gets one row.)
    const limit = Number(url.searchParams.get("_limit")) || 1;
    const page = Math.max(1, Number(url.searchParams.get("_page") || 1));
    res.end(
      JSON.stringify({
        items: NUMBERED.slice((page - 1) * limit, page * limit),
        total: NUMBERED.length,
      }),
    );
    return;
  }
  // (A server that cuts its answer at a default size and says nothing of it.)
  res.end(JSON.stringify({ items: BARE.slice(0, 2) }));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const REMOTE = `http://127.0.0.1:${server.address().port}`;

const state = JSON.parse(
  readFileSync(
    process.env.AUTH_STATE ?? `${REPO}/apps/builder/scripts/.auth-session.json`,
    "utf8",
  ),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({
  headless: HEADLESS,
  channel: "chrome",
});
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1400 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr327 p1 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  await page.evaluate(
    async ({ REMOTE, REPO }) => {
      const {
        workspace: ws,
        commands: c,
        palette,
        binding,
      } = window.__COMPOSITION_CATALOG__;
      const loaded = (pattern, fallback) =>
        performance
          .getEntriesByType("resource")
          .map((entry) => entry.name)
          .filter((entry) => pattern.test(new URL(entry).pathname))
          .at(-1) ?? fallback;
      const { setFilterBarTargets } = await import(
        loaded(
          /catalog\/commands\/filterBar\.ts$/,
          `/@fs${REPO}/packages/shared/src/catalog/commands/filterBar.ts`,
        )
      );
      const schema = [
        { id: "f-id", key: "id", type: "string" },
        { id: "f-name", key: "name", type: "string", label: "Name" },
        { id: "f-price", key: "price", type: "number", label: "Price" },
      ];
      ws.execute(
        c.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:users",
              name: "Users",
              schema: [
                { id: "f-id", key: "id", type: "string" },
                { id: "f-name", key: "name", type: "string", label: "Name" },
                { id: "f-type", key: "type", type: "string", label: "Type" },
                {
                  id: "f-score",
                  key: "score",
                  type: "number",
                  label: "Score",
                },
              ],
              mockData: ["A", "A", "B", "B", "C", "C"].map((type, i) => ({
                id: `u${i + 1}`,
                name: `User ${i + 1}`,
                type,
                score: (i + 1) * 10,
              })),
              useMockData: true,
            },
            {
              kind: "collection",
              id: "data:collection:orders",
              name: "Orders",
              schema,
              mockData: [],
              useMockData: false,
            },
            ...["numbered", "broken"].map((name) => ({
              kind: "collection",
              id: `data:collection:${name}`,
              name: name[0].toUpperCase() + name.slice(1),
              schema,
              mockData: [],
              useMockData: false,
            })),
            {
              kind: "collection",
              id: "data:collection:bare",
              name: "Bare",
              schema,
              mockData: [],
              useMockData: false,
            },
            {
              kind: "apiServer",
              id: "data:apiServer:api",
              name: "api",
              key: "api",
              baseUrl: REMOTE,
              credentials: "same-origin",
            },
            {
              kind: "endpoint",
              id: "data:endpoint:orders",
              name: "listOrders",
              method: "GET",
              serverId: "data:apiServer:api",
              path: "/orders",
              headers: [],
              queryParams: [
                {
                  key: "page",
                  value: "{{ cursor }}",
                  type: "string",
                  required: false,
                },
              ],
              bodyType: "none",
              responseMapping: {
                dataPath: "items",
                cursorPath: "next",
                totalPath: "total",
              },
              targetCollectionId: "data:collection:orders",
              executionMode: "client",
            },
            {
              kind: "endpoint",
              id: "data:endpoint:bare",
              name: "listBare",
              method: "GET",
              serverId: "data:apiServer:api",
              path: "/bare",
              headers: [],
              queryParams: [
                {
                  key: "q",
                  value: "{{ filterText }}",
                  type: "string",
                  required: false,
                },
              ],
              bodyType: "none",
              responseMapping: { dataPath: "items" },
              targetCollectionId: "data:collection:bare",
              executionMode: "client",
            },
            {
              kind: "endpoint",
              id: "data:endpoint:numbered",
              name: "numbered",
              method: "GET",
              serverId: "data:apiServer:api",
              path: "/numbered",
              headers: [],
              queryParams: [
                {
                  key: "q",
                  value: "{{ filterText }}",
                  type: "string",
                  required: false,
                },
              ],
              bodyType: "none",
              responseMapping: { dataPath: "items", totalPath: "total" },
              querySerialization: { kind: "suffix", pageSize: 2 },
              targetCollectionId: "data:collection:numbered",
              executionMode: "client",
            },
            {
              kind: "endpoint",
              id: "data:endpoint:broken",
              name: "broken",
              method: "GET",
              serverId: "data:apiServer:api",
              path: "/broken",
              headers: [],
              queryParams: [
                {
                  key: "q",
                  value: "{{ filterText }}",
                  type: "string",
                  required: false,
                },
              ],
              bodyType: "none",
              responseMapping: { dataPath: "items" },
              targetCollectionId: "data:collection:broken",
              executionMode: "client",
            },
          ],
        }),
      );
      const graph = ws.runtime.graph;
      const pageId = graph.getEntry(graph.projectId).pageIds[0];
      const body = graph.getEntry(pageId).children[0];
      const insert = (id, type) =>
        ws.execute(
          c.insertNodes({
            parent: { kind: "node", id: body },
            entries: [
              {
                kind: "node",
                id,
                definitionId: palette.catalogPaletteDefinitionId(
                  graph.library,
                  type,
                ),
                children: [],
                props: {},
                visual: {},
                sizing: {},
                descendantOverrides: [],
              },
            ],
            rootIds: [id],
            newId: ws.newId,
          }),
        );
      const bind = (id, collectionId, name) =>
        ws.execute(
          binding.catalogBindingCommand(
            [{ kind: "node", id }],
            binding.catalogBindingRef({
              source: "dataTable",
              collectionId,
              name,
            }),
          ),
        );
      const chart = (id, metric) =>
        ws.execute(
          c.setFields({
            targets: [{ kind: "node", id }],
            props: {
              chartType: { kind: "set", value: "bar" },
              dimension: { kind: "set", value: "name" },
              metric: { kind: "set", value: metric },
              color: { kind: "set", value: "" },
            },
          }),
        );
      const BAR = "project:node:p1-bar";
      const TABLE = "project:node:p1-table";
      const CHART = "project:node:p1-chart";
      const PAGED = "project:node:p1-paged";
      const BARE_CHART = "project:node:p1-bare";
      const NUMBERED_CHART = "project:node:p1-numbered";
      const BROKEN_CHART = "project:node:p1-broken";
      insert(BAR, "FilterBar");
      insert(TABLE, "Table");
      insert(CHART, "Chart");
      insert(PAGED, "Chart");
      insert(BARE_CHART, "Chart");
      insert(NUMBERED_CHART, "Chart");
      insert(BROKEN_CHART, "Chart");
      bind(TABLE, "users", "Users");
      bind(CHART, "users", "Users");
      bind(PAGED, "orders", "Orders");
      bind(BARE_CHART, "bare", "Bare");
      bind(NUMBERED_CHART, "numbered", "Numbered");
      bind(BROKEN_CHART, "broken", "Broken");
      chart(CHART, "score");
      chart(PAGED, "price");
      chart(BARE_CHART, "price");
      chart(NUMBERED_CHART, "price");
      chart(BROKEN_CHART, "price");
      ws.execute(
        c.setFields({
          targets: [{ kind: "node", id: BAR }],
          props: {
            defaultQuery: {
              kind: "set",
              value: {
                id: "filter-scope",
                op: "and",
                items: [
                  {
                    id: "c1",
                    fields: [["data:field:f-type"]],
                    op: "oneOf",
                    value: ["B"],
                  },
                ],
              },
            },
          },
        }),
      );
      ws.execute(setFilterBarTargets(BAR, [TABLE, CHART]));
    },
    { REMOTE, REPO },
  );
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/0-builder.png` });

  const popup = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub = await popup;
  pub.on("pageerror", (e) => errors.push(`publish: ${e.message}`));
  await pub.waitForURL((u) => String(u) !== "about:blank", { timeout: 30000 });
  await pub.waitForSelector('[role="grid"]', { timeout: 60000 });
  await pub.waitForTimeout(3000);

  const read = () =>
    pub.evaluate(() => {
      const charts = [...document.querySelectorAll(".react-aria-Chart")];
      const labels = (chart, re) => [
        ...new Set(
          [...chart.querySelectorAll("svg text")]
            .map((t) => t.textContent.trim())
            .filter((t) => re.test(t)),
        ),
      ];
      return {
        tableRows: [...document.querySelectorAll('[role="row"]')]
          .map((row) => /User \d/.exec(row.textContent)?.[0])
          .filter(Boolean),
        users: charts.flatMap((c) => labels(c, /^User \d$/)),
        orders: charts.flatMap((c) => labels(c, /^(Kim|Park|Lee|Choi|Jung)$/)),
        bare: charts.flatMap((c) => labels(c, /^(Ann|Ben|Cal|Dee|Eve)$/)),
        numbered: charts.flatMap((c) => labels(c, /^(Nia|Oli|Pat|Quin|Rae)$/)),
        notices: charts.map((c) => ({
          notice: c.getAttribute("data-chart-notice"),
          status: c.querySelector('[role="status"]')?.textContent ?? null,
        })),
      };
    });
  const seen = await read();
  await pub.screenshot({ path: `${OUT}/1-publish.png`, fullPage: true });
  await pub
    .locator('.react-aria-Chart[data-chart-notice="incomplete"]')
    .screenshot({ path: `${OUT}/2-incomplete-chart.png` })
    .catch(() => undefined);
  record(
    "1-F4-chart-follows-scope",
    same(seen.tableRows, ["User 3", "User 4"]) &&
      same(seen.users, seen.tableRows),
    { table: seen.tableRows, chart: seen.users },
  );
  record(
    "2-F11-paged-chart-all-rows",
    same(seen.orders, ["Kim", "Park", "Lee", "Choi", "Jung"]) &&
      requests.filter((r) => r.startsWith("/orders")).length >= 3,
    {
      chart: seen.orders,
      requests: requests.filter((r) => r.startsWith("/orders")),
    },
  );
  const bareNotice = seen.notices.find((n) => n.notice === "incomplete");
  record(
    "3-unknown-end-drawn-and-marked",
    same(seen.bare, ["Ann", "Ben"]) &&
      bareNotice?.status === "May show part of the data" &&
      seen.notices.filter((n) => n.notice === "incomplete").length === 1,
    { chart: seen.bare, notices: seen.notices },
  );
  record("4-page-errors-0", errors.length === 0, errors);
  const numberedAsked = requests.filter((r) => r.startsWith("/numbered"));
  record(
    "5-numbered-first-page-carries-size",
    same(seen.numbered, ["Nia", "Oli", "Pat", "Quin", "Rae"]) &&
      /[?&]_limit=2(&|$)/.test(numberedAsked[0] ?? ""),
    { chart: seen.numbered, requests: numberedAsked },
  );
  await pub
    .locator('.react-aria-Chart[data-chart-notice="failed"]')
    .screenshot({ path: `${OUT}/3-failed-chart.png` })
    .catch(() => undefined);
  record(
    "6-failed-endpoint-said",
    seen.notices.some(
      (n) => n.notice === "failed" && n.status === "Could not load every row",
    ),
    { notices: seen.notices },
  );
} catch (error) {
  record("run", false, String(error?.stack ?? error));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  server.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  process.exit(failed ? 1 : 0);
}
