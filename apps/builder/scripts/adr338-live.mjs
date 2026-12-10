#!/usr/bin/env node
// ADR-338 G4 live — a list reads past its reference in a real Builder:
//   1. Teams · Users (`team` points at Teams' key) made through the data store; a GridList · a Table ·
//      a Chart on Home bound to Users
//   2. picked in the UI: GridList 「Show a referenced value」 → team › name (a stored path token) ·
//      Chart Category → team › name; the Table's Column key `team.name` and its Cell
//   3. Canvas records · Preview DOM · Publish DOM show the same texts (a gone target empty)
//   4. a Teams row renamed · Teams' column renamed → the surfaces follow, the token unchanged
//   5. Design panel 「rows point at a row that is not there」 · the Data grid shows the target's name
//   6. Publish: a row with its own `team.name` (an API extra property) — the Column's filter dialog
//      lists and keeps the shown value, an authored view's condition on the same path keeps reading
//      the target
//   page errors 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr338-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { railButton } from "./railButton.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr338-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const browser = await chromium.launch({
  channel: "chrome",
  headless: !process.argv.includes("--headed"),
});
const context = await browser.newContext({
  storageState: loadStorageState(
    `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
    new URL(BASE).origin,
  ),
  locale: "en-US",
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("builder: " + e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The app's own data store module (a bare path would load a second, unbound one). */
const storeUrl = () =>
  page.evaluate(
    () =>
      performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((name) => /\/src\/builder\/stores\/data\.ts(\?|$)/.test(name))
        .pop() ?? "/src/builder/stores/data.ts",
  );
const change = async (ops) =>
  page.evaluate(
    async ({ url, ops }) => {
      const { useDataStore } = await import(url);
      return await useDataStore
        .getState()
        .applyDataChange({ ops, origin: "user" });
    },
    { url: await storeUrl(), ops },
  );
/** Each row of a list on the Canvas: its texts joined. */
const canvasRows = (nodeId, rule) =>
  page.evaluate(
    ({ nodeId, rule }) => {
      const { root } = window.__COMPOSITION_CATALOG__.workspace;
      const text = (id) => {
        const r = root.canvasInputs.get(id);
        if (!r || r.hidden) return [];
        const own =
          (r.bindingId === "text" ||
            r.ruleId === "Text" ||
            r.ruleId === "Cell") &&
          !r.children.length
            ? [String(r.derivedProps?.children ?? r.props.children ?? "")]
            : [];
        return [...own, ...r.children.flatMap(text)];
      };
      const out = [];
      const walk = (id) => {
        const r = root.canvasInputs.get(id);
        if (!r) return;
        if (r.ruleId === rule) return void out.push(text(id).join(" | "));
        r.children.forEach(walk);
      };
      walk(root.recordsOfSource(nodeId)[0]);
      return out;
    },
    { nodeId, rule },
  );
const domRows = (target, nodeId, selector) =>
  target.evaluate(
    ({ nodeId, selector }) => {
      const root = document.querySelector(`[data-catalog-id$="::${nodeId}"]`);
      return root
        ? [...root.querySelectorAll(selector)].map((row) =>
            row.textContent.replace(/\s+/g, " ").trim(),
          )
        : null;
    },
    { nodeId, selector },
  );
const chartTexts = (target, nodeId) =>
  target.evaluate((nodeId) => {
    const root = document.querySelector(`[data-catalog-id$="::${nodeId}"]`);
    return root
      ? [...root.querySelectorAll("svg text")].map((el) => el.textContent)
      : null;
  }, nodeId);
const select = (nodeId) =>
  page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    ws.selectRecords([ws.root.recordsOfSource(id)[0]]);
  }, nodeId);

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr338 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  // 1 — the data and three bound components.
  await change([
    {
      op: "create_collection",
      id: "teams",
      name: "Teams",
      keyField: "t-code",
      schema: [
        { id: "t-code", key: "code", type: "string" },
        { id: "t-name", key: "name", type: "string" },
      ],
      rows: [
        { code: "a", name: "Alpha" },
        { code: "b", name: "Beta" },
      ],
    },
    {
      op: "create_collection",
      id: "users",
      name: "Users",
      schema: [
        { id: "u-id", key: "id", type: "string" },
        { id: "u-name", key: "name", type: "string" },
        { id: "u-score", key: "score", type: "number" },
        {
          id: "u-team",
          key: "team",
          type: "reference",
          reference: { collectionId: "teams", keyField: "t-code" },
        },
      ],
      rows: [
        { id: "1", name: "Kim", score: 3, team: "a" },
        { id: "2", name: "Park", score: 5, team: "b" },
        { id: "3", name: "Lee", score: 2, team: "gone" },
        { id: "4", name: "Choi", score: 4, team: "a", "team.name": "Local" },
      ],
    },
  ]);
  const ids = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const home = g.getEntry(g.getEntry(g.projectId).pageIds[0]);
    const out = {};
    for (const type of ["GridList", "Table", "Chart"]) {
      const plan = h.palette.catalogPaletteInsertPlan(
        {
          graph: g,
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
            collectionId: "users",
            name: "Users",
          }),
          ws.newId,
        ),
      );
      out[type] = plan.id;
    }
    return out;
  });
  await page.waitForTimeout(1200);

  // 2 — the Table: its first two Columns name · team.name, filter and grouping on the second.
  const columns = await page.evaluate((id) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const { root } = ws;
    const heads = [];
    const walk = (rid) => {
      const r = root.domInputs.get(rid);
      if (!r) return;
      if (r.ruleId === "Column") heads.push(r);
      else r.children.forEach(walk);
    };
    walk(root.recordsOfSource(id)[0]);
    const targets = heads.map((r) => ws.positionOfRecord(r.id).target);
    const keys = ["name", "team.name"];
    const picked = targets.slice(-2);
    // (The Row template's Cells of those Columns — what a Cell's picker stores.)
    const cells = [];
    const walkCells = (rid) => {
      const r = root.domInputs.get(rid);
      if (!r) return;
      if (r.ruleId === "Cell") cells.push(r);
      else r.children.forEach(walkCells);
    };
    walkCells(root.recordsOfSource(id)[0]);
    const tokens = ["{#u-name}", "{#u-team.#t-name}"];
    const cellTargets = cells
      .slice(0, heads.length)
      .slice(-2)
      .map((r) => ws.positionOfRecord(r.id).target);
    picked.forEach((target, at) =>
      ws.execute(
        h.commands.setFields({
          targets: [target],
          props: {
            key: { kind: "set", value: keys[at] },
            children: { kind: "set", value: keys[at] },
            allowsFiltering: { kind: "set", value: true },
            allowsGrouping: { kind: "set", value: true },
            allowsSorting: { kind: "set", value: true },
          },
          label: "Column",
        }),
      ),
    );
    cellTargets.forEach((target, at) =>
      ws.execute(
        h.commands.setFields({
          targets: [target],
          props: { children: { kind: "set", value: tokens[at] } },
          label: "Cell",
        }),
      ),
    );
    return heads.length;
  }, ids.Table);
  await page.waitForTimeout(900);

  // 2 — the UI: Design panel of the GridList, then of the Chart.
  const design = railButton(page, "properties");
  if ((await design.getAttribute("aria-pressed")) !== "true") {
    await design.click();
    await page.waitForTimeout(900);
  }
  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  await select(ids.GridList);
  await page.waitForTimeout(900);
  const missingNotice = panel.getByText(/point at a row that is not there/);
  await missingNotice
    .first()
    .waitFor({ timeout: 10000 })
    .catch(() => {});
  check(
    "Design · Data source reports the rows whose target is gone",
    /^1 rows point at a row/.test(
      (await missingNotice.count())
        ? await missingNotice.first().textContent()
        : "",
    ),
    await missingNotice.allTextContents(),
  );
  await page.screenshot({ path: `${OUT}/1-design-gridlist.png` });
  const referenceButton = panel.getByRole("button", {
    name: "Show a referenced value",
  });
  await referenceButton.first().scrollIntoViewIfNeeded();
  await referenceButton.first().click();
  await page.waitForTimeout(500);
  const groupForm = await panel.evaluate((el) =>
    [...el.querySelectorAll("button")].map((b) => b.textContent.trim()),
  );
  await page.screenshot({ path: `${OUT}/2-referenced-value.png` });
  await panel
    .getByRole("button", { name: "Create", exact: true })
    .last()
    .click();
  await page.waitForTimeout(700);
  const toast = await page
    .locator('[role="alertdialog"], [role="alert"], .toast')
    .allTextContents();
  await page.waitForTimeout(300);
  const token = await page.evaluate(() => {
    const g = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
    const found = [];
    const visit = (id) => {
      const e = g.getEntry(id);
      if (e?.kind !== "node") return;
      const v = e.props.children?.value;
      if (typeof v === "string" && v.includes("{#u-team"))
        found.push({ v, bound: !!e.binding });
      e.children.forEach(visit);
      for (const o of e.descendantOverrides ?? [])
        if (o.kind === "fillSlot") o.childIds.forEach(visit);
    };
    g.getEntry(g.getEntry(g.projectId).pageIds[0]).children.forEach(visit);
    return found;
  });
  check(
    "「Show a referenced value」 puts a Text with the path token (no key connection)",
    // (The GridList's new Text, and the Table's Cell set above.)
    token.length === 2 &&
      token.every((item) => item.v === "{#u-team.#t-name}" && !item.bound),
    token.length ? token : { toast, groupForm },
  );

  await select(ids.Chart);
  await page.waitForTimeout(1200);
  const category = panel
    .locator("fieldset, .property-fieldset, .react-aria-Select")
    .filter({ hasText: /^Category(?! spacing)/ })
    .getByRole("button")
    .first();
  await category.scrollIntoViewIfNeeded().catch(() => {});
  await category.click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
  const offered = await page.getByRole("option").allTextContents();
  if (!offered.includes("team › name")) await page.keyboard.press("Escape");
  await page
    .getByRole("option", { name: "team › name" })
    .click({ timeout: 4000 })
    .catch(() => {});
  await page.waitForTimeout(1200);
  const dimension = await page.evaluate(
    (id) =>
      Object.entries(
        window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(id)
          .props,
      )
        .filter(([, w]) => String(w.value).startsWith("#u-team"))
        .map(([k, w]) => [k, w.value]),
    ids.Chart,
  );
  check(
    "Chart Category offers team › name and stores the path",
    offered.includes("team › name") &&
      dimension.some(([, v]) => v === "#u-team.#t-name"),
    { offered, dimension },
  );
  await page.screenshot({ path: `${OUT}/3-chart.png` });

  // 3 — Canvas · Preview.
  const WANT = [
    ["Kim", "Alpha"],
    ["Park", "Beta"],
    ["Lee", ""],
    ["Choi", "Local"],
  ];
  const fits = (rows, want) =>
    rows?.length === want.length &&
    want.every(
      ([name, team], at) =>
        rows[at].includes(name) &&
        (team
          ? rows[at].includes(team)
          : !/Alpha|Beta|Local|Omega/.test(rows[at])),
    );
  const body = (rows) => rows?.filter((r) => /Kim|Park|Lee|Choi/.test(r));
  const cList = body(await canvasRows(ids.GridList, "GridListItem"));
  check("canvas: GridList rows", fits(cList, WANT), cList);
  const cTable = body(await canvasRows(ids.Table, "Row"));
  check("canvas: Table cells", fits(cTable, WANT), cTable);
  await page
    .getByRole("button", { name: /Compare mode/i })
    .first()
    .click({ force: true });
  await page.locator("iframe#previewFrame").waitFor();
  await page.waitForTimeout(2500);
  const frame = () => page.frame({ url: /preview\.html/ });
  const pList = body(await domRows(frame(), ids.GridList, '[role="row"]'));
  check("preview: GridList rows", fits(pList, WANT), pList);
  const pTable = body(await domRows(frame(), ids.Table, '[role="row"]'));
  check("preview: Table cells", fits(pTable, WANT), pTable);
  const pChart = await chartTexts(frame(), ids.Chart);
  check(
    "preview: Chart axis names the targets",
    ["Alpha", "Beta", "Local"].every((t) => pChart?.includes(t)),
    pChart,
  );
  await page.screenshot({ path: `${OUT}/4-compare.png` });

  // 4 — a target row · a target column renamed.
  await change([
    {
      op: "set_cell",
      collectionId: "teams",
      rowIndex: 0,
      fieldId: "t-name",
      value: "Omega",
    },
  ]);
  await page.waitForTimeout(1200);
  const RENAMED = WANT.map(([n, t]) => [n, t === "Alpha" ? "Omega" : t]);
  const cList2 = body(await canvasRows(ids.GridList, "GridListItem"));
  const cTable2 = body(await canvasRows(ids.Table, "Row"));
  const pList2 = body(await domRows(frame(), ids.GridList, '[role="row"]'));
  const pChart2 = await chartTexts(frame(), ids.Chart);
  check(
    "a Teams row renamed: Canvas · Preview lists and the Chart follow",
    fits(cList2, RENAMED) &&
      fits(cTable2, RENAMED) &&
      fits(pList2, RENAMED) &&
      pChart2?.includes("Omega") &&
      !pChart2?.includes("Alpha"),
    { cList2, cTable2, pList2, pChart2 },
  );
  await change([
    {
      op: "update_field",
      collectionId: "teams",
      fieldId: "t-name",
      patch: { key: "label" },
    },
  ]);
  await page.waitForTimeout(1200);
  const cList3 = body(await canvasRows(ids.GridList, "GridListItem"));
  const pChart3 = await chartTexts(frame(), ids.Chart);
  // (Choi's own value was of `team.name` — the cell is `team.label` now: the target's.)
  check(
    "Teams' column renamed: the stored ids still read it (GridList · Chart)",
    fits(cList3, [
      ["Kim", "Omega"],
      ["Park", "Beta"],
      ["Lee", ""],
      ["Choi", "Omega"],
    ]) && pChart3?.includes("Omega"),
    { cList3, pChart3 },
  );
  await page.evaluate(() => window.__COMPOSITION_CATALOG__.workspace.undo());
  await page.waitForTimeout(1200);

  // 5 — the Data grid.
  const data = railButton(page, "datatable");
  if ((await data.getAttribute("aria-pressed")) !== "true") {
    await data.click();
    await page.waitForTimeout(900);
  }
  const dataPanel = page.locator('.panel-wrapper[data-panel="datatable"]');
  await dataPanel
    .locator(".datatable-tree-item")
    .filter({ hasText: /^Users$/ })
    .first()
    .click();
  await page.waitForTimeout(900);
  const cells = await dataPanel
    .locator('.datagrid [data-field-key="team"] .datagrid-cell-text')
    .allTextContents();
  check(
    "Data grid: a reference cell shows the target's name (gone = Missing row)",
    same(cells, ["Omega", "Beta", "Missing row", "Omega"]),
    cells,
  );
  await page.screenshot({ path: `${OUT}/5-grid.png` });

  // 6 — Publish: an authored condition on the path, then the Column's own filter.
  await page.evaluate((id) => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id }],
        {
          ...h.binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "users",
            name: "Users",
          }),
          view: {
            where: {
              id: "where",
              op: "and",
              items: [
                {
                  id: "authored",
                  fields: [["data:field:u-team", "data:field:t-name"]],
                  op: "equals",
                  value: "Omega",
                },
              ],
            },
          },
        },
        h.workspace.newId,
      ),
    );
  }, ids.Table);
  await page.waitForTimeout(800);
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  pub.on("pageerror", (e) => errors.push("publish: " + e.message));
  await pub.waitForURL(/\/publish\//, { timeout: 20000 }).catch(() => {});
  await pub.waitForTimeout(3000);
  const uList = body(await domRows(pub, ids.GridList, '[role="row"]'));
  check("publish: GridList rows", fits(uList, RENAMED), uList);
  const uChart = await chartTexts(pub, ids.Chart);
  check(
    "publish: Chart axis names the targets",
    ["Omega", "Beta", "Local"].every((t) => uChart?.includes(t)),
    uChart,
  );
  const tableRows = async () =>
    body(await domRows(pub, ids.Table, '[role="row"]'))?.map(
      (r) => /Kim|Park|Lee|Choi/.exec(r)[0],
    );
  const viewed = await tableRows();
  check(
    "publish: the authored condition reads the target (Kim · Choi — Choi shows Local)",
    same(viewed, ["Kim", "Choi"]),
    viewed,
  );
  const table = pub.locator(`[data-catalog-id$="::${ids.Table}"]`).first();
  const header = table
    .getByRole("columnheader")
    .filter({ hasText: "team.name" })
    .first();
  await header.getByRole("button").last().click();
  await pub.waitForTimeout(500);
  const menu = await pub.getByRole("menuitem").allTextContents();
  await pub
    .getByRole("menuitem", { name: /^Filter/ })
    .first()
    .click()
    .catch(() => {});
  await pub.waitForTimeout(900);
  await pub.screenshot({ path: `${OUT}/6-filter.png` });
  const dialog = pub.getByRole("dialog").last();
  const op = async (name) => {
    await dialog.locator(".react-aria-Select button").first().click();
    await pub.getByRole("option", { name, exact: true }).click();
    await pub.waitForTimeout(600);
  };
  await op("Is one of");
  const candidates = (await dialog.innerText()).replace(/\s+/g, " ");
  await pub.screenshot({ path: `${OUT}/6-filter-values.png` });
  check(
    "publish: the Column's filter lists the shown values (Omega 1 · Local 1 — under the authored condition)",
    /Omega\s*1/.test(candidates) &&
      /Local\s*1/.test(candidates) &&
      !/Beta/.test(candidates),
    { menu, candidates },
  );
  await op("Contains");
  await dialog.locator("input").last().fill("Local");
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  await pub.waitForTimeout(1000);
  const filtered = await tableRows();
  check(
    "publish: filtering by the shown 「Local」 keeps that row, with the authored condition on",
    same(filtered, ["Choi"]),
    filtered,
  );
  await pub.screenshot({ path: `${OUT}/7-filtered.png` });
  // … and its grouping: the groups are the shown values.
  await header.getByRole("button").last().click();
  await pub
    .getByRole("menuitem", { name: /^Clear filter/ })
    .first()
    .click();
  await pub.waitForTimeout(700);
  await header.getByRole("button").last().click();
  await pub
    .getByRole("menuitem", { name: /^Group by/ })
    .first()
    .click();
  await pub.waitForTimeout(1000);
  const groups = (await domRows(pub, ids.Table, '[role="row"]'))?.filter((r) =>
    /Omega|Local|Beta/.test(r),
  );
  check(
    "publish: grouping by the Column groups the shown values (Omega · Local)",
    groups?.length === 2 && /Omega/.test(groups[0]) && /Local/.test(groups[1]),
    groups,
  );
  await pub.screenshot({ path: `${OUT}/8-grouped.png` });
  void columns;
} catch (error) {
  check("harness ran to its end", false, String(error).slice(0, 600));
  await page.screenshot({ path: `${OUT}/error.png` }).catch(() => {});
} finally {
  check("page errors 0", errors.length === 0, errors.slice(0, 5));
  writeFileSync(
    `${OUT}/results.json`,
    JSON.stringify(
      { when: new Date().toISOString(), results, errors },
      null,
      2,
    ),
  );
  await browser.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
