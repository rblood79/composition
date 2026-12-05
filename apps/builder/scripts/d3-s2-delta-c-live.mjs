// 4단계 3번 묶음 live (2026-12-05, 사용자 결정 「S2 식으로」 · 「작은 차이 전부 S2」 · 「S2 값으로」): real Builder
// (headed Chrome, Compare Mode — Canvas record geometry vs the Preview DOM).
// - CheckboxGroup · RadioGroup 항목 사이: 세로 = control 높이 − 항목 글자 줄 (S 8 · M 14 · L 20 · XL 26), 가로 16.
// - SideNav 행 아이콘 뒤 = S2 `text-to-visual` 6 · SideNavHeader 시작 여백 = `edge-to-text` 6.
// - 세로 Tab 최소 높이 regular 48 · compact 32 (가로 Tab 48 그대로).
// 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-s2-delta-c-live.mjs <out>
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

const COMMANDS = `/@fs${REPO}/packages/shared/src/catalog/commands/index.ts`;

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 S2 delta C");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);
for (const label of ["checkbox group", "radio group", "side nav", "tabs"]) await add(label);
await page.waitForTimeout(2000);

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
      return ids.length;
    },
    { COMMANDS, types, props },
  );

const GROUPS = { CheckboxGroup: "Checkbox", RadioGroup: "Radio" };
const readGroups = () =>
  page.evaluate((GROUPS) => {
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    const recs = [...root.canvasInputs.values()];
    const doc = document.querySelector("#previewFrame").contentDocument;
    const out = {};
    for (const [group, item] of Object.entries(GROUPS)) {
      const owner = recs.find((r) => root.typeOf(r) === group);
      const inGroup = (r) => {
        for (let p = root.canvasInputs.get(r.parentId); p; p = root.canvasInputs.get(p.parentId))
          if (p.id === owner?.id) return true;
        return false;
      };
      const items = recs.filter((r) => root.typeOf(r) === item && inGroup(r)).slice(0, 2);
      const geometry = root.getGeometry(items.map((r) => r.id));
      const [a, b] = items.map((r) => geometry.get(r.id));
      const el = doc.querySelector(`.react-aria-${group}`);
      const [da, db] = [...(el?.querySelectorAll(`.react-aria-${item}`) ?? [])];
      out[group] = {
        canvas: a && b ? { y: +(b.y - a.y - a.height).toFixed(2), x: +(b.x - a.x - a.width).toFixed(2) } : null,
        dom:
          da && db
            ? {
                y: db.offsetTop - da.offsetTop - da.offsetHeight,
                x: db.offsetLeft - da.offsetLeft - da.offsetWidth,
              }
            : null,
        size: el?.getAttribute("data-size") ?? null,
      };
    }
    return out;
  }, GROUPS);

const WANT_V = { S: 8, M: 14, L: 20, XL: 26 };
for (const orientation of ["vertical", "horizontal"]) {
  await setProps(Object.keys(GROUPS), { orientation });
  for (const size of ["S", "M", "L", "XL"]) {
    await setProps(Object.keys(GROUPS), { size });
    await page.waitForTimeout(1200);
    const r = await readGroups();
    const axis = orientation === "vertical" ? "y" : "x";
    const want = orientation === "vertical" ? WANT_V[size] : 16;
    const bad = Object.keys(GROUPS).filter(
      (g) => !r[g].canvas || !r[g].dom || Math.abs(r[g].canvas[axis] - want) > 0.5 || r[g].dom[axis] !== want,
    );
    record(`CheckboxGroup · RadioGroup ${orientation} ${size} 항목 간격 ${want} (Canvas = Preview)`, bad.length === 0, r);
  }
}
await page.screenshot({ path: `${OUT}/groups.png` });

// SideNav — the row icon's end margin and the header's start padding. The palette's SideNav has no header:
// a second panel with a section header (the G3 SideNav fixture's shape — `sideNavHeaderType.test.tsx`) goes
// in the page body beside it.
const inserted = await page.evaluate(async ({ COMMANDS }) => {
  const { insertNodes } = await import(COMMANDS);
  const workspace = window.__COMPOSITION_CATALOG__.workspace;
  const root = workspace.root;
  // (The page body = the placed CheckboxGroup's parent.)
  const group = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "CheckboxGroup");
  const body = String(group.parentId).split("/").pop().split("::")[0];
  const set = (value) => ({ kind: "set", value });
  const node = (id, definitionId, children, extra = {}) => ({
    kind: "node",
    id,
    definitionId,
    children,
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
    ...extra,
  });
  const P = "project:node:live-c-";
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: body },
      entries: [
        node(`${P}panel`, "lib:definition:type-SideNavPanel", [`${P}nav`], { props: { "aria-label": set("Side navigation") } }),
        node(`${P}nav`, "lib:definition:type-SideNav", [`${P}section`], { props: { "aria-label": set("Docs") } }),
        node(`${P}section`, "lib:definition:type-SideNavSection", [`${P}header`]),
        node(`${P}header`, "lib:definition:type-SideNavHeader", [`${P}header-text`]),
        node(`${P}header-text`, "lib:definition:text", [], { props: { children: set("Docs") } }),
      ],
      rootIds: [`${P}panel`],
      newId: workspace.newId,
    }),
  );
  return body;
}, { COMMANDS });
await page.waitForTimeout(2000);
const sideNav = await page.evaluate(() => {
  const root = window.__COMPOSITION_CATALOG__.workspace.root;
  const recs = [...root.canvasInputs.values()];
  const kids = (id) => recs.filter((r) => r.parentId === id);
  const link = recs.find((r) => root.typeOf(r) === "SideNavItemLink" && kids(r.id).some((k) => root.typeOf(k) === "Icon"));
  const [icon, text] = link ? kids(link.id) : [];
  const header = recs.find((r) => root.typeOf(r) === "SideNavHeader");
  const headerText = header ? kids(header.id)[0] : undefined;
  const g = root.getGeometry([icon?.id, text?.id, header?.id, headerText?.id].filter(Boolean));
  const doc = document.querySelector("#previewFrame").contentDocument;
  const cs = (el) => (el ? doc.defaultView.getComputedStyle(el) : null);
  const domIcon = doc.querySelector(".react-aria-SideNavItemLink > .react-aria-Icon");
  const domText = doc.querySelector(".react-aria-SideNavItemLink > .react-aria-Text");
  const domHeader = doc.querySelector(".react-aria-SideNavHeader");
  // (The Preview may be scaled — the rect gap in CSS px is the rect gap over the icon's rect · offset ratio.)
  const scale = domIcon ? domIcon.getBoundingClientRect().width / domIcon.offsetWidth : 1;
  return {
    canvasIconGap: icon && text ? +(g.get(text.id).x - g.get(icon.id).x - g.get(icon.id).width).toFixed(2) : null,
    domIconGap:
      domIcon && domText
        ? +((domText.getBoundingClientRect().left - domIcon.getBoundingClientRect().right) / scale).toFixed(2)
        : null,
    domIconMargin: cs(domIcon)?.marginInlineEnd ?? null,
    canvasHeaderText: headerText ? +g.get(headerText.id).x.toFixed(2) : null,
    domHeaderPadding: cs(domHeader)?.paddingLeft ?? null,
  };
});
record(
  "SideNav 아이콘 뒤 6 · 헤더 시작 여백 6 (Canvas = Preview)",
  sideNav.canvasIconGap === 6 &&
    Math.abs(sideNav.domIconGap - 6) < 0.5 &&
    sideNav.domIconMargin === "6px" &&
    sideNav.canvasHeaderText === 6 &&
    sideNav.domHeaderPadding === "6px",
  sideNav,
);
await page.screenshot({ path: `${OUT}/sidenav.png` });

// Tabs — a tab's height: horizontal 48 · vertical regular 48 · vertical compact 32.
const readTab = () =>
  page.evaluate(() => {
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    const tab = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "Tab");
    const doc = document.querySelector("#previewFrame").contentDocument;
    const el = doc.querySelector(".react-aria-Tab");
    return {
      canvas: tab ? root.getGeometry([tab.id]).get(tab.id).height : null,
      dom: el?.offsetHeight ?? null,
      density: el?.getAttribute("data-density") ?? null,
      orientation: el?.closest("[data-orientation]")?.getAttribute("data-orientation") ?? null,
    };
  });
const tabs = {};
tabs.horizontal = await readTab();
await setProps(["Tabs"], { orientation: "vertical" });
await page.waitForTimeout(1500);
tabs.verticalRegular = await readTab();
await setProps(["Tabs"], { density: "compact" });
await page.waitForTimeout(1500);
tabs.verticalCompact = await readTab();
const same = (r, want) => r.canvas === want && r.dom === want;
record(
  "Tab 높이 — 가로 48 · 세로 regular 48 · 세로 compact 32 (Canvas = Preview)",
  same(tabs.horizontal, 48) && same(tabs.verticalRegular, 48) && same(tabs.verticalCompact, 32),
  tabs,
);
await page.screenshot({ path: `${OUT}/tabs.png` });

record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
