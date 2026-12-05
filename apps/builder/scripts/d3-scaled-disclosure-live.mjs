// D3 3단계 live — Disclosure 제목 행 (2026-12-05): real Builder (headed Chrome, Compare Mode).
// S2 `Disclosure.tsx` `buttonStyles`: minHeight (size × density) · paddingX = gap = minHeight × 3/8 − 1px ·
// paddingY = (minHeight − 1lh) / 2. 데스크톱: Canvas = Preview DOM = 종전 px. 터치 (Preview 뿌리
// `data-catalog-touch`): DOM 높이 · 여백 = 같은 식에 높이 × 1.25 (S2 `--s2-scale`), 줄은 터치 글자의 줄.
// Canvas 는 데스크톱만 그린다 (사용자 결정 7). 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-scaled-disclosure-live.mjs <out>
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
await page.keyboard.type("D3 scaled Disclosure");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);
for (const label of ["disclosure"]) await add(label);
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
    () => document.querySelector("#previewFrame")?.contentDocument?.querySelector(".react-aria-Disclosure .react-aria-Button[slot='trigger']"),
    null,
    { timeout: 15000 },
  );
  return page.evaluate(() => {
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    const records = [...root.canvasInputs.values()];
    const trigger = records.find((r) => root.typeOf(r) === "Button" && r.props.slot === "trigger");
    const doc = document.querySelector("#previewFrame").contentDocument;
    const el = doc.querySelector(".react-aria-Disclosure .react-aria-Button[slot='trigger']");
    const cs = doc.defaultView.getComputedStyle(el);
    return {
      canvasHeight: trigger ? root.getGeometry([trigger.id]).get(trigger.id).height : null,
      domHeight: el.getBoundingClientRect().height,
      minHeight: parseFloat(cs.minHeight),
      paddingTop: parseFloat(cs.paddingTop),
      paddingLeft: parseFloat(cs.paddingLeft),
      gap: parseFloat(cs.columnGap),
      lineHeight: parseFloat(cs.lineHeight),
    };
  });
};

const HEIGHTS = {
  S: { compact: 18, regular: 24, spacious: 32 },
  M: { compact: 24, regular: 32, spacious: 40 },
  L: { compact: 32, regular: 40, spacious: 48 },
  XL: { compact: 40, regular: 48, spacious: 56 },
};
const near = (a, b) => Math.abs(a - b) < 0.02;
for (const [size, densities] of Object.entries(HEIGHTS))
  for (const [density, h] of Object.entries(densities)) {
    await setProps(["Disclosure"], { size, density });
    await page.waitForTimeout(1200);
    await touch(false);
    await page.waitForTimeout(200);
    const desktop = await read();
    await touch(true);
    await page.waitForTimeout(300);
    const touched = await read();
    await touch(false);
    // S2: minHeight · paddingX = gap = minHeight × 3/8 − 1 · paddingY = (minHeight − 1lh) / 2 (floor-free).
    const want = (scale, lh) => ({
      minHeight: h * scale,
      paddingLeft: (h * scale * 3) / 8 - 1,
      paddingTop: Math.max(0, (h * scale - lh) / 2),
    });
    const d = want(1, desktop.lineHeight);
    const t = want(1.25, touched.lineHeight);
    const ok =
      desktop.canvasHeight === h &&
      near(desktop.domHeight, h) &&
      near(desktop.minHeight, d.minHeight) &&
      near(desktop.paddingLeft, d.paddingLeft) &&
      near(desktop.gap, d.paddingLeft) &&
      near(desktop.paddingTop, d.paddingTop) &&
      near(touched.minHeight, t.minHeight) &&
      near(touched.paddingLeft, t.paddingLeft) &&
      near(touched.gap, t.paddingLeft) &&
      near(touched.paddingTop, t.paddingTop) &&
      near(touched.domHeight, h * 1.25);
    record(`Disclosure ${size} ${density}: 데스크톱 ${h} (Canvas = Preview) · 터치 × 1.25`, ok, { desktop, touched, want: { d, t } });
  }
await page.screenshot({ path: `${OUT}/disclosure.png` });
record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
