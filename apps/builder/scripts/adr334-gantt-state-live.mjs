#!/usr/bin/env node
// ADR-334 Phase 4 live — the Gantt root is its view's address: the Interactions panel offers its
// Whens (「척도가 바뀔 때」 · 「기간이 바뀔 때」 · 「작업 일정이 바뀔 때」) and Dos (「척도 바꾸기」 ·
// 「날짜로 이동」 · 「오늘로 이동」) on the Gantt; in Preview the toolbar's scale pick runs the root's
// When, whose Do moves the period.
//
//   BUILDER_URL=http://localhost:5175 node apps/builder/scripts/adr334-gantt-state-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr334-gantt-state-live";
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
  await page.keyboard.type("adr334 gantt state live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const gantt = await page.evaluate(() => {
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
    return plan.id;
  });
  await page.waitForTimeout(1200);

  // 1. Interactions panel on the Gantt: its Whens and, for a Do targeting it, its capabilities.
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const g = [...ws.root.domInputs.values()].find((r) => r.ruleId === "Gantt");
    ws.selectRecords([g.id]);
  });
  await page
    .locator('.panel-toggle-rail button[aria-label="Interactions"]')
    .first()
    .click();
  await page.waitForTimeout(1200);
  const panel = page.locator('.panel-wrapper[data-panel="events"]');
  await panel.getByRole("button", { name: "Add event" }).click();
  await page.waitForTimeout(800);
  const options = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[role=option]")].map((o) =>
        o.textContent.trim(),
      ),
    );
  await panel.locator("button[aria-haspopup]").nth(0).click();
  await page.waitForTimeout(500);
  const whens = await options();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check(
    "panel: the Gantt's Whens",
    ["On time scale change", "On period change", "On task dates change"].every(
      (w) => whens.includes(w),
    ),
    whens,
  );
  // (A rule's owner is never its own target — ADR-283: the Gantt's Dos are offered on a rule of
  //  another element — a toolbar button.)
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const t = [...ws.root.domInputs.values()].find(
      (r) => r.ruleId === "ActionButton",
    );
    ws.selectRecords([t.id]);
  });
  await page.waitForTimeout(1000);
  await panel.getByRole("button", { name: "Add event" }).click();
  await page.waitForTimeout(800);
  await panel.locator("button[aria-haspopup]").nth(1).click();
  await page.waitForTimeout(500);
  await page.getByRole("option", { name: "Component capability…" }).click();
  await page.waitForTimeout(800);
  // (Target: the Gantt itself — the target picker, a searchable list.)
  await panel.getByRole("button", { name: /^Target:/ }).click();
  await page.waitForTimeout(600);
  const targets = await options();
  const ganttTarget = targets.find((t) => /^Gantt\b/.test(t));
  if (ganttTarget)
    await page.getByRole("option", { name: ganttTarget }).first().click();
  else await page.keyboard.press("Escape");
  await page.waitForTimeout(800);
  // (The capability Select — the row's last picker.)
  await panel.locator("button[aria-haspopup]").last().click();
  await page.waitForTimeout(500);
  const capabilities = await options();
  await page.keyboard.press("Escape");
  await page.screenshot({ path: `${OUT}/1-panel.png` });
  check(
    "panel: the Gantt's Dos (target Gantt)",
    !!ganttTarget &&
      ["Set time scale", "Go to date", "Go to today"].every((c) =>
        capabilities.includes(c),
      ),
    { ganttTarget, capabilities },
  );

  // 2. The rule as the panel stores it, set by the panel's command: on 「척도가 바뀔 때」 — a toast,
  //    then 「날짜로 이동」 2027-03-10 on the Gantt.
  await page.evaluate(async (gantt) => {
    const { workspace: ws } = window.__COMPOSITION_CATALOG__;
    const resource = (suffix) =>
      performance
        .getEntriesByType("resource")
        .map((e) => new URL(e.name))
        .filter((u) => u.pathname.endsWith(suffix))
        .at(-1)?.href;
    const ix = await import(
      resource("/catalogRuntime/interactions.ts") ??
        "/src/builder/catalogRuntime/interactions.ts"
    );
    const owner = { ownerId: gantt };
    ws.execute(
      ix.catalogInteractionsCommand(
        owner,
        [
          ix.catalogNewInteraction(
            owner,
            "onScaleChange",
            { opcode: "toast", message: "scale changed" },
            ws.newId,
          ),
        ].map((rule) => ({
          ...rule,
          actions: [
            ...rule.actions,
            {
              opcode: "capability",
              target: { nodeId: gantt },
              capabilityId: "goToDate",
              value: "2027-03-10",
            },
          ],
        })),
        "Rules",
      ),
    );
  }, gantt);
  await page.waitForTimeout(800);

  // 3. Preview: pick 「Month」 in the toolbar's scale Select.
  await page
    .locator('[aria-label="Compare mode (Preview + Skia)"]')
    .first()
    .click();
  await page.waitForTimeout(800);
  await page.locator('[aria-label="Skia only mode"]').first().click();
  await page.waitForTimeout(600);
  const [popup] = await Promise.all([
    context.waitForEvent("page", { timeout: 8000 }).catch(() => undefined),
    page.locator('[aria-label="Preview"]').first().click(),
  ]);
  const run = popup ?? page;
  const root = popup ? run : run.frameLocator("#previewFrame");
  if (popup) await popup.waitForLoadState();
  const heading = root.locator(".react-aria-CalendarHeading").first();
  await heading.waitFor({ timeout: 30000 });
  const before = await heading.textContent();
  const scaleButton = root.getByRole("button", { name: /Time scale/ }).first();
  let after = before;
  for (let tries = 0; tries < 10 && after === before; tries++) {
    await scaleButton.click();
    await root
      .getByRole("option", { name: /^Month$/ })
      .first()
      .click();
    await run.waitForTimeout(800);
    after = await heading.textContent();
  }
  const toast = await root
    .getByText("scale changed")
    .first()
    .isVisible()
    .catch(() => false);
  await run.screenshot({ path: `${OUT}/3-preview.png` });
  check(
    "preview: scale pick → When 「척도가 바뀔 때」 (toast) → Do 「날짜로 이동」 (March 2027)",
    toast && /March 2027/.test(String(after)),
    { before, after, toast, popup: !!popup },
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
