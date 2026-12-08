#!/usr/bin/env node
// EventCalendar month view — the day's list after its editor closes: a row deleted (not the last ·
// the last), a row edited in place. Each time Escape alone must leave no dialog open, and focus must
// not be lost to the body. Placed in a new project, opened in Publish.
//
//   BUILDER_URL=http://localhost:5173 PUBLISH_URL=http://localhost:4638 \
//     node apps/builder/scripts/event-calendar-daylist-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/event-calendar-daylist-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const PUBLISH = process.env.PUBLISH_URL ?? "http://localhost:4638";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({
  channel: "chrome",
  headless: !process.argv.includes("--headed"),
});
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

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("event calendar day list live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const ctx = {
      graph: ws.runtime.graph,
      records: ws.root.domInputs,
      selection: () => [],
      itemOfRecord: (i) => ws.itemOfRecord(i),
      pageContent: () => ({
        kind: "node",
        id: ws.runtime.graph.getEntry(ws.session.getSnapshot().pageId)
          .children[0],
      }),
      newId: ws.newId,
    };
    ws.execute(
      h.palette.catalogPaletteInsertPlan(ctx, "EventCalendar").command,
    );
  });
  await page.waitForTimeout(1500);
  const file = await page.evaluate(async (repo) => {
    const { workspace: ws } = window.__COMPOSITION_CATALOG__;
    const { buildCatalogProjectJson, catalogProjectContent } = await import(
      repo + "/packages/shared/src/catalog/runtime/exchange.ts"
    );
    return buildCatalogProjectJson(
      catalogProjectContent(ws.runtime.graph),
      async () => null,
    );
  }, "/@fs" + process.cwd());
  const pub = await context.newPage();
  pub.on("pageerror", (e) => errors.push("publish: " + e.message));
  await pub.goto(PUBLISH);
  await pub.locator("input[type=file]").setInputFiles({
    name: "calendar.json",
    mimeType: "application/json",
    buffer: Buffer.from(file),
  });
  await pub
    .getByRole("toolbar", { name: /Calendar navigation/ })
    .waitFor({ timeout: 30000 });
  await pub.waitForLoadState("networkidle");
  await pub.waitForTimeout(800);

  const dialogs = () => pub.getByRole("dialog").count();
  const editor = () =>
    pub
      .getByRole("dialog")
      .filter({ has: pub.getByRole("textbox", { name: /Title/ }) });
  const dayList = () =>
    pub
      .getByRole("dialog")
      .filter({ hasNot: pub.getByRole("textbox", { name: /Title/ }) });
  const focus = () =>
    pub.evaluate(() => {
      const el = document.activeElement;
      return el === document.body
        ? "body"
        : `${el?.tagName} ${el?.getAttribute("role") ?? ""} ${el?.closest("[role=dialog]") ? "in-dialog" : "outside"} ${el?.closest("[data-schedule-day]")?.getAttribute("data-schedule-day") ?? ""} ${(el?.getAttribute("aria-label") ?? el?.textContent ?? "").slice(0, 40)}`;
    });
  const create = async (name) => {
    for (let i = 0; i < 20 && !(await editor().count()); i++) {
      await pub
        .getByRole("button", { name: /^Create event$/ })
        .first()
        .click();
      await pub.waitForTimeout(300);
    }
    await editor().getByRole("textbox", { name: /Title/ }).fill(name);
    await editor()
      .getByRole("button", { name: /^Save$/ })
      .click();
    await pub.waitForTimeout(500);
  };
  /** The day's list of the cell that draws `name`, then its row → the editor. */
  const openFromList = async (name) => {
    for (let i = 0; i < 20 && !(await dayList().count()); i++) {
      await pub.locator(".schedule-title", { hasText: name }).first().click();
      await pub.waitForTimeout(300);
    }
    await dayList()
      .getByRole("row", { name: new RegExp(name) })
      .click();
    await pub.waitForTimeout(400);
    return editor();
  };
  /** After the editor closed: where focus is, and whether Escape alone closes the list. */
  const escapeCloses = async (id) => {
    await pub.waitForTimeout(400);
    const where = await focus();
    const listOpen = (await dayList().count()) > 0;
    for (let i = 0; i < 2 && (await dialogs()); i++) {
      await pub.keyboard.press("Escape");
      await pub.waitForTimeout(250);
    }
    const left = await dialogs();
    check(id, where !== "body" && left === 0, { where, listOpen, left });
    if (left) {
      await pub.mouse.click(4, 4);
      await pub.waitForTimeout(300);
    }
  };

  await create("DL one");
  await create("DL two");
  await create("DL three");

  // 1. In-place edit — the list stays, Escape closes it.
  let edit = await openFromList("DL one");
  await edit.getByRole("textbox", { name: /Title/ }).fill("DL first");
  await edit.getByRole("button", { name: /^Save$/ }).click();
  await escapeCloses("edit in place → focus kept · Escape closes");

  // 2. Not the last row deleted.
  edit = await openFromList("DL first");
  await edit.getByRole("button", { name: /^Delete$/ }).click();
  await escapeCloses("delete (not last) → focus kept · Escape closes");

  // 3. Down to the last row, then deleted.
  edit = await openFromList("DL two");
  await edit.getByRole("button", { name: /^Delete$/ }).click();
  await escapeCloses("delete (second) → focus kept · Escape closes");
  edit = await openFromList("DL three");
  await edit.getByRole("button", { name: /^Delete$/ }).click();
  await escapeCloses("delete (last) → focus kept · Escape closes");
  check(
    "all three gone",
    (await pub.locator(".schedule-title", { hasText: /^DL / }).count()) === 0,
    null,
  );

  // 4. Keyboard — the day cell opens the list, its row the editor; deleted → focus on the day cell.
  await create("DL key");
  const cell = pub
    .locator("[data-schedule-day]")
    .filter({ has: pub.locator(".schedule-title", { hasText: "DL key" }) })
    .first();
  const day = await cell.getAttribute("data-schedule-day");
  await cell.focus();
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(400);
  // (The list's dialog takes focus first — Tab reaches its row.)
  if (!(await focus()).includes("row")) await pub.keyboard.press("Tab");
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(400);
  edit = editor();
  await edit.getByRole("button", { name: /^Delete$/ }).focus();
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(500);
  const back = await focus();
  check("keyboard delete → focus on the day cell", back.includes(day), {
    day,
    back,
    dialogs: await dialogs(),
  });
  await pub.screenshot({ path: `${OUT}/publish.png` });
} catch (error) {
  check("run", false, String(error?.stack ?? error));
} finally {
  check("page errors 0", errors.length === 0, errors.slice(0, 5));
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`${results.length - failed}/${results.length} PASS`);
  process.exit(failed ? 1 : 0);
}
