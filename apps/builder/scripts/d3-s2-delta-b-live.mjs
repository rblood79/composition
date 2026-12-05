// 4단계 2번 묶음 live (2026-12-05, 사용자 결정 「작은 차이 전부 S2」): real Builder (headed Chrome, Compare Mode).
// - NumberField 증감 · ComboBox · DatePicker 버튼 = S2 `controlBorderRadius('sm')` 의 크기별 값 (S · M 4, L · XL 5) ×
//   테마 Radius 배율 — Canvas 가 그리는 모서리와 Preview DOM 이 같은지. template 작성값이 없어 크기를 따라간다.
// - SegmentedControl 선택 표시 = `{radius.lg}` (S2 `'lg'` 10) × 배율 — Radius 다섯 단계에서 Canvas = Preview.
// 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-s2-delta-b-live.mjs <out>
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

const STEP = { S: -1, M: 0, L: 1, XL: 2 };
const FACTOR = { none: 0, sm: 0.5, md: 1, lg: 1.5, xl: 2 };
const smCorner = (size, scale) => Math.round(Math.round(4 * 1.125 ** STEP[size]) * FACTOR[scale]);
const lgCorner = (scale) => Math.round(10 * FACTOR[scale]);
const FIELDS = ["NumberField", "ComboBox", "DatePicker"];
const CANVAS_BINDING = "/src/builder/catalogRuntime/canvasBinding.ts";
const COMMANDS = `/@fs${REPO}/packages/shared/src/catalog/commands/index.ts`;
const ORIGIN_FORK = `/@fs${REPO}/packages/shared/src/catalog/document/originFork.ts`;

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 S2 delta B");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);
for (const label of ["number field", "combo box", "date picker", "segmented control"]) await add(label);
await page.waitForTimeout(2000);

const setSize = (size) =>
  page.evaluate(
    async ({ COMMANDS, FIELDS, size }) => {
      const { setFields } = await import(COMMANDS);
      const workspace = window.__COMPOSITION_CATALOG__.workspace;
      const root = workspace.root;
      const ids = [...root.canvasInputs.values()]
        .filter((r) => FIELDS.includes(root.typeOf(r)))
        // (a record id is its render path — the placed instance is its last step, before the template
        //  position `::…`)
        .map((r) => String(r.id).split("/").pop().split("::")[0]);
      workspace.execute(
        setFields({
          targets: [...new Set(ids)].map((id) => ({ kind: "node", id })),
          props: { size: { kind: "set", value: size } },
        }),
      );
      return ids.length;
    },
    { COMMANDS, FIELDS, size },
  );
const read = () =>
  page.evaluate(
    async ({ CANVAS_BINDING, FIELDS }) => {
      const { catalogCanvasNodeData } = await import(CANVAS_BINDING);
      const root = window.__COMPOSITION_CATALOG__.workspace.root;
      const recs = [...root.canvasInputs.values()];
      const inside = (r, type) => {
        for (let p = root.canvasInputs.get(r.parentId); p; p = root.canvasInputs.get(p.parentId))
          if (root.typeOf(p) === type) return true;
        return false;
      };
      const drawn = (r) => (r ? (catalogCanvasNodeData(root, r.id).box?.borderRadius ?? null) : undefined);
      const doc = document.querySelector("#previewFrame").contentDocument;
      const cs = (el) => (el ? doc.defaultView.getComputedStyle(el).borderTopLeftRadius : null);
      const out = {};
      for (const field of FIELDS) {
        const r = recs.find((x) => root.typeOf(x) === "Button" && inside(x, field));
        out[field] = {
          canvas: drawn(r),
          dom: cs(doc.querySelector(`.react-aria-${field} .react-aria-Button`)),
          fieldButton: r?.derivedProps?.fieldButton,
        };
      }
      const indicator = recs.find((x) => root.typeOf(x) === "SelectionIndicator" && inside(x, "SegmentedControl"));
      out.segmented = {
        canvas: drawn(indicator),
        dom: cs(doc.querySelector(".react-aria-SegmentedControl .react-aria-SelectionIndicator")),
      };
      return out;
    },
    { CANVAS_BINDING, FIELDS },
  );

for (const scale of ["md", "lg"]) {
  if (scale !== "md") await setRadius(scale);
  for (const size of ["S", "M", "L", "XL"]) {
    await setSize(size);
    await page.waitForTimeout(1200);
    const r = await read();
    const want = smCorner(size, scale);
    const bad = FIELDS.filter(
      (f) => r[f].canvas !== want || r[f].dom !== `${want}px` || r[f].fieldButton !== `sm-${size}`,
    );
    record(`Radius ${scale} · ${size}: 필드 버튼 3 곳 = S2 sm 모서리 ${want} (Canvas = Preview)`, bad.length === 0, { want, bad, ...r });
  }
}
await setSize("M");
for (const scale of ["sm", "none", "xl", "md"]) {
  await setRadius(scale);
  const r = await read();
  const want = lgCorner(scale);
  record(
    `Radius ${scale}: SegmentedControl 선택 표시 = {radius.lg} ${want} (Canvas = Preview)`,
    r.segmented.canvas === want && r.segmented.dom === `${want}px`,
    { want, segmented: r.segmented },
  );
}
await page.screenshot({ path: `${OUT}/placed.png` });

// A FieldButton placed on its own, then the Library unlocked (its origins become project copies —
// Codex 종료 리뷰): still the sm M corner 4 on the Canvas and in the Preview.
const unlockedRead = await page.evaluate(
  async ({ COMMANDS, CANVAS_BINDING }) => {
    const { insertNodes } = await import(COMMANDS);
    const { catalogCanvasNodeData } = await import(CANVAS_BINDING);
    const workspace = window.__COMPOSITION_CATALOG__.workspace;
    const id = "project:node:fb-alone";
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: "project:node:home-body" },
        entries: [
          {
            kind: "node",
            id,
            definitionId: "lib:definition:origin-component-fieldbutton",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
    const readOne = () => {
      const root = workspace.root;
      const r = [...root.canvasInputs.values()].find(
        (x) => String(x.id).includes("fb-alone") && root.typeOf(x) === "Button",
      );
      return { fieldButton: r?.derivedProps?.fieldButton ?? null, radius: r ? (catalogCanvasNodeData(root, r.id).box?.borderRadius ?? null) : null };
    };
    const before = readOne();
    workspace.setLibraryUnlocked(true);
    await new Promise((done) => setTimeout(done, 1500));
    const after = readOne();
    return { before, after, unlocked: workspace.isLibraryUnlocked };
  },
  { COMMANDS, CANVAS_BINDING },
);
await page.waitForTimeout(1500);
const unlockedDom = await page.evaluate(() => {
  const doc = document.querySelector("#previewFrame").contentDocument;
  const el = [...doc.querySelectorAll('.react-aria-Button[data-field-button]')].find(
    (b) => !b.closest(".react-aria-NumberField, .react-aria-ComboBox, .react-aria-DatePicker"),
  );
  return el ? { fieldButton: el.getAttribute("data-field-button"), radius: doc.defaultView.getComputedStyle(el).borderTopLeftRadius } : null;
});
record(
  "혼자 놓은 FieldButton — Library 잠금 해제 뒤에도 sm 모서리 4 (Canvas · Preview)",
  unlockedRead.unlocked &&
    unlockedRead.before.radius === 4 &&
    unlockedRead.after.radius === 4 &&
    unlockedRead.after.fieldButton === "sm-M" &&
    unlockedDom?.radius === "4px",
  { ...unlockedRead, dom: unlockedDom },
);

// The Library's own FieldButton sample (no field around it — Codex 종료 리뷰): S2's field button, the sm
// M corner (4) on the Canvas, not the Button pill.
await page.getByRole("button", { name: "Navigator", exact: true }).first().click().catch(() => {});
await page.waitForTimeout(300);
await page.getByRole("tab", { name: "Components", exact: true }).first().click();
await page.waitForTimeout(400);
await page.locator('[data-section-id="navigator-components"] .elementItem', { hasText: /^Library$/ }).first().click();
await page.waitForTimeout(3000);
const sample = await page.evaluate(async ({ CANVAS_BINDING, ORIGIN_FORK }) => {
  const { catalogCanvasNodeData } = await import(CANVAS_BINDING);
  const { catalogPartSource } = await import(ORIGIN_FORK);
  const workspace = window.__COMPOSITION_CATALOG__.workspace;
  const root = workspace.root;
  // (The Library is unlocked by now — its cards draw the origins' project copies.)
  const library = workspace.runtime.graph.library;
  return [...root.canvasInputs.values()]
    .filter(
      (r) =>
        root.typeOf(r) === "Button" &&
        [r.sourceId, ...(r.collapsedSourceIds ?? [])].some(
          (id) => catalogPartSource(library, id) === "lib:template:component-fieldbutton",
        ),
    )
    .map((r) => ({
      id: r.id,
      fieldButton: r.derivedProps?.fieldButton ?? null,
      radius: catalogCanvasNodeData(root, r.id).box?.borderRadius ?? null,
    }));
}, { CANVAS_BINDING, ORIGIN_FORK });
// (the FieldButton card's own sample — not the ComboBox · date picker cards' buttons, nor the page's)
// (drawn ones — a closed dialog's FieldButton, the Gantt task editor's, has no Canvas node)
const standalone = sample.filter(
  (x) => x.radius !== null && !/(combobox|datepicker|daterangepicker|fb-alone)/i.test(x.id),
);
record(
  "Library 의 FieldButton 샘플 = sm 모서리 4 (pill 아님)",
  standalone.length > 0 && standalone.every((x) => x.radius === 4 && x.fieldButton === "sm-M"),
  { standalone: standalone.slice(0, 4), all: sample.length },
);
await page.screenshot({ path: `${OUT}/library.png` });
record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
