#!/usr/bin/env node
// ADR-338 구현 판독 live — references beside a server's pages, in a real Publish tab. A mock query
// server (`mock-query-server.mjs`) answers two POST collections, two rows a page:
//   Users — a Table (Type groupable) · Orders (local, `user` points at Users) — a GridList
//   Staff — a Table whose Type Column is the reference cell `type.size` (sortable), with a totals row
// 1. the GridList shows every user's name (also of the third page) and the Users Table its first page
// 2. Users 「Group by Type」: the server's groups B (2) · A (3), the GridList unchanged
// 3. Staff's totals are the whole data's (32 · 15) though a page is two rows
// 4. Staff sorted by the cell: every row in that order
// 5. Crew grouped by Status (the server's groups), then sorted by the cell: the groups stay whole
//   page errors 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr338-server-live.mjs [out-dir]
import { createServer } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { answerBody } from "./mock-query-server.mjs";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/tmp/adr338-server-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const ROWS = [
  { id: "s1", name: "Bora", type: "B", status: 2 },
  { id: "s2", name: "Chan", type: "A", status: 1 },
  { id: "s3", name: "Ara", type: "B", status: 3 },
  { id: "s4", name: "Dana", type: "A", status: 5 },
  { id: "s5", name: "Eun", type: "A", status: 4 },
];
/** The crew: s1 and s2 share a status. */
const CREW = ROWS.map((row) => (row.id === "s1" ? { ...row, status: 1 } : row));
const asked = [];
const server = createServer((req, res) => {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
  };
  if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
  let text = "";
  req.on("data", (chunk) => (text += chunk));
  req.on("end", () => {
    const body = text ? JSON.parse(text) : {};
    asked.push({ path: req.url, body });
    // (A server with a default page: a request naming none gets two rows.)
    const answer = answerBody(req.url === "/crew" ? CREW : ROWS, {
      ...body,
      page: { limit: 2, ...body.page },
    });
    res.writeHead(200, { "content-type": "application/json", ...cors });
    res.end(JSON.stringify(answer));
  });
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
  await page.keyboard.type("adr338 server live");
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
      const { catalogTableTotalsCommand } = await import(
        `/@fs/${repo}/apps/builder/src/builder/catalogRuntime/tableTotals.ts`
      );
      const field = (id, key, type, reference) => ({
        id,
        key,
        type,
        ...(reference ? { reference } : {}),
      });
      const people = (name, p, type) => ({
        kind: "collection",
        id: `data:collection:${name.toLowerCase()}`,
        name,
        keyField: `${p}-id`,
        schema: [
          field(`${p}-id`, "id", "string"),
          field(`${p}-name`, "name", "string"),
          field(`${p}-type`, "type", ...type),
          field(`${p}-status`, "status", "number"),
        ],
        mockData: [],
        useMockData: false,
      });
      const endpoint = (name) => ({
        kind: "endpoint",
        id: `data:endpoint:${name}`,
        name,
        method: "POST",
        serverId: "data:apiServer:api",
        path: `/${name}`,
        headers: [{ key: "Content-Type", value: "application/json" }],
        queryParams: [],
        bodyType: "json",
        bodyTemplate: "{}",
        responseMapping: {
          dataPath: "items",
          cursorPath: "cursor",
          totalPath: "total",
        },
        querySerialization: { kind: "body", pageSize: 2, groupRows: true },
        targetCollectionId: `data:collection:${name}`,
        executionMode: "client",
      });
      const local = (id, name, keyField, schema, mockData) => ({
        kind: "collection",
        id: `data:collection:${id}`,
        name,
        keyField,
        schema,
        mockData,
        useMockData: true,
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

            local(
              "teams",
              "Teams",
              "t-code",
              [
                field("t-code", "code", "string"),
                field("t-size", "size", "number"),
              ],
              [
                { code: "A", size: 10 },
                { code: "B", size: 1 },
              ],
            ),
            people("Users", "u", ["string"]),
            people("Staff", "s", [
              "reference",
              { collectionId: "data:collection:teams", keyField: "t-code" },
            ]),
            people("Crew", "c", [
              "reference",
              { collectionId: "data:collection:teams", keyField: "t-code" },
            ]),
            local(
              "orders",
              "Orders",
              "o-id",
              [
                field("o-id", "id", "string"),
                field("o-user", "user", "reference", {
                  collectionId: "data:collection:users",
                  keyField: "u-id",
                }),
              ],
              [
                { id: "o1", user: "s1" },
                { id: "o2", user: "s5" },
                { id: "o3", user: "zz" },
              ],
            ),
            endpoint("users"),
            endpoint("staff"),
            endpoint("crew"),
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
      const users = put("Table", "users", "Users");
      const staff = put("Table", "staff", "Staff");
      const crew = put("Table", "crew", "Crew");
      const orders = put("GridList", "orders", "Orders");
      columns(users, "u");
      columns(staff, "s");
      columns(crew, "c");
      edit(column(crew, 1), {
        key: "type.size",
        children: "Size",
        allowsSorting: true,
      });
      edit(column(crew, 2), { allowsGrouping: true });
      edit(column(users, 1), { allowsGrouping: true });
      edit(column(staff, 1), {
        key: "type.size",
        children: "Size",
        allowsSorting: true,
        aggregate: "sum",
      });
      edit(column(staff, 2), { aggregate: "sum" });
      edit(within(orders, "text")[0], { children: "{#o-user.#u-name}" });
      ws.execute(catalogTableTotalsCommand(g(), staff, true, ws.newId));
      return { users, staff, crew, orders };
    },
    { remote: REMOTE, repo: process.cwd() },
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
  const rows = (id, scope = "") =>
    pub.evaluate(
      ({ id, scope }) =>
        [
          ...document.querySelectorAll(
            `[data-catalog-id$="::${id}"] ${scope} [role="row"]`,
          ),
        ].map((row) =>
          [...row.querySelectorAll('[role="rowheader"],[role="gridcell"]')].map(
            (cell) => cell.textContent.replace(/\s+/g, " ").trim(),
          ),
        ),
      { id, scope },
    );
  // (Not the 「load more」 row: it has no text.)
  const first = async (id, scope = "tbody") =>
    (await rows(id, scope)).flatMap((row) => row.find(Boolean) ?? []);
  const is = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const names = async () =>
    (await rows(ids.orders)).map(
      (row) => /Bora|Chan|Ara|Dana|Eun/.exec(row.join(" "))?.[0] ?? "",
    );
  const usersOpen = await first(ids.users);
  check(
    "Users' Table: its first page",
    is(usersOpen, ["Bora", "Chan"]),
    usersOpen,
  );
  const ordersOpen = await names();
  check(
    "Orders: the users' names, of another page too (a gone one empty)",
    is(ordersOpen, ["Bora", "Eun", ""]),
    ordersOpen,
  );
  const foot = await rows(ids.staff, "tfoot");
  check(
    "Staff's totals over every row, the reference cell's and its own",
    foot[0]?.includes("32") && foot[0]?.includes("15"),
    foot,
  );
  await pub.screenshot({ path: `${OUT}/1-open.png` });
  const header = (id, name) =>
    pub
      .locator(`[data-catalog-id$="::${id}"]`)
      .first()
      .getByRole("columnheader")
      .filter({ hasText: name })
      .first();
  await header(ids.users, "Type").getByRole("button").last().click();
  await pub
    .getByRole("menuitem", { name: /^Group by/ })
    .first()
    .click();
  await pub.waitForTimeout(1200);
  const groups = await first(ids.users);
  check(
    "Users grouped: the server's groups",
    is(groups, ["B (2)", "A (3)"]),
    groups,
  );
  const ordersAfter = await names();
  check("… and Orders as before", is(ordersAfter, ordersOpen), ordersAfter);
  await header(ids.staff, "Size").click();
  await pub.waitForTimeout(1200);
  const sorted = await first(ids.staff);
  check(
    "Staff sorted by the reference cell: every row",
    is(sorted, ["Bora", "Ara", "Chan", "Dana", "Eun"]),
    sorted,
  );
  // (Two of the crew share a status: grouped by the server first, then a sort by the reference cell
  //  brings the rows here — the groups with them, each counting every row.)
  await header(ids.crew, "Status").getByRole("button").last().click();
  await pub
    .getByRole("menuitem", { name: /^Group by/ })
    .first()
    .click();
  await pub.waitForTimeout(1200);
  const crewGroups = await first(ids.crew);
  check(
    "Crew grouped: the server's groups",
    crewGroups.includes("1 (2)"),
    crewGroups,
  );
  await header(ids.crew, "Size").click();
  await pub.waitForTimeout(1200);
  const crewSorted = await first(ids.crew);
  check(
    "… sorted by the reference cell: the groups still count every row",
    is([...crewSorted].sort(), ["1 (2)", "3 (1)", "4 (1)", "5 (1)"]),
    crewSorted,
  );
  await pub.screenshot({ path: `${OUT}/2-after.png` });
} catch (error) {
  check("harness ran to its end", false, String(error).slice(0, 600));
  await page.screenshot({ path: `${OUT}/error.png` }).catch(() => {});
} finally {
  check("page errors 0", errors.length === 0, errors.slice(0, 5));
  writeFileSync(
    `${OUT}/results.json`,
    JSON.stringify(
      { when: new Date().toISOString(), results, errors, asked },
      null,
      2,
    ),
  );
  await browser.close();
  server.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
