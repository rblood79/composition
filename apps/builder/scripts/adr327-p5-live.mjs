#!/usr/bin/env node
// ADR-327 G5 live — Phase 5 (범위 검색, Decision 10b ~ 10e · 사용자 결정 5 와 2026-12-02) 를 실제 Builder → Publish 에서:
//   Users (u1 … u6 — type A A B B C C) 에 연결한 FilterBar 범위 둘과 범위 밖 Table 하나 —
//     범위 1 (「Remember filters」 · 주소) = Table 1 (검색 칸, fuzzy) + Chart 1 (bar — 이름 × 점수, 같은 Users)
//     범위 2 = Table 2 (검색 칸) + Chart 2 (공유 보기 「By type」 — type 으로 묶은 개수: 이름 검색을 받을 수 없다)
//     범위 밖 = Table 3 (검색 칸)
//   1. Table 1 검색 칸에 「Usr2」 — Table 1 행 = User 2, Chart 1 범주 = Table 1 의 행 (oracle = Table 의 행), Table 3 · 2 는 6 행
//   2. 사용자 결정: 범위 1 의 FilterBar 에 칩 없음 · 「User」 · 「Usr2」 글자 없음
//   3. Decision 10d: 주소 (URL) · localStorage 에 「Usr2」 없음
//   4. 범위 밖 Table 3 에 「User 5」 — Table 3 = User 5, Table 1 · Chart 1 그대로
//   5. R5: Table 2 에 「User 3」 — Table 2 = User 3 (Table 자기 검색), Chart 2 의 묶음 막대 그대로 (A · B · C)
//   6. 새로 열기 (reload) — 범위 1 의 검색은 복원되지 않는다: Table 1 · Chart 1 = 6
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr327-p5-live.mjs <out-dir> [--headless]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr327-p5-live";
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
const ALL = ["User 1", "User 2", "User 3", "User 4", "User 5", "User 6"];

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
  viewport: { width: 1600, height: 1800 },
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
  await page.keyboard.type("adr327 p5 live");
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

  await page.evaluate(
    async ({ REPO }) => {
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
      const { catalogTableSearchCommand } = await import(
        loaded(
          /catalogRuntime\/viewAuthoring\.ts$/,
          "/src/builder/catalogRuntime/viewAuthoring.ts",
        )
      );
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
                { id: "f-score", key: "score", type: "number", label: "Score" },
                // (The palette Table's third Column reads `status` — every search Column names a
                //  field: a Column that names none keeps the search the Table's own.)
                {
                  id: "f-status",
                  key: "status",
                  type: "string",
                  label: "Status",
                },
              ],
              mockData: ["A", "A", "B", "B", "C", "C"].map((type, i) => ({
                id: `u${i + 1}`,
                name: `User ${i + 1}`,
                status: i % 2 ? "on" : "off",
                type,
                score: (i + 1) * 10,
              })),
              useMockData: true,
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
      const ref = binding.catalogBindingRef({
        source: "dataTable",
        collectionId: "users",
        name: "Users",
      });
      const bind = (id) =>
        ws.execute(binding.catalogBindingCommand([{ kind: "node", id }], ref));
      const set = (id, props) =>
        ws.execute(
          c.setFields({
            targets: [{ kind: "node", id }],
            props: Object.fromEntries(
              Object.entries(props).map(([k, value]) => [
                k,
                { kind: "set", value },
              ]),
            ),
          }),
        );
      const N = (name) => `project:node:p5-${name}`;
      insert(N("bar1"), "FilterBar");
      insert(N("table1"), "Table");
      insert(N("chart1"), "Chart");
      insert(N("bar2"), "FilterBar");
      insert(N("table2"), "Table");
      insert(N("chart2"), "Chart");
      insert(N("table3"), "Table");
      for (const t of ["table1", "table2", "table3", "chart1"]) bind(N(t));
      set(N("chart1"), {
        chartType: "bar",
        dimension: "name",
        metric: "score",
        color: "",
      });
      ws.execute(
        c.addView({
          entry: {
            kind: "view",
            id: "project:view:p5-by-type",
            name: "By type",
            source: { collectionId: "data:collection:users" },
            where: { id: "where", op: "and", items: [] },
            groupBy: [["data:field:f-type"]],
            aggregates: [{ fn: "count", as: "n" }],
          },
        }),
      );
      ws.execute(
        binding.catalogBindingCommand([{ kind: "node", id: N("chart2") }], {
          ...ref,
          viewId: "project:view:p5-by-type",
        }),
      );
      set(N("chart2"), {
        chartType: "bar",
        dimension: "type",
        metric: "n",
        color: "",
      });
      set(N("table1"), { searchMatch: "fuzzy" });
      set(N("bar1"), { rememberFilters: true });
      for (const t of ["table1", "table2", "table3"]) {
        const { command } = catalogTableSearchCommand(
          ws.runtime.graph,
          { tableId: N(t), label: `Search ${t}` },
          ws.newId,
        );
        ws.execute(command);
      }
      ws.execute(setFilterBarTargets(N("bar1"), [N("table1"), N("chart1")]));
      ws.execute(setFilterBarTargets(N("bar2"), [N("table2"), N("chart2")]));
    },
    { REPO },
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
  await pub.waitForTimeout(2500);

  const read = () =>
    pub.evaluate(() => {
      const grids = [...document.querySelectorAll('[role="grid"]')];
      const charts = [...document.querySelectorAll(".react-aria-Chart")];
      const rows = (g) =>
        [...g.querySelectorAll('[role="row"]')]
          .map((row) => /User \d/.exec(row.textContent)?.[0])
          .filter(Boolean);
      const labels = (c, re) => [
        ...new Set(
          [...c.querySelectorAll("svg text")]
            .map((t) => t.textContent.trim())
            .filter((t) => re.test(t)),
        ),
      ];
      const bars = [
        ...document.querySelectorAll(
          ".react-aria-FilterBar, [data-rule-id='FilterBar']",
        ),
      ];
      return {
        tables: grids.map(rows),
        chart1: charts[0] ? labels(charts[0], /^User \d$/) : null,
        chart2: charts[1] ? labels(charts[1], /^[ABC]$/) : null,
        bar1Text: bars[0]?.textContent ?? null,
        bar1Groups: bars[0]?.querySelectorAll('[role="group"]').length ?? null,
        url: location.href,
        stored: Object.keys(localStorage)
          .map((k) => `${k}=${localStorage.getItem(k)}`)
          .filter((s) => s.includes("filter")),
      };
    });
  const type = async (index, text) => {
    const box = pub.getByRole("searchbox").nth(index);
    await box.click();
    await box.fill("");
    await box.pressSequentially(text, { delay: 40 });
    await pub.waitForTimeout(1500);
  };

  const start = await read();
  record(
    "0-start",
    start.tables.length === 3 && start.tables.every((t) => same(t, ALL)),
    start,
  );
  await type(0, "Usr2");
  const s1 = await read();
  await pub.screenshot({ path: `${OUT}/1-scoped-search.png`, fullPage: true });
  record(
    "1-table-and-chart-follow-fuzzy-search",
    same(s1.tables[0], ["User 2"]) &&
      same(s1.chart1, s1.tables[0]) &&
      same(s1.tables[1], ALL) &&
      same(s1.tables[2], ALL),
    { tables: s1.tables, chart1: s1.chart1 },
  );
  record(
    "2-no-chip",
    s1.bar1Text !== null &&
      !/Usr2|User 2/.test(s1.bar1Text) &&
      s1.bar1Groups === 0,
    { bar1Text: s1.bar1Text, groups: s1.bar1Groups },
  );
  record(
    "3-not-in-address-or-memory",
    !/Usr2/.test(decodeURIComponent(s1.url)) &&
      !s1.stored.some((s) => s.includes("Usr2")),
    { url: s1.url, stored: s1.stored },
  );
  await type(2, "User 5");
  const s2 = await read();
  record(
    "4-outside-table-own-search",
    same(s2.tables[2], ["User 5"]) &&
      same(s2.tables[0], ["User 2"]) &&
      same(s2.chart1, ["User 2"]),
    { tables: s2.tables, chart1: s2.chart1 },
  );
  await type(1, "User 3");
  const s3 = await read();
  await pub.screenshot({ path: `${OUT}/2-refused-scope.png`, fullPage: true });
  record(
    "5-R5-grouped-chart-scope-keeps-table-search",
    same(s3.tables[1], ["User 3"]) && same(s3.chart2, ["A", "B", "C"]),
    { table2: s3.tables[1], chart2: s3.chart2 },
  );
  await pub.reload();
  await pub.waitForSelector('[role="grid"]', { timeout: 60000 });
  await pub.waitForTimeout(2500);
  const s4 = await read();
  record(
    "6-reload-restores-no-search",
    same(s4.tables[0], ALL) && same(s4.chart1, ALL),
    { tables: s4.tables, chart1: s4.chart1, url: s4.url },
  );
  record("7-page-errors-0", errors.length === 0, errors);
} catch (error) {
  record("run", false, String(error?.stack ?? error));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  process.exit(failed ? 1 : 0);
}
