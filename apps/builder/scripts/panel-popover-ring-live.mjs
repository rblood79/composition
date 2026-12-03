// Panel popover triggers · pick menus (2026-12-03 사용자 「맞춰」) — the field keeps its focus ring while
// its popover is open (icon · font · slot insert · Overrides), and the pick menus (row ⋮ · field picker
// · Overrides) fill one row — RAC's focused item — with a pointer cursor, like the builder Select list.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/panel-popover-ring-live.mjs <out>
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = JSON.parse(
  readFileSync(
    `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
    "utf8",
  ),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) =>
  errors.push(`pageerror: ${e.message.slice(0, 300)}`),
);
page.on("console", (m) => {
  if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`);
});
const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok, detail });
  process.stdout.write(
    `${ok ? "PASS" : "FAIL"} ${name}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}\n`,
  );
};
const wait = (ms) => page.waitForTimeout(ms);
const exec = (source, arg) =>
  page.evaluate(
    ({ source, arg }) => {
      const cat = window.__COMPOSITION_CATALOG__;
      const make = new Function("cat", "arg", `return (${source})(cat, arg);`);
      return make(cat, arg);
    },
    { source, arg },
  );
const entry = (id) =>
  exec(
    `(cat, id) => JSON.parse(JSON.stringify(cat.workspace.runtime.graph.getEntry(id) ?? null))`,
    id,
  );
const panel = () =>
  page.locator('.workspace-panel-frame[data-panel="properties"]');
// The Overrides list is a menu since 2026-12-03 — the trigger shows the count, the menu the rows.
const overridesTrigger = () => panel().locator(".component-overrides-trigger");
const openOverrides = async () => {
  if (
    !(await overridesTrigger()
      .isVisible()
      .catch(() => false))
  )
    return false;
  await overridesTrigger().click();
  await wait(300);
  return true;
};
const closeMenu = async () => {
  await page.keyboard.press("Escape");
  await wait(200);
};
/** Each change row's whole label (`Text.color`) — read from its item's name, then the menu closes. */
const rowNames = async () => {
  if (!(await openOverrides())) return [];
  const labels = await page
    .locator(".component-overrides-menu [role=menuitem][aria-label]")
    .evaluateAll((items) =>
      items.map((item) =>
        (item.getAttribute("aria-label") ?? "")
          .replace(/^Reset (.*) override$/, "$1")
          .replace(/^(.*) 재정의 되돌리기$/, "$1"),
      ),
    )
    .catch(() => []);
  await closeMenu();
  return labels;
};
const menuItem = (name) =>
  page.locator(".component-overrides-menu").getByRole("menuitem", { name });
async function answerDialog() {
  await wait(400);
  const dialog = page.locator('[role="dialog"], [role="alertdialog"]').first();
  if (await dialog.isVisible().catch(() => false)) {
    await dialog
      .getByRole("button")
      .filter({ hasNotText: /cancel|취소/i })
      .last()
      .click();
    await wait(400);
    return true;
  }
  return false;
}
const selectRoot = async (I) => {
  await exec(
    `(cat, a) => cat.workspace.selectRecords([cat.workspace.root.recordsOfSource(a.I)[0]])`,
    { I },
  );
  await wait(600);
  // (The rail button toggles the panel: open it only when it is closed.)
  if (
    !(await panel()
      .isVisible()
      .catch(() => false))
  ) {
    const design = page
      .getByRole("button", { name: "Design", exact: true })
      .first();
    if (await design.isVisible().catch(() => false))
      await design.click().catch(() => {});
  }
  await wait(300);
};
const panelDebug = () =>
  page.evaluate(() => {
    const el = document.querySelector(
      '.workspace-panel-frame[data-panel="properties"]',
    );
    return {
      visible: !!el && getComputedStyle(el).display !== "none",
      buttons: [...(el?.querySelectorAll("button") ?? [])]
        .map((b) => b.textContent?.trim())
        .filter(Boolean)
        .slice(0, 20),
      selection: window.__COMPOSITION_CATALOG__.workspace.session
        .getSnapshot()
        .selection.map((i) => i.target),
    };
  });
/** The Text record drawn inside instance `I` — its Canvas visual and the Preview DOM computed color. */
const textOf = async (I, T) => {
  const found = await exec(
    `(cat, a) => { for (const [id, r] of cat.workspace.root.domInputs.entries()) if (r.sourceId === a.T && r.instancePath.includes(a.I)) return { id, color: r.visual.color ?? null, opacity: r.visual.opacity ?? null }; return null; }`,
    { I, T },
  );
  if (!found) return null;
  const dom = await page
    .frameLocator("#previewFrame")
    .locator(`[data-catalog-id="${found.id}"]`)
    .first()
    .evaluate((el) => getComputedStyle(el).color, { timeout: 3000 })
    .catch(() => null);
  return { ...found, dom };
};
const clickUndoToast = async () => {
  const undo = page.getByRole("button", { name: /^(Undo|실행 취소)$/ }).first();
  const visible = await undo.isVisible().catch(() => false);
  if (visible) await undo.click();
  await wait(500);
  return visible;
};

// ── fixture ─────────────────────────────────────────────────────────────────────────────────────
await page.goto(`${BASE}/dashboard`);
await page
  .getByRole("button", { name: /new project/i })
  .first()
  .click();
await wait(300);
await page.keyboard.type(`ADR-262 push ${Date.now()}`);
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(
  () => window.__COMPOSITION_CATALOG__?.workspace,
  null,
  { timeout: 30000 },
);
await wait(1500);
const compare = page
  .getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true })
  .first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await wait(2500);

const insertOrigin = (type) =>
  exec(
    `(cat, type) => { const ws = cat.workspace, c = cat.commands, g = ws.runtime.graph;
      const body = g.getEntry(ws.session.getSnapshot().pageId).children[0];
      const id = ws.newId("node");
      ws.execute(c.insertNodes({ parent: { kind: "node", id: body }, entries: [{ kind: "node", id, definitionId: "lib:definition:origin-component-" + type, children: [], props: {}, visual: {}, sizing: {}, descendantOverrides: [] }], rootIds: [id], newId: ws.newId }));
      return id; }`,
    type,
  );
const designTab = async (name) => {
  await panel().getByRole("tab", { name }).first().click();
  await wait(500);
};
/** The field around a trigger: its ring now, then with its popover open (Escape closes it). */
const ringOf = async (trigger) => {
  const group = trigger.locator(
    "xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' react-aria-Group ')][1]",
  );
  const ring = () => group.evaluate((el) => getComputedStyle(el).outlineStyle);
  await trigger.click();
  await wait(600);
  const expanded = await trigger.getAttribute("aria-expanded");
  const open = await ring();
  await page.keyboard.press("Escape");
  await wait(400);
  return { expanded, open };
};
/** RAC's focused row is the one filled; never two (the hovered row and the arrow keys' row). */
const menuRows = (menuClass) =>
  page.evaluate((menuClass) => {
    const menu = document.querySelector(`.react-aria-Menu.${menuClass}`);
    if (!menu) return null;
    const items = [...menu.querySelectorAll("[role=menuitem]")];
    const probe = document.createElement("div");
    probe.style.background = "var(--bg-muted)";
    menu.append(probe);
    const muted = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const filled = items.filter(
      (el) => getComputedStyle(el).backgroundColor === muted,
    );
    return {
      filled: filled.map((el) => el.textContent),
      focused: items.find((el) => el.hasAttribute("data-focused"))?.textContent,
      hovered: items.find((el) => el.hasAttribute("data-hovered"))?.textContent,
      outline: filled[0] && getComputedStyle(filled[0]).outlineStyle,
      cursor: filled[0] && getComputedStyle(filled[0]).cursor,
    };
  }, menuClass);
const menuCheck = async (name, menuClass) => {
  const items = page.locator(`.react-aria-Menu.${menuClass} [role=menuitem]`);
  await items.nth(1).hover();
  await wait(300);
  const onHover = await menuRows(menuClass);
  await page.keyboard.press("ArrowDown");
  await wait(300);
  const onKeys = await menuRows(menuClass);
  check(
    name,
    onHover?.filled.length === 1 &&
      onHover.filled[0] === onHover.hovered &&
      onHover.outline === "none" &&
      onHover.cursor === "pointer" &&
      onKeys?.filled.length === 1 &&
      onKeys.filled[0] === onKeys.focused &&
      onKeys.focused !== onKeys.hovered,
    { onHover, onKeys },
  );
  await page.keyboard.press("Escape");
  await wait(300);
};

// 1 — icon field (a Button's Icon, Property tab).
const button = await insertOrigin("button");
await wait(800);
await selectRoot(button);
await designTab(/^(Property|속성)$/);
const iconTrigger = panel().locator(".icon-picker-input-trigger").first();
const icon = await ringOf(iconTrigger);
check(
  "1 아이콘 칸 — 열린 동안 링",
  icon.expanded === "true" && icon.open === "solid",
  icon,
);

// 2 — font field (Text tab).
await designTab(/^(Text|텍스트)$/);
const fontTrigger = panel().locator(".font-picker-trigger").first();
const font = await ringOf(fontTrigger);
check(
  "2 글꼴 칸 — 열린 동안 링",
  font.expanded === "true" && font.open === "solid",
  font,
);

// 3 — the row ⋮ menu kind: Style tab's 「Add effect」.
await designTab(/^(Style|스타일)$/);
await panel()
  .getByRole("button", { name: /^(Add effect|효과 추가)$/ })
  .first()
  .click();
await wait(500);
await menuCheck(
  "3 행 메뉴 (Add effect) — 칠 한 행 = focus 항목 · 링 없음 · 손 커서",
  "property-row-menu",
);

// 4 — slot insert field: an origin with a slot (Dialog — its content slot).
const dialog = await insertOrigin("dialog");
await wait(800);
await selectRoot(dialog);
await designTab(/^(Property|속성)$/);
// The field is a slot position's (the dialog's content region): walk the dialog's records.
const records = await exec(
  `(cat, a) => { const ws = cat.workspace; const out = [];
    const walk = (id, depth) => { if (depth > 4) return; out.push(id); for (const k of ws.root.domInputs.get(id)?.children ?? []) walk(k, depth + 1); };
    walk(ws.root.recordsOfSource(a.dialog)[0], 0); return out; }`,
  { dialog },
);
let slotTrigger = panel().locator(".slot-fill-trigger").first();
for (const record of records) {
  if (await slotTrigger.isVisible().catch(() => false)) break;
  await exec(`(cat, r) => cat.workspace.selectRecords([r])`, record);
  await wait(500);
}
const slot = (await slotTrigger.isVisible().catch(() => false))
  ? await ringOf(slotTrigger)
  : null;
check(
  "4 Slot 넣기 칸 — 열린 동안 링",
  slot?.expanded === "true" && slot.open === "solid",
  slot,
);

// 5 — field picker menu: its screen needs a bound list, so the builder document's cascade is checked
//     on the menu's own markup (RAC Menu · MenuItem classes and states) — the CSS that reaches it.
const picker = await page.evaluate(() => {
  const host = document.querySelector(
    '.workspace-panel-frame[data-panel="properties"]',
  );
  const menu = document.createElement("div");
  menu.className = "react-aria-Menu field-picker-menu";
  menu.innerHTML =
    '<div class="react-aria-MenuItem" role="menuitem" data-hovered="true">a</div>' +
    '<div class="react-aria-MenuItem" role="menuitem" data-focused="true">b</div>' +
    '<div class="react-aria-MenuItem" role="menuitem" data-pressed="true">c</div>';
  host.append(menu);
  const [hovered, focused, pressed] = [...menu.children].map((el) =>
    getComputedStyle(el),
  );
  const probe = document.createElement("div");
  probe.style.background = "var(--bg-muted)";
  menu.append(probe);
  const muted = getComputedStyle(probe).backgroundColor;
  probe.style.background = "var(--bg-emphasis)";
  const emphasis = getComputedStyle(probe).backgroundColor;
  const out = {
    hoveredOnly: hovered.backgroundColor,
    focused: focused.backgroundColor,
    pressed: pressed.backgroundColor,
    muted,
    emphasis,
    cursor: focused.cursor,
    outline: focused.outlineStyle,
  };
  menu.remove();
  return out;
});
check(
  "5 필드 고르기 메뉴 (cascade) — focus 칠 · hover 만으로는 칠 없음 · 누름 칠 · 손 커서",
  picker.focused === picker.muted &&
    picker.hoveredOnly !== picker.muted &&
    picker.pressed === picker.emphasis &&
    picker.cursor === "pointer" &&
    picker.outline === "none",
  picker,
);

// 6 — forced colors (Windows high contrast): backgrounds are dropped, so the focused row is drawn in
//     the system highlight — moving with the arrow keys still shows which row Enter runs.
await page.emulateMedia({ forcedColors: "active" });
await selectRoot(button);
await designTab(/^(Style|스타일)$/);
await panel()
  .getByRole("button", { name: /^(Add effect|효과 추가)$/ })
  .first()
  .click();
await wait(500);
await page.keyboard.press("ArrowDown");
await page.keyboard.press("ArrowDown");
await wait(300);
const forced = await page.evaluate(() => {
  const menu = document.querySelector(".react-aria-Menu.property-row-menu");
  const items = [...menu.querySelectorAll("[role=menuitem]")];
  const probe = document.createElement("div");
  probe.style.cssText = "forced-color-adjust: none; background: Highlight";
  menu.append(probe);
  const highlight = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const focused = items.find((el) => el.hasAttribute("data-focused"));
  return {
    highlight,
    focused: focused?.textContent,
    focusedBg: focused && getComputedStyle(focused).backgroundColor,
    others: [
      ...new Set(
        items
          .filter((el) => el !== focused)
          .map((el) => getComputedStyle(el).backgroundColor),
      ),
    ],
  };
});
check(
  "6 강제 색상 모드 — 방향키로 옮긴 항목 = 시스템 강조색 · 나머지와 구별",
  forced.focused &&
    forced.focusedBg === forced.highlight &&
    !forced.others.includes(forced.highlight),
  forced,
);
await page.screenshot({ path: `${OUT}/6-forced-colors.png` });
await page.keyboard.press("Escape");
// 6b — the Overrides row's 「Reset」 (a muted word) follows the highlight text too (cascade on the
//      menu's own markup — the unlayered Overrides sheet colours it).
const reset = await page.evaluate(() => {
  const host = document.querySelector(
    '.workspace-panel-frame[data-panel="properties"]',
  );
  const menu = document.createElement("div");
  menu.className = "react-aria-Menu component-overrides-menu";
  menu.innerHTML =
    '<div class="react-aria-MenuItem" role="menuitem" data-focused="true"><span class="component-overrides-name">a</span><span class="component-overrides-reset">Reset</span></div>';
  host.append(menu);
  const probe = document.createElement("div");
  probe.style.cssText = "forced-color-adjust: none; color: HighlightText";
  menu.append(probe);
  const out = {
    highlightText: getComputedStyle(probe).color,
    name: getComputedStyle(menu.querySelector(".component-overrides-name"))
      .color,
    reset: getComputedStyle(menu.querySelector(".component-overrides-reset"))
      .color,
  };
  menu.remove();
  return out;
});
check(
  "6b 강제 색상 모드 — Overrides focus 행의 Reset 글자 = 강조 글자색",
  reset.reset === reset.highlightText && reset.name === reset.highlightText,
  reset,
);
await page.emulateMedia({ forcedColors: "none" });

check("console · page errors 0", errors.length === 0, errors.slice(0, 5));
writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
await browser.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
