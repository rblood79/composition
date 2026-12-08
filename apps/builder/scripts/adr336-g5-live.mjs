#!/usr/bin/env node
// ADR-336 G5 live — the two schedule roots end to end: placed in a new project, their Canvas header
// (period title · unit value) and root Size L reaching the header parts; then the project file
// opened in Publish — each root's header (next · previous · today · unit Select), the calendar's
// editor (create · edit · delete — the all-day Switch and period picker of 사용자 결정 5), a Gantt
// bar dragged. Page errors 0 (Builder and Publish).
//
//   BUILDER_URL=http://localhost:5173 PUBLISH_URL=http://localhost:4638 \
//     node apps/builder/scripts/adr336-g5-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr336-g5-live";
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

/** The Size of a root's header parts on the Canvas (today button · unit Select). */
const headerSizes = (root) =>
  page.evaluate((root) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const records = [...ws.root.canvasInputs.values()];
    const toolbar = records.find(
      (r) => r.props.catalogScheduleNavigation === root,
    );
    const out = [];
    const walk = (id) => {
      for (const child of ws.root.canvasInputs.get(id)?.children ?? []) {
        const r = ws.root.canvasInputs.get(child);
        if (r && (r.props.slot === "today" || r.ruleId === "Select"))
          out.push(r.props.size ?? r.derivedProps?.size);
        // (The header's own parts — not the add-task dialog its trigger holds.)
        if (r && r.ruleId !== "DialogTrigger" && r.ruleId !== "Modal")
          walk(child);
      }
    };
    if (toolbar) walk(toolbar.id);
    return out;
  }, root);

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr336 g5 live");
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
  await setRoot("Gantt", "defaultDate", "2026-11-23");
  await page.waitForTimeout(800);

  // 1. Canvas header
  const gantt = await canvasTitle("Gantt");
  check(
    "canvas: Gantt title = the week's range",
    /Nov 22.*28/.test(String(gantt.title)),
    gantt.title,
  );
  check(
    "canvas: Gantt unit = Week",
    /Week/.test(String(gantt.unit)),
    gantt.unit,
  );
  const cal = await canvasTitle("EventCalendar");
  check(
    "canvas: calendar title = its month",
    /November 2026/.test(String(cal.title)),
    cal.title,
  );
  for (const root of ["Gantt", "EventCalendar"]) {
    await setRoot(root, "size", "L");
    await page.waitForTimeout(600);
    const sizes = await headerSizes(root);
    check(
      `canvas: ${root} Size L reaches today · unit`,
      sizes.length >= 2 && sizes.every((s) => s === "L"),
      sizes,
    );
    await setRoot(root, "size", undefined);
    await page.waitForTimeout(400);
  }
  await page.screenshot({ path: `${OUT}/1-canvas.png` });

  // 2. Publish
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
    name: "schedule.json",
    mimeType: "application/json",
    buffer: Buffer.from(file),
  });
  const ganttBar = pub.getByRole("toolbar", { name: /Gantt navigation/ });
  const calBar = pub.getByRole("toolbar", { name: /Calendar navigation/ });
  await ganttBar.waitFor({ timeout: 30000 });
  await pub.waitForLoadState("networkidle");
  await pub.waitForTimeout(800);
  const title = (bar) =>
    bar.locator(".react-aria-CalendarHeading").first().textContent();
  /** Press a header button until the title changes (the slots' presses come with a lazy chunk). */
  const press = async (bar, name) => {
    const was = await title(bar);
    for (let i = 0; i < 20; i++) {
      await bar.getByRole("button", { name }).first().click();
      await pub.waitForTimeout(300);
      if ((await title(bar)) !== was) break;
    }
    return title(bar);
  };
  const g0 = await title(ganttBar);
  check("publish: Gantt title", /Nov 22.*28/.test(String(g0)), g0);
  const gNext = await press(ganttBar, /Next period/);
  check(
    "publish: Gantt next → next week",
    /Nov 29.*Dec 5/.test(String(gNext)),
    gNext,
  );
  const gPrev = await press(ganttBar, /Previous period/);
  check("publish: Gantt previous → back", gPrev === g0, gPrev);
  const gToday = await press(ganttBar, /^Today$/);
  check(
    "publish: Gantt today → this week",
    /Dec \d+.*\d+, 2026/.test(String(gToday)) && gToday !== g0,
    gToday,
  );
  await ganttBar
    .getByRole("button", { name: /Time scale/ })
    .first()
    .click();
  await pub.getByRole("option", { name: "Month", exact: true }).click();
  await pub.waitForTimeout(500);
  const gMonth = await title(ganttBar);
  check(
    "publish: Gantt unit Month → the month",
    /^December 2026$/.test(String(gMonth).trim()),
    gMonth,
  );

  const c0 = await title(calBar);
  check("publish: calendar title", /November 2026/.test(String(c0)), c0);
  const cNext = await press(calBar, /Next (period|month)/);
  check(
    "publish: calendar next → December",
    /December 2026/.test(String(cNext)),
    cNext,
  );
  const cPrev = await press(calBar, /Previous (period|month)/);
  check(
    "publish: calendar previous → November",
    /November 2026/.test(String(cPrev)),
    cPrev,
  );
  const cToday = await press(calBar, /^Today$/);
  check(
    "publish: calendar today → December",
    /December 2026/.test(String(cToday)),
    cToday,
  );
  await press(calBar, /Previous (period|month)/);
  await pub.screenshot({ path: `${OUT}/2-publish-headers.png` });

  // 3. Calendar editor — create · edit · delete
  let dayListLeftOpen = false;
  // (The drawn event's title — not the live region's announcement.)
  const has = async (text) =>
    (await pub.locator(".schedule-title", { hasText: text }).count()) > 0;
  /** Close what an editor left open (the day's list). */
  const settle = async () => {
    for (let i = 0; i < 3 && (await pub.getByRole("dialog").count()); i++) {
      await pub.keyboard.press("Escape");
      await pub.waitForTimeout(200);
    }
    // (A day's list whose last event was deleted keeps no focus to take Escape — a press
    //  outside closes it, as a user's would.)
    if (await pub.getByRole("dialog").count()) {
      dayListLeftOpen = true;
      await pub.mouse.click(4, 4);
      await pub.waitForTimeout(300);
    }
  };
  let dialog;
  for (let i = 0; i < 20; i++) {
    await pub
      .getByRole("button", { name: /^Create event$/ })
      .first()
      .click();
    await pub.waitForTimeout(300);
    dialog = pub.getByRole("dialog");
    if (await dialog.count()) break;
  }
  check(
    "publish: editor = all-day Switch + one period",
    (await dialog.getByRole("switch", { name: /All day/ }).count()) === 1 &&
      (await dialog.getByRole("group", { name: /^Period$/ }).count()) === 1,
    null,
  );
  await dialog.getByRole("textbox", { name: /Title/ }).fill("G5 event");
  await dialog.getByRole("button", { name: /^Save$/ }).click();
  await pub.waitForTimeout(600);
  await settle();
  check("publish: created event drawn", await has("G5 event"), null);
  const event = () =>
    pub.locator(".schedule-title", { hasText: /^G5 / }).first();
  // (A month cell's event opens the day's list first — its row opens the editor.)
  const editor = () =>
    pub
      .getByRole("dialog")
      .filter({ has: pub.getByRole("textbox", { name: /Title/ }) });
  const open = async () => {
    for (let i = 0; i < 20; i++) {
      await event().click();
      await pub.waitForTimeout(300);
      const day = pub.getByRole("dialog");
      if ((await day.count()) && !(await editor().count())) {
        await day.getByText(/^G5 /).first().click();
        await pub.waitForTimeout(300);
      }
      if (await editor().count()) return editor();
    }
    return editor();
  };
  let edit = await open();
  await edit.getByRole("textbox", { name: /Title/ }).fill("G5 edited");
  await edit.getByRole("button", { name: /^Save$/ }).click();
  await pub.waitForTimeout(600);
  await settle();
  check(
    "publish: edited event",
    (await has("G5 edited")) && !(await has("G5 event")),
    null,
  );
  edit = await open();
  await edit.getByRole("button", { name: /^Delete$/ }).click();
  await pub.waitForTimeout(600);
  await settle();
  check("publish: deleted event", !(await has("G5 edited")), null);

  // 4. Gantt bar drag (week view, back on the sample's week)
  await settle();
  check(
    "publish: no dialog left open",
    (await pub.getByRole("dialog").count()) === 0,
    { dayListLeftOpen },
  );
  await ganttBar.scrollIntoViewIfNeeded();
  await ganttBar
    .getByRole("button", { name: /Time scale/ })
    .first()
    .click();
  await pub.getByRole("option", { name: "Week", exact: true }).click();
  await pub.waitForTimeout(300);
  // (The palette's sample tasks sit around the day the Gantt was placed — today's week.)
  await press(ganttBar, /^Today$/);
  const bar = pub.getByRole("button", { name: /, .*%/ }).first();
  await bar.waitFor({ timeout: 15000 });
  const before = await bar.getAttribute("aria-label");
  const box = await bar.boundingBox();
  await pub.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await pub.mouse.down();
  for (let i = 1; i <= 20; i++)
    await pub.mouse.move(
      box.x + box.width / 2 + i * 12,
      box.y + box.height / 2,
    );
  await pub.mouse.up();
  await pub.waitForTimeout(600);
  const name = before?.split(",")[0];
  const after = await pub
    .getByRole("button", { name: new RegExp("^" + name + ",") })
    .first()
    .getAttribute("aria-label");
  check(
    "publish: Gantt bar drag moves its dates",
    !!before && before !== after,
    { before, after },
  );
  await pub.screenshot({ path: `${OUT}/3-publish-drag.png` });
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
