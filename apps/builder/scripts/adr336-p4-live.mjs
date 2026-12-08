#!/usr/bin/env node
// ADR-336 Phase 4 live — the two schedule editors (사용자 결정 5): in Preview (Compare Mode) the
// EventCalendar's 「Create event」 dialog and the Gantt's task editor each show the all-day Switch and
// the one period picker; turning the Switch moves the picker between days and times (the hour
// spinbutton comes and goes); a created event is saved and drawn. Page errors 0.
//
//   BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr336-p2-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr336-p4-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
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

const setRoot = (root, key, value) =>
  page.evaluate(
    ({ root, key, value }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const record = [...ws.root.canvasInputs.values()].find(
        (r) => r.ruleId === root,
      );
      const id = ws.itemOfRecord(record.id).target.id;
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id }],
          props: {
            [key]:
              value === undefined ? { kind: "remove" } : { kind: "set", value },
          },
        }),
      );
    },
    { root, key, value },
  );


try {
  await page.goto(`${BASE}/dashboard`);
  await page.getByRole("button", { name: /new project/i }).first().click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr336 p4 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  for (const root of ["Gantt", "EventCalendar"])
    await page.evaluate((root) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const ctx = {
        graph: ws.runtime.graph,
        records: ws.root.domInputs,
        selection: () => [],
        itemOfRecord: (i) => ws.itemOfRecord(i),
        pageContent: () => ({
          kind: "node",
          id: ws.runtime.graph.getEntry(ws.session.getSnapshot().pageId).children[0],
        }),
        newId: ws.newId,
      };
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx, root).command);
    }, root);
  await page.waitForTimeout(1500);
  // (Placed today: the Gantt's start date moves to today — give it the sample's day.)
  await setRoot("Gantt", "defaultDate", "2026-11-23");
  await page.waitForTimeout(800);
  await page.locator('[aria-label="Compare mode (Preview + Skia)"]').first().click();
  const frame = page.frameLocator("#previewFrame");
  const calBar = frame.getByRole("toolbar", { name: /Calendar navigation|달력 탐색/ });
  await calBar.waitFor({ timeout: 30000 });

  // EventCalendar — Create event
  let dialog;
  for (let tries = 0; tries < 20; tries++) {
    await frame.getByRole("button", { name: /^(Create event|일정 만들기)$/ }).first().click();
    await page.waitForTimeout(400);
    dialog = frame.getByRole("dialog");
    if (await dialog.count()) break;
  }
  const allDay = dialog.getByRole("switch", { name: /All day|종일/ });
  check("calendar editor: all-day Switch", (await allDay.count()) === 1, await allDay.count());
  const period = dialog.getByRole("group", { name: /^(Period|기간)$/ });
  check("calendar editor: one period picker", (await period.count()) === 1, await period.count());
  check(
    "calendar editor: no Start · End fields",
    (await dialog.getByRole("group", { name: /^(Start|End|시작|끝)/ }).count()) === 0,
    null,
  );
  const hours = () =>
    period.getByRole("spinbutton", { name: /^(hour|시),/ }).count();
  const timedHours = await hours();
  await allDay.click({ force: true });
  await page.waitForTimeout(300);
  const dayHours = await hours();
  check("calendar editor: Switch on → days only", (await allDay.isChecked()) && dayHours === 0, { timedHours, dayHours });
  await allDay.click({ force: true });
  await page.waitForTimeout(300);
  check("calendar editor: Switch off → times again", (await hours()) > 0, await hours());
  await page.screenshot({ path: `${OUT}/1-calendar-editor.png` });
  const before = await frame.getByRole("button").count();
  await dialog.getByRole("textbox", { name: /Title|제목/ }).fill("P4 live");
  await dialog.getByRole("button", { name: /^(Save|저장)$/ }).click();
  await page.waitForTimeout(800);
  check(
    "calendar editor: saved event is drawn",
    await frame.locator("body").evaluate((b) => b.innerText.includes("P4 live")),
    { before },
  );

  // Gantt — the task editor on a row without a schedule (「일정 추가」 — the same editor template)
  const bar = frame.getByRole("button", { name: /^(일정 추가|Add schedule) · / }).first();
  await bar.waitFor({ timeout: 15000 });
  let editor;
  for (let tries = 0; tries < 20; tries++) {
    // (Its pointer press starts a drag to create — the keyboard opens the editor.)
    await bar.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    editor = frame.getByRole("dialog");
    if (await editor.count()) break;
  }
  const ganttSwitch = editor.getByRole("switch", { name: /All day|종일/ });
  check("gantt editor: all-day Switch", (await ganttSwitch.count()) === 1, await ganttSwitch.count());
  const ganttHours = () =>
    editor.getByRole("spinbutton", { name: /^(hour|시),/ }).count();
  const first = { on: await ganttSwitch.isChecked(), hours: await ganttHours() };
  await ganttSwitch.click({ force: true });
  await page.waitForTimeout(300);
  const turned = { on: await ganttSwitch.isChecked(), hours: await ganttHours() };
  check(
    "gantt editor: Switch turns the date between day and time",
    first.on !== turned.on && (turned.on ? turned.hours === 0 : turned.hours > 0) && (first.on ? first.hours === 0 : first.hours > 0),
    { first, turned },
  );
  const addEnd = editor.getByRole("button", { name: /Add end date|종료일 추가/ });
  if (await addEnd.count()) {
    await addEnd.click();
    await page.waitForTimeout(300);
  }
  check(
    "gantt editor: the period picker after adding an end",
    (await editor.getByRole("group", { name: /Task period|작업 기간/ }).count()) === 1,
    null,
  );
  await page.screenshot({ path: `${OUT}/2-gantt-editor.png` });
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
