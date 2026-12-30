// 2026-12-14 — live: 「Load more」 never asks the same page again, and the endpoint editor shows
// the next cursor that has no place in the request.
//
//   r1.stops   — a GET endpoint naming its next cursor (`cursorPath`) with no `{{ cursor }}`: the
//                Preview's list shows the first page and stops — a bounded number of requests,
//                not one per redraw (the storm was ×200+)
//   e1.notice  — the endpoint editor says the request has no place for the cursor
//   e2.add     — 「Add cursor parameter」 writes `cursor={{ cursor }}` into the endpoint's query
//   r2.pages   — the Preview then reads every page (cursor 2 · 4) and the list shows all five rows
//
// Usage: node apps/builder/scripts/load-more-same-request-live.mjs [outDir] [--headed]
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { railButton } from "./railButton.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/load-more-same-request-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const ROWS = [
  { id: "s1", name: "Bora" },
  { id: "s2", name: "Chan" },
  { id: "s3", name: "Ara" },
  { id: "s4", name: "Dana" },
  { id: "s5", name: "Eun" },
];
// (Pages of two by `?cursor=` — the next cursor is the next row's index; none after the last.)
const asked = [];
const server = createServer((req, res) => {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "*",
  };
  if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
  const url = new URL(req.url, "http://localhost");
  asked.push(url.search);
  const at = Number(url.searchParams.get("cursor") ?? 0);
  const next = at + 2 < ROWS.length ? String(at + 2) : null;
  res.writeHead(200, { "content-type": "application/json", ...cors });
  res.end(JSON.stringify({ items: ROWS.slice(at, at + 2), next }));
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
const warnings = [];
page.on("pageerror", (e) => errors.push("builder: " + e.message));
page.on("console", (message) => {
  if (message.type() === "warning" && /Load more/.test(message.text()))
    warnings.push(message.text());
});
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
  await page.keyboard.type("load more same request live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const list = await page.evaluate(
    ({ remote }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const g = () => ws.runtime.graph;
      ws.execute(
        h.commands.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:staff",
              name: "Staff",
              keyField: "f-id",
              schema: [
                { id: "f-id", key: "id", type: "string" },
                { id: "f-name", key: "name", type: "string" },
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
              method: "GET",
              serverId: "data:apiServer:api",
              path: "/staff",
              headers: [],
              queryParams: [],
              bodyType: "none",
              bodyTemplate: "",
              responseMapping: { dataPath: "items", cursorPath: "next" },
              targetCollectionId: "data:collection:staff",
              executionMode: "client",
            },
          ],
        }),
      );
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
        "GridList",
      );
      ws.execute(plan.command);
      ws.execute(
        h.binding.catalogBindingCommand(
          [{ kind: "node", id: plan.id }],
          h.binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "staff",
            name: "Staff",
            fieldMap: { value: "f-id", label: "f-name" },
          }),
          ws.newId,
        ),
      );
      return plan.id;
    },
    { remote: REMOTE },
  );
  await page.waitForTimeout(1200);
  // (Compare mode — again if a Builder reload, another session's edit, turned it off.)
  const previewShown = () =>
    page.frames().some((f) => /preview\.html/.test(f.url()));
  for (let attempt = 0; attempt < 3 && !previewShown(); attempt += 1) {
    const compare = page.getByRole("button", { name: /Compare mode/i }).first();
    if ((await compare.getAttribute("aria-pressed")) !== "true")
      await compare.click();
    for (let i = 0; i < 40 && !previewShown(); i += 1)
      await page.waitForTimeout(250);
  }
  await page.waitForTimeout(3000);
  const frame = () => {
    const found = page.frames().find((f) => /preview\.html/.test(f.url()));
    if (!found)
      throw new Error(
        `no preview frame: ${page
          .frames()
          .map((f) => f.url())
          .join(" · ")}`,
      );
    return found;
  };
  const listRows = () =>
    frame().evaluate(
      (id) =>
        [
          ...document.querySelectorAll(
            `[data-catalog-id$="::${id}"] [role="row"]`,
          ),
        ]
          .map((row) => row.getAttribute("data-key"))
          .filter((key) => key && /^s\d$/.test(key)),
      list,
    );

  // --- r1. The first page, and a bounded number of requests while the list's end shows ---
  const settled = asked.length;
  await page.waitForTimeout(4000);
  const rows1 = await listRows();
  check(
    "r1.stops",
    JSON.stringify(rows1) === JSON.stringify(["s1", "s2"]) &&
      asked.length <= 3 &&
      asked.length === settled,
    {
      rows: rows1,
      requests: asked.length,
      laterRequests: asked.length - settled,
      warnings,
    },
  );
  await page.screenshot({ path: `${OUT}/1-stops.png` });

  // --- e1 · e2. The endpoint editor: the notice, then the cursor parameter added ---
  const rail = railButton(page, "datatable");
  if ((await rail.getAttribute("aria-pressed")) !== "true") await rail.click();
  await page.waitForTimeout(900);
  const apiList = page.getByRole("grid", { name: "API List" });
  if (!(await apiList.isVisible().catch(() => false)))
    await page
      .locator(".panel-tab", { hasText: /API/ })
      .first()
      .click()
      .catch(() => {});
  await apiList.getByRole("row", { name: /staff/ }).first().click();
  const editor = page.locator(".datatable-api-editor");
  await editor.waitFor({ timeout: 15000 });
  const notice = editor.getByText(/The request has no place for the cursor/);
  await notice.waitFor({ timeout: 5000 }).catch(() => {});
  check("e1.notice", await notice.isVisible(), {
    text: await notice.textContent().catch(() => null),
  });
  await page.screenshot({ path: `${OUT}/2-notice.png` });
  const before = asked.length;
  await editor.getByRole("button", { name: "Add cursor parameter" }).click();
  await page.waitForTimeout(1500);
  const params = await page.evaluate(
    () =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "data:endpoint:staff",
      )?.queryParams,
  );
  check(
    "e2.add",
    params?.some((p) => p.key === "cursor" && p.value === "{{ cursor }}") &&
      !(await notice.isVisible().catch(() => false)),
    { params },
  );
  await page.screenshot({ path: `${OUT}/3-added.png` });

  // --- r2. Every page now: cursor 2 · 4, five rows ---
  let rows2 = [];
  for (let i = 0; i < 20; i += 1) {
    await page.waitForTimeout(500);
    rows2 = await listRows();
    if (rows2.length >= 5) break;
  }
  const later = asked.slice(before);
  check(
    "r2.pages",
    rows2.length === 5 &&
      later.some((q) => /cursor=2/.test(q)) &&
      later.some((q) => /cursor=4/.test(q)),
    { rows: rows2, asked: later },
  );
  await page.screenshot({ path: `${OUT}/4-pages.png` });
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
