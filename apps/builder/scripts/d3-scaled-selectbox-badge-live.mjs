// D3 3단계 live — SelectBox 치수 · LabeledValue 값 폭 · ActionButton 배지 (2026-12-06): real Builder (headed Chrome).
// S2 `SelectBoxGroup.tsx` (170 · 368 · 144 · 188 · 80 · 240 · 480 · group tracks), `fieldInput()` `--defaultWidth`
// (192 · 208 · 224 · 240), `NotificationBadge.tsx` height S 12 · M 1lh · L 16 · XL 18 (pill, double-digit
// `edge-to-text`) — sizing numbers. 데스크톱: Canvas = Preview DOM = 종전 px. 터치 (Preview 뿌리
// `data-catalog-touch`): DOM × 1.25 (M 배지는 터치 글자의 줄). 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-scaled-selectbox-badge-live.mjs <out>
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

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 scaled SelectBox badge");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);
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
  for (const type of ["SelectBoxGroup", "LabeledValue", "ActionButton"]) {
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
record("palette insert SelectBoxGroup · LabeledValue · ActionButton", inserted.every((x) => !x.includes(":")), inserted);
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
const COMMANDS = `/@fs${REPO}/packages/shared/src/catalog/commands/index.ts`;

const read = () =>
  page.evaluate(() => {
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    const records = [...root.canvasInputs.values()];
    const box = (type, pick = () => true) => {
      const r = records.find((x) => root.typeOf(x) === type && pick(x));
      return r ? root.getGeometry([r.id]).get(r.id) : null;
    };
    const doc = document.querySelector("#previewFrame").contentDocument;
    const rect = (sel) => doc.querySelector(sel)?.getBoundingClientRect() ?? null;
    const cs = (sel) => {
      const el = doc.querySelector(sel);
      return el ? doc.defaultView.getComputedStyle(el) : null;
    };
    const value = records.find((x) => root.typeOf(x) === "Text" && x.props.slot === "value" && root.typeOf(root.canvasInputs.get(x.parentId) ?? {}) === "LabeledValue");
    return {
      canvasBox: box("SelectBox"),
      domBox: rect(".react-aria-SelectBox"),
      domBoxCs: (() => { const s = cs(".react-aria-SelectBox"); return s ? { minWidth: s.minWidth, maxWidth: s.maxWidth, minHeight: s.minHeight, maxHeight: s.maxHeight, width: s.width } : null; })(),
      domTracks: cs(".react-aria-SelectBoxGroup")?.gridTemplateColumns ?? null,
      canvasValue: value ? root.getGeometry([value.id]).get(value.id)?.width ?? null : null,
      domValueIntrinsic: cs('.react-aria-LabeledValue > .react-aria-Text[slot="value"]')?.containIntrinsicWidth ?? null,
      canvasBadge: box("Badge"),
      domBadge: rect(".react-aria-ActionButton .react-aria-Badge"),
      domBadgeCs: (() => { const s = cs(".react-aria-ActionButton .react-aria-Badge"); return s ? { radius: s.borderTopLeftRadius, padL: s.paddingLeft, line: s.lineHeight } : null; })(),
      place: (() => {
        const button = doc.querySelector(".react-aria-ActionButton");
        const badge = button?.querySelector(".react-aria-Badge");
        if (!button || !badge) return null;
        const b = button.getBoundingClientRect();
        const r = badge.getBoundingClientRect();
        return {
          buttonTop: b.top,
          buttonHeight: b.height,
          line: parseFloat(doc.defaultView.getComputedStyle(button).lineHeight),
          badgeCentreY: r.top + r.height / 2,
          marginTop: badge.style.marginTop,
          hasIcon: !!button.querySelector(":scope > .react-aria-Icon, :scope > svg"),
        };
      })(),
    };
  });

const near = (a, b, e = 0.6) => a != null && Math.abs(a - b) < e;
const both = async () => {
  await touch(false);
  await page.waitForTimeout(300);
  const desktop = await read();
  await touch(true);
  await page.waitForTimeout(400);
  const touched = await read();
  await touch(false);
  return { desktop, touched };
};

// SelectBox — vertical (S2 170 square) · horizontal (368 wide, 80 · 240 high bounds).
for (const [orientation, w] of [["vertical", 170], ["horizontal", 368]]) {
  await setProps(["SelectBoxGroup"], { orientation });
  await page.waitForTimeout(1500);
  const { desktop, touched } = await both();
  const ok =
    near(desktop.canvasBox?.width, Math.min(w, desktop.canvasBox?.width ?? 0) ) &&
    near(desktop.domBox?.width, desktop.canvasBox?.width) &&
    (orientation === "vertical"
      ? near(desktop.domBox?.height, 170) && near(desktop.canvasBox?.height, 170) && near(touched.domBox?.width, 212.5) && near(touched.domBox?.height, 212.5) &&
        touched.domBoxCs?.minWidth === "180px" && touched.domBoxCs?.maxHeight === "212.5px" &&
        // (The group's tracks follow the boxes — S2 `--select-box-group-width` · `-min-width`.)
        /^170px /.test(desktop.domTracks ?? "") && /^212\.5px /.test(touched.domTracks ?? "")
      : touched.domBoxCs?.minWidth === "235px" && touched.domBoxCs?.minHeight === "100px" && touched.domBoxCs?.maxHeight === "300px" &&
        desktop.domBoxCs?.minWidth === "188px" && desktop.domBoxCs?.maxHeight === "240px" &&
        /^368px /.test(desktop.domTracks ?? "") && /^460px /.test(touched.domTracks ?? ""));
  record(`SelectBox ${orientation}: 데스크톱 Canvas = Preview · 터치 × 1.25`, ok, { desktop: { canvas: desktop.canvasBox, dom: desktop.domBox, cs: desktop.domBoxCs, tracks: desktop.domTracks }, touched: { dom: touched.domBox, cs: touched.domBoxCs, tracks: touched.domTracks } });
}

// A phone-wide Preview frame (360) on touch: a horizontal SelectBox stays within its group (S2 `maxWidth:
// min(100%, …)` · the track's `min(<width>, 100%)`), no overflow.
await page.evaluate(() => {
  const frame = document.querySelector("#previewFrame");
  frame.dataset.d3Width = frame.style.width;
  frame.style.width = "360px";
});
await page.waitForTimeout(500);
await touch(true);
await page.waitForFunction(
  () => document.querySelector("#previewFrame")?.contentDocument?.querySelector(".react-aria-SelectBoxGroup .react-aria-SelectBox"),
  null,
  { timeout: 15000 },
);
await page.waitForTimeout(400);
const narrow = await page.evaluate(() => {
  const doc = document.querySelector("#previewFrame").contentDocument;
  const group = doc.querySelector(".react-aria-SelectBoxGroup").getBoundingClientRect();
  const boxes = [...doc.querySelectorAll(".react-aria-SelectBox")].map((el) => el.getBoundingClientRect());
  return { viewport: doc.defaultView.innerWidth, group: { left: group.left, right: group.right }, boxes: boxes.map((b) => ({ left: b.left, right: b.right, width: b.width })), scroll: doc.documentElement.scrollWidth };
});
await touch(false);
await page.evaluate(() => {
  const frame = document.querySelector("#previewFrame");
  frame.style.width = frame.dataset.d3Width ?? "";
});
await page.waitForTimeout(1500);
record(
  "폭 360 화면 · 터치: 가로 SelectBox 가 그룹 · 화면 안 (넘침 없음)",
  narrow.viewport === 360 &&
    narrow.boxes.length > 0 &&
    narrow.boxes.every((b) => b.left >= narrow.group.left - 0.5 && b.right <= narrow.group.right + 0.5 && b.right <= 360.5),
  narrow,
);

// LabeledValue — the value's intrinsic width (S2 `--defaultWidth` S 192 · M 208 · L 224 · XL 240).
for (const [size, w] of [["S", 192], ["M", 208], ["L", 224], ["XL", 240]]) {
  await setProps(["LabeledValue"], { size });
  await page.waitForTimeout(1000);
  await page.waitForFunction(
    () => document.querySelector("#previewFrame")?.contentDocument?.querySelector('.react-aria-LabeledValue > .react-aria-Text[slot="value"]'),
    null,
    { timeout: 15000 },
  );
  const { desktop, touched } = await both();
  record(
    `LabeledValue ${size}: 값 기본 폭 ${w} · 터치 ${w * 1.25}`,
    desktop.domValueIntrinsic === `${w}px` && touched.domValueIntrinsic === `${w * 1.25}px`,
    { desktop: [desktop.canvasValue, desktop.domValueIntrinsic], touched: touched.domValueIntrinsic },
  );
}

// ActionButton count badge — S 12 · M 1lh (the `text-2xs` line: desktop 14) · L 16 · XL 18, a pill, double-digit padding height × 3/8.
await setProps(["ActionButton"], { badge: 12 });
await page.waitForTimeout(1200);
for (const [size, h, th] of [["S", 12, 15], ["M", 14, null], ["L", 16, 20], ["XL", 18, 22.5]]) {
  await setProps(["ActionButton"], { size });
  await page.waitForTimeout(1000);
  const { desktop, touched } = await both();
  const t = th ?? touched.domBadge?.height;
  const ok =
    near(desktop.canvasBadge?.height, h) &&
    near(desktop.domBadge?.height, h) &&
    desktop.domBadgeCs?.radius === `${h / 2}px` &&
    near(parseFloat(desktop.domBadgeCs?.padL), (h * 3) / 8, 0.05) &&
    (th === null ? touched.domBadge?.height > h : near(touched.domBadge?.height, th)) &&
    near(parseFloat(touched.domBadgeCs?.radius), t / 2, 0.05) &&
    near(parseFloat(touched.domBadgeCs?.padL), (t * 3) / 8, 0.05);
  // (Its place follows the touch button: the badge's centre on the icon's top — (button − line) / 2 — and
  //  its inline place is the device formula, not px.)
  // (A words-only button — the palette's — S2 `--badgeTop: 0`: the centre on the button's top edge; with an
  //  icon, on the icon's top — (button − line) / 2.)
  const centreOk = (r) =>
    r.place &&
    near(r.place.badgeCentreY - r.place.buttonTop, r.place.hasIcon ? (r.place.buttonHeight - r.place.line) / 2 : 0, 0.6) &&
    !/^-?\d+(\.\d+)?px$/.test(r.place.marginTop);
  record(`ActionButton ${size} 배지 자리: S2 자리에 중심 (데스크톱 · 터치, inline 은 기기 식)`, centreOk(desktop) && centreOk(touched), { desktop: desktop.place, touched: touched.place });
  record(`ActionButton ${size} 배지: 데스크톱 ${h} (Canvas = Preview) · 터치 ${th ?? "글자 줄"} · 모서리 = 높이 / 2`, ok, { desktop: { canvas: desktop.canvasBadge, dom: desktop.domBadge, cs: desktop.domBadgeCs }, touched: { dom: touched.domBadge, cs: touched.domBadgeCs } });
}

await page.screenshot({ path: `${OUT}/selectbox-badge.png` });
record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
