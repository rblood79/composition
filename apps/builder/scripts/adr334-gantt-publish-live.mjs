#!/usr/bin/env node
// ADR-334 G5 live — Builder → Publish: the palette's Gantt placed and connected to a Tasks table
// in the Builder (the Gantt selected · the Property tab's 「Data source」 and role pickers — stored
// on the inner Table), saved as a project
// file, then opened in Publish: the rows are the table's, the scale Select switches the view, a bar
// dragged moves its dates, a row dragged by its grip moves in the list, and 「Add task」 adds a row.
//
//   BUILDER_URL=http://localhost:5173 PUBLISH_URL=http://localhost:4638 \
//     node apps/builder/scripts/adr334-gantt-publish-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr334-gantt-publish-live";
mkdirSync(OUT, { recursive: true });
const HEADED = process.argv.includes("--headed");
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const PUBLISH = process.env.PUBLISH_URL ?? "http://localhost:4638";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ channel: "chrome", headless: !HEADED });
const context = await browser.newContext({
  storageState: state,
  locale: "en-US",
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};

const TASKS = [
  ["p1", "Planning", "2026-12-01", "2026-12-08", ""],
  ["t1", "Brief", "2026-12-01", "2026-12-04", "p1"],
  ["t2", "Research", "2026-12-03", "2026-12-08", "p1"],
  ["p2", "Design", "2026-12-07", "2026-12-11", ""],
  ["t3", "Wireframes", "2026-12-07", "2026-12-11", "p2"],
  ["t4", "Launch", "2026-12-02", "2026-12-04", ""],
];

try {
  // 1. Builder: place the palette's Gantt and connect it (the Gantt root's binding — Decision 1).
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr334 gantt publish live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
  await page.waitForTimeout(1500);
  const placed = await page.evaluate(
    async ({ tasks }) => {
      const {
        workspace: ws,
        commands: c,
        palette,
      } = window.__COMPOSITION_CATALOG__;
      const host = {
        graph: ws.runtime.graph,
        get records() {
          return ws.root.domInputs;
        },
        selection: () => [],
        itemOfRecord: (id) => ws.itemOfRecord(id),
        pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
        newId: ws.newId,
      };
      const plan = palette.catalogPaletteInsertPlan(host, "Gantt");
      ws.execute(plan.command);
      const gantt = plan.id;
      ws.execute(
        c.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:tasks",
              name: "Tasks",
              keyField: "f-id",
              schema: [
                ["id", "string"],
                ["name", "string"],
                ["begin", "date"],
                ["end", "date"],
                ["parent", "string"],
              ].map(([key, type]) =>
                key === "parent"
                  ? {
                      id: "f-parent",
                      key: "parent",
                      type: "reference",
                      reference: {
                        collectionId: "tasks",
                        keyField: "f-id",
                        hierarchy: { name: "Task", kind: "containment" },
                      },
                    }
                  : { id: "f-" + key, key, type },
              ),
              useMockData: true,
              mockData: tasks.map(([id, name, begin, end, parent]) => ({
                id,
                name,
                begin,
                end,
                parent,
              })),
            },
          ],
        }),
      );
      ws.execute(
        c.setFields({
          targets: [{ kind: "node", id: gantt }],
          props: {
            defaultScale: { kind: "set", value: "week" },
            defaultDate: { kind: "set", value: "2026-12-01" },
          },
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 800));
      const record = [...ws.root.canvasInputs.values()].find(
        (r) => r.ruleId === "Gantt",
      );
      ws.session.select([ws.itemOfRecord(record.id)]);
      return { gantt, record: record.id };
    },
    { tasks: TASKS },
  );
  await page.waitForTimeout(500);
  // The Gantt selected: the Design panel's 「Data source」 picker (Decision 1 — the Gantt's panel).
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Alt+Digit5");
  await page.waitForTimeout(1200);
  const picker = page
    .getByRole("button", { name: /Data source|데이터 소스/ })
    .first();
  await picker.scrollIntoViewIfNeeded();
  await picker.click();
  await page
    .getByRole("option", { name: /^Tasks/ })
    .first()
    .click();
  await page.waitForTimeout(1200);
  // The schedule roles in the same panel (the field names are not auto-matched — Auto / None).
  for (const [label, field] of [
    ["Value field", "id"],
    ["Title", "name"],
    ["Date", "begin"],
    ["End \\(exclusive\\)", "end"],
    ["Hierarchy", "Task"],
  ]) {
    const select = page
      .getByRole("button", { name: new RegExp("^" + label + ":?") })
      .first();
    await select.scrollIntoViewIfNeeded();
    await select.click();
    await page
      .getByRole("option", { name: new RegExp("^" + field + "\\b") })
      .first()
      .click();
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/1-panel-connected.png` });
  const built = await page.evaluate(
    async ({ repo, gantt }) => {
      const { workspace: ws } = window.__COMPOSITION_CATALOG__;
      const { buildCatalogProjectJson, catalogProjectContent } = await import(
        repo + "/packages/shared/src/catalog/runtime/exchange.ts"
      );
      const tableRecord = () =>
        [...ws.root.canvasInputs.values()].find(
          (r) => typeof r.props.catalogTimelineSource === "string",
        );
      const tableNode = () =>
        ws.runtime.graph.getEntry(
          ws.itemOfRecord(tableRecord().id)?.target?.id,
        );
      const panelBinding = tableNode()?.binding;
      await new Promise((resolve) => setTimeout(resolve, 800));
      const node = ws.runtime.graph.getEntry(gantt);
      const source = JSON.parse(tableRecord().props.catalogTimelineSource);
      return {
        binding: node?.binding?.collectionId,
        panelCollection: panelBinding?.collectionId,
        panelFieldMap: panelBinding?.fieldMap,
        tableBinding: tableNode()?.binding?.collectionId,
        canvasTitles: (source?.rows ?? source?.tasks ?? [])
          .map((row) => row.title ?? row.label)
          .filter(Boolean),
        file: await buildCatalogProjectJson(
          catalogProjectContent(ws.runtime.graph),
          async () => null,
        ),
      };
    },
    { repo: "/@fs" + process.cwd(), gantt: placed.gantt },
  );
  writeFileSync(`${OUT}/fixture.json`, built.file);
  // (Decision 1 — written from the Gantt's panel, stored on the inner Table.)
  check(
    "builder: the Gantt's Property panel (Data source · roles) → stored on its Table",
    built.binding === undefined &&
      built.panelCollection === "data:collection:tasks" &&
      ["value", "title", "start", "end", "parentId"].every(
        (role) => built.panelFieldMap?.[role],
      ) &&
      built.tableBinding === "data:collection:tasks",
    {
      gantt: built.binding,
      panel: built.panelCollection,
      panelFieldMap: built.panelFieldMap,
      table: built.tableBinding,
    },
  );
  // (The tree starts collapsed: the top-level tasks.)
  check(
    "builder: Canvas rows are the table's",
    ["Planning", "Design", "Launch"].every((name) =>
      built.canvasTitles.includes(name),
    ),
    built.canvasTitles,
  );
  await page.screenshot({ path: `${OUT}/1-builder.png` });

  // 2. Publish: open the saved project file.
  const pub = await context.newPage();
  pub.on("pageerror", (e) => errors.push("publish: " + e.message));
  await pub.goto(PUBLISH);
  await pub.locator("input[type=file]").setInputFiles({
    name: "gantt.json",
    mimeType: "application/json",
    buffer: Buffer.from(built.file),
  });
  const bar = (name) =>
    pub.getByRole("button", { name: new RegExp("^" + name + ",") }).first();
  await bar("Launch").waitFor({ timeout: 20000 });
  await pub.waitForLoadState("networkidle");
  await pub.waitForTimeout(800);
  const rowKeys = () =>
    pub.evaluate(() =>
      [...document.querySelectorAll("[data-gantt-row-key]")].map(
        (el) => el.dataset.ganttRowKey,
      ),
    );
  const keys = await rowKeys();
  check(
    "publish: the rows are the connected table's",
    ["p1", "p2", "t4"].every((id) => keys.includes(id)),
    keys,
  );
  await pub.screenshot({ path: `${OUT}/2-publish.png` });

  // 3. View switch — the scale Select (slot `scale`) drives the root's view and the period heading.
  // (The period heading — slot `title` — and the time axis header's labels.)
  const heading = () =>
    pub.evaluate(() => {
      const columns = [...document.querySelectorAll("[role=columnheader]")]
        .map((el) => el.textContent?.trim())
        .join(" | ");
      const title = [...document.querySelectorAll("h1,h2,h3,[role=heading]")]
        .map((el) => el.textContent?.trim())
        .join(" | ");
      return `${title} :: ${columns}`;
    });
  const weekHeading = await heading();
  await pub
    .getByRole("button", { name: /Time scale/ })
    .first()
    .click();
  await pub.getByRole("option", { name: "Month", exact: true }).click();
  await pub.waitForTimeout(500);
  const monthHeading = await heading();
  const scaleShown = await pub
    .getByRole("button", { name: /Time scale/ })
    .first()
    .textContent();
  check(
    "publish: scale Select → month (Select · heading follow)",
    /Month/.test(scaleShown ?? "") && monthHeading !== weekHeading,
    { weekHeading, monthHeading, scaleShown },
  );
  await pub
    .getByRole("button", { name: /Time scale/ })
    .first()
    .click();
  await pub.getByRole("option", { name: "Week", exact: true }).click();
  await pub.waitForTimeout(500);

  // 4. Bar drag — pointer drag of 「Launch」 to the right moves its dates.
  const before = await bar("Launch").getAttribute("aria-label");
  const box = await bar("Launch").boundingBox();
  await pub.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await pub.mouse.down();
  for (let i = 1; i <= 20; i++)
    await pub.mouse.move(
      box.x + box.width / 2 + i * 12,
      box.y + box.height / 2,
    );
  await pub.mouse.up();
  await pub.waitForTimeout(600);
  const after = await pub
    .getByRole("button", { name: /^Launch,/ })
    .first()
    .getAttribute("aria-label");
  check("publish: bar drag moves its dates", !!before && before !== after, {
    before,
    after,
  });
  await pub.screenshot({ path: `${OUT}/3-bar-drag.png` });

  // 5. Row reorder — keyboard drag on 「Launch」's grip, ↑ above Design (RAC useDragAndDrop).
  const order = await rowKeys();
  const grip = pub.locator(
    '[data-gantt-row-key="t4"] > .catalog-row-drag-handle',
  );
  await pub.keyboard.press("Tab");
  await grip.focus();
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(200);
  for (let i = 0; i < 2; i++) {
    await pub.keyboard.press("ArrowUp");
    await pub.waitForTimeout(120);
  }
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(600);
  const reordered = await rowKeys();
  check(
    "publish: row drag moves 「Launch」 up",
    reordered.includes("t4") && reordered.indexOf("t4") < order.indexOf("t4"),
    { order, reordered },
  );
  await pub.screenshot({ path: `${OUT}/4-row-move.png` });

  // 6. Add task — the toolbar's 「Add task」 (slot `addTask`) dialog adds a row under a parent.
  const add = pub
    .getByRole("button", { name: "Add task", exact: true })
    .first();
  await add.click();
  const dialog = pub.getByRole("dialog").last();
  await dialog.getByRole("textbox", { name: /Task/ }).fill("Added in Publish");
  await dialog.getByRole("button", { name: /Parent task/ }).click();
  await pub.getByRole("option", { name: "Design", exact: true }).click();
  await dialog.getByRole("textbox", { name: /Task/ }).press("Enter");
  await dialog.waitFor({ state: "hidden" });
  await pub.waitForTimeout(600);
  const added = await pub
    .getByText("Added in Publish", { exact: true })
    .count();
  check("publish: Add task adds a row", added >= 1, { added });
  await pub.screenshot({ path: `${OUT}/5-add-task.png` });
  check("no page errors", errors.length === 0, errors.slice(0, 5));
} catch (error) {
  check("run", false, String(error?.stack ?? error).slice(0, 800));
  await page.screenshot({ path: `${OUT}/error.png` }).catch(() => {});
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  process.exitCode = results.every((r) => r.ok) ? 0 : 1;
}
