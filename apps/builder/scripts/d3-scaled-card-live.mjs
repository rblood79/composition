// D3 3단계 live — Card 폭 · ProductCard 썸네일 (2026-12-06): real Builder (headed Chrome, Compare Mode).
// S2 `Card.tsx`: `width` XS 112 · S 192 · M 240 · L 320 · XL 400, ProductCard thumbnail `size` 24 · 36 · 40 · 44 ·
// 56 (sizing numbers) — the thumbnail right after the preview moves up half its side (`calc(self(height) / -2)`).
// 데스크톱: Canvas = Preview DOM = 종전 px. 터치 (Preview 뿌리 `data-catalog-touch`): DOM 폭 · 썸네일 · 겹침 × 1.25.
// Canvas 는 데스크톱만 그린다 (사용자 결정 7). 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-scaled-card-live.mjs <out>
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

const COMMANDS = `/@fs${REPO}/packages/shared/src/catalog/commands/index.ts`;

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 scaled Card");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);
for (const label of ["card", "product card"]) await add(label);
await page.waitForTimeout(1500);

/** Set props on every placed instance of the given types (the record id's last step). */
const setProps = (types, props) =>
  page.evaluate(
    async ({ COMMANDS, types, props }) => {
      const { setFields } = await import(COMMANDS);
      const workspace = window.__COMPOSITION_CATALOG__.workspace;
      const root = workspace.root;
      const ids = [...root.canvasInputs.values()]
        .filter((r) => types.includes(root.typeOf(r)))
        .map((r) => String(r.id).split("/").pop().split("::")[0]);
      workspace.execute(
        setFields({
          targets: [...new Set(ids)].map((id) => ({ kind: "node", id })),
          props: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, { kind: "set", value: v }])),
        }),
      );
    },
    { COMMANDS, types, props },
  );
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



const read = async () => {
  await page.waitForFunction(
    () => document.querySelector("#previewFrame")?.contentDocument?.querySelectorAll(".react-aria-Card").length >= 2,
    null,
    { timeout: 15000 },
  );
  return page.evaluate(() => {
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    const records = [...root.canvasInputs.values()];
    const geometry = (r) => root.getGeometry([r.id]).get(r.id);
    const cards = records.filter((r) => root.typeOf(r) === "Card");
    const thumbRecord = records.find((r) => root.typeOf(r) === "Image" && r.props.slot === "thumbnail");
    const plainRecord = cards.find((c) => !records.some((r) => r.parentId === c.id && root.typeOf(r) === "Image" && r.props.slot === "thumbnail"));
    const doc = document.querySelector("#previewFrame").contentDocument;
    const domCards = [...doc.querySelectorAll(".react-aria-Card")];
    const domProduct = domCards.find((c) => c.querySelector(":scope > .react-aria-Image"));
    const domPlain = domCards.find((c) => c !== domProduct);
    // (The thumbnail is the S2 Image box right after the preview — its \`slot\` goes to the \`img\`.)
    const thumb = domProduct.querySelector(":scope > .react-aria-Image");
    const preview = domProduct.querySelector(":scope > .react-aria-CardPreview");
    const thumbRect = thumb.getBoundingClientRect();
    const previewRect = preview.getBoundingClientRect();
    return {
      canvasCardWidth: plainRecord ? geometry(plainRecord).width : null,
      canvasThumb: thumbRecord ? geometry(thumbRecord).width : null,
      domCardWidth: domPlain.getBoundingClientRect().width,
      domProductWidth: domProduct.getBoundingClientRect().width,
      domThumb: thumbRect.width,
      domThumbHeight: thumbRect.height,
      domOverlap: previewRect.bottom - thumbRect.top,
    };
  });
};

const WIDTH = { XS: 112, S: 192, M: 240, L: 320, XL: 400 };
const THUMB = { XS: 24, S: 36, M: 40, L: 44, XL: 56 };
const near = (a, b) => Math.abs(a - b) < 0.6;
for (const size of Object.keys(WIDTH)) {
  await setProps(["Card"], { size });
  await page.waitForTimeout(1200);
  await touch(false);
  await page.waitForTimeout(200);
  const desktop = await read();
  await touch(true);
  await page.waitForTimeout(300);
  const touched = await read();
  await touch(false);
  const w = WIDTH[size];
  const s = THUMB[size];
  record(
    `Card ${size}: 폭 ${w} (Canvas = Preview) · 터치 × 1.25`,
    desktop.canvasCardWidth === w &&
      near(desktop.domCardWidth, w) &&
      near(desktop.domProductWidth, w) &&
      near(touched.domCardWidth, w * 1.25) &&
      near(touched.domProductWidth, w * 1.25),
    { desktop, touched },
  );
  record(
    `ProductCard ${size}: 썸네일 ${s} · 미리보기 위로 절반 (Canvas = Preview) · 터치 × 1.25`,
    desktop.canvasThumb === s &&
      near(desktop.domThumb, s) &&
      near(desktop.domThumbHeight, s) &&
      near(desktop.domOverlap, s / 2) &&
      near(touched.domThumb, s * 1.25) &&
      near(touched.domThumbHeight, s * 1.25) &&
      near(touched.domOverlap, (s * 1.25) / 2),
    { desktop, touched },
  );
}
await page.screenshot({ path: `${OUT}/card.png` });
record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
