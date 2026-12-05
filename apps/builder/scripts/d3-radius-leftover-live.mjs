// D3 남은 고정 모서리 · 테두리 live (2026-12-05): real Builder (headed Chrome, Compare Mode).
// - Slider 굵은 트랙 (bar · fill) 모서리 = S2 `'sm'` × 테마 Radius 배율 — Canvas 가 그리는 모서리와 Preview DOM 이 같은지.
// - GridList · Table 끌기 손잡이 focus 모서리 = S2 `dragButton` `'sm'` × 배율 (DOM 전용 상태 — probe 요소로 읽는다).
// - SegmentedControl 선택 표시 테두리 = 테마의 thick 폭 (2) — Canvas = Preview.
// 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-radius-leftover-live.mjs <out>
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
  await search.fill(label);
  await page.waitForTimeout(300);
  await page.locator(".list-item", { hasText: new RegExp(`^${label}$`, "i") }).first().click();
  await page.waitForTimeout(900);
  await page.keyboard.press("Escape");
}
async function setRadius(scale) {
  const select = page.getByRole("button", { name: /Radius/ }).first();
  if (!(await select.isVisible().catch(() => false))) {
    await page.keyboard.press("Alt+Digit4");
    await page.waitForTimeout(1500);
  }
  await select.click();
  await page.waitForTimeout(400);
  const LABEL = { none: "None", sm: "Small", md: "Medium", lg: "Large", xl: "Extra large" };
  await page.getByRole("option", { name: LABEL[scale], exact: true }).click();
  await page.waitForTimeout(2000);
}

const FACTOR = { none: 0, sm: 0.5, md: 1, lg: 1.5, xl: 2 };
const CANVAS_BINDING = "/src/builder/catalogRuntime/canvasBinding.ts";
const COMMANDS = `/@fs${REPO}/packages/shared/src/catalog/commands/index.ts`;

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 radius leftover");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);
for (const label of ["slider", "segmented control", "grid list", "table"]) await add(label);
await page.waitForTimeout(1500);

// The Slider thick (S2 `trackStyle: 'thick'`).
await page.evaluate(async ({ COMMANDS }) => {
  const { setFields } = await import(COMMANDS);
  const workspace = window.__COMPOSITION_CATALOG__.workspace;
  const root = workspace.root;
  const ids = [...root.canvasInputs.values()]
    .filter((r) => root.typeOf(r) === "Slider")
    .map((r) => String(r.id).split("/").pop().split("::")[0]);
  workspace.execute(
    setFields({
      targets: [...new Set(ids)].map((id) => ({ kind: "node", id })),
      props: { trackStyle: { kind: "set", value: "thick" } },
    }),
  );
}, { COMMANDS });
await page.waitForTimeout(2000);

const read = () =>
  page.evaluate(
    async ({ CANVAS_BINDING }) => {
      const { catalogCanvasNodeData } = await import(CANVAS_BINDING);
      const root = window.__COMPOSITION_CATALOG__.workspace.root;
      const recs = [...root.canvasInputs.values()];
      const data = (type) => {
        const r = recs.find((x) => root.typeOf(x) === type);
        return r ? catalogCanvasNodeData(root, r.id).box ?? null : null;
      };
      const doc = document.querySelector("#previewFrame").contentDocument;
      const cs = (el) => (el ? doc.defaultView.getComputedStyle(el) : null);
      // DOM-only focus states: probe elements the generated selectors match.
      const probe = (html, selector) => {
        const host = doc.createElement("div");
        host.innerHTML = html;
        doc.body.appendChild(host);
        const el = host.querySelector(selector);
        el.style.transition = "none";
        const value = cs(el).borderTopLeftRadius;
        host.remove();
        return value;
      };
      return {
        sliderBar: { canvas: data("SliderTrackBar")?.borderRadius, dom: cs(doc.querySelector('.react-aria-Slider [data-track-style="thick"]:not(.react-aria-SliderFill)'))?.borderTopLeftRadius },
        sliderFill: { canvas: data("SliderFill")?.borderRadius, dom: cs(doc.querySelector('.react-aria-Slider .react-aria-SliderFill, .react-aria-Slider [data-track-style="thick"].react-aria-SliderFill'))?.borderTopLeftRadius },
        segmented: {
          // (The Canvas box's border is its stroke.)
          canvas: data("SelectionIndicator")?.strokeWidth ?? null,
          dom: cs(doc.querySelector(".react-aria-SegmentedControl .react-aria-SelectionIndicator"))?.borderTopWidth,
        },
        gridListDrag: probe(
          '<div class="react-aria-GridListItem"><button class="react-aria-Button" slot="drag" data-focus-visible="true">x</button></div>',
          "button",
        ),
        tableDrag: probe(
          '<div class="react-aria-Table"><div class="react-aria-Row"><button slot="drag" data-focus-visible="true">x</button></div></div>',
          "button",
        ),
      };
    },
    { CANVAS_BINDING },
  );

for (const scale of ["md", "lg", "xl"]) {
  if (scale !== "md") await setRadius(scale);
  // (The theme panel can take the Compare Mode down — put it back.)
  if (!(await page.locator("#previewFrame").count())) {
    await page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first().click();
    await page.waitForTimeout(2500);
  }
  const r = await read();
  const want = Math.round(4 * FACTOR[scale]);
  const px = `${want}px`;
  record(
    `Radius ${scale}: Slider 굵은 트랙 bar · fill 모서리 ${want} (Canvas = Preview)`,
    r.sliderBar.canvas === want && r.sliderBar.dom === px && r.sliderFill.canvas === want && r.sliderFill.dom === px,
    { sliderBar: r.sliderBar, sliderFill: r.sliderFill },
  );
  record(
    `Radius ${scale}: GridList · Table 끌기 손잡이 focus 모서리 ${want}`,
    r.gridListDrag === px && r.tableDrag === px,
    { gridListDrag: r.gridListDrag, tableDrag: r.tableDrag },
  );
  record(`Radius ${scale}: SegmentedControl 선택 표시 테두리 2 (Canvas = Preview)`, r.segmented.canvas === 2 && r.segmented.dom === "2px", r.segmented);
  await page.screenshot({ path: `${OUT}/radius-${scale}.png` });
}
record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
