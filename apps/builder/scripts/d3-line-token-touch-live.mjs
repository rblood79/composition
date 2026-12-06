// 다른 단계의 줄 높이 토큰 live (2026-12-06, Codex 종료 리뷰 5회째 · 사용자 「진행」): real Builder (headed
// Chrome), Compare Mode. Text (글자 text-sm 토큰 · 줄 높이 text-lg 토큰):
// - 데스크톱: 줄 22px (= text-lg 줄), Canvas 높이 = Preview. inline = 기기 표시로 고르는 비율 숫자 식.
// - Preview 터치 보기: 글자 17 · 줄 26px (= text-lg 의 터치 줄 — 종전 비율 그대로면 26.71).
// - 기기 표시 `--catalog-token-size-device-touch` = 0 · 1.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-line-token-touch-live.mjs <out>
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
await page.keyboard.type("D3 line token touch");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);

const ids = await page.evaluate(() => {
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
      "Text",
    ).command,
  );
  const root = ws.root;
  const text = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "Text");
  const token = (id) => ({ kind: "set", value: { kind: "token", tokenId: id } });
  ws.execute(
    h.commands.setFields({
      targets: [ws.itemOfRecord(text.id).target],
      visual: {
        fontSize: token("lib:token:typography_text-sm"),
        lineHeight: token("lib:token:typography_text-lg--line-height"),
      },
    }),
  );
  return { text: text?.id };
});
record("Text 넣기 · 글자 text-sm · 줄 높이 text-lg 토큰", !!ids.text, ids);
await page.waitForTimeout(1800);

const touch = async (on) => {
  await page.evaluate((on) => {
    document.querySelector("#previewFrame").contentDocument.documentElement.toggleAttribute("data-catalog-touch", on);
  }, on);
  await page.waitForTimeout(400);
};
const read = () =>
  page.evaluate((ids) => {
    const doc = document.querySelector("#previewFrame").contentDocument;
    const text = doc.querySelector(`[data-catalog-id="${ids.text}"]`);
    const cs = (el) => doc.defaultView.getComputedStyle(el);
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    return {
      flag: cs(doc.documentElement).getPropertyValue("--catalog-token-size-device-touch").trim(),
      inline: text.style.lineHeight,
      font: parseFloat(cs(text).fontSize),
      line: parseFloat(cs(text).lineHeight),
      height: text.getBoundingClientRect().height,
      canvasHeight: root.getGeometry([ids.text]).get(ids.text)?.height,
      recordLine: root.canvasInputs.get(ids.text)?.visual.lineHeight,
    };
  }, ids);

const near = (a, b, tol = 0.05) => Math.abs(a - b) < tol;
await page.waitForFunction((id) => document.querySelector("#previewFrame")?.contentDocument?.querySelector(`[data-catalog-id="${id}"]`), ids.text, { timeout: 20000 });
await touch(false);
const desktop = await read();
record(
  "데스크톱: 글자 14 · 줄 22px (text-lg 줄) · Canvas 높이 = Preview = 22 · 기기 표시 0 · inline 은 비율 숫자 식",
  desktop.flag === "0" &&
    near(desktop.font, 14) &&
    near(desktop.line, 22) &&
    near(desktop.height, 22, 0.6) &&
    near(desktop.canvasHeight, desktop.height, 0.6) &&
    /^calc\(22 \/ 14 \+ \(26 \/ 17 - 22 \/ 14\) \* var\(--catalog-token-size-device-touch\)\)$/.test(desktop.inline),
  desktop,
);
await touch(true);
const touched = await read();
record(
  "터치 보기: 글자 17 · 줄 26px (text-lg 의 터치 줄 — 종전 22/14 × 17 = 26.71) · 기기 표시 1",
  touched.flag === "1" && near(touched.font, 17) && near(touched.line, 26) && near(touched.height, 26, 0.6),
  touched,
);
await page.screenshot({ path: `${OUT}/touch.png` });
await touch(false);

record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
