// D3 작은 값 차이 live (2026-12-06): real Builder (headed Chrome), Compare Mode.
// - SearchField 지우기 버튼 = S2 `ClearButton.tsx` `borderRadius: 'full'` — Canvas · Preview 둘 다 원.
// - 가로 CheckboxGroup · RadioGroup = S2 `flexWrap: 'wrap'` · `rowGap: '--field-gap'` · `columnGap: 16` —
//   좁은 폭에서 둘째 항목이 다음 줄, 줄 사이 = 세로 항목 간격 (M 14). Canvas = Preview.
// - ActionButton 개수 배지 줄 높이 = 배지 높이 (S2 `NotificationBadge`) — 데스크톱 · 터치 모두.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-small-delta-live.mjs <out>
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
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1500)}\n`);
};
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });
const COMMANDS = `/@fs${REPO}/packages/shared/src/catalog/commands/index.ts`;

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 small delta");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);

const frameReady = () =>
  page.waitForFunction(() => document.querySelector("#previewFrame")?.contentDocument?.body, null, { timeout: 15000 });
const touch = async (on) => {
  await frameReady();
  await page.evaluate((on) => {
    document.querySelector("#previewFrame").contentDocument.documentElement.toggleAttribute("data-catalog-touch", on);
  }, on);
  await page.waitForTimeout(400);
};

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
  for (const type of ["SearchField", "CheckboxGroup", "RadioGroup", "ActionButton"]) {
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
record("palette insert SearchField · CheckboxGroup · RadioGroup · ActionButton", inserted.every((x) => !x.includes(":")), inserted);
await page.waitForTimeout(1500);

/** Set props (and sizing) on every placed instance of the given types. */
const set = (types, props, sizing) =>
  page.evaluate(
    async ({ COMMANDS, types, props, sizing }) => {
      const { setFields } = await import(COMMANDS);
      const workspace = window.__COMPOSITION_CATALOG__.workspace;
      const root = workspace.root;
      const ids = [...root.canvasInputs.values()]
        .filter((r) => types.includes(root.typeOf(r)) && String(r.id).split("/").length === 2)
        .map((r) => String(r.id).split("/").pop().split("::")[0]);
      workspace.execute(
        setFields({
          targets: [...new Set(ids)].map((id) => ({ kind: "node", id })),
          props: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, { kind: "set", value: v }])),
          ...(sizing ? { sizing: Object.fromEntries(Object.entries(sizing).map(([k, v]) => [k, { kind: "set", value: v }])) } : {}),
        }),
      );
    },
    { COMMANDS, types, props, sizing },
  );

// 1. SearchField clear button — a circle (S2 `borderRadius: 'full'`).
await set(["SearchField"], { value: "abc" });
await page.waitForTimeout(1500);
await frameReady();
const clear = await page.evaluate(() => {
  const root = window.__COMPOSITION_CATALOG__.workspace.root;
  const r = [...root.canvasInputs.values()].find((x) => x.derivedProps?.fieldButton === "full");
  const doc = document.querySelector("#previewFrame").contentDocument;
  const el = doc.querySelector('button[data-field-button="full"]');
  const cs = el ? doc.defaultView.getComputedStyle(el) : null;
  const rect = el?.getBoundingClientRect();
  return {
    canvasRadius: r?.visual?.radius ?? null,
    canvasBox: r ? root.getGeometry([r.id]).get(r.id) : null,
    dom: el ? { radius: cs.borderTopLeftRadius, w: rect.width, h: rect.height } : null,
  };
});
record(
  "SearchField 지우기 버튼: Canvas 모서리 9999 · Preview data-field-button=full 모서리 ≥ 높이 / 2",
  clear.canvasRadius === 9999 && clear.dom && parseFloat(clear.dom.radius) >= clear.dom.h / 2,
  clear,
);

// 2. Horizontal groups too narrow for two items: the second wraps, the line gap = the vertical items gap.
await set(["CheckboxGroup", "RadioGroup"], { orientation: "horizontal" }, { width: 80 });
await page.waitForTimeout(1500);
await frameReady();
const readWrap = () =>
  page.evaluate(() => {
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    const doc = document.querySelector("#previewFrame").contentDocument;
    const out = {};
    for (const [type, item, cls] of [["CheckboxGroup", "checkbox", ".checkbox-items"], ["RadioGroup", "radio", ".radio-items"]]) {
      const wrapper = [...root.canvasInputs.values()].find((r) => r.bindingId === `${item}items`);
      const [a, b] = wrapper.children.map((id) => root.getGeometry([id]).get(id));
      const items = [...doc.querySelectorAll(`${cls} > *`)].map((el) => el.getBoundingClientRect());
      out[type] = {
        canvas: { dx: b.x - a.x, gap: b.y - (a.y + a.height) },
        dom: items.length >= 2 ? { dx: items[1].left - items[0].left, gap: items[1].top - items[0].bottom } : null,
        rowGap: doc.defaultView.getComputedStyle(doc.querySelector(cls)).rowGap,
      };
    }
    return out;
  });
const near = (a, b, e = 0.6) => a != null && Math.abs(a - b) < e;
const desktopWrap = await readWrap();
await touch(true);
const touchWrap = await readWrap();
await touch(false);
for (const type of ["CheckboxGroup", "RadioGroup"]) {
  const d = desktopWrap[type];
  const t = touchWrap[type];
  record(
    `${type} 가로 · 폭 80: 둘째 항목이 다음 줄 · 줄 사이 14 (Canvas = Preview) · 터치 줄 사이 = 터치 --field-gap`,
    near(d.canvas.dx, 0) && near(d.canvas.gap, 14) && near(d.dom?.dx, 0) && near(d.dom?.gap, 14) &&
      t.dom && t.dom.gap > 14 && near(t.dom.gap, parseFloat(t.rowGap)),
    { desktop: d, touched: t },
  );
}

// 3. ActionButton count badge — its line is its height, desktop and touch.
await set(["ActionButton"], { badge: 3 });
await page.waitForTimeout(1200);
for (const size of ["S", "M", "L", "XL"]) {
  await set(["ActionButton"], { size });
  await page.waitForTimeout(1000);
  const one = async () => {
    await frameReady();
    return page.evaluate(() => {
      const doc = document.querySelector("#previewFrame").contentDocument;
      const el = doc.querySelector(".react-aria-ActionButton .react-aria-Badge");
      const cs = el ? doc.defaultView.getComputedStyle(el) : null;
      return cs ? { line: parseFloat(cs.lineHeight), height: el.getBoundingClientRect().height, inline: el.style.lineHeight } : null;
    });
  };
  const desktop = await one();
  await touch(true);
  const touched = await one();
  await touch(false);
  record(
    `ActionButton ${size} 배지 줄 높이 = 배지 높이 (데스크톱 · 터치)`,
    desktop && touched && near(desktop.line, desktop.height, 0.05) && near(touched.line, touched.height, 0.05) && touched.height > desktop.height,
    { desktop, touched },
  );
}

// 4. A line ratio the document records (equal to the token's) stays the ratio on touch — the words'
//    line = ratio × touch font, not the token's touch line (Codex 종료 리뷰 2026-12-06).
await set(["ActionButton"], { size: "M" });
await page.waitForTimeout(1000);
const written = await page.evaluate(async (COMMANDS) => {
  const { setFields } = await import(COMMANDS);
  const ws = window.__COMPOSITION_CATALOG__.workspace;
  const root = ws.root;
  const button = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "ActionButton");
  const text = button.children.map((id) => root.canvasInputs.get(id)).find((r) => root.typeOf(r) === "Text");
  const ratio = Number(text.visual.lineHeight);
  ws.execute(setFields({ targets: [ws.itemOfRecord(text.id).target], visual: { lineHeight: { kind: "set", value: ratio } } }));
  return { id: text.id, ratio };
}, COMMANDS);
await page.waitForTimeout(1200);
const words = async () => {
  await frameReady();
  return page.evaluate((id) => {
    const doc = document.querySelector("#previewFrame").contentDocument;
    const el = doc.querySelector(`[data-catalog-id="${CSS.escape(id)}"]`);
    const cs = el ? doc.defaultView.getComputedStyle(el) : null;
    return cs ? { font: parseFloat(cs.fontSize), line: parseFloat(cs.lineHeight), inline: el.style.lineHeight } : null;
  }, written.id);
};
const wDesk = await words();
await touch(true);
const wTouch = await words();
await touch(false);
record(
  "Styles 에 적은 줄 높이 비율 (토큰과 같은 값) 은 터치에서도 그 비율 × 글자",
  wDesk && wTouch && near(parseFloat(wTouch.inline), written.ratio, 1e-4) &&
    near(wTouch.line, written.ratio * wTouch.font, 0.05) && wTouch.font > wDesk.font,
  { ratio: written.ratio, desktop: wDesk, touched: wTouch },
);

// 5. A line written on the mobile layer: at the mobile breakpoint the Preview keeps that ratio (Codex 종료 리뷰).
const mobile = await page.evaluate(async (COMMANDS) => {
  const { setFields } = await import(COMMANDS);
  const ws = window.__COMPOSITION_CATALOG__.workspace;
  const textOf = () => {
    const root = ws.root;
    const button = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "ActionButton");
    return button.children.map((id) => root.canvasInputs.get(id)).find((r) => root.typeOf(r) === "Text");
  };
  const text = textOf();
  const ratio = Number(text.visual.lineHeight);
  // (Drop the base write of step 4 — only the mobile layer writes the line now.)
  ws.execute(setFields({ targets: [ws.itemOfRecord(text.id).target], visual: { lineHeight: { kind: "remove" } } }));
  ws.execute(setFields({ targets: [ws.itemOfRecord(textOf().id).target], breakpoint: "mobile", visual: { lineHeight: { kind: "set", value: ratio } } }));
  ws.setBreakpoint("mobile");
  return { id: textOf().id, ratio };
}, COMMANDS);
await page.waitForTimeout(2000);
const atMobile = await words.call(null).catch(() => null);
const mobileInline = await page.evaluate((id) => {
  const doc = document.querySelector("#previewFrame")?.contentDocument;
  const el = doc?.querySelector(`[data-catalog-id="${CSS.escape(id)}"]`);
  return el ? el.style.lineHeight : null;
}, mobile.id);
record(
  "mobile 층에 적은 줄 높이 비율: mobile breakpoint Preview 에서 그 비율",
  mobileInline !== null && Math.abs(parseFloat(mobileInline) - mobile.ratio) < 1e-4,
  { ratio: mobile.ratio, inline: mobileInline, atMobile },
);

// 6. A line-height token written in Styles (base layer) follows the touch set — the token's touch line.
const tokenCase = await page.evaluate(async (COMMANDS) => {
  const { setFields } = await import(COMMANDS);
  const ws = window.__COMPOSITION_CATALOG__.workspace;
  ws.setBreakpoint("desktop");
  const root = ws.root;
  const button = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "ActionButton");
  const text = button.children.map((id) => root.canvasInputs.get(id)).find((r) => root.typeOf(r) === "Text");
  ws.execute(setFields({ targets: [ws.itemOfRecord(text.id).target], visual: { lineHeight: { kind: "set", value: { kind: "token", tokenId: "lib:token:typography_text-sm--line-height" } } } }));
  return text.id;
}, COMMANDS);
await page.waitForTimeout(2000);
const tokenDesk = await page.evaluate((id) => {
  const doc = document.querySelector("#previewFrame")?.contentDocument;
  const el = doc?.querySelector(`[data-catalog-id="${CSS.escape(id)}"]`);
  return el ? { inline: el.style.lineHeight, line: parseFloat(doc.defaultView.getComputedStyle(el).lineHeight) } : null;
}, tokenCase);
await touch(true);
const tokenTouch = await page.evaluate((id) => {
  const doc = document.querySelector("#previewFrame")?.contentDocument;
  const el = doc?.querySelector(`[data-catalog-id="${CSS.escape(id)}"]`);
  return el ? { inline: el.style.lineHeight, line: parseFloat(doc.defaultView.getComputedStyle(el).lineHeight), font: parseFloat(doc.defaultView.getComputedStyle(el).fontSize) } : null;
}, tokenCase);
await touch(false);
record(
  "Styles 에 적은 줄 높이 토큰: 토큰의 터치 줄을 따름 (inline = 토큰 변수)",
  tokenDesk && tokenTouch && /--line-height\)$/.test(tokenTouch.inline) && tokenTouch.line > tokenDesk.line,
  { desktop: tokenDesk, touched: tokenTouch },
);

await page.screenshot({ path: `${OUT}/small-delta.png` });
record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
