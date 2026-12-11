#!/usr/bin/env node
// ADR-340 G2 live — the App header in the Preview window: the three menus and two popovers open and
// close, the phone menu opens a Sheet (Esc gives focus back), its items are the side's (after a page is
// added), and a width change · a link leave no overlay.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr340-g2-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/tmp/adr340-g2-live";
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
  for (const preset of ["app-header", "app-shell"]) {
    const page = await context.newPage();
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
          presetKey: preset,
          mode: "replace",
          newId: ws.newId,
        }),
      );
      const slots = Object.fromEntries(
        P.catalogLayoutSlots(g, rootId).map((s) => [s.slotName, s.nodeId]),
      );
      const homeId = project().pageIds[0];
      const body = g.getEntry(homeId).children[0];
      const tall = {
        kind: "node",
        id: ws.newId("node"),
        name: "Tall",
        definitionId: "lib:definition:type-frame",
        children: [],
        props: {},
        visual: {},
        sizing: {
          height: S.catalogStyleWritesOf({ height: "3000px" }).sizing.height,
        },
        descendantOverrides: [],
      };
      ws.execute(
        h.commands.insertNodes({
          parent: { kind: "node", id: body },
          entries: [tall],
          rootIds: [tall.id],
          newId: ws.newId,
        }),
      );
      const { catalogPageCommands } =
        await import("/src/builder/catalogRuntime/pageSettings.ts");
      ws.execute(catalogPageCommands.layout(homeId, definition.id, ws.newId));
      // A second top-level page and one under it, on the same layout.
      const addPage = (route, name, parentId) => {
        const pageId = ws.newId("page");
        const bodyId = ws.newId("node");
        ws.execute(
          h.commands.createPage({
            page: {
              kind: "page",
              id: pageId,
              route,
              name,
              children: [bodyId],
              ...(parentId ? { parentId } : {}),
            },
            entries: [
              {
                kind: "node",
                id: bodyId,
                definitionId: g.getEntry(body).definitionId,
                name: "Body",
                children: [],
                props: {},
                visual: {},
                sizing: {},
                descendantOverrides: [],
              },
            ],
          }),
        );
        ws.execute(catalogPageCommands.layout(pageId, definition.id, ws.newId));
        return pageId;
      };
      const docs = addPage("/docs", "Docs");
      addPage("/docs/guide", "Guide", docs);
      return { root: rootId, ...slots };
    }, preset);
    await page.waitForTimeout(800);

    const opened = context.waitForEvent("page");
    await page
      .getByRole("button", { name: /^(Preview|미리보기)$/ })
      .first()
      .click();
    const win = await opened;
    const warnings = [];
    win.on("pageerror", (e) => errors.push("preview: " + e.message));
    win.on(
      "console",
      (m) =>
        ["error", "warning"].includes(m.type()) &&
        warnings.push(m.text().slice(0, 200)),
    );
    await win.setViewportSize({ width: 1440, height: 900 });
    await win.waitForTimeout(3000);
    const wait = () => win.waitForTimeout(500);
    const focus = () =>
      win.evaluate(
        () =>
          document.activeElement?.getAttribute("aria-label") ??
          document.activeElement?.textContent?.trim().slice(0, 30),
      );
    const dialogs = () => win.locator('[role="dialog"], [role="menu"]').count();
    const header = win.locator("header").first();
    const names = await header
      .getByRole("button")
      .evaluateAll((els) =>
        els
          .filter((e) => e.offsetParent)
          .map((e) => e.getAttribute("aria-label") || e.textContent.trim()),
      );
    check(
      `${preset} desktop header buttons`,
      ["More actions", "Help", "Notifications", "Account"].every((n) =>
        names.includes(n),
      ) &&
        !names.includes("Menu") &&
        names.includes("Search") === (preset === "app-header"),
      names,
    );
    for (const [name, expected] of [
      ["More actions", /Share/],
      ["Help", /help center/i],
      ["Notifications", /Publish finished/],
      ["Account", /Sign out/],
    ]) {
      await header.getByRole("button", { name }).click();
      await wait();
      const text = await win
        .locator('[role="dialog"], [role="menu"]')
        .first()
        .innerText()
        .catch(() => "");
      await win.screenshot({
        path: `${OUT}/${preset}-${name.replace(/ /g, "-")}.png`,
      });
      await win.keyboard.press("Escape");
      await wait();
      check(
        `${preset} ${name} opens and closes, focus back`,
        expected.test(text) &&
          (await dialogs()) === 0 &&
          (await focus()) === name,
        { text: text.slice(0, 80), focus: await focus() },
      );
    }
    if (preset === "app-header") {
      const links = await header.locator("nav a").allInnerTexts();
      check(
        `${preset} Nav = top-level pages`,
        JSON.stringify(links) === JSON.stringify(["Home", "Docs"]),
        links,
      );
    }
    const side =
      preset === "app-shell"
        ? await win
            .locator('[role="treegrid"]')
            .first()
            .locator('[role="row"]')
            .allInnerTexts()
        : null;
    await win.setViewportSize({ width: 390, height: 844 });
    await win.waitForTimeout(900);
    await win.screenshot({ path: `${OUT}/${preset}-mobile.png` });
    const boxes = await header.getByRole("button").evaluateAll((els) =>
      els
        .filter((e) => e.offsetParent)
        .map((e) => {
          const b = e.getBoundingClientRect();
          return [
            e.getAttribute("aria-label") || e.textContent.trim(),
            Math.round(b.x),
            Math.round(b.right),
          ];
        }),
    );
    check(
      `${preset} mobile header fits 390`,
      boxes.every(([, x, r]) => x >= 0 && r <= 390) &&
        boxes.some(([n]) => n === "Menu") &&
        !boxes.some(([n]) => n === "New"),
      boxes,
    );
    await header.getByRole("button", { name: "Menu" }).click();
    await wait();
    const sheet = win.locator('[role="dialog"]').first();
    const rows = await sheet
      .locator('[role="row"]')
      .allInnerTexts()
      .catch(() => []);
    const box = await sheet.boundingBox();
    await win.screenshot({ path: `${OUT}/${preset}-sheet.png` });
    check(
      `${preset} Sheet at the start, with the pages`,
      box && box.x <= 1 && rows[0] === "Home" && rows[1] === "Docs",
      { box, rows },
    );
    if (side)
      check(
        `${preset} Sheet items = side items`,
        JSON.stringify(rows) === JSON.stringify(side),
        { rows, side },
      );
    await win.keyboard.press("Escape");
    await wait();
    check(
      `${preset} Esc closes the Sheet, focus on Menu`,
      (await dialogs()) === 0 && (await focus()) === "Menu",
      await focus(),
    );
    // R4 — a link in the Sheet, and a wider screen with the Sheet open.
    await header.getByRole("button", { name: "Menu" }).click();
    await wait();
    await win.locator('[role="dialog"] a', { hasText: "Docs" }).first().click();
    await win.waitForTimeout(1200);
    check(
      `${preset} a link in the Sheet leaves no overlay`,
      (await dialogs()) === 0,
      { url: win.url().split("#")[1], dialogs: await dialogs() },
    );
    await win
      .getByRole("button", { name: "Menu" })
      .first()
      .click()
      .catch(() => {});
    await wait();
    await win.setViewportSize({ width: 1440, height: 900 });
    await win.waitForTimeout(1200);
    check(
      `${preset} widening with the Sheet open leaves no overlay`,
      (await dialogs()) === 0 &&
        (await win.evaluate(() => getComputedStyle(document.body).overflow)) !==
          "hidden",
      { dialogs: await dialogs(), focus: await focus() },
    );
    console.log(
      `info ${preset} console`,
      JSON.stringify([...new Set(warnings)].slice(0, 6)),
    );
    await win.close();
    await page.close();
  }
} finally {
  check("no page errors", errors.length === 0, errors.slice(0, 5));
  await browser.close();
  process.exitCode = failed ? 1 : 0;
}
