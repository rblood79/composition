#!/usr/bin/env node
// ADR-342 Phase 2 live — a Spring Data style server (`GET /api/people?page=0&size=2&sort=name,asc`, a
// `Page` answer `{ content, totalElements, last }`) answering a Table in a real Preview tab.
// The endpoint's query format is the 「Spring Data」 preset (`applyQueryPreset`), not hand-written keys.
// Checks (expected requests written by hand from Spring Data web support):
//   1. first request: `page=0&size=2`, no `sort`, no filter parameter
//   2. header sort on Name: `sort=name,asc` once, page back at 0
//   3. 「더 보기」 (next page): `page=1` (0-based) · the rows of the second page · no `page=2` when `last: true`
//   page errors 0.
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr342-g2-live.mjs [out-dir]
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/adr342-g2-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const ROWS = [
  { id: "p1", name: "Bora", team: "B", score: 2 },
  { id: "p2", name: "Chan", team: "A", score: 1 },
  { id: "p3", name: "Ara", team: "B", score: 3 },
  { id: "p4", name: "Dana", team: "A", score: 5 },
  { id: "p5", name: "Eun", team: "A", score: 4 },
  { id: "p6", name: "Fay", team: "B", score: 6 },
];
const asked = [];
const server = createServer((req, res) => {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
  };
  if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
  const url = new URL(req.url, "http://x");
  asked.push(url.search);
  const page = Number(url.searchParams.get("page") ?? 0);
  const size = Number(url.searchParams.get("size") ?? 2);
  const sorts = url.searchParams.getAll("sort").map((s) => s.split(","));
  let rows = [...ROWS];
  for (const [field, dir] of [...sorts].reverse())
    rows.sort(
      (a, b) =>
        (a[field] < b[field] ? -1 : a[field] > b[field] ? 1 : 0) *
        (dir === "desc" ? -1 : 1),
    );
  const content = rows.slice(page * size, page * size + size);
  res.writeHead(200, { "content-type": "application/json", ...cors });
  res.end(
    JSON.stringify({
      content,
      totalElements: rows.length,
      number: page,
      size,
      last: (page + 1) * size >= rows.length,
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
  await page.keyboard.type("adr342 spring live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const ids = await page.evaluate(
    async ({ remote, repo }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const { applyQueryPreset } = await import(
        `/@fs/${repo}/packages/shared/src/collections/view/queryPresets.ts`
      );
      const preset = applyQueryPreset({ kind: "none" }, "springPageable");
      const field = (id, key, type) => ({ id, key, type });
      ws.execute(
        h.commands.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:people",
              name: "People",
              keyField: "p-id",
              schema: [
                field("p-id", "id", "string"),
                field("p-name", "name", "string"),
                field("p-team", "team", "string"),
                field("p-score", "score", "number"),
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
              id: "data:endpoint:people",
              name: "people",
              method: "GET",
              serverId: "data:apiServer:api",
              path: "/api/people",
              headers: [],
              queryParams: [],
              bodyType: "none",
              bodyTemplate: "",
              responseMapping: {
                dataPath: preset.paths.dataPath,
                totalPath: preset.paths.totalPath,
                lastPath: preset.paths.lastPath,
              },
              querySerialization: { ...preset.querySerialization, pageSize: 2 },
              targetCollectionId: "data:collection:people",
              executionMode: "client",
            },
          ],
          label: "data",
        }),
      );
      const g = () => ws.runtime.graph;
      const home = g().getEntry(g().getEntry(g().projectId).pageIds[0]);
      const put = (type, collectionId, name) => {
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
        ws.execute(
          h.binding.catalogBindingCommand(
            [{ kind: "node", id: plan.id }],
            h.binding.catalogBindingRef({
              source: "dataTable",
              collectionId,
              name,
            }),
            ws.newId,
          ),
        );
        return plan.id;
      };
      const within = (id, rule) => {
        const out = [];
        const walk = (rid) => {
          const r = ws.root.domInputs.get(rid);
          if (!r) return;
          if (r.ruleId === rule || r.bindingId === rule) out.push(r);
          else r.children.forEach(walk);
        };
        walk(ws.root.recordsOfSource(id)[0]);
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
      // (The palette Table's own Columns are its samples': the last three read the data.)
      const column = (id, at) => within(id, "Column").slice(-3)[at];
      const columns = (id, p) => {
        [
          ["name", "Name"],
          ["type", "Type"],
          ["status", "Status"],
        ].forEach(([key, children], at) =>
          edit(column(id, at), { key, children }),
        );
        const heads = within(id, "Column").length;
        within(id, "Cell")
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
                    value: `{#${p}-${["name", "type", "status"][at]}}`,
                  },
                },
                label: "Cell",
              }),
            ),
          );
      };
      const table = put("Table", "people", "People");
      edit(ws.root.domInputs.get(ws.root.recordsOfSource(table)[0]), {
        allowsMultiSort: true,
      });
      const cols = [
        ["name", "Name"],
        ["team", "Team"],
        ["score", "Score"],
      ];
      cols.forEach(([key, children], at) =>
        edit(column(table, at), { key, children, allowsSorting: true }),
      );
      const heads = within(table, "Column").length;
      within(table, "Cell")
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
                  value: `{#p-${cols[at][0]}}`,
                },
              },
              label: "Cell",
            }),
          ),
        );
      return { table, query: preset.querySerialization };
    },
    { remote: REMOTE, repo: process.cwd() },
  );
  console.log("preset format", JSON.stringify(ids.query));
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
  const names = () =>
    pub.evaluate(
      (id) =>
        [
          ...document.querySelectorAll(
            `[data-catalog-id$="::${id}"] tbody [role="row"]`,
          ),
        ]
          .map((row) =>
            row
              .querySelector('[role="rowheader"],[role="gridcell"]')
              ?.textContent?.trim(),
          )
          .filter(Boolean),
      ids.table,
    );
  const is = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const pages = (list) => list.map((q) => Number(/page=(\d+)/.exec(q)?.[1]));
  const firstNames = await names();
  check(
    "1 first request `page=0&size=2`, no sort · no filter; the pages stop at the `last: true` one (no page=3)",
    asked[0] === "?page=0&size=2" &&
      is(pages(asked), [0, 1, 2]) &&
      is(firstNames, ["Bora", "Chan", "Ara", "Dana", "Eun", "Fay"]),
    { firstNames, asked: [...asked] },
  );
  await pub.screenshot({ path: `${OUT}/1-first.png` });

  asked.length = 0;
  await pub.getByRole("columnheader", { name: /Name/ }).first().click();
  await pub.waitForTimeout(2000);
  const sortedNames = await names();
  check(
    "2 sort Name: `sort=name,asc` once, the page back at 0, pages 0 · 1 · 2",
    is(sortedNames, ["Ara", "Bora", "Chan", "Dana", "Eun", "Fay"]) &&
      asked[0] === "?sort=name%2Casc&page=0&size=2" &&
      asked.every((q) => (q.match(/sort=/g) ?? []).length === 1) &&
      is(pages(asked), [0, 1, 2]),
    { sortedNames, asked: [...asked] },
  );
  await pub.screenshot({ path: `${OUT}/2-sorted.png` });

  asked.length = 0;
  await pub
    .getByRole("columnheader", { name: /Team/ })
    .first()
    .click({ modifiers: ["Shift"] });
  await pub.waitForTimeout(2000);
  const twoSorts = await names();
  check(
    "3 two sorts (Shift): `sort=name,asc&sort=team,asc` — one parameter per sort, in order",
    asked.length > 0 &&
      asked[0] === "?sort=name%2Casc&sort=team%2Casc&page=0&size=2",
    { twoSorts, asked: [...asked] },
  );
  await pub.screenshot({ path: `${OUT}/3-two-sorts.png` });
} finally {
  check("page errors 0", errors.length === 0, errors);
  await browser.close();
  server.close();
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
