#!/usr/bin/env node
// ADR-335 Phase 1 — static leaf live (headed Chrome, real Builder + Preview window).
//
// A new project with the palette's Icon (star · XL), IllustratedMessage, Meter (30), ProgressBar (60)
// and a required Select (its necessity indicator is in its name). In the Preview window:
//   ① the accessibility tree: the Icon · the Illustration are out of it (decoration), the Select's
//      indicator is named 「(required)」, Meter · ProgressBar say their value
//   ② the value texts (`span.value`) · the Icon box sizes
//   ③ forced colors: the glyphs paint in the system text color
//   ④ the Code view's import lines and tags for these types
//
//   BUILDER_URL=http://localhost:5173 [LANG=ko] node apps/builder/scripts/adr335-static-leaf-live.mjs
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const LANG = process.env.LANG === "ko" ? "ko" : "en";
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
  await page.keyboard.type(`zz-adr335-static-leaf-${LANG}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    {
      timeout: 30000,
    },
  );
  await page.waitForTimeout(1500);
  result.setup = await page.evaluate((LANG) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.root.runtime.graph;
    const C = h.commands;
    const set = (value) => ({ kind: "set", value });
    ws.execute(C.setSiteSettings({ patch: { lang: LANG } }));
    const body = g.getEntry(ws.session.getSnapshot().pageId).children[0];
    const insert = (id, type, props) =>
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
    insert("project:node:leaf-icon", "Icon", { iconName: "star", size: "XL" });
    insert("project:node:leaf-message", "IllustratedMessage", {});
    insert("project:node:leaf-meter", "Meter", { label: "Storage", value: 30 });
    insert("project:node:leaf-progress", "ProgressBar", {
      label: "Loading",
      value: 60,
    });
    insert("project:node:leaf-select", "Select", {
      label: "Fruit",
      isRequired: true,
      necessityIndicator: "icon",
    });
    return { body, contract: g.library.contractVersion };
  }, LANG);
  await page.waitForTimeout(1200);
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
        .filter(
          (line) =>
            /^import/.test(line) &&
            /Icon|Illustrat|Meter|ProgressBar/.test(line),
        ),
      tags: code.match(
        /<(Icon|Illustration|MeterValue|ProgressBarValue)\b[^>]*>/g,
      ),
    };
  }, REPO);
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
  await pub.waitForSelector('[data-catalog-id*="leaf-select"]', {
    timeout: 60000,
  });
  await pub.waitForTimeout(800);
  const of = (id) =>
    pub.locator(
      `[data-catalog-id$="${id}::project:node:${id.split("/").pop()}"]`,
    );
  result.tree = {};
  for (const id of [
    "leaf-icon",
    "leaf-message",
    "leaf-meter",
    "leaf-progress",
    "leaf-select",
  ])
    result.tree[id] = await pub
      .locator(`[data-catalog-id$="::project:node:${id}"]`)
      .first()
      .ariaSnapshot();
  void of;
  const read = () =>
    pub.evaluate(() => {
      const box = (el) =>
        el &&
        `${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`;
      const icon = document.querySelector(
        '[data-catalog-id$="::project:node:leaf-icon"]',
      );
      const picture = document.querySelector(".react-aria-Illustration");
      return {
        icon: {
          class: icon?.className,
          box: box(icon),
          svg: box(icon?.querySelector("svg")),
          color: icon && getComputedStyle(icon.querySelector("svg")).stroke,
        },
        illustration: { class: picture?.className, box: box(picture) },
        values: [...document.querySelectorAll("span.value")].map(
          (v) =>
            `${v.closest("[role]")?.getAttribute("role")}:${v.textContent}`,
        ),
        indicator: (() => {
          const i = document.querySelector(
            '[data-catalog-id$="::project:node:leaf-select"] [slot="necessity-icon"]',
          );
          return (
            i && {
              role: i.getAttribute("role"),
              label: i.getAttribute("aria-label"),
              color: getComputedStyle(i.querySelector("svg")).fill,
            }
          );
        })(),
      };
    });
  result.normal = await read();
  await pub.emulateMedia({ forcedColors: "active" });
  await pub.waitForTimeout(300);
  result.forcedColors = await read();
} catch (error) {
  result.failure = String(error?.stack ?? error);
} finally {
  result.errors = errors;
  console.log(JSON.stringify(result, null, 1));
  await browser.close();
}
