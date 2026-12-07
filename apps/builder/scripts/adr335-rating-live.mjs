#!/usr/bin/env node
// ADR-335 Phase 1 — Rating live (headed Chrome, real Builder + Preview window).
//
// A new project (dev handle `__COMPOSITION_CATALOG__`) with two Ratings placed from the palette: an
// input (start 2) and a display-only one (3.5). In the Preview window:
//   ① the accessibility tree: the input is a slider named 「Rating」 (ko 「별점」), the display one a
//      meter 「3.5 of 5 stars」, and no star (img) of either is in the tree
//   ② press the 4th star → value 4 (stars filled 4); ArrowLeft → 3; Home → 0; End → 5
//   ③ Tab reaches the input's thumb (`data-focus-visible`)
//
//   BUILDER_URL=http://localhost:5173 [LANG=ko] node apps/builder/scripts/adr335-rating-live.mjs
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
  await page.keyboard.type(`zz-adr335-rating-${LANG}`);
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
    const insert = (id, props) =>
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id,
              definitionId: h.palette.catalogPaletteDefinitionId(
                g.library,
                "Rating",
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
    insert("project:node:adr335-rating-in", { defaultValue: 2 });
    insert("project:node:adr335-rating-ro", {
      defaultValue: 3.5,
      isReadOnly: true,
    });
    insert("project:node:adr335-rating-all", {
      label: "Quality",
      name: "quality",
      size: "S",
      isEmphasized: true,
      isDisabled: true,
      isReadOnly: true,
      defaultValue: 2.5,
    });
    return { body, contract: g.library.contractVersion };
  }, LANG);
  // (The Code view's page code — the generator the panel runs, through the dev server.)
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
        .filter((line) => /Rating/.test(line) && /^import/.test(line)),
      tags: code.match(/<Rating[^>]*\/?>/g),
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
  const IN = '[data-catalog-id*="adr335-rating-in"]';
  const RO = '[data-catalog-id*="adr335-rating-ro"]';
  await pub.waitForSelector(`${IN} input[type=range]`, {
    state: "attached",
    timeout: 60000,
  });
  await pub.waitForSelector(`${RO}[role=meter]`, { timeout: 60000 });
  await pub.waitForTimeout(600);
  const read = () =>
    pub.evaluate(
      ([IN, RO]) => {
        const fills = (sel) =>
          [...document.querySelectorAll(`${sel} .rating-star`)]
            .map((s) => s.getAttribute("data-fill")[0])
            .join("");
        return {
          value: document.querySelector(`${IN} input[type=range]`)?.value,
          inFills: fills(IN),
          roFills: fills(RO),
        };
      },
      [IN, RO],
    );
  result.tree = {
    input: await pub.locator(IN).ariaSnapshot(),
    readOnly: await pub.locator(RO).ariaSnapshot(),
    readOnlyValueText: await pub.locator(RO).getAttribute("aria-valuetext"),
  };
  result.start = await read();
  await pub.locator(`${IN} .rating-star`).nth(3).click();
  await pub.waitForTimeout(400);
  result.pressStar4 = await read();
  for (const key of ["ArrowLeft", "Home", "End"]) {
    await pub.keyboard.press(key);
    await pub.waitForTimeout(300);
    result[key] = await read();
  }
  // (Keyboard focus: Tab from the page start to the thumb.)
  await pub.locator("body").click({ position: { x: 1, y: 1 } });
  await pub.keyboard.press("Tab");
  await pub.waitForTimeout(300);
  result.tabFocus = await pub.evaluate(() => ({
    tag: document.activeElement?.tagName,
    type: document.activeElement?.getAttribute("type"),
    focusVisible: document.activeElement
      ?.closest(".rating-thumb")
      ?.getAttribute("data-focus-visible"),
  }));
  // (Forced colors — Windows High Contrast: are full · half · empty · disabled told apart?)
  await pub.emulateMedia({ forcedColors: "active" });
  await pub.keyboard.press("Home");
  await pub.keyboard.press("ArrowRight");
  await pub.keyboard.press("ArrowRight");
  await pub.waitForTimeout(400);
  result.forcedColors = await pub.evaluate(() => {
    const paint = (star) => {
      const shown = [...star.querySelectorAll("svg")].find(
        (svg) => getComputedStyle(svg).display !== "none",
      );
      return `${star.getAttribute("data-fill")[0]}:${shown?.getAttribute("class")?.replace("rating-star-", "")}:${getComputedStyle(star).color}`;
    };
    const of = (id) =>
      [
        ...document.querySelectorAll(`[data-catalog-id*="${id}"] .rating-star`),
      ].map(paint);
    const thumb = document.querySelector(
      '[data-catalog-id*="adr335-rating-in"] .rating-thumb',
    );
    return {
      input: of("adr335-rating-in"),
      readOnly: of("adr335-rating-ro"),
      disabled: of("adr335-rating-all"),
      thumbFocusVisible: thumb?.getAttribute("data-focus-visible"),
      thumbOutline:
        thumb &&
        `${getComputedStyle(thumb).outlineStyle} ${getComputedStyle(thumb).outlineWidth} ${getComputedStyle(thumb).outlineColor}`,
      thumbBox:
        thumb &&
        `${getComputedStyle(thumb).width}x${getComputedStyle(thumb).height}`,
    };
  });
  await pub.screenshot({
    path: `${process.env.SHOT ?? "/tmp"}/adr335-rating-forced-${LANG}.png`,
    clip: { x: 0, y: 0, width: 400, height: 220 },
  });
} catch (error) {
  result.failure = String(error?.stack ?? error);
} finally {
  result.errors = errors;
  console.log(JSON.stringify(result, null, 1));
  await browser.close();
}
