#!/usr/bin/env node
// ADR-335 Phase 1 — Timeline empty state live (headed Chrome, real Builder + Preview window).
//
// A new project with the palette Timeline; its three items removed (one command):
//   1. the Canvas draws the empty state — its record is not hidden, its box (geometry) is the
//      Preview's IllustratedMessage box; Layers shows the 「EmptyState」 row
//   2. the Preview: the list is a `div[data-empty]` with the message (accessibility tree — no list)
//   3. undo: the items are back, the empty state hidden again (Canvas record · the Preview reopened —
//      the Preview window shows the project as it was when opened)
//
//   BUILDER_URL=http://localhost:5173 [SHOT=dir] node apps/builder/scripts/adr335-timeline-empty-live.mjs
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const SHOT = process.env.SHOT;
const REPO = process.cwd();
const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();
const errors = [];
const watch = (p, name) => {
  p.on("pageerror", (e) => errors.push(`${name} pageerror: ${e.message}`));
  p.on("console", (m) => {
    if (m.type() === "error" && !/favicon/.test(m.location()?.url ?? ""))
      errors.push(`${name} console: ${m.text().slice(0, 300)}`);
  });
};
watch(page, "builder");
const result = {};
const TL = "project:node:adr335-timeline";
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project|새 프로젝트/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("zz-adr335-timeline-empty");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  // (The Canvas's view of the Timeline: its items · empty state records and their boxes.)
  const canvas = () =>
    page.evaluate((TL) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const root = ws.root;
      const list = [...root.canvasInputs.values()].find(
        (r) => r.sourceId === TL,
      );
      const kids = (list?.children ?? []).map((id) =>
        root.canvasInputs.get(id),
      );
      const empty = kids.find((r) => root.typeOf(r) === "IllustratedMessage");
      const box = (id) => {
        const r = root.getGeometry([id]).get(id);
        return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null;
      };
      return {
        items: kids.filter((r) => root.typeOf(r) === "TimelineItem").length,
        emptyHidden: empty ? !!empty.hidden : "none",
        listBox: list ? box(list.id) : null,
        emptyBox: empty && !empty.hidden ? box(empty.id) : null,
      };
    }, TL);
  result.setup = await page.evaluate((TL) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.root.runtime.graph;
    const C = h.commands;
    ws.execute(C.setSiteSettings({ patch: { lang: "en" } }));
    const body = g.getEntry(ws.session.getSnapshot().pageId).children[0];
    ws.execute(
      C.insertNodes({
        parent: { kind: "node", id: body },
        entries: [
          {
            kind: "node",
            id: TL,
            definitionId: h.palette.catalogPaletteDefinitionId(
              g.library,
              "Timeline",
            ),
            children: [],
            props: {},
            visual: { width: { kind: "set", value: 400 } },
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [TL],
        newId: ws.newId,
      }),
    );
    return { contract: g.library.contractVersion };
  }, TL);
  await page.waitForTimeout(600);
  result.canvasWithItems = await canvas();
  // Remove the three items (one command, as the Layers' delete of a selection).
  result.removed = await page.evaluate((TL) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const root = ws.root;
    const list = [...root.canvasInputs.values()].find((r) => r.sourceId === TL);
    const items = list.children
      .map((id) => root.canvasInputs.get(id))
      .filter((r) => root.typeOf(r) === "TimelineItem");
    ws.execute(
      h.commands.removeTargets({
        targets: items.map((r) => ws.positionOfRecord(r.id).target),
      }),
    );
    return items.length;
  }, TL);
  await page.waitForTimeout(800);
  result.canvasEmpty = await canvas();
  // Layers: the list's rows (its empty state is 「EmptyState」).
  result.layersEmptyStateRow = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        '[role="treegrid"] [role="row"], [role="tree"] [role="treeitem"]',
      ),
    ]
      .map((row) => row.textContent?.trim())
      .filter((text) => /EmptyState/.test(text ?? "")),
  );
  if (SHOT)
    await page.screenshot({ path: `${SHOT}/timeline-empty-builder.png` });
  const popup = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub = await popup;
  watch(pub, "preview");
  await pub.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  const ROOT = `[data-catalog-id$="${TL}"].react-aria-Timeline`;
  await pub.waitForSelector(ROOT, { timeout: 60000 });
  await pub.waitForTimeout(800);
  const preview = () =>
    pub.evaluate((ROOT) => {
      const list = document.querySelector(ROOT);
      const message = list?.querySelector(".react-aria-IllustratedMessage");
      const r = message?.getBoundingClientRect();
      return {
        tag: list?.tagName.toLowerCase(),
        empty: list?.getAttribute("data-empty"),
        items: list?.querySelectorAll("li").length,
        listBox: list
          ? {
              w: Math.round(list.getBoundingClientRect().width),
              h: Math.round(list.getBoundingClientRect().height),
            }
          : null,
        messageBox: r
          ? { w: Math.round(r.width), h: Math.round(r.height) }
          : null,
      };
    }, ROOT);
  result.previewEmpty = await preview();
  result.previewTree = await pub.locator(ROOT).ariaSnapshot();
  if (SHOT)
    await pub.screenshot({ path: `${SHOT}/timeline-empty-preview.png` });
  // Undo: the items back, the empty state hidden.
  await page.bringToFront();
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    (ws.undo ?? ws.runtime.undo).call(ws.undo ? ws : ws.runtime);
  });
  await page.waitForTimeout(1000);
  result.canvasAfterUndo = await canvas();
  // (The Preview window shows the project as it was opened — reopen it after the undo.)
  await pub.close();
  const reopened = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const again = await reopened;
  watch(again, "preview-2");
  await again.waitForSelector(ROOT, { timeout: 60000 });
  await again.waitForTimeout(800);
  result.previewAfterUndo = await again.evaluate((ROOT) => {
    const list = document.querySelector(ROOT);
    return {
      tag: list?.tagName.toLowerCase(),
      empty: list?.getAttribute("data-empty"),
      items: list?.querySelectorAll("li").length,
      message: !!list?.querySelector(".react-aria-IllustratedMessage"),
    };
  }, ROOT);
} catch (error) {
  result.failure = String(error?.stack ?? error);
} finally {
  result.errors = errors;
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
}
