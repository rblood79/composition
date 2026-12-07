#!/usr/bin/env node
// ADR-335 Phase 1 — StepList live (headed Chrome, real Builder + Preview window).
//
// A new project (dev handle `__COMPOSITION_CATALOG__`): a Button 「Before」, a palette StepList (current
// step 2, step 1 completed), a vertical one with free navigation, a Stepper (its list on free
// navigation) and a Button 「After」. In the Preview window:
//   1. the accessibility tree (group · list · link, the state words)
//   2. keys (D1 exception): Tab from 「Before」 lands on list A's current step; the axis arrows · Home ·
//      End move focus only (the current step stays); Tab leaves the list in one stop; Shift+Tab back
//      lands on the current step again; the vertical list moves with ↑ ↓
//   3. Enter on step 1 makes it current; a Stepper's panel follows its list; a pointer press keeps
//      focus where it pressed
//   4. forced colors: the visuals · lines are drawn in system colors, the states told apart
//   5. the Code view's imports and tags
//
//   BUILDER_URL=http://localhost:5173 [LANG=ko] [SHOT=dir] node apps/builder/scripts/adr335-steplist-live.mjs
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
  await page.keyboard.type(`zz-adr335-steplist-${LANG}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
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
    insert("project:node:adr335-steps-a", "StepList");
    insert("project:node:adr335-steps-b", "StepList", {
      orientation: "vertical",
      allowsFreeNavigation: true,
    });
    insert("project:node:adr335-stepper", "Stepper");
    // (The Stepper's own list: free navigation, so a press reaches its second panel.)
    const owned = (entry) => [
      ...entry.children,
      ...entry.descendantOverrides.flatMap((o) =>
        o.kind === "fillSlot" ? o.childIds : [],
      ),
    ];
    const find = (id) => {
      const entry = g.getEntry(id);
      if (!entry) return undefined;
      if (entry.definitionId === "lib:definition:type-StepList") return id;
      for (const child of owned(entry)) {
        const found = find(child);
        if (found) return found;
      }
      return undefined;
    };
    const inner = find("project:node:adr335-stepper");
    ws.execute(
      C.setFields({
        targets: [{ kind: "node", id: inner }],
        props: { allowsFreeNavigation: set(true) },
      }),
    );
    insert("project:node:adr335-after", "Button", { label: "After" });
    return { body, inner, contract: g.library.contractVersion };
  }, LANG);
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
        .filter((line) => /Step/.test(line) && /^import/.test(line)),
      tags: [
        ...new Set(code.match(/<(Stepper|StepList|Step|StepPanel)\b[^>]*>/g)),
      ],
      full: code,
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
  const A = '[data-catalog-id*="adr335-steps-a"].react-aria-StepList';
  const B = '[data-catalog-id*="adr335-steps-b"].react-aria-StepList';
  const S = '[data-catalog-id*="adr335-stepper"].react-aria-Stepper';
  await pub.waitForSelector(`${A} .step-link`, { timeout: 60000 });
  await pub.waitForTimeout(800);
  const where = () =>
    pub.evaluate(() => {
      const el = document.activeElement;
      const list = el?.closest(".react-aria-StepList");
      const id = list?.getAttribute("data-catalog-id") ?? "";
      return `${id.match(/adr335-(steps-a|steps-b|stepper)/)?.[1] ?? el?.textContent?.trim().slice(0, 12) ?? "-"}:${el?.textContent?.replace(/\s+/g, " ").trim().slice(0, 24)}${el?.getAttribute("data-focus-visible") ? " [fv]" : ""}`;
    });
  const current = (sel) =>
    pub.evaluate(
      (sel) =>
        document
          .querySelector(`${sel} [aria-current="step"]`)
          ?.textContent?.replace(/\s+/g, " ")
          .trim(),
      sel,
    );
  result.tree = {
    a: await pub.locator(A).ariaSnapshot(),
    b: await pub.locator(B).ariaSnapshot(),
  };
  // (Keyboard: from the Before button, Tab into list A — lands on its current step.)
  await pub.locator('[data-catalog-id*="adr335-before"]').first().focus();
  const keys = [
    "Tab",
    "ArrowLeft",
    "ArrowRight",
    "ArrowRight",
    "End",
    "Home",
    "ArrowDown",
    "Tab",
    "ArrowDown",
    "ArrowDown",
    "ArrowUp",
    "Shift+Tab",
    "Shift+Tab",
    "Tab",
  ];
  result.keys = [];
  for (const key of keys) {
    await pub.keyboard.press(key);
    await pub.waitForTimeout(200);
    result.keys.push(
      `${key} → ${await where()} (A current ${await current(A)})`,
    );
  }
  // (Enter presses: list A — focus step 1 (completed), Enter → it is the current step.)
  await pub.keyboard.press("ArrowLeft");
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(400);
  result.enterOnStep1 = { focus: await where(), aCurrent: await current(A) };
  // (Stepper: its panel follows its list.)
  const panel = () =>
    pub.evaluate(
      (S) =>
        [...document.querySelectorAll(`${S} .react-aria-StepPanel`)]
          .map((p) => p.textContent?.trim())
          .join(" | "),
      S,
    );
  result.stepper = { start: await panel() };
  await pub.locator(`${S} .step-link`).nth(1).click();
  await pub.waitForTimeout(400);
  result.stepper.afterPressStep2 = await panel();
  result.stepper.current = await current(`${S} .react-aria-StepList`);
  // (Pointer press keeps where it pressed — no redirect.)
  await pub.locator(`${B} .step-link`).nth(2).click();
  await pub.waitForTimeout(300);
  result.pointerPressB3 = { focus: await where(), bCurrent: await current(B) };
  // (Forced colors — are the visuals · lines still drawn, the states told apart?)
  await pub.emulateMedia({ forcedColors: "active" });
  await pub.waitForTimeout(300);
  result.forcedColors = await pub.evaluate((A) => {
    const steps = [...document.querySelectorAll(`${A} li`)];
    return steps.map((li) => {
      const visual = li.querySelector(".step-visual");
      const track = li.querySelector(".step-track");
      const v = visual && getComputedStyle(visual);
      const t = track && getComputedStyle(track);
      return {
        state: li.getAttribute("data-step-state"),
        visual:
          v &&
          `${v.backgroundColor} | ${v.borderTopWidth} ${v.borderTopStyle} ${v.borderTopColor} | ${v.color}`,
        track: t && t.backgroundColor,
      };
    });
  }, A);
  await pub.screenshot({
    path: `${process.env.SHOT ?? "/tmp"}/adr335-steplist-forced-${LANG}.png`,
    clip: { x: 0, y: 0, width: 700, height: 420 },
  });
  await pub.emulateMedia({ forcedColors: "none" });
  await pub.screenshot({
    path: `${process.env.SHOT ?? "/tmp"}/adr335-steplist-${LANG}.png`,
    clip: { x: 0, y: 0, width: 700, height: 420 },
  });
} catch (error) {
  result.failure = String(error?.stack ?? error);
} finally {
  result.errors = errors;
  console.log(JSON.stringify(result, null, 1));
  await browser.close();
}
