#!/usr/bin/env node
// 색 고르는 칸 공통화 live (시안 A, 2026-12-10, headed Chrome).
//   1. Site Theme color — 투명도 · Theme 팔레트 없음, 고르면 저장
//   2. Theme — Accent · Tone 견본 칸, 사용자 Accent 피커, 토큰 재정의의 견본 (고르는 동안 피커가 열려 있다)
//   3. 컴포넌트 색 값 (ColorSwatch · ColorArea) — 견본 버튼 + 글자, 투명도 저장
//   4. Styles — 글자색은 Theme 팔레트가 있고, 그림자는 없다
//   5. Variant 격자 (Badge)
//   6. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/color-fields-live.mjs <out-dir> [dark]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/color-fields-live";
const DARK = process.argv[3] === "dark";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
let failed = 0;
const record = (id, pass, detail) => {
  if (!pass) failed++;
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)?.slice(0, 700)}\n`,
  );
};
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: loadStorageState(
    `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
    new URL(BASE).origin,
  ),
  viewport: { width: 1500, height: 1000 },
});
const page = await context.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const step = async (id, run) => {
  try {
    await run();
  } catch (error) {
    await shot(`error-${id}`);
    record(id, false, String(error).slice(0, 400));
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
  }
};
/** 전체 메뉴에만 있는 패널 (Theme · Site). */
const openFromMenu = async (label) => {
  await page.locator("header button, .header button").first().click();
  await wait(400);
  let item = page.getByRole("menuitem", { name: label }).first();
  if (!(await item.isVisible().catch(() => false)))
    item = page.getByRole("menuitemcheckbox", { name: label }).first();
  await item.click();
  await wait(1200);
};
/** 레일의 패널을 연다 (열려 있으면 그대로). */
const openPanel = async (label) => {
  const button = page
    .locator(`.panel-toggle-rail button[aria-label="${label}" i]`)
    .first();
  if ((await button.getAttribute("aria-pressed")) !== "true")
    await button.click();
  await wait(900);
};
const picker = () =>
  page.evaluate(() => {
    const el = document.querySelector(".color-picker-panel");
    return (
      el && {
        sliders: el.querySelectorAll(".react-aria-ColorSlider").length,
        theme: Boolean(el.querySelector('[data-palette="theme"]')),
        width: Math.round(el.getBoundingClientRect().width),
      }
    );
  });
const typeHex = async (hex) => {
  const input = page.locator(".color-picker-panel").getByLabel("HEX").last();
  await input.fill(hex);
  await input.press("Enter");
  await wait(700);
};
/** 견본 칸의 모양 — 모든 격자가 추천 팔레트와 같아야 한다. */
const cellShape = (selector) =>
  page.evaluate((sel) => {
    const el = [...document.querySelectorAll(sel)].find(
      (e) => e.getBoundingClientRect().width > 0 && !e.matches(":hover"),
    );
    if (!el) return null;
    const box = getComputedStyle(el);
    const fill = getComputedStyle(el.firstElementChild);
    return JSON.stringify([
      box.width,
      box.height,
      box.backgroundColor,
      box.borderRadius,
      box.boxShadow,
      fill.width,
      fill.height,
      fill.borderRadius,
      fill.boxShadow,
    ]);
  }, selector);
let reference;
let tokenBox;
let rowBox;
let readBox;
const sameShape = async (id, selector) => {
  await wait(300);
  const shape = await cellShape(selector);
  record(
    `shape ${id} — same as the suggested palettes`,
    shape !== null && shape === reference,
    {
      shape,
      reference,
    },
  );
};
const close = async () => {
  await page.keyboard.press("Escape");
  await wait(400);
};
const docSite = () =>
  page.evaluate(() =>
    JSON.stringify(
      window.__COMPOSITION_CATALOG__.workspace.document?.site ?? null,
    ),
  );
const add = async (text, name) => {
  await openPanel("Components");
  await page.getByRole("searchbox", { name: "Search components" }).fill(text);
  await wait(500);
  await page
    .locator("button.list-item")
    .filter({ hasText: new RegExp(`^${name}$`, "i") })
    .first()
    .click();
  await wait(1200);
};
const propsOf = (type) =>
  page.evaluate((t) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const r = [...ws.root.domInputs.values()].find(
      (x) => ws.root.typeOf(x) === t,
    );
    return r && { ...r.props };
  }, type);

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await wait(300);
  await page.keyboard.type("color fields live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await wait(1500);
  if (DARK)
    await page.evaluate(() =>
      document.documentElement.setAttribute("data-builder-theme", "dark"),
    );
  process.stdout.write(
    `rail: ${JSON.stringify(
      await page.evaluate(() =>
        [...document.querySelectorAll(".panel-toggle-rail button")].map((b) =>
          b.getAttribute("aria-label"),
        ),
      ),
    )}\n`,
  );

  await step("2. theme", async () => {
    await page.keyboard.press("Alt+Digit4");
    await wait(1200);
    await shot("2-theme");
    reference = await cellShape(".theme-palette-swatch");
    await sameShape("accent", ".tint-swatch:not(.tint-swatch--custom)");
    await sameShape("custom accent", ".tint-swatch--custom");
    await page.locator(".tint-swatch--custom").click();
    await wait(600);
    const custom = await picker();
    await shot("2-theme-custom");
    await typeHex("12AB3480");
    await close();
    const cell = await page.locator(".tint-swatch--custom").evaluate((el) => ({
      selected: el.hasAttribute("data-selected"),
      label: el.getAttribute("aria-label"),
      w: el.getBoundingClientRect().width,
    }));
    record(
      "2. custom accent — opaque picker without Theme, saved",
      custom?.sliders === 1 &&
        !custom.theme &&
        cell.selected &&
        /#12AB34$/i.test(cell.label) &&
        cell.w === 28,
      { custom, cell },
    );
    const token = page.locator(".theme-token-add .color-value-trigger");
    await token.scrollIntoViewIfNeeded();
    await wait(400);
    await shot("2-theme-token-add");
    const box = (selector) =>
      page.evaluate((sel) => {
        const el = document.querySelector(sel);
        const style = getComputedStyle(el);
        const swatch = el
          .querySelector(".react-aria-ColorSwatch")
          .getBoundingClientRect();
        return JSON.stringify([
          Math.round(el.getBoundingClientRect().width),
          style.height,
          style.padding,
          style.backgroundColor,
          style.borderRadius,
          swatch.width,
          swatch.height,
        ]);
      }, selector);
    tokenBox = await box(
      ".theme-token-add .react-aria-Group:has(.color-value-trigger)",
    );
    readBox = box;
    await token.click();
    await wait(500);
    const tokenPicker = await picker();
    await typeHex("AA3300");
    await close();
    await page.locator(".theme-token-add-button").click();
    await wait(700);
    const row = page.locator(".theme-token-row .color-value-trigger").first();
    await row.click();
    await wait(500);
    await typeHex("0055CC");
    const stillOpen = Boolean(await picker());
    await shot("2-theme-token");
    await close();
    await page.mouse.move(900, 900);
    await shot("2-theme-token-row");
    const actions = await page.evaluate(() =>
      [".theme-token-add-button", ".theme-token-reset"].map((sel) => {
        const el = document.querySelector(sel);
        return [el, el.firstElementChild]
          .map((node) => {
            const style = getComputedStyle(node);
            return [
              style.width,
              style.height,
              style.padding,
              style.backgroundColor,
              style.borderRadius,
              style.boxShadow,
            ].join(" ");
          })
          .join(" | ");
      }),
    );
    record(
      "2. the add and reset buttons are the same button",
      actions[0] === actions[1],
      actions,
    );
    await page.evaluate(() => document.activeElement?.blur());
    await wait(200);
    rowBox = await readBox(
      ".theme-token-row .react-aria-Group:has(.color-value-trigger)",
    );
    const value = await page
      .locator(".theme-token-row input")
      .first()
      .inputValue();
    record(
      "2. token override — swatch in the add row and the saved row; picker stays open",
      tokenPicker?.sliders === 1 && stillOpen && value === "0055CC",
      { tokenPicker, stillOpen, value },
    );
  });

  await step("2. number token", async () => {
    const add = page.locator(".theme-token-add");
    await add.getByRole("button").first().click();
    await page.getByRole("option", { name: "Radius" }).click();
    await wait(400);
    await add.locator("input[type=text]").last().fill("13");
    await page.locator(".theme-token-add-button").click();
    await wait(700);
    const input = page.locator('[data-token-key^="radius."] input').first();
    await input.fill("15");
    await input.press("Enter");
    await wait(600);
    await input.scrollIntoViewIfNeeded();
    await shot("2-theme-number-row");
    const value = await input.inputValue();
    const tokens = () => page.locator(".theme-token-row").count();
    const before = await tokens();
    await page
      .locator('[data-token-key^="radius."] .theme-token-reset')
      .click();
    await wait(600);
    record(
      "2. number override — edited in its row, − removes the row",
      value === "15" && (await tokens()) === before - 1,
      { value, before },
    );
  });

  await step("1. site", async () => {
    await openFromMenu(/^Site/);
    const trigger = page.locator(".site-theme-color .color-value-trigger");
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    await wait(600);
    const state = await picker();
    await shot("1-site");
    const siteBox = await readBox(
      ".site-theme-color .react-aria-Group:has(.color-value-trigger)",
    );
    record(
      "1. Site theme color and the token override value are the same field",
      [tokenBox, rowBox].every(
        (box) =>
          box.slice(box.indexOf(",")) === siteBox.slice(siteBox.indexOf(",")),
      ),
      { siteBox, tokenBox, rowBox },
    );
    await typeHex("3366FF40");
    await close();
    const input = page.locator(".site-theme-color input");
    const text = await input.inputValue();
    record(
      "1. Site theme color — no alpha, no Theme palette, saved",
      state?.sliders === 1 && !state.theme && text === "3366FF",
      { state, text, site: await docSite() },
    );
    const type = async (value) => {
      await input.fill(value);
      await input.press("Enter");
      await wait(600);
      return input.inputValue();
    };
    const typed = await type("22aa44ff");
    const refused = await type("nope");
    record(
      "1. Site theme color — a typed code is saved, a non color is refused",
      typed === "22AA44" && refused === "22AA44",
      { typed, refused },
    );
  });

  await step("3. ColorSwatch", async () => {
    await add("color swatch", "Color ?Swatch");
    await openPanel("Design");
    await shot("3-swatch");
    const trigger = page
      .locator('[data-panel="properties"] .color-value-trigger')
      .first();
    await trigger.click();
    await wait(600);
    const state = await picker();
    await shot("3-swatch-open");
    await typeHex("22CC8880");
    await close();
    const color = (await propsOf("ColorSwatch"))?.color;
    record(
      "3. ColorSwatch color — alpha, no Theme palette, saved",
      state?.sliders === 2 && !state.theme && /^#22CC8880$/i.test(color),
      { state, color },
    );
  });

  await step("3. ColorArea", async () => {
    await add("color area", "Color ?Area");
    await wait(600);
    await page
      .locator('[data-panel="properties"] .color-value-trigger')
      .first()
      .click();
    await wait(500);
    await typeHex("CC2244");
    await close();
    const props = await propsOf("ColorArea");
    record(
      "3. ColorArea default value — saved",
      /^#CC2244$/i.test(props?.defaultValue),
      { defaultValue: props?.defaultValue, colorSpace: props?.colorSpace },
    );
  });

  await step("5. badge", async () => {
    await add("badge", "Badge");
    await wait(600);
    const trigger = page
      .locator("fieldset")
      .filter({ has: page.locator("legend", { hasText: /^Variant$/ }) })
      .getByRole("button")
      .first();
    await trigger.click();
    await wait(500);
    const cells = await page.evaluate(() =>
      [...document.querySelectorAll("[role=option].color-cell")].map((el) => {
        const r = el.getBoundingClientRect();
        return {
          name: el.getAttribute("aria-label"),
          w: r.width,
          h: r.height,
          selected: el.hasAttribute("data-selected"),
        };
      }),
    );
    await shot("5-badge");
    await sameShape("badge", ".property-select-grid__item");
    await close();
    record(
      "5. Badge variant — 28 cells, one selected",
      cells.length > 15 &&
        cells.every((c) => c.w === 28 && c.h === 28) &&
        cells.filter((c) => c.selected).length === 1,
      { count: cells.length, first: cells[0] },
    );
  });

  await step("4. styles", async () => {
    const tab = (name) =>
      page
        .getByRole("tab", { name })
        .first()
        .click()
        .then(() => wait(700));
    await tab(/typography|text/i);
    const text = page.locator(".color .color-swatch-button").first();
    if (!(await text.isVisible().catch(() => false))) await shot("4-nav");
    await text.click();
    await wait(600);
    const state = await picker();
    await shot("4-text-color");
    await sameShape("picker theme", '[data-palette="theme"] .color-cell');
    await page
      .locator('.color-picker-palette__swatch[data-token="accent"]')
      .click();
    await wait(500);
    const selected = await page
      .locator('.color-picker-palette__swatch[data-token="accent"]')
      .getAttribute("data-selected");
    await close();
    record(
      "4. text color — alpha and the Theme palette, the token is selected",
      state?.sliders === 2 && state.theme && selected === "true",
      { state, selected },
    );
  });
  await step("4. shadow", async () => {
    // 그림자를 명령으로 넣고 (추가 메뉴는 이 확인의 대상이 아니다) 레이어의 색 칸을 연다
    await page.evaluate(() => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const r = [...ws.root.domInputs.values()].find(
        (x) => ws.root.typeOf(x) === "Badge",
      );
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: r.sourceId }],
          visual: {
            boxShadow: {
              kind: "set",
              value: "0px 2px 4px 0px rgba(0,0,0,0.25)",
            },
          },
        }),
      );
      ws.selectRecords([r.id]);
    });
    await wait(700);
    await page
      .getByRole("tab", { name: /appearance|style/i })
      .first()
      .click();
    await wait(700);
    await shot("4-shadow-tab");
    await page.locator(".effect-layer-row__trigger").last().click();
    await wait(500);
    await page.locator(".box-shadow-editor .color-value-trigger").click();
    await wait(600);
    const state = await picker();
    await shot("4-shadow");
    await close();
    await close();
    record(
      "4. shadow color — alpha, no Theme palette",
      state?.sliders === 2 && !state.theme,
      state,
    );
  });

  await step("3. event color", async () => {
    await add("event calendar", "Event ?Calendar");
    await wait(1500);
    const found = await page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const all = [...ws.root.domInputs.values()];
      const event = all.find((r) => ws.root.typeOf(r) === "EventCalendarEvent");
      if (event) ws.selectRecords([event.id]);
      return event
        ? event.props
        : [...new Set(all.map((r) => ws.root.typeOf(r)))];
    });
    await wait(900);
    await page
      .getByRole("tab", { name: /propert/i })
      .first()
      .click();
    await wait(600);
    await page
      .locator('[data-panel="properties"] .color-value-trigger')
      .first()
      .click();
    await wait(500);
    const names = await page.locator(".named-color-picker .color-cell").count();
    const segment = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".named-color-picker .react-aria-ToggleButton",
        ),
      ].map((b) => Math.round(b.getBoundingClientRect().width)),
    );
    await shot("3-event-names");
    await sameShape("event names", ".named-color-picker .color-cell");
    await page
      .locator('.named-color-picker .color-cell[aria-label="Purple"]')
      .click();
    await wait(700);
    await close();
    const colors = await page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()]
        .filter((r) => ws.root.typeOf(r) === "EventCalendarEvent")
        .map((r) => r.props.color);
    });
    record(
      "3. event color — Badge names, the name is saved",
      names >= 20 &&
        colors.includes("purple") &&
        segment.length === 2 &&
        segment.every((w) => w > 80),
      { names, colors, segment, found },
    );
  });
  record("6. page errors", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
