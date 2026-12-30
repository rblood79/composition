#!/usr/bin/env node
// ADR-342 Phase 4 live — the 30,000-row parts hierarchy of Phase 3 behind a server that declares
// `treeFilter` (a level answers the children that match or hold a match — never a per-level WHERE)
// and `totalsPath` (a totals row in every answer: the sum of the matching LEAVES' weight). A Table
// whose binding carries a view condition (name contains "Part 2999") and a totals row (the weight
// Column's sum) is opened in a real Preview tab; its requests are read from the server's own log:
//   1. every level's request carries the condition (`name_like`); the top answer holds the tops that
//      hold a match, not the 200
//   2. opening a kept top asks that top's children with the same condition — only kept children show
//   3. the footer is the server's totals row: the leaves' sum (a parents' sum would be 1000 each)
//   4. the rows the server sent stay a small part of the 30,000 · page errors 0
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr342-g4-live.mjs [out-dir]
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/adr342-g4-live";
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
for (const row of ROWS) row.weight = row.kids ? 1000 : 1;
const NEEDLE = "Part 2999";
const BY_ID = new Map(ROWS.map((row) => [row.id, row]));
// (The oracle: the matching rows and every ancestor of one — `CONNECT BY PRIOR`, in plain code.)
function matching(like, search) {
  const hits = ROWS.filter(
    (row) => row.name.includes(like) && row.name.includes(search),
  );
  const kept = new Set();
  for (const row of hits)
    for (let at = row; at && !kept.has(at.id); at = BY_ID.get(at.parent ?? ""))
      kept.add(at.id);
  return {
    kept,
    leaves: hits.filter((row) => !row.kids),
    kidsKept: (row) =>
      BY_PARENT.get(row.id)?.some((c) => kept.has(c.id)) ?? false,
  };
}
const { kept: KEPT, leaves: MATCHED_LEAVES, kidsKept } = matching(NEEDLE, "");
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
  const like = url.searchParams.get("name_like");
  const result = matching(like ?? "", url.searchParams.get("q") ?? "");
  const of = url.searchParams.get("parentOf");
  const top = url.searchParams.get("level") === "top" || !of;
  const parent = top ? null : of;
  const pool = ROWS.filter(
    (row) => (row.parent ?? null) === parent && result.kept.has(row.id),
  );
  const page = Number(url.searchParams.get("_page") ?? 1);
  const size = Number(url.searchParams.get("_limit") ?? 50);
  const items = pool
    .slice((page - 1) * size, page * size)
    .map(({ depth, ...row }) => ({
      ...row,
      kids: result.kidsKept(row),
    }));
  sent += items.length;
  const { leaves } = result;
  res.writeHead(200, { "content-type": "application/json", ...cors });
  res.end(
    JSON.stringify({
      items,
      total: pool.length,
      totals: { weight: leaves.reduce((sum, row) => sum + row.weight, 0) },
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
  await page.keyboard.type("adr342 phase4 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const ids = await page.evaluate(
    async ({ remote, needle }) => {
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
                field("p-weight", "weight", "number"),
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
                totalsPath: "totals",
                keysUnique: true,
              },
              querySerialization: {
                kind: "suffix",
                pageSize: 50,
                childParentParams: { parent: "parentOf" },
                childTopParam: { name: "level", value: "top" },
                treeFilter: true,
                searchParam: "q",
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
          {
            ...h.binding.catalogBindingRef({
              source: "dataTable",
              collectionId: "parts",
              name: "Parts",
              fieldMap: {
                value: "p-id",
                parentId: "p-parent",
              },
            }),
            view: {
              where: {
                id: "where",
                op: "and",
                items: [
                  {
                    id: "needle",
                    fields: [["data:field:p-name"]],
                    op: "contains",
                    value: needle,
                  },
                ],
              },
            },
          },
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
        ["weight", "Weight"],
      ].forEach(([key, children], at) =>
        edit(column(at), {
          key,
          children,
          ...(key === "weight" ? { aggregate: "sum" } : {}),
        }),
      );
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
                  value: `{#p-${["name", "id", "weight"][at]}}`,
                },
              },
              label: "Cell",
            }),
          ),
        );
      // (The totals row: a footer Row whose Weight cell reads the Column's sum.)
      ws.execute(
        h.table.catalogTableTotalsCommand(g(), plan.id, true, ws.newId),
      );
      ws.execute(
        h.table.catalogTableSearchCommand(
          g(),
          { tableId: plan.id, label: "Search" },
          ws.newId,
        ).command,
      );
      return { table: plan.id };
    },
    { remote: REMOTE, needle: NEEDLE },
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
  await pub.waitForTimeout(3500);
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
          row.getAttribute("data-key"),
        ]),
      ids.table,
    );
  const footer = () =>
    pub.evaluate(
      (id) =>
        [
          ...document.querySelectorAll(
            `[data-catalog-id$="::${id}"] tfoot [role="row"] [role="rowheader"], [data-catalog-id$="::${id}"] tfoot [role="row"] [role="gridcell"]`,
          ),
        ].map((cell) => cell.textContent?.trim()),
      ids.table,
    );
  const params = (query) => new URLSearchParams(query);
  const topIds = ROWS.filter(
    (row) => (row.parent ?? null) === null && KEPT.has(row.id),
  );

  const first = await rows();
  check(
    "1 every level's request carries the condition; the top answer holds the tops that hold a match (not the 200)",
    asked.length > 0 &&
      asked.every((q) => params(q).get("name_like") === NEEDLE) &&
      params(asked[0]).get("level") === "top" &&
      first.length === topIds.length &&
      first.every((row) => topIds.some((top) => top.id === row[2])) &&
      topIds.length < 200,
    { asked: [...asked], shown: first.length, expected: topIds.length },
  );
  await pub.screenshot({ path: `${OUT}/1-filtered-top.png` });

  const withKids = topIds.find((row) => kidsKept(row));
  asked.length = 0;
  await pub
    .locator(
      `[data-catalog-id$="::${ids.table}"] tbody [role="row"][data-key="${withKids.id}"] [slot="chevron"]`,
    )
    .click();
  await pub.waitForTimeout(1500);
  const afterOpen = await rows();
  const keptKids = ROWS.filter(
    (row) => row.parent === withKids.id && KEPT.has(row.id),
  );
  check(
    "2 opening a kept top asks its children with the same condition — only the kept children show",
    asked.length === 1 &&
      params(asked[0]).get("parentOf") === withKids.id &&
      params(asked[0]).get("name_like") === NEEDLE &&
      afterOpen.filter((row) => row[0] === "2").length === keptKids.length,
    {
      asked: [...asked],
      level2: afterOpen.filter((r) => r[0] === "2").length,
      expected: keptKids.length,
    },
  );
  await pub.screenshot({ path: `${OUT}/2-opened.png` });

  const shownFooter = await footer();
  const expected = String(
    MATCHED_LEAVES.reduce((sum, row) => sum + row.weight, 0),
  );
  check(
    "3 the footer is the server's totals row: the matching leaves' sum — a parents' 1000 is in none of it",
    shownFooter.at(-1) === expected && Number(expected) < 1000,
    { footer: shownFooter, expected },
  );
  asked.length = 0;
  await pub.locator('input[type="search"]').first().pressSequentially("29999");
  await pub.waitForTimeout(1500);
  const searched = await rows();
  const total = await footer();
  const finalRequests = asked.map(params).filter((p) => p.get("q") === "29999");
  check(
    "Search keeps the open path and gives the matching leaf total",
    finalRequests.some((p) => p.get("level") === "top") &&
      finalRequests.some((p) => p.get("parentOf") === "n50") &&
      finalRequests.every((p) => p.get("name_like") === NEEDLE) &&
      searched.some((r) => r[2] === "n403") &&
      total.at(-1) === "1",
    { asked: [...asked], searched, total },
  );
  check(
    "4 rows the server sent over the run are a small part of the data",
    sent < 400,
    { sent, total: ROWS.length },
  );
} finally {
  check("page errors 0", errors.length === 0, errors);
  await browser.close();
  server.close();
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
