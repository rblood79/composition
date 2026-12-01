#!/usr/bin/env node
// ADR-327 G0 live — 지금 어휘로 Table → 변수 → Chart (breakdown §7 Phase 0 「F2 · F3 의 조합 확인」): 실제 Builder 에서
// Users collection (u1 … u6 — type A A B B C C) 에 연결한 Table (선택 single) 과 Chart (bar — 이름 × 점수, 내장 보기
// 「type = !var.picked」, 값이 비면 건너뜀) 을 놓고, page 변수 picked 와 Table 규칙 「선택 변경 → Set state picked =
// !item.keys.type」 을 만든 뒤 Publish 에서
//   1. 첫 화면: 변수가 비어 Chart 의 범주 = 6 명 (조건 건너뜀)
//   2. Table 의 User 3 (type B) 행을 누르면 Chart 의 범주 = User 3 · User 4 (type B 둘)
//   3. User 5 (type C) 로 바꾸면 User 5 · User 6
//   4. page error 0
//
//   BUILDER_URL=http://localhost:5173 AUTH_STATE=<.auth-session.json> node apps/builder/scripts/adr327-g0-live.mjs <out-dir> [--headless]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr327-g0-live";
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
  viewport: { width: 1600, height: 1000 },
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
  await page.keyboard.type("adr327 g0 live");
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

  const made = await page.evaluate(async () => {
    const {
      workspace: ws,
      commands: c,
      palette,
      binding,
    } = window.__COMPOSITION_CATALOG__;
    const loaded = (path) =>
      performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((entry) => new URL(entry).pathname === path)
        .at(-1) ?? path;
    const { catalogVariableCommands: v } = await import(
      loaded("/src/builder/catalogRuntime/stateVariables.ts")
    );
    const { catalogInteractionsCommand, catalogNewInteraction } = await import(
      loaded("/src/builder/catalogRuntime/interactions.ts")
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
            ],
            mockData: ["A", "A", "B", "B", "C", "C"].map((type, i) => ({
              id: `u${i + 1}`,
              name: `User ${i + 1}`,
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
    const table = "project:node:g0-table";
    const chart = "project:node:g0-chart";
    insert(table, "Table");
    insert(chart, "Chart");
    const ref = binding.catalogBindingRef({
      source: "dataTable",
      collectionId: "users",
      name: "Users",
    });
    ws.execute(
      binding.catalogBindingCommand([{ kind: "node", id: table }], ref),
    );
    const before = new Set(
      graph.getEntry(graph.projectId).stateVariableIds ?? [],
    );
    ws.execute(v.add(pageId, "picked", ws.newId));
    const picked = [...(graph.getEntry(graph.projectId).stateVariableIds ?? [])]
      .filter((id) => !before.has(id))
      .map((id) => graph.getEntry(id))
      .find((entry) => entry.name === "picked");
    ws.execute(
      binding.catalogBindingCommand([{ kind: "node", id: chart }], {
        ...ref,
        view: {
          where: {
            id: "where",
            op: "and",
            items: [
              {
                id: "c-type",
                fields: [["data:field:f-type"]],
                op: "equals",
                value: `!var.${picked.id}`,
              },
            ],
          },
        },
      }),
    );
    ws.execute(
      c.setFields({
        targets: [{ kind: "node", id: chart }],
        props: {
          chartType: { kind: "set", value: "bar" },
          dimension: { kind: "set", value: "name" },
          metric: { kind: "set", value: "score" },
          color: { kind: "set", value: "" },
        },
      }),
    );
    ws.execute(
      c.setFields({
        targets: [{ kind: "node", id: table }],
        props: { selectionMode: { kind: "set", value: "single" } },
      }),
    );
    const owner = { ownerId: table };
    ws.execute(
      catalogInteractionsCommand(
        owner,
        [
          catalogNewInteraction(
            owner,
            "onSelectionChange",
            [
              {
                opcode: "setState",
                variableId: picked.id,
                op: "set",
                value: "!item.keys.type",
              },
            ],
            ws.newId,
          ),
        ],
        "Rules",
      ),
    );
    const one = (id) => ws.root.recordsOfSource(id)[0];
    return { table: one(table), chart: one(chart), picked: picked.id };
  });
  await page.waitForTimeout(1200);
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
  await pub.waitForTimeout(1500);

  // The Chart's category labels (the scene's axis text — svg `text`, not the Table's cells).
  const categories = () =>
    pub.evaluate(() => [
      ...new Set(
        [...document.querySelectorAll("svg text")]
          .map((t) => t.textContent.trim())
          .filter((t) => /^User \d+$/.test(t)),
      ),
    ]);
  const pickRow = async (name) => {
    await pub
      .getByRole("row", { name: new RegExp(`${name}\\b`) })
      .first()
      .click();
    await pub.waitForTimeout(1200);
  };

  const all = await categories();
  record(
    "1-start-all-six",
    same(all, ["User 1", "User 2", "User 3", "User 4", "User 5", "User 6"]),
    all,
  );
  await pub.screenshot({ path: `${OUT}/1-start.png` });
  await pickRow("User 3");
  const b = await categories();
  record("2-pick-B", same(b, ["User 3", "User 4"]), b);
  await pub.screenshot({ path: `${OUT}/2-pick-b.png` });
  await pickRow("User 5");
  const cc = await categories();
  record("3-pick-C", same(cc, ["User 5", "User 6"]), cc);
  await pub.screenshot({ path: `${OUT}/3-pick-c.png` });

  record("4-page-errors-0", errors.length === 0, errors);
} catch (error) {
  record("run", false, String(error?.stack ?? error));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  process.exit(failed ? 1 : 0);
}
