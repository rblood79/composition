// control 모서리 토큰 live (2026-12-05 — 사용자 「2단계 모서리 값이 테마의 Radius 배율을 따르게」): real Builder
// (headed Chrome, Compare Mode). TextField · Select · NumberField · Checkbox · ToggleButtonGroup · ActionButton 을
// 놓고 Themes 패널 Radius 를 md → sm → lg → none → md 로 바꾸며, Preview DOM 의 border-radius 와 Canvas record 의
// 모서리가 S2 식 × 배율 (반 올림) 과 같은지 본다. 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/control-radius-theme-live.mjs <out> [--discover]
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT = process.argv[2];
const DISCOVER = process.argv.includes("--discover");
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
// (The saved auth session goes only to a local dev server — never to another origin.)
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(BASE))
  throw new Error(`BUILDER_URL must be a local dev server (http://localhost:<port>), got ${BASE}`);
const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
const errors = [];
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 2500)}\n`,
  );
};
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`);
});
async function addFromPalette(label) {
  const search = page.getByLabel("Search components");
  if (!(await search.isVisible().catch(() => false)))
    await page.getByRole("button", { name: "Components", exact: true }).first().click();
  await search.fill(label);
  await page.waitForTimeout(300);
  await page
    .locator(".list-item", { hasText: new RegExp(`^${label}$`, "i") })
    .first()
    .click();
  await page.waitForTimeout(900);
  await page.keyboard.press("Escape");
}

// S2 control 모서리 (배율 전) — default 8 × 1.125^단계, sm 4 × 1.125^단계.
const STEP = { XS: -2, S: -1, M: 0, L: 1, XL: 2 };
const FACTOR = { none: 0, sm: 0.5, md: 1, lg: 1.5, xl: 2 };
const corner = (size, scale, kind = "default") =>
  Math.round(Math.round((kind === "sm" ? 4 : 8) * 1.125 ** STEP[size]) * FACTOR[scale]);

const CANVAS_BINDING = "/src/builder/catalogRuntime/canvasBinding.ts";
// Canvas = the node data the painter receives (`catalogCanvasNodeData` — the independent oracle, no paint
//   memo): `box.borderRadius` of each drawn box.
const read = () =>
  page.evaluate(
    async ({ CANVAS_BINDING }) => {
      const { catalogCanvasNodeData } = await import(CANVAS_BINDING);
      const root = window.__COMPOSITION_CATALOG__.workspace.root;
      const recs = [...root.canvasInputs.values()];
      const inside = (r, type) => {
        for (let p = root.canvasInputs.get(r.parentId); p; p = root.canvasInputs.get(p.parentId))
          if (root.typeOf(p) === type) return true;
        return false;
      };
      const first = (type, pred = () => true) =>
        recs.find((r) => root.typeOf(r) === type && pred(r));
      const drawn = (r) =>
        r ? (catalogCanvasNodeData(root, r.id).box?.borderRadius ?? null) : undefined;
      const doc = document.querySelector("#previewFrame").contentDocument;
      const cs = (sel, prop = "borderTopLeftRadius") => {
        const el = doc.querySelector(sel);
        return el ? doc.defaultView.getComputedStyle(el)[prop] : null;
      };
      return {
        canvas: {
          textFieldBox: drawn(first("Group", (r) => inside(r, "TextField"))),
          numberBox: drawn(first("Group", (r) => inside(r, "NumberField"))),
          numberStepper: drawn(first("Button", (r) => inside(r, "NumberField"))),
          selectButton: drawn(first("Button", (r) => inside(r, "Select"))),
          comboButton: drawn(first("Button", (r) => inside(r, "ComboBox"))),
          checkbox: drawn(
            first("CheckboxIndicator", (r) => !inside(r, "ListBoxItem") && !inside(r, "ListBox")),
          ),
          actionButton: drawn(first("ActionButton", (r) => !inside(r, "ToggleButtonGroup"))),
          toggleFirst: drawn(first("ToggleButton", (r) => r.derivedProps?._actionFirst)),
        },
        dom: {
          textFieldBox: cs(".react-aria-TextField .react-aria-Group"),
          numberBox: cs(".react-aria-NumberField .react-aria-Group"),
          numberStepper: cs(".react-aria-NumberField .react-aria-Button"),
          selectButton: cs(".react-aria-Select [data-field-button]"),
          comboButton: cs(".react-aria-ComboBox .react-aria-Button"),
          checkbox: cs(".react-aria-Checkbox .checkbox"),
          actionButton: cs(".react-aria-ActionButton:not(.react-aria-ToggleButtonGroup *)"),
          toggleFirst: cs(".react-aria-ToggleButtonGroup .react-aria-ToggleButton"),
        },
      };
    },
    { CANVAS_BINDING },
  );

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("Control radius theme");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);

for (const label of ["text field", "select", "number field", "combo box", "checkbox", "toggle button group", "action button"])
  await addFromPalette(label);
await page.waitForTimeout(2000);

if (DISCOVER) {
  const dump = await page.evaluate(() => {
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    return [...root.canvasInputs.values()].map((r) => ({
      type: root.typeOf(r),
      visualKeys: Object.keys(r.visual ?? {}),
      radius: r.visual?.radius,
      derived: r.derivedProps,
      size: r.props?.size,
    }));
  });
  writeFileSync(`${OUT}/discover.json`, JSON.stringify(dump, null, 2));
  const buttons = await page.getByRole("button").evaluateAll((els) =>
    els.map((e) => e.getAttribute("aria-label") || e.textContent?.trim()).filter(Boolean).slice(0, 80),
  );
  writeFileSync(`${OUT}/buttons.json`, JSON.stringify(buttons, null, 2));
  process.stdout.write(JSON.stringify(await read(), null, 2) + "\n");
  await browser.close();
  process.exit(0);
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

let firstPass = true;
for (const scale of ["md", "sm", "lg", "xl", "none", "md"]) {
  if (!firstPass) await setRadius(scale);
  firstPass = false;
  const r = await read();
  const px = (n) => `${n}px`;
  const want = {
    textFieldBox: corner("M", scale),
    numberBox: corner("M", scale),
    numberStepper: corner("M", scale, "sm"), // Button rule `field-button` `sm-M` (2026-12-05 — template 작성값 제거)
    selectButton: corner("M", scale),
    comboButton: corner("M", scale, "sm"), // Button rule `field-button` `sm-M`
    checkbox: corner("M", scale, "sm"),
    actionButton: corner("M", scale),
    toggleFirst: corner("M", scale),
  };
  const bad = Object.keys(want).filter(
    (k) => r.canvas[k] !== want[k] || r.dom[k] !== px(want[k]),
  );
  const pass = bad.length === 0;
  record(`Radius ${scale}: 8 자리 Canvas = Preview = S2 식 × 배율`, pass, { bad, want, ...r });
}
record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((r) => r.pass) ? 0 : 1;
