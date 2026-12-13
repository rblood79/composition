#!/usr/bin/env node
// ADR-342 HC8 live — 9,000 rows, depth 6, behind a plain paged server (no child declarations: the tree
// is indexed here, as before). A Table with a totals row (Weight sum) in a real Preview tab: the time
// from a header click (sort) to the rows shown in the new order, in alternating pairs
//   A: totals scope `all` · sub-aggregates off     B: `leaves` · off     C: `leaves` · on
// at CPU 1x and 4x. The ratio of the medians must stay ≤ 1.10 (ADR-342 HC8).
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr342-hc8-live.mjs [out-dir]
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/adr342-hc8-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
// 9,000 rows: 60 tops, each part has 3 children down to depth 6 until the rows run out.
const ROWS = [];
{
  const queue = [];
  for (let i = 0; i < 60; i += 1) {
    const row = {
      id: `n${ROWS.length}`,
      name: `Part ${ROWS.length}`,
      parent: null,
      kids: false,
      depth: 1,
      weight: 1 + (i % 7),
    };
    ROWS.push(row);
    queue.push(row);
  }
  while (ROWS.length < 9000 && queue.length) {
    const parent = queue.shift();
    if (parent.depth >= 6) continue;
    for (let k = 0; k < 3 && ROWS.length < 9000; k += 1) {
      const row = {
        id: `n${ROWS.length}`,
        name: `Part ${ROWS.length}`,
        parent: parent.id,
        kids: false,
        depth: parent.depth + 1,
        weight: 1 + (ROWS.length % 11),
      };
      ROWS.push(row);
      queue.push(row);
      parent.kids = true;
    }
  }
}
const server = createServer((req, res) => {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
  };
  if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
  const url = new URL(req.url, "http://x");
  const page = Number(url.searchParams.get("_page") ?? 1);
  const size = Number(url.searchParams.get("_limit") ?? 1000);
  const items = ROWS.slice((page - 1) * size, page * size).map(
    ({ depth, ...row }) => row,
  );
  res.writeHead(200, { "content-type": "application/json", ...cors });
  res.end(JSON.stringify({ items, total: ROWS.length }));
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
  await page.keyboard.type("adr342 hc8 live");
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
                field("p-parent", "parent", "string"),
                field("p-kids", "kids", "boolean"),
                field("p-weight", "weight", "number"),
              ],
              mockData: [],
              useMockData: false,
            },
            {
              kind: "endpoint",
              id: "data:endpoint:parts",
              name: "parts",
              method: "GET",
              baseUrl: remote,
              path: "/parts",
              headers: [],
              queryParams: [],
              bodyType: "none",
              bodyTemplate: "",
              responseMapping: {
                dataPath: "items",
                totalPath: "total",
              },
              querySerialization: {
                kind: "suffix",
                pageSize: 1000,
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
            fieldMap: { value: "p-id", parentId: "p-parent" },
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
        ["weight", "Weight"],
      ].forEach(([key, children], at) =>
        edit(column(at), {
          key,
          children,
          ...(key === "weight"
            ? { aggregate: "sum", allowsSorting: true }
            : {}),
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
      ws.execute(
        h.table.catalogTableTotalsCommand(g(), plan.id, true, ws.newId),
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
  await pub.waitForTimeout(6000);
  const shown = await pub.evaluate(
    (id) =>
      document.querySelectorAll(
        `[data-catalog-id$="::${id}"] tbody [role="row"]`,
      ).length,
    ids.table,
  );
  check(
    "0 the Table shows the hierarchy's top rows (the rows load whole and the tree runs here)",
    shown > 0,
    { shown },
  );

  if (process.env.HC8_DIAG) {
    const probe = () =>
      pub.evaluate((id) => {
        const root = document.querySelector(`[data-catalog-id$="::${id}"]`);
        const heads = [...root.querySelectorAll('[role="columnheader"]')].map(
          (c) => [
            c.textContent?.trim(),
            c.getAttribute("aria-sort"),
            c.getAttribute("data-allows-sorting"),
          ],
        );
        return {
          heads,
          first: root
            .querySelector('tbody [role="row"]')
            ?.getAttribute("data-key"),
          rows: root.querySelectorAll('tbody [role="row"]').length,
        };
      }, ids.table);
    console.log("DIAG before", JSON.stringify(await probe()));
    await pub
      .locator(`[data-catalog-id$="::${ids.table}"] [role="columnheader"]`, {
        hasText: "Weight",
      })
      .click();
    await pub.waitForTimeout(1500);
    console.log("DIAG after1", JSON.stringify(await probe()));
    await pub
      .locator(`[data-catalog-id$="::${ids.table}"] [role="columnheader"]`, {
        hasText: "Weight",
      })
      .click();
    await pub.waitForTimeout(1500);
    console.log("DIAG after2", JSON.stringify(await probe()));
    await browser.close();
    server.close();
    process.exit(0);
  }
  const setConfig = async (treeTotals, parentAggregates) => {
    await page.evaluate(
      ({ id, treeTotals, parentAggregates }) => {
        const h = window.__COMPOSITION_CATALOG__;
        const ws = h.workspace;
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id }],
            props: {
              treeTotals: { kind: "set", value: treeTotals },
              showParentAggregates: { kind: "set", value: parentAggregates },
            },
            label: "hc8",
          }),
        );
      },
      { id: ids.table, treeTotals, parentAggregates },
    );
    await pub.waitForTimeout(1500);
  };
  // (A real press on the header, timed in the page: from its `pointerdown` to the first body row
  //  changing — the sort's rows shown — and two frames after, when the paint is done.)
  const header = pub.locator(
    `[data-catalog-id$="::${ids.table}"] [role="columnheader"]`,
    { hasText: "Weight" },
  );
  const sortClick = async () => {
    await pub.evaluate((id) => {
      const root = document.querySelector(`[data-catalog-id$="::${id}"]`);
      const firstKey = () =>
        root.querySelector('tbody [role="row"]')?.getAttribute("data-key");
      const before = firstKey();
      const head = [...root.querySelectorAll('[role="columnheader"]')].find(
        (c) => /Weight/.test(c.textContent ?? ""),
      );
      window.__hc8 = new Promise((resolve) => {
        let t0;
        head.addEventListener(
          "pointerdown",
          () => {
            t0 = performance.now();
          },
          { capture: true, once: true },
        );
        const watch = new MutationObserver(() => {
          if (t0 === undefined || firstKey() === before) return;
          watch.disconnect();
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(performance.now() - t0)),
          );
        });
        watch.observe(root, {
          childList: true,
          subtree: true,
          attributes: true,
        });
        setTimeout(() => {
          watch.disconnect();
          resolve(-1);
        }, 4000);
      });
    }, ids.table);
    await header.click();
    return pub.evaluate(() => window.__hc8);
  };
  const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
  const client = await pub.context().newCDPSession(pub);
  const measure = async (rate) => {
    await client.send("Emulation.setCPUThrottlingRate", { rate });
    const samples = {};
    const configs = {
      A: ["all", false],
      B: ["leaves", false],
      C: ["leaves", true],
    };
    // (Alternating rounds: A B C A B C A B C — the machine's drift lands on all three.)
    for (let round = 0; round < 3; round += 1)
      for (const [name, [scope, parents]] of Object.entries(configs)) {
        await setConfig(scope, parents);
        await sortClick(); // warm (the first press can leave the first row where it was: -1 is fine)
        const times = [];
        for (let i = 0; i < 5; i += 1) times.push(await sortClick());
        if (times.some((time) => time < 0))
          throw new Error(`the sort never showed (${JSON.stringify(times)})`);
        (samples[name] ??= []).push(median(times));
      }
    await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    return Object.fromEntries(
      Object.entries(samples).map(([k, v]) => [k, median(v)]),
    );
  };
  for (const rate of [1, 4]) {
    const m = await measure(rate);
    const ratioScope = m.B / m.A;
    const ratioParents = m.C / m.B;
    check(
      `HC8 sort click, CPU ${rate}x: scope leaves/all ${ratioScope.toFixed(2)} · sub-aggregates on/off ${ratioParents.toFixed(2)} (≤ 1.10)`,
      ratioScope <= 1.1 && ratioParents <= 1.1,
      {
        ms: Object.fromEntries(
          Object.entries(m).map(([k, v]) => [k, Number(v.toFixed(1))]),
        ),
      },
    );
  }
} finally {
  check("page errors 0", errors.length === 0, errors);
  await browser.close();
  server.close();
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
