// breakpoint 층마다 단위가 다른 최대 폭 live (2026-12-06, 미뤄 둔 목록 5번): real Builder (headed Chrome), Compare
// Mode. page 의 frame (폭 100%) 에 —
//   A. 기본 px 300 · 모바일 60%: 모바일 = 60% · 데스크톱 = 300px.
//   B. 기본 60% · 모바일 px 300: 모바일 = 300px (종전 60%) · 데스크톱 = 60%.
//   C. 폭 — 기본 px 300 · 모바일 100% (최대 폭 없음): 모바일 = 100% (종전 300px) · 데스크톱 = 300px.
// 각 breakpoint 에서 Canvas 폭 = Preview 폭, Preview inline max-width 가 그 값.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-max-width-layers-live.mjs <out>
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

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 max width layers");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);

/** A fresh frame (width 100%, 40 tall) with the given base · mobile maximum writes. */
const place = (writes) =>
  page.evaluate((writes) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    ws.setBreakpoint("desktop");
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
        "frame",
      ).command,
    );
    const root = ws.root;
    const frames = [...root.canvasInputs.values()].filter((r) => root.typeOf(r) === "frame");
    const frame = frames[frames.length - 1];
    const set = (value) => ({ kind: "set", value });
    const target = ws.itemOfRecord(frame.id).target;
    ws.execute(h.commands.setFields({ targets: [target], visual: { width: set("100%") }, sizing: { height: set(40) } }));
    for (const [breakpoint, field, value, key = "maxWidth"] of writes)
      ws.execute(
        h.commands.setFields({
          targets: [target],
          ...(breakpoint === "base" ? {} : { breakpoint }),
          [field]: { [key]: set(value) },
        }),
      );
    return frame.sourceId;
  }, writes);

const read = (sourceId, breakpoint) =>
  page.evaluate(
    async ({ sourceId, breakpoint }) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      ws.setBreakpoint(breakpoint);
      await new Promise((r) => setTimeout(r, 1500));
      const root = ws.root;
      const rec = [...root.canvasInputs.values()].find((r) => r.sourceId === sourceId);
      const parent = root.getGeometry([rec.parentId]).get(rec.parentId);
      const doc = document.querySelector("#previewFrame").contentDocument;
      const el = [...doc.querySelectorAll("[data-catalog-id]")].find((e) => e.getAttribute("data-catalog-id").includes(sourceId.split(":").pop()));
      return {
        breakpoint,
        canvasWidth: root.getGeometry([rec.id]).get(rec.id)?.width,
        parentWidth: parent?.width,
        engine: JSON.parse(root.getAppliedLayoutInput(rec.id) ?? "{}").maxWidth,
        engineWidth: JSON.parse(root.getAppliedLayoutInput(rec.id) ?? "{}").width,
        domInline: el?.style.maxWidth,
        domInlineWidth: el?.style.width,
        domWidth: el?.getBoundingClientRect().width,
        domParentWidth: el?.parentElement?.getBoundingClientRect().width,
      };
    },
    { sourceId, breakpoint },
  );

const check = (label, m, max) => {
  const canvasExpected = max.endsWith("%") ? (m.parentWidth * parseFloat(max)) / 100 : Math.min(m.parentWidth, parseFloat(max));
  record(
    `${label} @${m.breakpoint}: max-width ${max} — Canvas 엔진 입력 · Preview inline · Canvas 폭 = Preview 폭`,
    m.engine === max &&
      m.domInline === max &&
      Math.abs(m.canvasWidth - canvasExpected) < 0.6 &&
      Math.abs(m.canvasWidth - m.domWidth) < 0.6,
    m,
  );
};

const a = await place([["base", "sizing", 300], ["mobile", "layout", "60%"]]);
await page.waitForTimeout(800);
check("A 기본 px · 모바일 60%", await read(a, "mobile"), "60%");
check("A 기본 px · 모바일 60%", await read(a, "desktop"), "300px");

const b = await place([["base", "layout", "60%"], ["mobile", "sizing", 300]]);
await page.waitForTimeout(800);
check("B 기본 60% · 모바일 px", await read(b, "mobile"), "300px");
check("B 기본 60% · 모바일 px", await read(b, "desktop"), "60%");
const checkWidth = (label, m, width) => {
  const expected = width.endsWith("%") ? (m.parentWidth * parseFloat(width)) / 100 : parseFloat(width);
  record(
    `${label} @${m.breakpoint}: width ${width} — Canvas 엔진 입력 · Preview inline · Canvas 폭 = Preview 폭`,
    m.engineWidth === width && m.domInlineWidth === width && Math.abs(m.canvasWidth - expected) < 0.6 && Math.abs(m.canvasWidth - m.domWidth) < 0.6,
    m,
  );
};
const c = await place([["base", "sizing", 300, "width"], ["mobile", "visual", "100%", "width"]]);
await page.waitForTimeout(800);
checkWidth("C 폭 기본 px · 모바일 100%", await read(c, "mobile"), "100%");
checkWidth("C 폭 기본 px · 모바일 100%", await read(c, "desktop"), "300px");
await page.screenshot({ path: `${OUT}/layers.png` });

record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
