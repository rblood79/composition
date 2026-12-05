// 4단계 1번 묶음 live (2026-12-05, 사용자 결정 「작은 차이 전부 S2」): rule 글자만 바꾼 S2 값이 Preview 에
// 닿는지 본다 — accent focus ring → focus-ring 색 · 폭 변수, Calendar 칸 focus 위치 (기본 −2 · 선택 +2),
// Table 루트 focus 위치 +2 · Tree 루트 −2, Tree 항목 hover · 누름 = `gray-25` 에 `gray-900` 7%, Card footer gap 8,
// DateRangePicker 대시 좌우 2 (Canvas 상자 폭과 같이). focus · hover 는 RAC 가 다는 data 속성을 손으로 달아
// 생성 시트의 상태 가지를 읽는다. 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-s2-delta-a-live.mjs <out>
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
// (The saved auth session goes only to a local dev server — never to another origin.)
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(BASE))
  throw new Error(`BUILDER_URL must be a local dev server (http://localhost:<port>), got ${BASE}`);
const state = JSON.parse(readFileSync(`${process.cwd()}/apps/builder/scripts/.auth-session.json`, "utf8"));
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({ storageState: state, viewport: { width: 1600, height: 1000 } });
const page = await context.newPage();
const errors = [];
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1500)}\n`);
};
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 S2 delta A");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);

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
for (const label of ["calendar", "tree", "table", "card", "date range picker"]) await add(label);
await page.waitForTimeout(2500);

const read = await page.evaluate(() => {
  const doc = document.querySelector("#previewFrame").contentDocument;
  const win = doc.defaultView;
  // (the theme's focus-ring · fg-emphasis as the browser resolves them, through a probe element)
  const probe = doc.createElement("div");
  doc.querySelector(".react-aria-Tree").parentElement.appendChild(probe);
  const colorOf = (value) => {
    probe.style.color = value;
    return win.getComputedStyle(probe).color;
  };
  const focusRing = colorOf("var(--focus-ring)");
  const accent = colorOf("var(--accent)");
  const treeHover = (() => {
    probe.style.backgroundColor = "color-mix(in srgb, var(--fg-emphasis) 7%, var(--bg))";
    return win.getComputedStyle(probe).backgroundColor;
  })();
  probe.remove();
  // (transitions off while reading — a state's background would read at its transition's start)
  const withAttrs = (el, attrs, read) => {
    const transition = el.style.transition;
    el.style.transition = "none";
    for (const a of attrs) el.setAttribute(a, "true");
    const cs = win.getComputedStyle(el);
    const out = read(cs);
    for (const a of attrs) el.removeAttribute(a);
    el.style.transition = transition;
    return out;
  };
  const ring = (cs) => ({ color: cs.outlineColor, width: cs.outlineWidth, style: cs.outlineStyle, offset: cs.outlineOffset });
  const cell = doc.querySelector(".react-aria-Calendar .react-aria-CalendarCell:not([data-outside-month])");
  const tree = doc.querySelector(".react-aria-Tree");
  const treeItem = doc.querySelector(".react-aria-TreeItem");
  const table = doc.querySelector(".react-aria-Table");
  const row = doc.querySelector(".react-aria-Table .react-aria-Row");
  const footer = doc.querySelector(".react-aria-Card > .react-aria-Footer");
  const dash = doc.querySelector(".react-aria-DateRangePicker .react-aria-Group > .react-aria-Text");
  return {
    focusRing,
    accent,
    treeHoverExpected: treeHover,
    calendarCell: withAttrs(cell, ["data-focus-visible"], ring),
    calendarCellSelected: withAttrs(cell, ["data-focus-visible", "data-selected"], ring),
    tree: withAttrs(tree, ["data-focus-visible"], ring),
    treeItemFocus: withAttrs(treeItem, ["data-focus-visible"], ring),
    treeItemHover: withAttrs(treeItem, ["data-hovered"], (cs) => cs.backgroundColor),
    treeItemPressed: withAttrs(treeItem, ["data-pressed"], (cs) => cs.backgroundColor),
    table: withAttrs(table, ["data-focus-visible"], ring),
    tableDrop: withAttrs(table, ["data-drop-target"], ring),
    row: withAttrs(row, ["data-focus-visible"], ring),
    footerGap: footer ? win.getComputedStyle(footer).columnGap : null,
    dash: dash
      ? {
          paddingLeft: win.getComputedStyle(dash).paddingLeft,
          paddingRight: win.getComputedStyle(dash).paddingRight,
          width: dash.getBoundingClientRect().width,
        }
      : null,
  };
});
const canvas = await page.evaluate(() => {
  const root = window.__COMPOSITION_CATALOG__.workspace.root;
  const sep = [...root.canvasInputs.values()].find((r) => String(r.id).endsWith("component-daterangepicker__2_sep"));
  const g = sep ? root.getGeometry([sep.id]).get(sep.id) : undefined;
  return { sepWidth: g?.width ?? null };
});

const r = read;
const ringOk = (x, offset) => x.color === r.focusRing && x.width === "2px" && x.style === "solid" && x.offset === offset;
record("focus-ring 색이 accent 와 다른 단 (accent 800 · 900)", r.focusRing !== r.accent, { focusRing: r.focusRing, accent: r.accent });
record("Calendar 칸 focus — 기본 −2 · 선택 +2, focus-ring 색", ringOk(r.calendarCell, "-2px") && ringOk(r.calendarCellSelected, "2px"), { cell: r.calendarCell, selected: r.calendarCellSelected });
record("Table 루트 focus +2 · Tree 루트 −2, focus-ring 색", ringOk(r.tree, "-2px") && ringOk(r.table, "2px"), { tree: r.tree, table: r.table });
record("Table drop target · 행 · Tree 항목 focus = focus-ring 색", r.tableDrop.color === r.focusRing && r.row.color === r.focusRing && r.treeItemFocus.color === r.focusRing, { drop: r.tableDrop, row: r.row, item: r.treeItemFocus });
record("Tree 항목 hover · 누름 = gray-25 (bg) 에 gray-900 (fg-emphasis) 7%", r.treeItemHover === r.treeHoverExpected && r.treeItemPressed === r.treeHoverExpected, { hover: r.treeItemHover, pressed: r.treeItemPressed, expected: r.treeHoverExpected });
record("Card footer gap 8", r.footerGap === "8px", { footerGap: r.footerGap });
record(
  "DateRangePicker 대시 좌우 2 · Canvas 폭 = DOM 폭",
  r.dash?.paddingLeft === "2px" && r.dash?.paddingRight === "2px" && Math.abs((canvas.sepWidth ?? 0) - r.dash.width) < 1,
  { dom: r.dash, canvas },
);
await page.screenshot({ path: `${OUT}/placed.png` });
record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors, read, canvas }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
