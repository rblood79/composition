#!/usr/bin/env node
// ADR-336 Phase 3 live (header commands) — see below; Phase 2 helpers reused.
// Phase 2 live — the schedule period: a new Gantt's toolbar title is its scale's period
// (사용자 결정 1 — a week's range, a month, a day) on the Canvas (read with the record — F5, as the
// calendar's) and in Preview (Compare Mode), the Gantt's 「First day of week」 (사용자 결정 2) moves
// the week's range on both without a reload, the heading's box holds its text (the next button
// after it), the calendar's title stays its month, and Preview's next button steps one week.
// Page errors 0.
//
//   BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr336-p2-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr336-p3-live";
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

/** A root's header title on the Canvas (the record's derived text) and its box beside the next button. */
const canvasTitle = (root) =>
  page.evaluate((root) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const records = [...ws.root.canvasInputs.values()];
    const toolbar = records.find(
      (r) => r.props.catalogScheduleNavigation === root,
    );
    const under = (id, out = []) => {
      for (const child of ws.root.canvasInputs.get(id)?.children ?? []) {
        out.push(ws.root.canvasInputs.get(child));
        under(child, out);
      }
      return out;
    };
    const parts = toolbar ? under(toolbar.id).filter(Boolean) : [];
    const title = parts.find((r) => r.props.slot === "title");
    const next = parts.find((r) => r.props.slot === "next");
    const unit = parts.find((r) => r.bindingId === "selectvalue");
    const geo = (r) => r && ws.root.getGeometry([r.id]).get(r.id);
    return {
      title: title?.derivedProps?.children ?? title?.props.children,
      unit: unit?.derivedProps?.children ?? unit?.props.children,
      titleBox: geo(title),
      nextBox: geo(next),
    };
  }, root);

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

// The sample tasks start 2026-11-23 (a Monday): its week is Nov 22 – 28 from Sunday, 23 – 29 from Monday.
const SUNDAY_WEEK = /(11\. 22\..*11\. 28\.)|(Nov 22.*28)/;
const MONDAY_WEEK = /(11\. 23\..*11\. 29\.)|(Nov 23.*29)/;

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr336 p3 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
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
          id: ws.runtime.graph.getEntry(ws.session.getSnapshot().pageId)
            .children[0],
        }),
        newId: ws.newId,
      };
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx, root).command);
    }, root);
  await page.waitForTimeout(1200);
  await setRoot("Gantt", "defaultDate", "2026-11-23");
  await page.waitForTimeout(800);
  await page
    .locator('[aria-label="Compare mode (Preview + Skia)"]')
    .first()
    .click();
  const frame = page.frameLocator("#previewFrame");
  for (const [root, name] of [
    ["Gantt", /Gantt navigation|간트 탐색/],
    ["EventCalendar", /Calendar navigation|달력 탐색/],
  ]) {
    const bar = frame.getByRole("toolbar", { name });
    await bar.waitFor({ timeout: 30000 });
    const heading = bar.locator(".react-aria-CalendarHeading").first();
    const start = await heading.textContent();
    // (The slots' presses come with the root's controller — press until it moves.)
    let next = start;
    for (let tries = 0; tries < 20 && next === start; tries++) {
      await bar
        .getByRole("button", { name: /^(Next|다음)/ })
        .first()
        .click();
      await page.waitForTimeout(400);
      next = await heading.textContent();
    }
    check(`${root} preview: next moves the period`, next !== start, {
      start,
      next,
    });
    await bar
      .getByRole("button", { name: /^(Previous|이전)/ })
      .first()
      .click();
    await page.waitForTimeout(500);
    const back = await heading.textContent();
    check(`${root} preview: previous returns`, back === start, { start, back });
    // The unit Select (its slot's change = the unit command).
    await bar.locator(".react-aria-Select button").first().click();
    await page.waitForTimeout(300);
    await frame
      .getByRole("option", { name: /^(Day|일)$/ })
      .first()
      .click();
    await page.waitForTimeout(600);
    const day = await heading.textContent();
    check(
      `${root} preview: unit → day titles one day`,
      /^\d{4}\. \d{1,2}\. \d{1,2}\.$|^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(
        String(day),
      ),
      day,
    );
    await bar
      .getByRole("button", { name: /^(Today|오늘)$/ })
      .first()
      .click();
    await page.waitForTimeout(600);
    const today = await heading.textContent();
    const now = new Date();
    check(
      `${root} preview: today → today's day`,
      String(today).includes(`${now.getDate()}`),
      today,
    );
  }
  await page.screenshot({ path: `${OUT}/1-preview.png` });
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
