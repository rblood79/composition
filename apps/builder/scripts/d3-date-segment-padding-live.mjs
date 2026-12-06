// DateSegment 여백 live (2026-12-06): real Builder (headed Chrome), Compare Mode.
// S2 `dateSegment` paddingY 2 — focus 바탕만 위아래로 2 커지고 상자 · 줄 자리는 그대로 (`margin-block: -2px`).
// - DateField · TimeField · DatePicker · DateRangePicker (S · M · XL): 상자 높이 Canvas = Preview = control 높이 (24 · 32 · 48) ·
//   DateInput 자기 높이 Canvas = Preview (조각이 줄 자리를 늘리지 않는다).
// - Preview: 조각 상자 높이 = 줄 높이 + 4, 조각의 가로 여백 2 · 구두점 0, focus 한 조각의 바탕이 그 상자.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-date-segment-padding-live.mjs <out>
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
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1400)}\n`);
};
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 date segment");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);

const TYPES = ["DateField", "TimeField", "DatePicker", "DateRangePicker"];
const inserted = await page.evaluate((TYPES) => {
  const h = window.__COMPOSITION_CATALOG__;
  const ws = h.workspace;
  const out = [];
  for (const type of TYPES) {
    try {
      ws.selectRecords([]);
      ws.execute(
        h.palette.catalogPaletteInsertPlan(
          {
            graph: ws.runtime.graph,
            records: ws.root.domInputs,
            selection: () => [],
            itemOfRecord: (i) => ws.itemOfRecord(i),
            pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
            newId: ws.newId,
          },
          type,
        ).command,
      );
      out.push(type);
    } catch (e) {
      out.push(`${type}: ${String(e).slice(0, 160)}`);
    }
  }
  return out;
}, TYPES);
record("palette insert DateField · TimeField · DatePicker · DateRangePicker", inserted.every((x) => !x.includes(":")), inserted);
await page.waitForTimeout(1500);

const setSize = (size) =>
  page.evaluate(
    ({ TYPES, size }) => {
      const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
      const root = ws.root;
      const targets = [...root.canvasInputs.values()]
        .filter((r) => TYPES.includes(root.typeOf(r)))
        .map((r) => ws.itemOfRecord(r.id).target);
      ws.execute(c.setFields({ targets, props: { size: { kind: "set", value: size } } }));
    },
    { TYPES, size },
  );

const measure = () =>
  page.evaluate((TYPES) => {
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    const recs = [...root.canvasInputs.values()];
    // The box = the field's control Group (S2 `FieldGroup`) — the DateInput's parent (Canvas record · DOM element).
    const inputs = recs.filter((r) => root.typeOf(r) === "DateInput" && r.parentId && root.typeOf(recs.find((x) => x.id === r.parentId)) === "Group");
    const geo = root.getGeometry(inputs.map((b) => b.parentId));
    // (A closed overlay's DateInput — the DatePicker's — is hidden: height 0, not drawn.)
    const canvas = inputs.map((b) => Math.round(geo.get(b.parentId).height * 100) / 100).filter((h) => h > 0);
    const inputGeo = root.getGeometry(inputs.map((b) => b.id));
    const canvasInput = inputs.map((b) => Math.round(inputGeo.get(b.id).height * 100) / 100).filter((h) => h > 0);
    const doc = document.querySelector("#previewFrame").contentDocument;
    const dom = [...doc.querySelectorAll(".react-aria-DateInput")].map((input) => {
      const el = input.parentElement;
      const cs = doc.defaultView.getComputedStyle(input);
      const segs = [...input.querySelectorAll(".react-aria-DateSegment")];
      const seg = segs.find((s) => s.getAttribute("data-type") !== "literal");
      const lit = segs.find((s) => s.getAttribute("data-type") === "literal");
      const ss = doc.defaultView.getComputedStyle(seg);
      return {
        height: Math.round(el.getBoundingClientRect().height * 100) / 100,
        inputHeight: Math.round(input.getBoundingClientRect().height * 100) / 100,
        lineHeight: parseFloat(cs.lineHeight),
        segHeight: Math.round(seg.getBoundingClientRect().height * 100) / 100,
        segPadding: ss.padding,
        litPadding: lit ? doc.defaultView.getComputedStyle(lit).padding : null,
      };
    });
    return { canvas, canvasInput, dom };
  }, TYPES);

const check = (label, m, control) =>
  record(
    `${label}: 상자 높이 Canvas = Preview = ${control} · DateInput 높이 Canvas = Preview · 조각 = 줄 높이 + 4 · 여백 2px 2px · 구두점 2px 0`,
    // (DateRangePicker: two DateInputs — start · end — in one Group.)
    m.canvas.length === 5 &&
      m.dom.length === 5 &&
      m.canvas.every((h, i) => Math.abs(h - m.dom[i].height) < 0.6) &&
      m.dom.every((d) => Math.abs(d.height - control) < 0.6) &&
      m.canvasInput.every((h, i) => Math.abs(h - m.dom[i].inputHeight) < 0.6) &&
      m.dom.every((d) => Math.abs(d.segHeight - (d.lineHeight + 4)) < 0.6) &&
      m.dom.every((d) => d.segPadding === "2px" && d.litPadding === "2px 0px"),
    m,
  );

await page.waitForFunction(() => document.querySelector("#previewFrame")?.contentDocument?.querySelectorAll(".react-aria-DateInput").length >= 5, null, { timeout: 20000 });
check("M", await measure(), 32);
await setSize("S");
await page.waitForTimeout(1500);
check("S", await measure(), 24);
await setSize("XL");
await page.waitForTimeout(1500);
check("XL", await measure(), 48);

// Keyboard focus on the first segment: its background is the whole padded box.
await setSize("M");
await page.waitForTimeout(1200);
const first = page.frameLocator("#previewFrame").locator('.react-aria-DateInput .react-aria-DateSegment[data-type="month"]').first();
await first.click();
await page.waitForTimeout(300);
const focused = await page.evaluate(() => {
  const doc = document.querySelector("#previewFrame").contentDocument;
  const el = doc.activeElement;
  const r = el.getBoundingClientRect();
  const box = el.closest(".react-aria-DateInput").parentElement.getBoundingClientRect();
  return {
    segment: el.matches(".react-aria-DateSegment"),
    background: doc.defaultView.getComputedStyle(el).backgroundColor,
    top: r.top - box.top,
    bottom: box.bottom - r.bottom,
    height: r.height,
  };
});
record("focus 한 조각: 바탕이 칠해지고 상자 안 (위 · 아래 여백 > 0)", focused.segment && focused.background !== "rgba(0, 0, 0, 0)" && focused.top > 0 && focused.bottom > 0, focused);
await page.screenshot({ path: `${OUT}/focus.png` });

record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
