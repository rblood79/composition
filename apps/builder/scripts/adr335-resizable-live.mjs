#!/usr/bin/env node
// ADR-335 Phase 1 — Resizable live (headed Chrome, real Builder + Preview window).
//
// A new project (dev handle `__COMPOSITION_CATALOG__`): a Button 「Before」, a palette Resizable Group A
// (its first Panel collapsible to 10 %), a palette Group B (vertical, Pill handles) and a Button 「After」.
// In the Preview window:
//   1. the accessibility tree (separator · its name · value)
//   2. keys (D1 exception): Tab from 「Before」 to A's separator; ← → ±5 · ↓ (other axis) nothing · Home
//      · End · Enter collapses · expands; Tab to B's separator, ↓ ↑
//   3. pointer: a drag from A's line released over a Panel moves it (the axis cursor held during the
//      drag); a double click collapses
//   4. the grab area's cursor, forced colors (the line · the pill drawn), the Code view's imports
//
//   BUILDER_URL=http://localhost:5173 [LANG=ko] [SHOT=dir] node apps/builder/scripts/adr335-resizable-live.mjs
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const LANG = process.env.LANG === "ko" ? "ko" : "en";
const CODE = process.env.CODE === "1";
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
const result = { lang: LANG };
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project|새 프로젝트/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type(`zz-adr335-resizable-${LANG}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  result.setup = await page.evaluate(
    ({ LANG, CODE }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const g = ws.root.runtime.graph;
      const C = h.commands;
      const set = (value) => ({ kind: "set", value });
      ws.execute(C.setSiteSettings({ patch: { lang: LANG } }));
      const body = g.getEntry(ws.session.getSnapshot().pageId).children[0];
      const insert = (id, type, props = {}) =>
        ws.execute(
          C.insertNodes({
            parent: { kind: "node", id: body },
            entries: [
              {
                kind: "node",
                id,
                definitionId: h.palette.catalogPaletteDefinitionId(
                  g.library,
                  type,
                ),
                children: [],
                props: Object.fromEntries(
                  Object.entries(props).map(([k, v]) => [k, set(v)]),
                ),
                visual: {},
                sizing: {},
                descendantOverrides: [],
              },
            ],
            rootIds: [id],
            newId: ws.newId,
          }),
        );
      insert("project:node:adr335-before", "Button", { label: "Before" });
      insert("project:node:adr335-split-a", "ResizablePanelGroup");
      insert("project:node:adr335-split-b", "ResizablePanelGroup", {
        orientation: "vertical",
        handleVariant: "pill",
      });
      insert("project:node:adr335-after", "Button", { label: "After" });
      const owned = (entry) => [
        ...entry.children,
        ...entry.descendantOverrides.flatMap((o) =>
          o.kind === "fillSlot" ? o.childIds : [],
        ),
      ];
      const panels = (id) =>
        owned(g.getEntry(id)).filter(
          (child) =>
            g.getEntry(child)?.definitionId ===
              "lib:definition:type-ResizablePanel" ||
            /resizablepanel"?$/i.test(g.getEntry(child)?.definitionId ?? ""),
        );
      const a = owned(g.getEntry("project:node:adr335-split-a")).map((id) => [
        id,
        g.getEntry(id)?.definitionId,
      ]);
      const first = panels("project:node:adr335-split-a")[0];
      if (first)
        ws.execute(
          C.setFields({
            targets: [{ kind: "node", id: first }],
            props: { collapsible: set(true), collapsedSize: set("10%") },
          }),
        );
      // (CODE=1: every Design-panel prop written — the Code view's output for them.)
      if (CODE) {
        const second = panels("project:node:adr335-split-a")[1];
        const handle = owned(g.getEntry("project:node:adr335-split-a")).find(
          (id) =>
            g.getEntry(id)?.definitionId ===
            "lib:definition:type-ResizableHandle",
        );
        ws.execute(
          C.setFields({
            targets: [{ kind: "node", id: "project:node:adr335-split-a" }],
            props: { rememberSizes: set(true), isDisabled: set(true) },
          }),
        );
        ws.execute(
          C.setFields({
            targets: [{ kind: "node", id: first }],
            props: {
              isCollapsed: set(true),
              isDisabled: set(true),
              defaultSize: set(40),
              minSize: set("20%"),
              maxSize: set("300px"),
              defaultCollapsed: set(true),
            },
          }),
        );
        ws.execute(
          C.setFields({
            targets: [{ kind: "node", id: handle }],
            props: {
              isDisabled: set(true),
              "aria-label": set("Split"),
              withHandle: set(true),
              variant: set("pill"),
            },
          }),
        );
        void second;
      }
      // (Both Groups a fixed height so the vertical one has room.)
      for (const id of [
        "project:node:adr335-split-a",
        "project:node:adr335-split-b",
      ])
        ws.execute(
          C.setFields({
            targets: [{ kind: "node", id }],
            sizing: { height: set(200) },
          }),
        );
      return { a, first, contract: g.library.contractVersion };
    },
    { LANG, CODE },
  );
  result.code = await page.evaluate(async (REPO) => {
    const { generateCodeView } = await import(
      `/@fs${REPO}/packages/shared/src/codeView/generate.ts`
    );
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const code = generateCodeView({
      reader: ws.runtime.graph,
      pageId: ws.session.getSnapshot().pageId,
      collections: [],
    }).code;
    return {
      imports: code
        .split("\n")
        .filter((line) => /Resizable/.test(line) && /^import/.test(line)),
      jsx: code.slice(
        code.indexOf("<ResizablePanelGroup"),
        code.lastIndexOf("</ResizablePanelGroup>") + 22,
      ),
    };
  }, REPO);
  await page.waitForTimeout(1200);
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
  const A =
    '[data-catalog-id*="adr335-split-a"].react-aria-ResizablePanelGroup';
  const B =
    '[data-catalog-id*="adr335-split-b"].react-aria-ResizablePanelGroup';
  await pub.waitForSelector(`${A} [role="separator"]`, { timeout: 60000 });
  await pub.waitForTimeout(800);
  const sep = (G) => `${G} > [role="separator"]`;
  const read = (G) =>
    pub.evaluate(
      ({ G }) => {
        const s = document.querySelector(`${G} > [role="separator"]`);
        const panels = [
          ...document.querySelectorAll(`${G} > .react-aria-ResizablePanel`),
        ];
        return `now ${s?.getAttribute("aria-valuenow")} [${s?.getAttribute("aria-valuemin")}–${s?.getAttribute("aria-valuemax")}] grow ${panels.map((p) => Math.round(Number(p.style.flexGrow))).join("/")}${panels[0]?.hasAttribute("data-collapsed") ? " collapsed" : ""}${document.activeElement === s ? " [focus" + (s.hasAttribute("data-focus-visible") ? " fv]" : "]") : ""}`;
      },
      { G },
    );
  result.tree = {
    a: await pub.locator(A).ariaSnapshot(),
    b: await pub.locator(B).ariaSnapshot(),
  };
  result.start = { a: await read(A), b: await read(B) };
  await pub.locator('[data-catalog-id*="adr335-before"]').first().focus();
  const steps = [
    ["Tab", A],
    ["ArrowRight", A],
    ["ArrowRight", A],
    ["ArrowLeft", A],
    ["ArrowDown", A],
    ["Home", A],
    ["End", A],
    ["Home", A],
    ["Enter", A],
    ["Enter", A],
    ["Tab", B],
    ["ArrowDown", B],
    ["ArrowUp", B],
    ["ArrowRight", B],
  ];
  result.keys = [];
  for (const [key, G] of steps) {
    await pub.keyboard.press(key);
    await pub.waitForTimeout(200);
    result.keys.push(`${key} → ${await read(G)}`);
  }
  // (Pointer: a drag from A's line, released over the second Panel; the cursor held meanwhile.)
  const box = await pub.locator(sep(A)).boundingBox();
  await pub.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  result.grabCursor = await pub.evaluate(
    (S) => getComputedStyle(document.querySelector(S), "::after").cursor,
    sep(A),
  );
  await pub.mouse.down();
  await pub.mouse.move(box.x + 60, box.y + box.height / 2, { steps: 6 });
  await pub.mouse.move(box.x + 120, box.y + box.height / 2, { steps: 6 });
  result.drag = {
    during: await read(A),
    cursorOverPanel: await pub.evaluate((S) => {
      const p = document.querySelectorAll(
        `${S} > .react-aria-ResizablePanel`,
      )[1];
      return p && getComputedStyle(p).cursor;
    }, A),
    pressed: await pub.evaluate(
      (S) => document.querySelector(S)?.hasAttribute("data-pressed"),
      sep(A),
    ),
  };
  await pub.mouse.up();
  await pub.waitForTimeout(300);
  result.drag.after = await read(A);
  result.drag.cursorAfter = await pub.evaluate(
    (S) =>
      getComputedStyle(
        document.querySelectorAll(`${S} > .react-aria-ResizablePanel`)[1],
      ).cursor,
    A,
  );
  const box2 = await pub.locator(sep(A)).boundingBox();
  await pub.mouse.dblclick(box2.x + box2.width / 2, box2.y + box2.height / 2);
  await pub.waitForTimeout(300);
  result.doubleClick = await read(A);
  await pub.screenshot({
    path: `${process.env.SHOT ?? "/tmp"}/adr335-resizable-${LANG}.png`,
    clip: { x: 0, y: 0, width: 900, height: 560 },
  });
  await pub.emulateMedia({ forcedColors: "active" });
  await pub.waitForTimeout(300);
  result.forcedColors = await pub.evaluate(
    ({ A, B }) =>
      [A, B].map((G) => {
        const s = document.querySelector(`${G} > [role="separator"]`);
        const c = getComputedStyle(s);
        const pill = getComputedStyle(s, "::before");
        return `line ${c.backgroundColor} · pill ${pill.content !== "none" ? pill.backgroundColor : "-"}`;
      }),
    { A, B },
  );
  await pub.screenshot({
    path: `${process.env.SHOT ?? "/tmp"}/adr335-resizable-forced-${LANG}.png`,
    clip: { x: 0, y: 0, width: 900, height: 560 },
  });
  await pub.emulateMedia({ forcedColors: "none" });
} catch (error) {
  result.failure = String(error?.stack ?? error);
} finally {
  result.errors = errors;
  console.log(JSON.stringify(result, null, 1));
  await browser.close();
}
