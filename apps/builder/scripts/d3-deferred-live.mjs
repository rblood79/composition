// D3 미뤄 둔 목록 live (2026-12-06): real Builder (headed Chrome), Compare Mode.
// - 가로 SelectBoxGroup 폭 300: Canvas · Preview 의 상자가 그룹 안 (엔진이 `min()` 트랙 · 최대 폭을 푼다).
// - Link hover: 밑줄 두께 S2 대로 기본 (auto — 전 1.5px).
// - Toast 닫기 버튼: hover · 누름 · focus 바탕 = `--static-white-200` (Preview 시트).
// - Tag 지우기 버튼 focus 위치 −4 (S2 ClearButton) — Preview 의 실제 `Button[slot=remove]`.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-deferred-live.mjs <out>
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
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1200)}\n`);
};
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });
const COMMANDS = `/@fs${REPO}/packages/shared/src/catalog/commands/index.ts`;

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 deferred");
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
  for (const type of ["SelectBoxGroup", "Link", "TagGroup"]) {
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
record("palette insert SelectBoxGroup · Link · TagGroup", inserted.every((x) => !x.includes(":")), inserted);
await page.waitForTimeout(1500);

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

// 1. Horizontal SelectBoxGroup at 300: boxes within the group on both sides.
await set(["SelectBoxGroup"], { orientation: "horizontal" }, { width: 300 });
await page.waitForTimeout(1500);
await frameReady();
const narrow = await page.evaluate(() => {
  const root = window.__COMPOSITION_CATALOG__.workspace.root;
  const recs = [...root.canvasInputs.values()];
  const g = recs.find((r) => root.typeOf(r) === "SelectBoxGroup");
  const boxes = recs.filter((r) => root.typeOf(r) === "SelectBox");
  const geo = root.getGeometry([g.id, ...boxes.map((b) => b.id)]);
  const doc = document.querySelector("#previewFrame").contentDocument;
  const dg = doc.querySelector(".react-aria-SelectBoxGroup").getBoundingClientRect();
  return {
    canvas: { group: geo.get(g.id), boxes: boxes.map((b) => geo.get(b.id)) },
    dom: { group: { left: dg.left, right: dg.right, width: dg.width }, boxes: [...doc.querySelectorAll(".react-aria-SelectBox")].map((el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width }; }) },
  };
});
const inside = (g, b, gx, gw, bx, bw) => b.every((x) => bx(x) >= gx(g) - 0.5 && bx(x) + bw(x) <= gx(g) + gw(g) + 0.5);
record(
  "가로 SelectBoxGroup 폭 300: 상자가 그룹 안 — Canvas = Preview",
  narrow.canvas.boxes.length > 0 &&
    inside(narrow.canvas.group, narrow.canvas.boxes, (g) => g.x, (g) => g.width, (b) => b.x, (b) => b.width) &&
    inside(narrow.dom.group, narrow.dom.boxes, (g) => g.left, (g) => g.width, (b) => b.left, (b) => b.width) &&
    narrow.canvas.boxes.every((b, i) => Math.abs(b.width - (narrow.dom.boxes[i]?.width ?? -1)) < 0.6),
  narrow,
);

// 2. Link hover: no thickness of its own (S2).
const link = page.frameLocator("#previewFrame").locator(".react-aria-Link").first();
await link.hover();
await page.waitForTimeout(300);
const linkCs = await page.evaluate(() => {
  const doc = document.querySelector("#previewFrame").contentDocument;
  const el = doc.querySelector(".react-aria-Link");
  const cs = doc.defaultView.getComputedStyle(el);
  return { hovered: el.hasAttribute("data-hovered"), thickness: cs.textDecorationThickness, line: cs.textDecorationLine };
});
record("Link hover: 밑줄 두께 auto (S2 — 전 1.5px)", linkCs.hovered && linkCs.thickness === "auto" && /underline/.test(linkCs.line), linkCs);
await page.mouse.move(5, 5);

// 3. Toast close button — the Preview sheet's state rule.
const toastRule = await page.evaluate(() => {
  const doc = document.querySelector("#previewFrame").contentDocument;
  const out = [];
  const walk = (rules) => {
    for (const r of rules) {
      if (r.cssRules) walk(r.cssRules);
      if (r.selectorText?.includes("toast-close-button") && r.style?.background) out.push([r.selectorText, r.style.background]);
    }
  };
  for (const s of doc.styleSheets) { try { walk(s.cssRules); } catch {} }
  return out;
});
record(
  "Toast 닫기 버튼: hover · 누름 · focus 바탕 = var(--static-white-200) (Preview 시트)",
  toastRule.some(([sel, bg]) => /data-hovered/.test(sel) && /data-pressed/.test(sel) && /data-focus-visible/.test(sel) && bg === "var(--static-white-200)") &&
    !toastRule.some(([, bg]) => /0\.1\)/.test(bg)),
  toastRule,
);

// 4. Tag remove button: keyboard focus → outline offset −4 (S2 ClearButton).
await set(["TagGroup"], { allowsRemoving: true });
await page.waitForTimeout(1500);
await frameReady();
const removeBtn = page.frameLocator("#previewFrame").locator('.react-aria-Tag .react-aria-Button[slot="remove"]').first();
const hasRemove = (await removeBtn.count()) > 0;
let tag = { hasRemove };
if (hasRemove) {
  // (Keyboard focus — RAC sets data-focus-visible only for keyboard modality: focus the first tag row
  //  by script, then move by keyboard.)
  await page.evaluate(() => {
    const doc = document.querySelector("#previewFrame").contentDocument;
    doc.querySelector('.react-aria-TagGroup [role="row"]')?.focus();
  });
  await page.keyboard.press("ArrowLeft");
  for (let i = 0; i < 6; i++) {
    const focused = await page.evaluate(() => {
      const doc = document.querySelector("#previewFrame").contentDocument;
      const el = doc.activeElement;
      return el?.matches?.('.react-aria-Button[slot="remove"]') ? true : false;
    });
    if (focused) break;
    await page.keyboard.press("Tab");
    await page.waitForTimeout(150);
  }
  tag = await page.evaluate(() => {
    const doc = document.querySelector("#previewFrame").contentDocument;
    const el = doc.activeElement;
    const onRemove = el?.matches?.('.react-aria-Button[slot="remove"]');
    const target = onRemove ? el : doc.querySelector('.react-aria-Tag .react-aria-Button[slot="remove"]');
    const cs = doc.defaultView.getComputedStyle(target);
    return { onRemove: !!onRemove, focusVisible: target.hasAttribute("data-focus-visible"), offset: cs.outlineOffset, outline: cs.outlineStyle };
  });
}
record(
  "Tag 지우기 버튼 keyboard focus: outline 위치 −4px (S2 ClearButton)",
  hasRemove && tag.onRemove && tag.focusVisible && tag.offset === "-4px",
  tag,
);

await page.screenshot({ path: `${OUT}/deferred.png` });
record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
