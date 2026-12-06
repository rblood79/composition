// Disclosure 제목 버튼의 줄 높이 live (2026-12-06, 미뤄 둔 목록 4번 · 사용자 「S2처럼」): real Builder (headed
// Chrome), Compare Mode. S2 `buttonStyles`: 제목은 버튼의 줄을 물려받고, 위아래 여백 = (minHeight − 1lh) / 2.
// - 쓰지 않음: 행 32 · 여백 6 · 제목 줄 20 (전과 같음) · 터치 보기 행 40 · 여백 8 · 제목 줄 24.
// - 버튼 줄 26: 데스크톱 행 32 (Canvas = Preview) · 여백 3 · 제목 줄 26 (Canvas 제목 높이 = Preview);
//   터치 보기 행 40 · 제목 줄 = 1.625 × 19 · 여백 (40 − 줄) / 2.
// - 버튼 줄 40: 여백 0 · 행 40 (Canvas = Preview).
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-disclosure-trigger-line-live.mjs <out>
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
await page.keyboard.type("D3 disclosure line");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);

const inserted = await page.evaluate(() => {
  const h = window.__COMPOSITION_CATALOG__;
  const ws = h.workspace;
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
      "Disclosure",
    ).command,
  );
  return "Disclosure";
});
record("palette insert Disclosure", inserted === "Disclosure", inserted);
await page.waitForTimeout(1500);

const writeLine = (ratio) =>
  page.evaluate((ratio) => {
    const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
    const root = ws.root;
    const trigger = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "Button" && r.props.slot === "trigger");
    ws.execute(
      c.setFields({
        targets: [ws.itemOfRecord(trigger.id).target],
        visual: { lineHeight: ratio === null ? { kind: "remove" } : { kind: "set", value: ratio } },
      }),
    );
  }, ratio);
const touch = async (on) => {
  await page.evaluate((on) => {
    document.querySelector("#previewFrame").contentDocument.documentElement.toggleAttribute("data-catalog-touch", on);
  }, on);
  await page.waitForTimeout(400);
};
const read = () =>
  page.evaluate(() => {
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    const trigger = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "Button" && r.props.slot === "trigger");
    const title = trigger.children.map((id) => root.canvasInputs.get(id)).find((r) => root.typeOf(r) === "Text");
    const geo = root.getGeometry([trigger.id, title.id]);
    const doc = document.querySelector("#previewFrame").contentDocument;
    const el = doc.querySelector(".react-aria-Disclosure .react-aria-Button[slot='trigger']");
    const titleEl = el.querySelector(".react-aria-Text");
    const cs = doc.defaultView.getComputedStyle(el);
    return {
      canvas: { height: geo.get(trigger.id).height, title: geo.get(title.id).height },
      dom: {
        height: el.getBoundingClientRect().height,
        paddingTop: parseFloat(cs.paddingTop),
        paddingBottom: parseFloat(cs.paddingBottom),
        title: titleEl.getBoundingClientRect().height,
        titleLine: parseFloat(doc.defaultView.getComputedStyle(titleEl).lineHeight),
        titleFont: parseFloat(doc.defaultView.getComputedStyle(titleEl).fontSize),
      },
    };
  });
const near = (a, b, tol = 0.6) => Math.abs(a - b) < tol;

await page.waitForFunction(() => document.querySelector("#previewFrame")?.contentDocument?.querySelector(".react-aria-Disclosure .react-aria-Button[slot='trigger']"), null, { timeout: 20000 });
const rest = await read();
record(
  "쓰지 않음: 행 32 · 여백 6 · 제목 줄 20 (Canvas = Preview)",
  near(rest.canvas.height, 32) && near(rest.dom.height, 32) && near(rest.dom.paddingTop, 6) && near(rest.dom.titleLine, 20, 0.05) && near(rest.canvas.title, rest.dom.title),
  rest,
);

await touch(true);
const restTouch = await read();
record(
  "쓰지 않음 · 터치 보기: 제목 줄 24 (토큰 터치 줄 — 23.75 아님) · 행 40 · 여백 8",
  near(restTouch.dom.titleLine, 24, 0.05) && near(restTouch.dom.height, 40) && near(restTouch.dom.paddingTop, 8, 0.05),
  restTouch,
);
await touch(false);

await writeLine(26 / 16);
await page.waitForTimeout(1500);
const line26 = await read();
record(
  "버튼 줄 26 · 데스크톱: 행 32 (S2) · 여백 3 · 제목 줄 26 · Canvas 제목 높이 = Preview",
  near(line26.canvas.height, 32) &&
    near(line26.dom.height, 32) &&
    near(line26.dom.paddingTop, 3) &&
    near(line26.dom.paddingBottom, 3) &&
    near(line26.dom.titleLine, 26, 0.05) &&
    near(line26.canvas.title, 26) &&
    near(line26.canvas.title, line26.dom.title),
  line26,
);
await touch(true);
const touched = await read();
const touchLine = 1.625 * touched.dom.titleFont;
record(
  "버튼 줄 26 · 터치 보기: 행 40 · 제목 줄 = 1.625 × 터치 글자 · 여백 (40 − 줄) / 2",
  near(touched.dom.titleFont, 19, 0.05) &&
    near(touched.dom.titleLine, touchLine, 0.05) &&
    near(touched.dom.height, 40) &&
    near(touched.dom.paddingTop, (40 - touchLine) / 2, 0.05),
  { ...touched, touchLine },
);
await page.screenshot({ path: `${OUT}/touch-26.png` });
await touch(false);

await writeLine(40 / 16);
await page.waitForTimeout(1500);
const line40 = await read();
record(
  "버튼 줄 40 (행보다 큼): 여백 0 · 행 40 (Canvas = Preview)",
  near(line40.dom.paddingTop, 0) && near(line40.dom.height, 40) && near(line40.canvas.height, 40),
  line40,
);

await writeLine(null);
await page.waitForTimeout(1500);
const back = await read();
record("지우면 처음과 같음: 행 32 · 여백 6 · 제목 줄 20", near(back.canvas.height, 32) && near(back.dom.paddingTop, 6) && near(back.dom.titleLine, 20, 0.05), back);

record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
