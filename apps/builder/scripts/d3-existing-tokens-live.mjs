// 1번 묶음 live (2026-12-05, 사용자 「1. 기존 토큰으로 바로 옮길 수 있는 것 1번 묶음 시작해」): rule 의 px 글자를
// 같은 값의 토큰 · 변수로 바꾼 뒤 (`9999px` → `var(--radius-full)`, focus ring `2px` · `±2px` →
// `--focus-ring-*`, gap · margin spacing 단 → `--spacing-*`, SideNavItem 들여쓰기 → `--indent`) Preview 의 계산
// 값이 전과 같은 px 인지 본다 — 변수 값 · 놓인 컴포넌트의 계산 style. 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-existing-tokens-live.mjs <out>
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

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
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1500)}\n`);
};
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 existing tokens");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);

async function add(label) {
  const search = page.getByLabel("Search components");
  if (!(await search.isVisible().catch(() => false)))
    await page.getByRole("button", { name: "Components", exact: true }).first().click();
  await search.fill(label);
  await page.waitForTimeout(300);
  await page.locator(".list-item", { hasText: new RegExp(`^${label}$`, "i") }).first().click();
  await page.waitForTimeout(900);
  await page.keyboard.press("Escape");
}
for (const label of ["switch", "radio group", "segmented control", "toolbar", "color swatch picker", "text field", "card view", "side nav"])
  await add(label);
await page.waitForTimeout(2500);

const read = await page.evaluate(() => {
  const doc = document.querySelector("#previewFrame").contentDocument;
  const win = doc.defaultView;
  const rootVar = (name) => win.getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
  const body = doc.body;
  const deep = (name) => {
    // (the variables are declared on the Preview root or the page — read them where the components sit)
    const el = doc.querySelector(".react-aria-Switch") ?? body;
    return win.getComputedStyle(el).getPropertyValue(name).trim();
  };
  const cs = (sel, prop) => {
    const el = doc.querySelector(sel);
    return el ? win.getComputedStyle(el)[prop] : null;
  };
  return {
    vars: {
      radiusFull: deep("--catalog-token-radius-full"),
      ringWidth: deep("--focus-ring-width"),
      ringOffset: deep("--focus-ring-offset"),
      ringInset: deep("--focus-ring-inset-offset"),
      spacing2xs: deep("--spacing-2xs"),
      spacingXs: deep("--spacing-xs"),
      spacingSm: deep("--spacing-sm"),
      spacingMd: deep("--spacing-md"),
      spacingLg: deep("--spacing-lg"),
      spacingXl: deep("--spacing-xl"),
      rootFontSize: win.getComputedStyle(doc.documentElement).fontSize,
      _root: rootVar("--spacing-xs"),
    },
    els: {
      switchTrack: cs(".react-aria-Switch .indicator", "borderTopLeftRadius"),
      radioRing: cs(".react-aria-Radio .indicator", "borderTopLeftRadius"),
      segmentedGap: cs(".react-aria-SegmentedControl", "columnGap"),
      toolbarGap: cs(".react-aria-Toolbar", "columnGap"),
      swatchGap: cs(".react-aria-ColorSwatchPicker", "columnGap"),
      fieldLabelGap: cs(".react-aria-FieldLabel", "columnGap"),
    },
  };
});
const v = read.vars;
record("변수 값 = 바꾸기 전 px", v.radiusFull === "9999px" && v.ringWidth === "2px" && v.ringOffset === "2px" && v.ringInset === "-2px" && v.rootFontSize === "16px", v);
const e = read.els;
record(
  "놓인 컴포넌트의 계산 값 (Switch · Radio 9999 · SegmentedControl 4 · Toolbar 8 · ColorSwatchPicker 4 · FieldLabel 4)",
  e.switchTrack === "9999px" && e.radioRing === "9999px" && e.segmentedGap === "4px" && e.toolbarGap === "8px" && e.swatchGap === "4px" && e.fieldLabelGap === "4px",
  e,
);
await page.screenshot({ path: `${OUT}/placed.png` });
record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors, read }, null, 2));
await browser.close();
process.exitCode = results.every((r) => r.pass) ? 0 : 1;
