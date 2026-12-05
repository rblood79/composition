#!/usr/bin/env node
// ADR-334 G4 (§9 P2) live — a day axis at Lord Howe (UTC+10:30 / +11, 2026-10-04 the clock moves
// half an hour), 2026-10-01, zoom 0.5: the timeline Column is as wide in the Canvas as in the Preview,
// and in the Preview a pan of +1 h keeps its width (no projection), +72 h (across the change) takes
// the wider width, and back to 0 the first one — its tick labels shown each time.
//
//   BUILDER_URL=http://localhost:5175 node apps/builder/scripts/adr334-gantt-lordhowe-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr334-gantt-lordhowe-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
  locale: "en-US",
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr334 lord howe live");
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
    const plan = h.palette.catalogPaletteInsertPlan(ctx, "Gantt");
    ws.execute(plan.command);
    const set = (value) => ({ kind: "set", value });
    ws.execute(
      h.commands.setFields({
        targets: [{ kind: "node", id: plan.id }],
        props: {
          timeZone: set("Australia/Lord_Howe"),
          defaultScale: set("day"),
          defaultDate: set("2026-10-01"),
          defaultZoom: set(0.5),
        },
      }),
    );
  });
  await page.waitForTimeout(1500);
  // Canvas: the timeline Column's width (the record the Canvas lays out).
  const canvas = await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const records = [...ws.root.canvasInputs.values()];
    const table = records.find(
      (r) => typeof r.props.catalogTimelineSource === "string",
    );
    // (Its tasks and its view are two props — `catalogTimelineSourceOf`.)
    const source = {
      ...JSON.parse(table.props.catalogTimelineSource),
      ...JSON.parse(table.props.catalogTimelineView ?? "{}"),
    };
    const column = records.find(
      (r) => r.ruleId === "Column" && r.props.columnKind === "timeline",
    );
    return {
      source: { scale: source.scale, start: source.start, zoom: source.zoom },
      width: column
        ? ws.root.getGeometry([column.id]).get(column.id)?.width
        : undefined,
    };
  });
  // Preview: the running page.
  const [popup] = await Promise.all([
    context.waitForEvent("page", { timeout: 15000 }),
    page.locator('[aria-label="Preview"]').first().click(),
  ]);
  popup.on("pageerror", (e) => errors.push(`preview: ${e.message}`));
  await popup.waitForLoadState();
  const header = popup.locator('[data-gantt-part="header"]').first();
  await header.waitFor({ timeout: 30000 });
  await popup.waitForTimeout(1500);
  const measure = () =>
    popup.evaluate(() => {
      const part = document.querySelector('[data-gantt-part="header"]');
      const cell = part.closest('[role="columnheader"]') ?? part;
      const rect = cell.getBoundingClientRect();
      const labels = [...part.querySelectorAll("span, div")].filter(
        (el) => !el.children.length && el.textContent.trim(),
      );
      const shown = labels.filter((el) => {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return (
          r.width > 0 && style.visibility !== "hidden" && style.opacity !== "0"
        );
      });
      return {
        width: Math.round(rect.width),
        ticks: shown.length,
        first: shown.slice(0, 3).map((el) => el.textContent.trim()),
      };
    });
  const at0 = await measure();
  check(
    "Canvas = Preview: the timeline Column's width at the root's start view",
    canvas.width !== undefined && Math.abs(canvas.width - at0.width) <= 1,
    { canvas, preview: at0 },
  );
  // Pans by the wheel over the axis: dx = hours × track width × zoom / 24 (a day period).
  // (The track's width now — a projection widens it, and the wheel's step follows the width.)
  const pan = async (hours) => {
    const track = await header.boundingBox();
    const dx = (hours * track.width * 0.5) / 24;
    // (On the axis inside the viewport — a widened track runs past the window's edge.)
    const x = Math.min(track.x + track.width / 2, 1600 - 80);
    await popup.mouse.move(
      Math.max(track.x + 40, x),
      track.y + track.height / 2,
    );
    await popup.mouse.wheel(dx, 0);
    await popup.waitForTimeout(800);
    return measure();
  };
  const plus1 = await pan(1);
  const plus72 = await pan(71);
  const back = await pan(-72);
  await popup.screenshot({ path: `${OUT}/preview.png` });
  check("+1 h keeps the width (no projection)", plus1.width === at0.width, {
    at0,
    plus1,
  });
  check(
    "+72 h (across the clock change) widens the column",
    plus72.width > at0.width,
    { plus72 },
  );
  check("back to 0: the first width", back.width === at0.width, { back });
  check(
    "tick labels shown each time",
    [at0, plus1, plus72, back].every((m) => m.ticks > 0),
    [at0, plus1, plus72, back].map((m) => m.ticks),
  );
  check("no page errors", errors.length === 0, errors.slice(0, 5));
} catch (error) {
  check("run", false, String(error?.stack ?? error).slice(0, 600));
} finally {
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`${results.length - failed}/${results.length} pass`);
  process.exitCode = failed ? 1 : 0;
}
