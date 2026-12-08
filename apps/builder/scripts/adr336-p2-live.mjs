#!/usr/bin/env node
// ADR-336 Phase 2 live — the schedule period: a new Gantt's toolbar title is its scale's period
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
  "/tmp/adr336-p2-live";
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
  await page.keyboard.type("adr336 p2 live");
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
  await page.waitForTimeout(1500);
  // (Placed today: the Gantt's start date moves to today — give it the sample's day.)
  await setRoot("Gantt", "defaultDate", "2026-11-23");
  await page.waitForTimeout(800);

  const week = await canvasTitle("Gantt");
  check(
    "canvas: week scale → the week's range (Sunday)",
    SUNDAY_WEEK.test(String(week.title)),
    week.title,
  );
  check(
    "canvas: scale value text",
    /Week|주/.test(String(week.unit)),
    week.unit,
  );
  check(
    "canvas: the title's box holds it — next button after it",
    week.titleBox &&
      week.nextBox &&
      week.nextBox.x >= week.titleBox.x + week.titleBox.width - 0.5 &&
      week.titleBox.width >= 128,
    { title: week.titleBox, next: week.nextBox },
  );
  await setRoot("Gantt", "firstDayOfWeek", "mon");
  await page.waitForTimeout(800);
  const monday = await canvasTitle("Gantt");
  check(
    "canvas: First day of week Monday → 23 – 29 (no reload)",
    MONDAY_WEEK.test(String(monday.title)),
    monday.title,
  );
  await setRoot("Gantt", "defaultScale", "month");
  await page.waitForTimeout(800);
  const month = await canvasTitle("Gantt");
  check(
    "canvas: month scale → the month",
    /2026년 11월|November 2026/.test(String(month.title)),
    month.title,
  );
  check(
    "canvas: scale value text month",
    /Month|월/.test(String(month.unit)),
    month.unit,
  );
  await setRoot("Gantt", "defaultScale", "day");
  await page.waitForTimeout(800);
  const day = await canvasTitle("Gantt");
  check(
    "canvas: day scale → the day",
    /2026\. 11\. 23\.$|Nov 23, 2026$/.test(String(day.title)),
    day.title,
  );
  await setRoot("Gantt", "defaultScale", "week");
  await page.waitForTimeout(800);
  const cal = await canvasTitle("EventCalendar");
  check(
    "canvas: the calendar keeps its month title",
    /2026년 11월|November 2026/.test(String(cal.title)),
    cal.title,
  );
  await page.screenshot({ path: `${OUT}/1-canvas.png` });

  // Design panel: the Gantt shows 「First day of week」.
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const gantt = [...ws.root.canvasInputs.values()].find(
      (r) => r.ruleId === "Gantt",
    );
    ws.session.select([ws.itemOfRecord(gantt.id)]);
  });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Alt+Digit5");
  await page.waitForTimeout(1200);
  const panel = await page.evaluate(() => document.body.innerText);
  check(
    "panel: Gantt 「First day of week」",
    /First day of week|주 첫 요일|주의 첫 요일|주 시작/.test(panel),
    "Design panel text",
  );

  await page
    .locator('[aria-label="Compare mode (Preview + Skia)"]')
    .first()
    .click();
  const frame = page.frameLocator("#previewFrame");
  const ganttBar = frame.getByRole("toolbar", {
    name: /Gantt navigation|간트 탐색/,
  });
  await ganttBar.waitFor({ timeout: 30000 });
  const heading = ganttBar.locator(".react-aria-CalendarHeading").first();
  const domTitle = await heading.textContent();
  check(
    "preview: the same week (Monday) title",
    MONDAY_WEEK.test(String(domTitle)),
    domTitle,
  );
  const domBox = await heading.evaluate((el) => ({
    scroll: el.scrollWidth,
    client: el.clientWidth,
  }));
  check(
    "preview: the heading holds its text (no clip)",
    domBox.scroll <= domBox.client + 1,
    domBox,
  );
  await page.screenshot({ path: `${OUT}/2-compare.png` });
  // (The slots' presses come with the Gantt's lazy controller — press until it has loaded.)
  let next = domTitle;
  for (let tries = 0; tries < 20 && next === domTitle; tries++) {
    await ganttBar
      .getByRole("button", { name: /Next period|다음 기간/ })
      .first()
      .click();
    await page.waitForTimeout(500);
    next = await heading.textContent();
  }
  check(
    "preview: next → the following week",
    /(11\. 30\..*12\. 6\.)|(Nov 30.*Dec 6)/.test(String(next)),
    next,
  );
  const calTitle = await frame
    .getByRole("toolbar", { name: /Calendar navigation|달력 탐색/ })
    .locator(".react-aria-CalendarHeading")
    .first()
    .textContent();
  check(
    "preview: the calendar's month title",
    /2026년 11월|November 2026/.test(String(calTitle)),
    calTitle,
  );
  await page.screenshot({ path: `${OUT}/3-next.png` });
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
