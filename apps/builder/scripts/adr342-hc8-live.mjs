#!/usr/bin/env node
// ADR-342 HC8 live — 10,000 rows, depth 6, loaded whole from a plain server (no child declarations: the tree
// is indexed here, as before). A Table with a totals row (Weight sum) in a real Preview tab: the time
// from a header click (sort) or a SearchField keystroke to the rows shown in the new order, in alternating pairs
//   A: totals scope `all` · sub-aggregates off     B: `leaves` · off     C: `leaves` · on
// at CPU 1x and 4x. The ratio of the medians must stay ≤ 1.10 (ADR-342 HC8).
//   node apps/builder/scripts/adr342-hc8-live.mjs [out-dir]
// Builds a production harness by default. HC8_DIST can reuse an existing perf:build-dist output.
import { createServer } from "node:http";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { serveHarnessDist } from "./perfDist.mjs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/adr342-hc8-live";
mkdirSync(OUT, { recursive: true });
const dist = process.env.HC8_DIST ?? mkdtempSync(join(OUT, "production-"));
if (!process.env.HC8_DIST)
  execFileSync("pnpm", ["perf:build-dist", "--", "--out", dist], {
    stdio: "inherit",
  });
const site = await serveHarnessDist(dist, Number(process.env.HC8_PORT ?? 4290));
const BASE = site.url;
// 10,000 rows: 60 tops, each part has 3 children down to depth 6 until the rows run out.
const ROWS = [];
{
  const queue = [];
  for (let i = 0; i < 60; i += 1) {
    const row = {
      id: `n${ROWS.length}`,
      name: `${i === 0 ? "Z" : ""}Part ${ROWS.length}`,
      parent: null,
      kids: false,
      depth: 1,
      status: i < 30 ? 1 + (i % 7) : null,
    };
    ROWS.push(row);
    queue.push(row);
  }
  while (ROWS.length < 10000 && queue.length) {
    const parent = queue.shift();
    if (parent.depth >= 6) continue;
    for (let k = 0; k < 3 && ROWS.length < 10000; k += 1) {
      const row = {
        id: `n${ROWS.length}`,
        name: `Part ${ROWS.length}`,
        parent: parent.id,
        kids: false,
        depth: parent.depth + 1,
        status: 1 + (ROWS.length % 11),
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
  const items = ROWS.map(({ depth, ...row }) => row);
  res.writeHead(200, { "content-type": "application/json", ...cors });
  res.end(JSON.stringify({ items, total: ROWS.length }));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const REMOTE = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ channel: "chrome", headless: false });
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
const measurements = [];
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
                {
                  id: "p-parent",
                  key: "parent",
                  type: "reference",
                  reference: {
                    collectionId: "parts",
                    keyField: "p-id",
                    hierarchy: { name: "Assembly", kind: "containment" },
                  },
                },
                field("p-kids", "kids", "boolean"),
                field("p-type", "type", "string"),
                field("p-status", "status", "number"),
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
              },
              querySerialization: {
                kind: "none",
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
      const status = within("Column").find(
        (column) => column.props.key === "status",
      );
      edit(status, {
        children: "Weight",
        aggregate: "sum",
        allowsSorting: true,
      });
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
    { remote: REMOTE },
  );
  await page.waitForTimeout(1500);
  let pub, header, input;
  // Publish reads a snapshot. Open a fresh one for each arm and verify the rendered totals.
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
    if (pub) await pub.close();
    await page.waitForTimeout(700);
    const opened = context.waitForEvent("page");
    await page
      .getByRole("button", { name: /^(Preview|미리보기)$/ })
      .first()
      .click();
    pub = await opened;
    pub.on("pageerror", (e) => errors.push("publish: " + e.message));
    await pub.waitForURL(/\/publish\//, { timeout: 20000 });
    header = pub.locator(
      `[data-catalog-id$="::${ids.table}"] [role="columnheader"]`,
      { hasText: "Weight" },
    );
    input = pub.locator('input[type="search"]').first();
    const expected = ROWS.reduce(
      (sum, row) =>
        sum + (treeTotals === "leaves" && row.kids ? 0 : (row.status ?? 0)),
      0,
    );
    await pub
      .waitForFunction(
        ({ id, expected, parentAggregates }) => {
          const root = document.querySelector(`[data-catalog-id$="::${id}"]`);
          return (
            Number(
              root?.querySelector("tfoot")?.textContent.replace(/[^0-9]/g, ""),
            ) === expected &&
            root.querySelector("tbody").textContent.includes("≈") ===
              parentAggregates
          );
        },
        { id: ids.table, expected, parentAggregates },
        { timeout: 12000 },
      )
      .catch(async (e) => {
        console.error(
          "Wrong arm",
          expected,
          parentAggregates,
          await pub.locator("tfoot").allTextContents(),
          await pub
            .locator("tbody")
            .evaluateAll((els) => els.map((e) => e.textContent.slice(-180))),
        );
        throw e;
      });
    await pub.waitForTimeout(500);
  };
  // (A real press on the header, timed in the page: from its `pointerdown` to the first body row
  //  changing — the sort's rows shown — and two frames after, when the paint is done.)
  const measureInput = async (search = false) => {
    await pub.evaluate(
      ({ id, search }) => {
        const root = document.querySelector(`[data-catalog-id$="::${id}"]`);
        const firstKey = () =>
          root.querySelector('tbody [role="row"]')?.getAttribute("data-key");
        const before = firstKey();
        const head = [...root.querySelectorAll('[role="columnheader"]')].find(
          (c) => /Weight/.test(c.textContent ?? ""),
        );
        window.__hc8 = new Promise((resolve) => {
          let t0;
          const target = search
            ? document.querySelector('input[type="search"]')
            : head;
          target.addEventListener(
            search ? "keydown" : "pointerdown",
            () => {
              t0 = performance.now();
            },
            { capture: true, once: true },
          );
          const watch = new MutationObserver(() => {
            if (t0 === undefined || !firstKey()) return;
            if (
              search
                ? root.querySelectorAll('tbody [role="row"]').length !== 1 ||
                  firstKey() !== "n0"
                : firstKey() === before
            )
              return;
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
      },
      { id: ids.table, search },
    );
    if (search) await input.press("z");
    else await header.click();
    return pub.evaluate(() => window.__hc8);
  };
  const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

  const measure = async (rate) => {
    const samples = {};
    const searches = {};
    const searchOnce = async () => {
      const elapsed = await measureInput(true);
      if (elapsed < 0)
        throw new Error(
          "Search failed: " +
            JSON.stringify(
              await pub
                .locator("tbody [role=row]")
                .evaluateAll((els) =>
                  els
                    .slice(0, 4)
                    .map((e) => [e.getAttribute("data-key"), e.textContent]),
                ),
            ),
        );
      await input.press("Backspace");
      await pub.waitForFunction(
        (id) =>
          document.querySelectorAll(
            `[data-catalog-id$="::${id}"] tbody [role="row"]`,
          ).length >= 60,
        ids.table,
      );
      await pub.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(done)),
          ),
      );
      return elapsed;
    };
    const configs = {
      A: ["all", false],
      B: ["leaves", false],
      C: ["leaves", true],
    };
    // (Alternating rounds: A B C A B C A B C — the machine's drift lands on all three.)
    for (let round = 0; round < 3; round += 1)
      for (const [name, [scope, parents]] of Object.entries(configs)) {
        await setConfig(scope, parents);
        const client = await context.newCDPSession(pub);
        await client.send("Emulation.setCPUThrottlingRate", { rate });
        // The first ascending sort can leave n0 in first place. Wait for the header state.
        await header.click();
        await pub.waitForFunction(
          (id) =>
            document.querySelector(
              `[data-catalog-id$="::${id}"] [role="columnheader"][aria-sort="ascending"]`,
            ),
          ids.table,
        );
        await pub.evaluate(
          () =>
            new Promise((done) =>
              requestAnimationFrame(() => requestAnimationFrame(done)),
            ),
        );
        const times = [];
        for (let i = 0; i < 5; i += 1) times.push(await measureInput());
        if (times.some((time) => time < 0))
          throw new Error(`the sort never showed (${JSON.stringify(times)})`);
        (samples[name] ??= []).push(median(times));
        const keys = [];
        await searchOnce();
        for (let i = 0; i < 5; i++) keys.push(await searchOnce());
        (searches[name] ??= []).push(median(keys));
        measurements.push({ rate, round, name, times, keys });
        console.log(JSON.stringify(measurements.at(-1)));
      }

    return { sort: samples, search: searches };
  };
  for (const rate of [1, 4]) {
    for (const [action, samples] of Object.entries(await measure(rate))) {
      const m = Object.fromEntries(
        Object.entries(samples).map(([k, v]) => [k, median(v)]),
      );
      const ratioScope = m.B / m.A;
      const ratioParents = m.C / m.B;
      check(
        `HC8 ${action}, CPU ${rate}x: scope leaves/all ${ratioScope.toFixed(2)} · sub-aggregates on/off ${ratioParents.toFixed(2)} (≤ 1.10)`,
        ratioScope <= 1.1 && ratioParents <= 1.1,
        {
          ms: Object.fromEntries(
            Object.entries(m).map(([k, v]) => [k, Number(v.toFixed(1))]),
          ),
        },
      );
    }
  }
} finally {
  check("page errors 0", errors.length === 0, errors);
  writeFileSync(
    join(OUT, "measurements.json"),
    JSON.stringify({ dist, results, measurements }, null, 2),
  );
  await browser.close();
  await site.close();
  server.close();
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
