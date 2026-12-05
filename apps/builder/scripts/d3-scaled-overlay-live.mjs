// D3 3단계 live — Modal · Sheet 폭 · Menu 팝오버 · ActionBar 최대 폭 (2026-12-06): real Builder (headed Chrome).
// S2 `Modal.tsx` `width` S 400 · M 480 · L 640 · XL 960 (Sheet = M), `menu` `maxWidth: { isPopover: 320 }`,
// `actionBarStyles` `maxWidth: 960` — sizing numbers (the menu popover also within S2 Popover `calc(100vw - 24px)`). 데스크톱 = 종전 px, 터치 (Preview 뿌리 `data-catalog-touch`)
// = × 1.25 (생성 시트 값 — probe, 화면 폭 제한 없이). 실제 요소는 inline px 이 시트 식을 덮지 않는지, Canvas 는
// 데스크톱 숫자를 읽는지. 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-scaled-overlay-live.mjs <out>
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
// (The saved auth session goes only to a local dev server — never to another origin.)
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(BASE))
  throw new Error(`BUILDER_URL must be a local dev server (http://localhost:<port>), got ${BASE}`);
const state = JSON.parse(readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"));
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({ storageState: state, viewport: { width: 1600, height: 1000 } });
const page = await context.newPage();
const errors = [];
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1800)}\n`);
};
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });

async function add(label) {
  const search = page.getByLabel("Search components");
  if (!(await search.isVisible().catch(() => false)))
    await page.getByRole("button", { name: "Components", exact: true }).first().click();
  await search.waitFor({ state: "visible", timeout: 15000 });
  await search.fill(label);
  await page.waitForTimeout(300);
  await page.locator(".list-item", { hasText: new RegExp(`^${label}$`, "i") }).first().click();
  await page.waitForTimeout(900);
  await page.keyboard.press("Escape");
}

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 scaled overlays");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);
/** The Preview root's touch set on / off. */
const touch = async (on) => {
  // (The Preview frame can be swapped out after a structural edit — wait for it.)
  if (!(await page.locator("#previewFrame").count())) {
    await page.screenshot({ path: `${OUT}/no-preview.png` });
    await page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first().click();
  }
  await page.waitForFunction(() => document.querySelector("#previewFrame")?.contentDocument?.body, null, { timeout: 15000 });
  return page.evaluate((on) => {
    const doc = document.querySelector("#previewFrame").contentDocument;
    doc.documentElement.toggleAttribute("data-catalog-touch", on);
  }, on);
};



// The overlays by the palette's own insert plans (Dialog · Sheet · Menu · ActionBar).
const inserted = await page.evaluate(() => {
  const h = window.__COMPOSITION_CATALOG__;
  const ws = h.workspace;
  const ctx = () => ({
    graph: ws.runtime.graph,
    records: ws.root.domInputs,
    selection: () => ws.session.getSnapshot().selection,
    itemOfRecord: (i) => ws.itemOfRecord(i),
    pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
    newId: ws.newId,
  });
  const out = [];
  for (const type of ["Dialog", "Sheet", "Menu", "ActionBar"]) {
    try {
      ws.selectRecords([]);
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx(), type).command);
      out.push(type);
    } catch (e) {
      out.push(`${type}: ${String(e).slice(0, 120)}`);
    }
  }
  return out;
});
record("palette insert Dialog · Sheet · Menu · ActionBar", inserted.every((x) => !x.includes(":")), inserted);
await page.waitForTimeout(2000);

/** The generated sheet's value for a probe of the selector (no viewport clamp), in the Preview frame. */
const probe = () =>
  page.evaluate(() => {
    const doc = document.querySelector("#previewFrame").contentDocument;
    const cs = (html, pick) => {
      const host = doc.createElement("div");
      host.style.cssText = "position:absolute;left:-99999px;top:0;width:4000px";
      host.innerHTML = html;
      doc.body.appendChild(host);
      const el = host.firstElementChild;
      el.style.maxWidth = el.style.maxWidth || "";
      const value = pick(doc.defaultView.getComputedStyle(el), el);
      host.remove();
      return value;
    };
    const width = (cls, size) =>
      cs(`<div class="${cls}" ${size ? `data-size="${size}"` : ""} style="max-width:none;position:static"></div>`, (s, el) => el.getBoundingClientRect().width);
    return {
      modal: Object.fromEntries(["S", "M", "L", "XL"].map((size) => [size, width("react-aria-Modal", size)])),
      sheet: width("react-aria-Sheet"),
      menuMax: cs('<div class="react-aria-Popover" data-trigger="MenuTrigger" data-size="M"></div>', (s) => s.maxWidth),
      submenuMax: cs('<div class="react-aria-Popover" data-trigger="SubmenuTrigger" data-size="M"></div>', (s) => s.maxWidth),
      actionBarMax: cs('<div class="react-aria-ActionBar"></div>', (s) => s.maxWidth),
      viewport: doc.defaultView.innerWidth,
    };
  });

await touch(false);
await page.waitForTimeout(300);
const desktop = await probe();
await touch(true);
await page.waitForTimeout(300);
const touched = await probe();
await touch(false);
const MODAL = { S: 400, M: 480, L: 640, XL: 960 };
const near = (a, b) => Math.abs(a - b) < 0.6;
record(
  "Modal 크기별 폭 400 · 480 · 640 · 960 · 터치 × 1.25",
  Object.entries(MODAL).every(([size, w]) => near(desktop.modal[size], w) && near(touched.modal[size], w * 1.25)),
  { desktop: desktop.modal, touched: touched.modal },
);
record("Sheet 폭 480 · 터치 600", near(desktop.sheet, 480) && near(touched.sheet, 600), { desktop: desktop.sheet, touched: touched.sheet });
// (S2 Popover's `maxWidth: calc(100vw - 24px)` bounds it too — the Preview frame's viewport.)
const menuMax = (scale, viewport) => `${Math.min(320 * scale, viewport - 24)}px`;
record(
  "Menu · 하위 메뉴 팝오버 최대 폭 min(320, 화면 − 24) · 터치 min(400, 화면 − 24)",
  desktop.menuMax === menuMax(1, desktop.viewport) &&
    desktop.submenuMax === menuMax(1, desktop.viewport) &&
    touched.menuMax === menuMax(1.25, touched.viewport) &&
    touched.submenuMax === menuMax(1.25, touched.viewport),
  { viewport: desktop.viewport, desktop: [desktop.menuMax, desktop.submenuMax], touched: [touched.menuMax, touched.submenuMax] },
);
// A phone-wide Preview frame (360): the popover stays 12 in from each viewport edge.
await page.evaluate(() => {
  const frame = document.querySelector("#previewFrame");
  frame.dataset.d3Width = frame.style.width;
  frame.style.width = "360px";
});
await page.waitForTimeout(400);
await touch(true);
await page.waitForTimeout(300);
const phone = await probe();
await touch(false);
await page.evaluate(() => {
  const frame = document.querySelector("#previewFrame");
  frame.style.width = frame.dataset.d3Width ?? "";
});
await page.waitForTimeout(400);
record(
  "폭 360 화면 · 터치: Menu 팝오버 최대 폭 = 화면 − 24 (넘치지 않음)",
  phone.viewport === 360 && phone.menuMax === "336px" && phone.submenuMax === "336px",
  { viewport: phone.viewport, menu: phone.menuMax, submenu: phone.submenuMax },
);
record("ActionBar 최대 폭 960 · 터치 1200", desktop.actionBarMax === "960px" && touched.actionBarMax === "1200px", { desktop: desktop.actionBarMax, touched: touched.actionBarMax });

// The real elements: no inline px width overrides the sheet's formula; the Canvas reads the desktop numbers.
const real = await page.evaluate(() => {
  const root = window.__COMPOSITION_CATALOG__.workspace.root;
  const records = [...root.canvasInputs.values()];
  const of = (type) => records.find((r) => root.typeOf(r) === type);
  const resolved = (record, key) => {
    const value = record?.visual?.[key];
    return typeof value === "number" ? value : value ?? null;
  };
  const bar = of("ActionBar");
  return {
    canvasSheetWidth: resolved(of("Sheet"), "width"),
    canvasModalWidth: resolved(of("Modal"), "width"),
    canvasActionBarMax: bar?.layout?.maxWidth ?? null,
  };
});
record(
  "Canvas: Sheet 480 · ActionBar 최대 960 (데스크톱 숫자)",
  real.canvasSheetWidth === 480 && real.canvasActionBarMax === "960px",
  real,
);

// Open the Dialog in the Preview: its Modal's width is the sheet's formula (no inline px).
const frame = page.frameLocator("#previewFrame");
await frame.locator(".react-aria-Button").filter({ hasText: /open|dialog/i }).first().click({ timeout: 10000 }).catch(() => {});
await page.waitForTimeout(800);
const opened = await page.evaluate(() => {
  const doc = document.querySelector("#previewFrame").contentDocument;
  const modal = doc.querySelector(".react-aria-Modal");
  if (!modal) return null;
  return { inlineWidth: modal.style.width, size: modal.getAttribute("data-size"), width: modal.getBoundingClientRect().width, max: doc.defaultView.getComputedStyle(modal).maxWidth };
});
await page.screenshot({ path: `${OUT}/dialog.png` });
record(
  "열린 Dialog 의 Modal: inline px 폭 없음 (시트 식)",
  opened !== null && !/^\d+(\.\d+)?px$/.test(opened.inlineWidth),
  opened,
);
await page.keyboard.press("Escape");

record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
