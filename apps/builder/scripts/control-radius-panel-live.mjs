// control 모서리 토큰 — Styles 패널 Radius 칸 live (2026-12-05, 사용자 「NumberField 증감 버튼을 골랐을 때
// Styles 패널의 Radius 칸이 실제로 어떻게 보이는지 live 로 검증해」). NumberField 를 놓고 증감 버튼
// (template 작성값 `lib:token:radius_control-sm-m`) 을 선택해 Design › Style 탭의 Radius 칸 글자 · 풍선 ·
// 표식 · 메뉴 선택 상태를 읽고, 테마 Radius 를 lg 로 바꿔 다시 읽는다. 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/control-radius-panel-live.mjs <out>
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { railButton } from "./railButton.mjs";

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
// (The saved auth session goes only to a local dev server — never to another origin.)
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(BASE))
  throw new Error(`BUILDER_URL must be a local dev server (http://localhost:<port>), got ${BASE}`);
const state = JSON.parse(readFileSync(`${process.cwd()}/apps/builder/scripts/.auth-session.json`, "utf8"));
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({ storageState: state, viewport: { width: 1600, height: 1000 } });
const page = await context.newPage();
const errors = [];
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 2500)}\n`);
};
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("Control radius panel");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);

const search = page.getByLabel("Search components");
if (!(await search.isVisible().catch(() => false)))
  await page.getByRole("button", { name: "Components", exact: true }).first().click();
await search.fill("number field");
await page.waitForTimeout(300);
await page.locator(".list-item", { hasText: /^number field$/i }).first().click();
await page.waitForTimeout(1500);
await page.keyboard.press("Escape");

const steppers = await page.evaluate(() => {
  const root = window.__COMPOSITION_CATALOG__.workspace.root;
  const recs = [...root.canvasInputs.values()];
  const inside = (r, type) => {
    for (let p = root.canvasInputs.get(r.parentId); p; p = root.canvasInputs.get(p.parentId))
      if (root.typeOf(p) === type) return true;
    return false;
  };
  return recs
    .filter((r) => root.typeOf(r) === "Button" && inside(r, "NumberField"))
    .map((r) => ({ id: r.id, radius: r.visual?.radius ?? null, slot: r.props?.slot ?? null }));
});
record("NumberField 증감 버튼 2개 찾음", steppers.length === 2, steppers);

if (!(await railButton(page, "styles").getAttribute("aria-pressed").then((v) => v === "true").catch(() => false)))
  await railButton(page, "styles").click();
await page.waitForTimeout(600);

const readField = async () => {
  const styleTab = page.locator('.panel-tablist').getByRole("tab", { name: "Style", exact: true }).first();
  if (await styleTab.isVisible().catch(() => false)) await styleTab.click();
  await page.waitForTimeout(500);
  const tabs = await page.locator('.panel-tablist [role="tab"]').allTextContents();
  const pressed = await page.locator(".panel-toggle-rail button").evaluateAll((els) => els.map((e) => `${e.getAttribute("aria-label")}:${e.getAttribute("aria-pressed")}`));
  if (!(await page.locator(".style-border-radius").first().isVisible().catch(() => false))) {
    await page.screenshot({ path: `${OUT}/debug.png` });
    process.stdout.write(`tabs=${JSON.stringify(tabs)} rail=${JSON.stringify(pressed)}\n`);
  }
  const field = page.locator(".style-border-radius").first();
  await field.scrollIntoViewIfNeeded().catch(() => {});
  const info = await field.evaluate((el) => {
    const input = el.querySelector("input");
    const root = el.querySelector("[data-token-value]");
    return {
      inputValue: input?.value ?? null,
      title: input?.getAttribute("title") ?? null,
      ariaDescription: input?.getAttribute("aria-description") ?? null,
      tokenFlag: root ? root.getAttribute("data-token-value") : null,
      offScaleDot: !!el.querySelector(".property-unit-input__off-scale"),
      suffix: el.querySelector(".unit-suffix, [class*='suffix']")?.textContent?.trim() ?? null,
      text: el.textContent.replace(/\s+/g, " ").trim().slice(0, 120),
    };
  });
  return { field, info };
};

const shots = {};
page.on("framenavigated", (f) => { if (f === page.mainFrame()) process.stdout.write(`nav ${f.url()}\n`); });
const readOne = async (tag, id) => {
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
  await page.evaluate((rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]), id);
  await page.waitForTimeout(900);
  const { field, info } = await readField();
  // the preset menu: which step is marked selected
  await field.locator("button").first().click().catch(() => {});
  await page.waitForTimeout(400);
  const menu = await page
    .locator('[role="listbox"] [role="option"]')
    .evaluateAll((els) => els.map((e) => ({ text: e.textContent.trim(), selected: e.getAttribute("aria-selected") })));
  await page.screenshot({ path: `${OUT}/${tag}.png` });
  shots[tag] = `${OUT}/${tag}.png`;
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  const domRadius = await page.evaluate(() => {
    const doc = document.querySelector("#previewFrame")?.contentDocument;
    const el = doc?.querySelector(".react-aria-NumberField .react-aria-Button");
    return el ? doc.defaultView.getComputedStyle(el).borderTopLeftRadius : null;
  });
  return { ...info, menu, domRadius };
};

const before = await readOne("stepper-md", steppers[0].id);
const fieldOk = (r, px) =>
  r.inputValue === String(px) && !r.offScaleDot && r.menu.some((o) => o.text === `S · ${px}`);
record("Radius md: 증감 버튼 Radius 칸 = 4 · 메뉴 S·4 · 단계 밖 표식 없음", fieldOk(before, 4), before);

// theme Radius → lg
await page.keyboard.press("Alt+Digit4");
await page.waitForTimeout(1500);
await page.getByRole("button", { name: /Radius/ }).first().click();
await page.waitForTimeout(400);
await page.getByRole("option", { name: "Large", exact: true }).click();
await page.waitForTimeout(2000);
await page.keyboard.press("Escape");
if ((await railButton(page, "styles").getAttribute("aria-pressed")) !== "true") await railButton(page, "styles").click();
await page.waitForTimeout(800);
const after = await readOne("stepper-lg", steppers[0].id);
record("Radius lg: 증감 버튼 Radius 칸 = 6 · 메뉴 S·6 · 단계 밖 표식 없음", fieldOk(after, 6), after);

record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors, shots }, null, 2));
await browser.close();
process.exitCode = results.every((r) => r.pass) ? 0 : 1;
