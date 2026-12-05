// D3 3단계 live (2026-12-05 — 고정 px → S2 배율 형 `scaled`): real Builder (headed Chrome, Compare Mode).
// 데스크톱: Canvas = Preview DOM = 옛 px. 터치 (Preview 뿌리 `data-catalog-touch`): DOM = px × 1.25 (S2 `--s2-scale`).
// Canvas 는 데스크톱만 그린다 (사용자 결정 7).
// - Tab: 가로 높이 48 · compact 32, 세로 최소 48 · compact 32, 아이콘 탭 좌우 여백 6.
// - SideNav: 최소 폭 160 · 행 최소 높이 32 · 행 시작 여백 12 · 들여쓰기 16 · 접힌 패널 폭 42.
// 페이지 오류 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-scaled-step3-live.mjs <out>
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
await page.keyboard.type("D3 scaled step 3");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);
for (const label of ["tabs", "side nav"]) await add(label);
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

const readTab = async () => {
  await page
    .waitForFunction(() => document.querySelector("#previewFrame")?.contentDocument?.querySelector(".react-aria-Tab"), null, { timeout: 15000 })
    .catch(async (error) => {
      await page.screenshot({ path: `${OUT}/no-tab.png` });
      const html = await page.evaluate(() => document.querySelector("#previewFrame")?.contentDocument?.body?.innerHTML?.slice(0, 1500) ?? "no frame");
      console.log("NO TAB", html, JSON.stringify(errors.slice(0, 5)));
      throw error;
    });
  return page.evaluate(() => {
    const root = window.__COMPOSITION_CATALOG__.workspace.root;
    const tab = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "Tab");
    const doc = document.querySelector("#previewFrame").contentDocument;
    const el = doc.querySelector(".react-aria-Tab");
    const cs = doc.defaultView.getComputedStyle(el);
    return {
      canvas: tab ? root.getGeometry([tab.id]).get(tab.id).height : null,
      domHeight: el.offsetHeight,
      domMinHeight: cs.minHeight,
      domPaddingLeft: cs.paddingLeft,
    };
  });
};

/** Desktop: Canvas = DOM = px; touch: DOM = px × 1.25. */
async function tabCase(name, props, { height, minHeight, padding }) {
  await setProps(["Tabs"], props);
  await page.waitForTimeout(1500);
  await touch(false);
  const desktop = await readTab();
  await touch(true);
  await page.waitForTimeout(300);
  const touched = await readTab();
  await touch(false);
  const ok =
    desktop.canvas === height &&
    desktop.domHeight === height &&
    (minHeight === undefined || (desktop.domMinHeight === `${minHeight}px` && touched.domMinHeight === `${minHeight * 1.25}px`)) &&
    (padding === undefined || (desktop.domPaddingLeft === `${padding}px` && touched.domPaddingLeft === `${padding * 1.25}px`)) &&
    touched.domHeight === Math.round(height * 1.25);
  record(`Tab ${name}: 데스크톱 ${height} (Canvas = Preview) · 터치 × 1.25`, ok, { desktop, touched });
}
await tabCase("가로 regular", { orientation: "horizontal", density: "regular", labelBehavior: "show" }, { height: 48 });
await tabCase("가로 compact", { density: "compact" }, { height: 32 });
await tabCase("세로 compact", { orientation: "vertical" }, { height: 32, minHeight: 32 });
await tabCase("세로 regular", { density: "regular" }, { height: 48, minHeight: 48 });
await tabCase("아이콘 탭 (hide)", { orientation: "horizontal", labelBehavior: "hide" }, { height: 48, padding: 6 });
await page.screenshot({ path: `${OUT}/tabs.png` });

// SideNav — a panel (collapsible) with a nav and a two-level item, inserted beside the Tabs.
await page.evaluate(async ({ COMMANDS }) => {
  const { insertNodes } = await import(COMMANDS);
  const workspace = window.__COMPOSITION_CATALOG__.workspace;
  const root = workspace.root;
  const tabs = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "Tabs");
  const body = String(tabs.parentId).split("/").pop().split("::")[0];
  const set = (value) => ({ kind: "set", value });
  const node = (id, definitionId, children, extra = {}) => ({
    kind: "node", id, definitionId, children, props: {}, visual: {}, sizing: {}, descendantOverrides: [], ...extra,
  });
  const P = "project:node:s3-";
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: body },
      entries: [
        node(`${P}panel`, "lib:definition:type-SideNavPanel", [`${P}nav`], { props: { "aria-label": set("Side navigation") } }),
        node(`${P}nav`, "lib:definition:type-SideNav", [`${P}section`], { props: { "aria-label": set("Docs") } }),
        node(`${P}section`, "lib:definition:type-SideNavSection", [`${P}header`, `${P}item`]),
        node(`${P}header`, "lib:definition:type-SideNavHeader", [`${P}header-text`]),
        node(`${P}header-text`, "lib:definition:text", [], { props: { children: set("Docs") } }),
        node(`${P}item`, "lib:definition:type-SideNavItem", [`${P}content`, `${P}child`], { props: { id: set("a") } }),
        node(`${P}content`, "lib:definition:type-SideNavItemContent", [`${P}text`]),
        node(`${P}text`, "lib:definition:text", [], { props: { children: set("Parent") } }),
        node(`${P}child`, "lib:definition:type-SideNavItem", [`${P}child-content`], { props: { id: set("b") } }),
        node(`${P}child-content`, "lib:definition:type-SideNavItemContent", [`${P}child-text`]),
        node(`${P}child-text`, "lib:definition:text", [], { props: { children: set("Child") } }),
      ],
      rootIds: [`${P}panel`],
      newId: workspace.newId,
    }),
  );
  // (The child row shows only while its parent is expanded.)
  const nav = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "SideNav");
  return nav?.id;
}, { COMMANDS });
await setProps(["SideNav"], { expandedKeys: ["a"] }).catch(() => {});
await page.waitForTimeout(2000);
const readSideNav = () =>
  page.evaluate(() => {
    const doc = document.querySelector("#previewFrame").contentDocument;
    const cs = (el) => (el ? doc.defaultView.getComputedStyle(el) : null);
    // (A nav in a panel has no minimum — S2 `isInSideNavPanel: 'unset'`: the standalone one.)
    const nav = [...doc.querySelectorAll(".react-aria-SideNav")].find((el) => !el.closest(".react-aria-SideNavPanel"));
    const navInPanel = doc.querySelector(".react-aria-SideNavPanel .react-aria-SideNav");
    const rows = [...doc.querySelectorAll(".react-aria-SideNavPanel .react-aria-SideNavItem")];
    const panel = doc.querySelector(".react-aria-SideNavPanel");
    return {
      navMinWidth: cs(nav)?.minWidth,
      navInPanelMinWidth: cs(navInPanel)?.minWidth,
      headerStart: cs(doc.querySelector(".react-aria-SideNavPanel .react-aria-SideNavHeader"))?.paddingLeft,
      rowMinHeight: cs(rows[0])?.minHeight,
      rowStart: rows.map((r) => cs(r).paddingInlineStart),
      panelWidth: panel?.getBoundingClientRect().width / (panel ? panel.getBoundingClientRect().width / panel.offsetWidth || 1 : 1),
      panelOffsetWidth: panel?.offsetWidth,
    };
  });
const sideNavCase = async (name, expect) => {
  await touch(false);
  const desktop = await readSideNav();
  await touch(true);
  await page.waitForTimeout(300);
  const touched = await readSideNav();
  await touch(false);
  record(`SideNav ${name}: 데스크톱 · 터치 × 1.25`, expect(desktop, touched), { desktop, touched });
};
await sideNavCase(
  "최소 폭 160 · 헤더 시작 6 · 행 최소 높이 32 · 행 시작 12 / 들여쓴 행 28",
  (d, t) =>
    d.navMinWidth === "160px" && t.navMinWidth === "200px" && d.navInPanelMinWidth === "0px" &&
    d.headerStart === "6px" && t.headerStart === "7.5px" &&
    d.rowMinHeight === "32px" && t.rowMinHeight === "40px" &&
    d.rowStart[0] === "12px" && t.rowStart[0] === "15px" &&
    (d.rowStart[1] === undefined || (d.rowStart[1] === "28px" && t.rowStart[1] === "35px")),
);
await setProps(["SideNavPanel"], { isCollapsed: true });
await page.waitForTimeout(1500);
await sideNavCase("접힌 패널 폭 42", (d, t) => d.panelOffsetWidth === 42 && t.panelOffsetWidth === 53);
const collapsedCanvas = await page.evaluate(() => {
  const root = window.__COMPOSITION_CATALOG__.workspace.root;
  const panel = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "SideNavPanel");
  return panel ? root.getGeometry([panel.id]).get(panel.id).width : null;
});
record("SideNav 접힌 패널 폭 Canvas 42 (데스크톱)", collapsedCanvas === 42, { collapsedCanvas });
await setProps(["SideNavPanel"], { isCollapsed: false });
await page.waitForTimeout(1500);
const headerCanvas = await page.evaluate(() => {
  const root = window.__COMPOSITION_CATALOG__.workspace.root;
  const header = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "SideNavHeader");
  const text = header && [...root.canvasInputs.values()].find((r) => r.parentId === header.id);
  return text ? root.getGeometry([text.id]).get(text.id).x : null;
});
record("SideNav 헤더 글자 x Canvas 6 (데스크톱)", headerCanvas === 6, { headerCanvas });

// The current-route bar (S2 `indicator` 2 × 18): the parent item's href is the shown page's route.
await page.evaluate(async ({ COMMANDS }) => {
  const { setFields } = await import(COMMANDS);
  const workspace = window.__COMPOSITION_CATALOG__.workspace;
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: "project:node:s3-item" }],
      props: { href: { kind: "set", value: "/" } },
    }),
  );
}, { COMMANDS }).catch(() => {});
await page.waitForTimeout(1500);
const bar = await page.evaluate(async ({ CANVAS_BINDING }) => {
  const { catalogCanvasNodeData } = await import(CANVAS_BINDING);
  const root = window.__COMPOSITION_CATALOG__.workspace.root;
  const row = [...root.canvasInputs.values()].find(
    (r) => root.typeOf(r) === "SideNavItemContent" && r.derivedProps?._sideNavCurrent === true,
  );
  const data = row ? catalogCanvasNodeData(root, row.id) : null;
  const shapes = JSON.stringify(data ?? {});
  const doc = document.querySelector("#previewFrame").contentDocument;
  const current = doc.querySelector(".react-aria-SideNavPanel .react-aria-SideNavItem[data-current]");
  const before = current ? doc.defaultView.getComputedStyle(current, "::before") : null;
  return {
    canvasRow: !!row,
    canvasBar: /"type":"roundRect"[^}]*"width":2[^}]*"height":18/.test(shapes) || /"width":2,"height":18/.test(shapes),
    shapesSample: shapes.slice(0, 600),
    dom: before ? { width: before.width, height: before.height } : null,
  };
}, { CANVAS_BINDING: "/src/builder/catalogRuntime/canvasBinding.ts" });
record("SideNav 현재 경로 막대 2 × 18 — Canvas 가 그리고 DOM 과 같다", bar.canvasRow && bar.canvasBar && bar.dom?.width === "2px" && bar.dom?.height === "18px", bar);
await page.screenshot({ path: `${OUT}/sidenav.png` });

record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
