#!/usr/bin/env node
// ADR-340 G4 live — the app shell with a Vertical content area, in the Preview window: the first Tab
// is the skip link (Enter goes to main), F6 · Shift+F6 move between the shown regions (desktop, phone,
// desktop again), no role outside the layout's slots, Undo takes the content preset back.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr340-g4-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/tmp/adr340-g4-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser =
  process.env.BROWSER === "webkit"
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  locale: "en-US",
  viewport: { width: 1600, height: 1000 },
});
const errors = [];
let failed = 0;
const check = (id, ok, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};

try {
  const preset = "content-supporting";
  const page = await context.newPage();
  page.on(
    "console",
    (m) =>
      m.type() === "error" &&
      errors.push("builder console: " + m.text().slice(0, 160)),
  );
  page.on("pageerror", (e) => errors.push("builder: " + e.message));
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type(`adr340 ${preset}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const ids = await page.evaluate(async (preset) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const L = await import("/src/builder/catalogRuntime/layouts.ts");
    const P = await import("/src/builder/catalogRuntime/layoutPreset.ts");
    const S = await import("/src/builder/catalogRuntime/styleFields.ts");
    ws.execute(L.catalogNewLayoutCommand("Frame", ws.newId));
    const project = () => g.getEntry(g.projectId);
    const definition = g.getEntry(project().definitionIds.at(-1));
    const rootId = definition.templateRootId;
    ws.execute(
      P.catalogLayoutPresetCommand(g, {
        rootId,
        presetKey: "app-shell",
        mode: "replace",
        newId: ws.newId,
      }),
    );
    const slots = Object.fromEntries(
      P.catalogLayoutSlots(g, rootId).map((s) => [s.slotName, s.nodeId]),
    );
    ws.execute(
      P.catalogLayoutPresetCommand(g, {
        rootId: slots.main,
        presetKey: preset,
        mode: "replace",
        newId: ws.newId,
      }),
    );
    const inner = Object.fromEntries(
      P.catalogLayoutSlots(g, slots.main).map((s, i) => [`card${i}`, s.nodeId]),
    );
    const homeId = project().pageIds[0];
    const body = g.getEntry(homeId).children[0];
    const { catalogPageCommands } =
      await import("/src/builder/catalogRuntime/pageSettings.ts");
    ws.execute(catalogPageCommands.layout(homeId, definition.id, ws.newId));
    return { main: slots.main, ...inner };
  }, preset);
  await page.waitForTimeout(800);

  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const win = await opened;
  const warnings = [];
  win.on("pageerror", (e) => errors.push("publish: " + e.message));
  win.on(
    "console",
    (m) =>
      ["error", "warning"].includes(m.type()) &&
      warnings.push(m.text().slice(0, 200)),
  );
  await win.setViewportSize({ width: 1440, height: 900 });
  await win.waitForTimeout(3000);
  const at = () =>
    win.evaluate(() => {
      const e = document.activeElement;
      const role = e?.getAttribute("role");
      const name = e?.getAttribute("aria-label");
      return e === document.body
        ? "body"
        : `${role ?? e?.tagName}${name ? " " + name : ""}${e?.classList.contains("catalog-skip-link") ? " skip" : ""}`;
    });
  await win.keyboard.press("Tab");
  const skip = await win.evaluate(() => {
    const e = document.activeElement;
    const b = e.getBoundingClientRect();
    return [e.className, e.textContent, Math.round(b.width), Math.round(b.top)];
  });
  await win.screenshot({ path: `${OUT}/skip.png` });
  check(
    "first Tab is the skip link, shown",
    skip[0] === "catalog-skip-link" && skip[2] > 50,
    skip,
  );
  await win.keyboard.press("Enter");
  await win.waitForTimeout(300);
  check("Enter goes to main", (await at()) === "main", await at());
  const walk = async (key, count) => {
    const seen = [];
    await win.evaluate(() => document.activeElement?.blur());
    for (let i = 0; i < count; i++) {
      await win.keyboard.press(key);
      await win.waitForTimeout(250);
      seen.push(await at());
    }
    return seen;
  };
  const fresh = async () => {
    await win.reload();
    await win.waitForTimeout(3000);
  };
  const desktop = [
    "banner",
    "region Side navigation",
    "main",
    "region Content",
    "complementary Details",
  ];
  await fresh();
  const forward = await walk("F6", 6);
  check(
    "F6 desktop: header, side, main, areas",
    JSON.stringify(forward) === JSON.stringify([...desktop, "banner"]),
    forward,
  );
  await fresh();
  const backward = await walk("Shift+F6", 5);
  check(
    "Shift+F6 desktop: the reverse",
    JSON.stringify(backward) === JSON.stringify([...desktop].reverse()),
    backward,
  );
  const phone = desktop.filter((name) => !name.includes("Side"));
  await win.setViewportSize({ width: 390, height: 844 });
  await win.waitForTimeout(1200);
  const narrow = await walk("F6", 5);
  check(
    "F6 phone: the hidden side is passed",
    JSON.stringify(narrow) === JSON.stringify([...phone, "banner"]),
    narrow,
  );
  await win.setViewportSize({ width: 1440, height: 900 });
  await win.waitForTimeout(1200);
  await win.evaluate(() => document.activeElement?.blur());
  const again = await walk("F6", 5);
  check(
    "F6 back on desktop",
    JSON.stringify([...again].sort()) === JSON.stringify([...desktop].sort()),
    again,
  );
  const roles = await win.evaluate((ids) => {
    const slots = new Set(Object.values(ids));
    return [
      ...document.querySelectorAll(
        "div[data-catalog-id], header[data-catalog-id], main[data-catalog-id], aside[data-catalog-id], section[data-catalog-id]",
      ),
    ]
      .filter((e) =>
        ["banner", "main", "complementary", "navigation", "region"].includes(
          e.getAttribute("role"),
        ),
      )
      .map(
        (e) =>
          e.getAttribute("role") + " " + (e.getAttribute("aria-label") ?? ""),
      );
  }, ids);
  check(
    "only the layout slots have landmark roles",
    roles.length === desktop.length,
    roles,
  );
  check(
    "one main element",
    (await win.locator("main").count()) === 1,
    await win.locator("main").count(),
  );
  console.log(
    "info console",
    JSON.stringify([...new Set(warnings)].slice(0, 8)),
  );
  await win.close();
  await page.bringToFront();
  const undone = await page.evaluate((main) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const g = ws.runtime.graph;
    const count = () => g.getEntry(main).children.length;
    const before = count();
    let steps = 0;
    while (count() === before && steps++ < 8) ws.undo();
    return [before, count()];
  }, ids.main);
  check(
    "Undo takes the content preset back",
    undone[0] === 2 && undone[1] === 0,
    undone,
  );
  await page.close();
} finally {
  check("no page errors", errors.length === 0, errors.slice(0, 5));
  await browser.close();
  process.exitCode = failed ? 1 : 0;
}
