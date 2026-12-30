// ADR-315 Phase 5 증분 5g · ADR-325 Decision 6 — live: a Table whose server answers its pinned rows
// and its groups keeps them when a GridList reads the same API collection (the Table's state is then
// a view list of its own, beside the collection's own paged load).
//
//   p1.pinned  — pinning a drawn row from its row menu shows it on top, once, its own request by
//                key (keys.only) asked
//   g1.groups  — 「Group by column」 on Type shows the server's group rows B (2) · A (3)
//   g2.open    — opening B asks its rows (groupOf) and shows Bora · Ara under it
//   l1.list    — the GridList beside reads the collection's own first page (s1 · s2)
//
// Usage: node apps/builder/scripts/served-beside-list-live.mjs [outDir] [--headed]
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { answerBody } from "./mock-query-server.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/served-beside-list-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const ROWS = [
  { id: "s1", name: "Bora", type: "B", status: 2 },
  { id: "s2", name: "Chan", type: "A", status: 1 },
  { id: "s3", name: "Ara", type: "B", status: 3 },
  { id: "s4", name: "Dana", type: "A", status: 5 },
  { id: "s5", name: "Eun", type: "A", status: 4 },
];
const bodies = [];
const server = createServer(async (req, res) => {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "*",
  };
  if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
  let text = "";
  for await (const chunk of req) text += chunk;
  const body = text ? JSON.parse(text) : {};
  bodies.push(body);
  let answer;
  // (The collection's own load — no view in the body: its first two rows of five, as a server's
  //  default limit — not the whole data, and no next page to ask.)
  if (!body.page && !body.group && !body.groupOf && !body.keys)
    answer = { items: ROWS.slice(0, 2), total: ROWS.length };
  else answer = answerBody(ROWS, body);
  res.writeHead(200, { "content-type": "application/json", ...cors });
  res.end(JSON.stringify(answer));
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
// (A preview reload — Vite's, another session editing — starts the preview's state over.)
let previewLoads = 0;
page.on("framenavigated", (f) => {
  if (/preview\.html/.test(f.url())) previewLoads += 1;
});
const plainPages = () =>
  bodies.filter((b) => !b.page && !b.group && !b.groupOf && !b.keys).length;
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
  await page.keyboard.type("served beside list live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const ids = await page.evaluate(
    ({ remote }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const g = () => ws.runtime.graph;
      const C = h.commands;
      ws.execute(
        C.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:staff",
              name: "Staff",
              keyField: "f-id",
              schema: [
                { id: "f-id", key: "id", type: "string" },
                { id: "f-name", key: "name", type: "string" },
                { id: "f-type", key: "type", type: "string" },
                { id: "f-status", key: "status", type: "number" },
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
              id: "data:endpoint:staff",
              name: "staff",
              method: "POST",
              serverId: "data:apiServer:api",
              path: "/staff",
              headers: [],
              queryParams: [],
              bodyType: "none",
              bodyTemplate: "",
              responseMapping: {
                dataPath: "items",
                totalPath: "total",
                cursorPath: "cursor",
              },
              querySerialization: {
                kind: "body",
                pageSize: 2,
                keyRows: true,
                groupRows: true,
              },
              targetCollectionId: "data:collection:staff",
              executionMode: "client",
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
      const bind = (id, fieldMap) =>
        ws.execute(
          h.binding.catalogBindingCommand(
            [{ kind: "node", id }],
            h.binding.catalogBindingRef({
              source: "dataTable",
              collectionId: "staff",
              name: "Staff",
              ...(fieldMap ? { fieldMap } : {}),
            }),
            ws.newId,
          ),
        );
      const table = add("Table");
      bind(table);
      ws.execute(
        C.setFields({
          targets: [{ kind: "node", id: table }],
          props: { allowsRowPinning: { kind: "set", value: true } },
        }),
      );
      const column = (key) =>
        [...ws.root.domInputs.values()].find(
          (record) => record.ruleId === "Column" && record.props.key === key,
        );
      const set = (key, props) =>
        ws.execute(
          C.setFields({
            targets: [ws.positionOfRecord(column(key).id).target],
            props,
          }),
        );
      set("type", { allowsGrouping: { kind: "set", value: true } });
      set("status", { aggregate: { kind: "set", value: "sum" } });
      const list = add("GridList");
      bind(list, { value: "f-id", label: "f-name" });
      return { table, list };
    },
    { remote: REMOTE },
  );
  await page.waitForTimeout(1200);

  await page
    .getByRole("button", { name: /Compare mode/i })
    .first()
    .click();
  await page.locator("iframe#previewFrame").waitFor();
  await page.waitForTimeout(3000);
  const frame = page.frame({ url: /preview\.html/ });
  const tableSel = `[data-catalog-id$="::${ids.table}"]`;
  const tableRows = () =>
    frame.evaluate(
      (sel) =>
        [...document.querySelectorAll(`${sel} tbody [role="row"]`)]
          .map((row) => ({
            key: row.getAttribute("data-key"),
            pinned: row.getAttribute("data-pinned-row"),
            cells: [
              ...row.querySelectorAll('[role="rowheader"], [role="gridcell"]'),
            ].map((cell) => (cell.textContent ?? "").trim()),
          }))
          // (A 「Load more」 row has no cell text.)
          .filter((row) => row.cells.some(Boolean)),
      tableSel,
    );
  const listRows = await frame.evaluate(
    (id) =>
      [
        ...document.querySelectorAll(
          `[data-catalog-id$="::${id}"] [role="row"]`,
        ),
      ]
        .map((row) => row.getAttribute("data-key"))
        .filter(Boolean),
    ids.list,
  );
  check(
    "l1.list",
    JSON.stringify(listRows) === JSON.stringify(["s1", "s2"]),
    listRows,
  );
  const before = await tableRows();
  await page.screenshot({ path: `${OUT}/0-before.png` });

  // --- p1. Pin Dana from a row's menu (the row menu shows on hover) ---
  // (The menu is on a drawn row: pinning one asks it by key and leaves it out of the page.)
  const target = before.find((row) => row.key)?.key;
  const row = frame.locator(
    `${tableSel} tbody [role="row"][data-key="${target}"]`,
  );
  // (Compare mode lays the Canvas over the preview's right half — where the row menu is: a
  //  virtual click, as assistive technology presses it.)
  await row.locator(".table-row-pin-button").evaluate((el) => el.click());
  await frame
    .getByRole("menuitem", { name: /Pin to top/i })
    .evaluate((el) => el.click());
  await page.waitForTimeout(2000);
  const pinned = await tableRows();
  const byKey = bodies.filter((body) => body.keys?.only);
  check(
    "p1.pinned",
    pinned[0]?.key === target &&
      pinned[0]?.pinned === "top" &&
      byKey.some((body) => body.keys.only.includes(target)) &&
      pinned.filter((r) => r.key === target).length === 1,
    { target, rows: pinned.map((r) => [r.key, r.pinned]), byKey },
  );
  await page.screenshot({ path: `${OUT}/1-pinned.png` });
  // Unpin (the pinned row's menu).
  const pinnedRow = frame.locator(
    `${tableSel} tbody [role="row"][data-key="${target}"]`,
  );
  await pinnedRow.locator(".table-row-pin-button").evaluate((el) => el.click());
  await frame
    .getByRole("menuitem", { name: /Unpin/i })
    .evaluate((el) => el.click());
  await page.waitForTimeout(1500);

  // --- g1 · g2. Group by Type from its column menu, then open B ---
  const loadsBefore = previewLoads;
  const plainBefore = plainPages();
  const askedBefore = bodies.length;
  const header = frame.locator(`${tableSel} [role="columnheader"]`, {
    hasText: /type/i,
  });
  await header
    .locator(".catalog-column-menu-button")
    .evaluate((el) => el.click());
  await page.waitForTimeout(500);
  await frame
    .getByRole("menuitem", { name: /Group by column/i })
    .evaluate((el) => el.click());
  await page.waitForTimeout(2000);
  const groups = await tableRows();
  const afterGroup = bodies.slice(askedBefore);
  check(
    "g1.groups",
    // (The server's group query answered them — not every row loaded and grouped here.)
    afterGroup.some((body) => body.group) &&
      JSON.stringify(groups.map((r) => r.cells.filter(Boolean))) ===
        JSON.stringify([
          ["B (2)", "5"],
          ["A (3)", "10"],
        ]),
    {
      rows: groups.map((r) => r.cells),
      asked: afterGroup,
      plainBefore,
      previewReloads: previewLoads - loadsBefore,
      previewLoads,
    },
  );
  await page.screenshot({ path: `${OUT}/2-groups.png` });
  await frame
    .locator(`${tableSel} [role="row"][aria-expanded]`, { hasText: "B (2)" })
    .locator('[slot="chevron"]')
    .click();
  await page.waitForTimeout(2000);
  const open = await tableRows();
  check(
    "g2.open",
    bodies.some((body) => body.groupOf) &&
      JSON.stringify(open.map((r) => r.cells.filter(Boolean))) ===
        JSON.stringify([
          ["B (2)", "5"],
          ["B", "Bora", "2"],
          ["B", "Ara", "3"],
          ["A (3)", "10"],
        ]),
    open.map((r) => r.cells),
  );
  await page.screenshot({ path: `${OUT}/3-open.png` });
} catch (error) {
  check("run", false, String(error?.stack ?? error));
  await page.screenshot({ path: `${OUT}/error.png` }).catch(() => {});
} finally {
  check("errors", errors.length === 0, errors);
  await browser.close();
  server.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} PASS`);
  process.exit(failed.length ? 1 : 0);
}
