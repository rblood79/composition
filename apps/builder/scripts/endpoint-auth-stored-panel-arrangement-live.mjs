#!/usr/bin/env node
// What was left after the panel-reopen · auth-preset fix (2026-12-23), each in a new project of its
// own browser profile:
//   L. the Auth tab's preset is stored in the API's definition (`auth`): another API chosen and
//      back, the page loaded again — the tab shows the preset it set; a vault reference the user
//      wrote under a name of their own is not taken for it (never set · set · its row removed in
//      the Headers tab), and an undo takes an edit back with its preset.
//   M. a Data panel 228 wide: the API editor's five tabs are in view (the selected one with its
//      whole label), and the URL has a row's width beside Send.
//   N. the layout reset: the Navigator's column is as wide as the Navigator asks for (228) — with
//      Data shown in it too.
//   O. a boundary moved in a low window: let go, the window shows what the user left; a high window
//      shows one column again, the two panels at the heights given. The width of the column the
//      low window made: kept there, one column in a high window.
//   P. a Builder first opened in a low window: a panel opened there has its own height in a high one.
//   Q. a panel opened where its column has no room for it: beside there (at the column's width, the
//      panels that stand not squeezed), in its own column in a window with room.
//   R. the window's height alone moves no panel from one side to the other (short of room for all).
//   S. a panel with no room in either column at its own height: in the lower one — the higher is
//      not crowded to the panels' minimums.
//   T. the column's own panels closed (the ones beside stand in it), another opened and closed,
//      the first ones opened again: two columns — not all four squeezed into one.
//   BUILDER_URL=http://localhost:5173 LOCALE=ko-KR node apps/builder/scripts/endpoint-auth-stored-panel-arrangement-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv[2] ?? "/private/tmp/endpoint-auth-stored-panel-arrangement-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const LOCALE = process.env.LOCALE ?? "ko-KR";
const T = LOCALE.startsWith("ko")
  ? {
      data: "데이터",
      navigator: "탐색기",
      components: "컴포넌트",
      theme: "테마",
      site: "사이트",
      secretName: "secret 이름",
      auth: "인증",
      apiKey: "API Key",
      none: "없음",
      keyName: "키 이름",
      reset: "패널 레이아웃 초기화",
    }
  : {
      data: "Data",
      navigator: "Navigator",
      components: "Components",
      theme: "Theme",
      site: "Site",
      secretName: "Secret name",
      auth: "Auth",
      apiKey: "API key",
      none: "None",
      keyName: "Key name",
      reset: "Reset panel layout",
    };
const TALL = { width: 1700, height: 1500 };
const LOW = { width: 1700, height: 560 };

const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const results = [];
const check = (id, ok, detail) => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** A Builder with a new project, in a browser profile of its own (a default panel layout). */
async function builder(name, viewport = TALL) {
  const context = await browser.newContext({
    storageState: loadStorageState(
      new URL("./.auth-session.json", import.meta.url).pathname,
      new URL(BASE).origin,
    ),
    locale: LOCALE,
    viewport,
  });
  await context.addInitScript(
    (locale) => localStorage.setItem("composition-locale", locale),
    LOCALE,
  );
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  const ready = async () => {
    await page.waitForFunction(
      () => window.__COMPOSITION_CATALOG__?.workspace,
      null,
      { timeout: 30000 },
    );
    await page.waitForTimeout(1500);
  };
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project|새 프로젝트/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type(name);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await ready();
  const rail = (label) =>
    page.locator(`.panel-toggle-rail button[aria-label="${label}"]`);
  const toggle = async (label, on) => {
    if (((await rail(label).getAttribute("aria-pressed")) === "true") !== on)
      await rail(label).click();
    await page.waitForTimeout(700); // (the frame's move, and the layout's save)
  };
  /** The shown panels' frames, rounded. */
  const frames = () =>
    page.evaluate(() =>
      Object.fromEntries(
        [...document.querySelectorAll(".panel-wrapper[data-panel]")]
          .map((node) => [node.dataset.panel, node.getBoundingClientRect()])
          .filter(([, box]) => box.width > 0 && box.height > 0)
          .map(([id, box]) => [
            id,
            [box.x, box.y, box.width, box.height].map(Math.round),
          ]),
      ),
    );
  const size = async (next) => {
    await page.setViewportSize(next);
    await page.waitForTimeout(600);
  };
  const reload = async () => {
    await page.reload();
    await ready();
  };
  /** A header menu entry, found by its name (the menu's search lists the submenus' entries). */
  const menu = async (label) => {
    await page.locator("button.header-menu-button").click();
    await page.waitForTimeout(400);
    await page.keyboard.type(label);
    await page.waitForTimeout(500);
    await page
      .locator('[role="menu"] [role^="menuitem"]')
      .filter({ hasText: label })
      .first()
      .click();
    await page.waitForTimeout(900);
  };
  return {
    page,
    toggle,
    menu,
    frames,
    size,
    reload,
    shot: (file) => page.screenshot({ path: `${OUT}/${file}.png` }),
    close: () => context.close(),
  };
}

const endpointOf = (name, headers, auth) => ({
  ...(auth ? { auth } : {}),
  kind: "endpoint",
  id: `data:endpoint:${name}`,
  name,
  method: "GET",
  serverId: "data:apiServer:api",
  path: `/${name}`,
  headers,
  queryParams: [],
  bodyType: "none",
  bodyTemplate: "",
  responseMapping: { dataPath: "" },
  executionMode: "client",
});

try {
  // L · M — Data alone: the whole width it first opens at (the list beside the editor), then 228
  let b = await builder("endpoint auth stored live");
  await b.toggle(T.data, true);
  await b.page.evaluate(
    (entries) => {
      const h = window.__COMPOSITION_CATALOG__;
      h.workspace.execute(
        h.commands.setDataEntries({ label: "data", puts: entries }),
      );
    },
    [
      {
        kind: "apiServer",
        id: "data:apiServer:api",
        name: "api",
        key: "api",
        baseUrl: "https://api.test",
        credentials: "same-origin",
      },
      // (A vault reference the user wrote under a name of their own — the Auth tab never set here.)
      endpointOf("api", [
        { key: "X-Signature", value: "{{secret.SIG}}", enabled: true },
      ]),
      endpointOf("other", []),
    ],
  );
  await b.page.waitForTimeout(800);
  const panel = b.page.locator(".datatable-panel");
  const openApi = async (name) => {
    await panel.locator(".panel-tab").nth(1).click();
    await b.page.waitForTimeout(400);
    await panel
      .locator(".datatable-surface-list .elementItem")
      .filter({ hasText: name })
      .first()
      .click();
    await b.page.waitForTimeout(800);
  };
  const tabs = panel.locator(".datatable-api-tabs .panel-tab");
  const body = panel.locator('.datatable-api-tabs [role="tabpanel"]');
  const entry = (name = "api") =>
    b.page.evaluate((id) => {
      const found =
        window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(id);
      return {
        headers: found.headers.map((header) => [header.key, header.value]),
        auth: found.auth ?? null,
      };
    }, `data:endpoint:${name}`);
  const choose = async (field, option) => {
    await body
      .locator(`button[aria-haspopup="listbox"][aria-label="${field}"]`)
      .click();
    await b.page.waitForTimeout(300);
    await b.page.getByRole("option", { name: option, exact: true }).click();
    await b.page.waitForTimeout(800);
  };
  const field = (legend) =>
    body
      .getByText(legend, { exact: true })
      .locator("xpath=following::input[1]");
  const type = async (legend, value) => {
    await field(legend).fill(value);
    await field(legend).press("Tab");
    await b.page.waitForTimeout(800);
  };
  const authShown = async () => ({
    preset: (
      await body
        .locator(`button[aria-haspopup="listbox"][aria-label="${T.auth}"]`)
        .innerText()
    ).trim(),
    keyName: await field(T.keyName)
      .inputValue({ timeout: 1500 })
      .catch(() => null),
  });
  const authTab = async () => {
    await tabs.nth(3).click();
    await b.page.waitForTimeout(400);
  };

  await openApi("api");
  await authTab();
  const first = await authShown();
  await choose(T.auth, T.apiKey);
  await type(T.keyName, "X-Service-Key");
  const set = await entry();
  const secret = set.auth?.secretName;
  const signature = ["X-Signature", "{{secret.SIG}}"];
  check(
    "L a vault reference of the user's own, no preset set yet: none is shown; an API key set: the definition stores the preset, the request carries its row beside that reference",
    first.preset.includes(T.none) &&
      first.keyName === null &&
      same(set.auth, {
        type: "apiKey",
        in: "header",
        name: "X-Service-Key",
        secretName: secret,
      }) &&
      same(set.headers, [signature, ["X-Service-Key", `{{secret.${secret}}}`]]),
    { first, set },
  );
  await openApi("other");
  await openApi("api");
  await authTab();
  const back = await authShown();
  await b.reload();
  await openApi("api");
  await authTab();
  const loaded = await authShown();
  check(
    "L another API chosen and back, then the page loaded again: the Auth tab shows the preset it set (not the first vault reference)",
    back.keyName === "X-Service-Key" && loaded.keyName === "X-Service-Key",
    { back, loaded },
  );
  await b.shot("l-auth-reopened");
  // The preset's row removed in the Headers tab
  await tabs.nth(1).click();
  await b.page.waitForTimeout(400);
  await body
    .locator(".datatable-kv-row")
    .filter({ has: b.page.locator('input[value="X-Service-Key"]') })
    .locator(".datatable-kv-remove")
    .click();
  await b.page.waitForTimeout(900);
  await authTab();
  const removed = { shown: await authShown(), saved: await entry() };
  await choose(T.auth, T.apiKey);
  const chosenAgain = await entry();
  check(
    "L its row removed in the Headers tab: no preset is shown (the request's own vault reference is not taken for it), and one chosen again leaves that row",
    removed.shown.preset.includes(T.none) &&
      removed.shown.keyName === null &&
      same(removed.saved.headers, [signature]) &&
      chosenAgain.headers.length === 2 &&
      same(chosenAgain.headers[0], signature) &&
      chosenAgain.auth?.type === "apiKey",
    { removed, chosenAgain },
  );
  // None stored, loaded again; then an undo takes the edit back with its preset
  await choose(T.auth, T.none);
  const none = await entry();
  await b.reload();
  await openApi("api");
  await authTab();
  const noneLoaded = await authShown();
  await choose(T.auth, T.apiKey);
  const before = await entry();
  await b.page.evaluate(() => document.activeElement?.blur?.());
  await b.page.keyboard.press("Meta+z");
  await b.page.waitForTimeout(900);
  const undone = { saved: await entry(), shown: await authShown() };
  check(
    "L no preset stored and loaded again: none is shown beside the vault reference; an API key chosen and undone: the definition and the tab are back at none",
    same(none.auth, { type: "none" }) &&
      noneLoaded.preset.includes(T.none) &&
      before.auth?.type === "apiKey" &&
      same(undone.saved, none) &&
      undone.shown.preset.includes(T.none),
    { none, noneLoaded, before, undone },
  );

  // M — the panel at its least width
  const wide = (await b.frames()).datatable;
  const edge = b.page
    .locator(".panel-resize-handle:not(.panel-cluster-splitter)")
    .filter({ visible: true });
  const handle = await edge.evaluateAll((nodes, right) => {
    const found = nodes
      .map((node) => node.getBoundingClientRect())
      .find(
        (box) => box.width <= 12 && Math.abs(box.x + box.width / 2 - right) < 8,
      );
    return found && [found.x + found.width / 2, found.y + found.height / 2];
  }, wide[0] + wide[2]);
  if (handle && wide[2] > 228) {
    await b.page.mouse.move(handle[0], handle[1]);
    await b.page.mouse.down();
    await b.page.mouse.move(handle[0] - 600, handle[1], { steps: 8 });
    await b.page.mouse.move(0, handle[1], { steps: 8 });
    await b.page.mouse.up();
    await b.page.waitForTimeout(700);
  }
  const narrow = (await b.frames()).datatable;
  const row = panel.locator(".datatable-api-tabs .panel-tablist");
  const tabRow = [];
  for (let index = 0; index < 5; index += 1) {
    await tabs.nth(index).click();
    await b.page.waitForTimeout(250);
    tabRow.push(
      await row.evaluate((list) => {
        const inkOf = (node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return range.getBoundingClientRect().width;
        };
        const box = list.getBoundingClientRect();
        const items = [...list.querySelectorAll(".panel-tab")];
        const label = list.querySelector(
          ".panel-tab[data-selected] .panel-tab-label",
        );
        return {
          label: label?.textContent,
          // (The text's own width against its box — `scrollWidth` rounds a cut of under a pixel away.)
          whole: label
            ? inkOf(label) <= label.getBoundingClientRect().width
            : false,
          named: items.every((item) => item.getAttribute("aria-label")),
          icons: items.every((item) => {
            const icon = item.querySelector("svg")?.getBoundingClientRect();
            return (
              icon &&
              icon.width >= 12 &&
              icon.left >= box.left &&
              icon.right <= box.right + 0.5
            );
          }),
        };
      }),
    );
  }
  const bar = await panel.locator(".datatable-api-bar").evaluate((node) => {
    const box = (selector) => {
      const found = node.querySelector(selector).getBoundingClientRect();
      return [found.x, found.y, found.width, found.height].map(Math.round);
    };
    return {
      method: box(".datatable-api-method"),
      url: box(".datatable-api-url"),
      send: box(".control-button"),
    };
  });
  check(
    "M a Data panel 228 wide: the editor's five tabs are in view — the selected one with its whole label — and the URL has the row beside Send",
    narrow[2] === 228 &&
      tabRow.length === 5 &&
      tabRow.every((tab) => tab.label && tab.whole && tab.named && tab.icons) &&
      bar.url[2] >= 120 &&
      bar.url[1] === bar.send[1] &&
      bar.method[1] < bar.url[1],
    { narrow, tabRow, bar },
  );
  await b.shot("m-api-editor-228");
  await b.close();

  // N — the layout reset
  b = await builder("panel reset width live");
  await b.toggle(T.navigator, true);
  await b.menu(T.reset);
  const reset = await b.frames();
  check(
    "N the layout reset with the Navigator shown: its column is 228 wide",
    reset.navigator?.[2] === 228,
    reset,
  );
  await b.shot("n-reset");
  await b.toggle(T.data, true);
  await b.menu(T.reset);
  const resetBoth = await b.frames();
  check(
    "N the layout reset with the Navigator and Data shown: both stand 228 wide in one column",
    resetBoth.navigator?.[2] === 228 &&
      resetBoth.datatable?.[2] === 228 &&
      resetBoth.datatable[0] === resetBoth.navigator[0],
    resetBoth,
  );
  await b.toggle(T.data, false);

  // O — a boundary moved in a low window
  await b.toggle(T.components, true);
  await b.toggle(T.data, true);
  const arranged = await b.frames();
  await b.size(LOW);
  const low = await b.frames();
  const between = low.navigator[1] + low.navigator[3] + 2;
  const x = low.navigator[0] + low.navigator[2] / 2;
  await b.page.mouse.move(x, between);
  await b.page.mouse.down();
  await b.page.mouse.move(x, between - 20, { steps: 4 });
  await b.page.mouse.move(x, between - 40, { steps: 4 });
  const dragged = await b.frames();
  await b.page.mouse.up();
  await b.page.waitForTimeout(800);
  const let_go = await b.frames();
  await b.size(TALL);
  const high = await b.frames();
  check(
    "O a boundary moved in the low window: let go, the window shows what the user left; a high window shows one column, the two panels at the heights given, Data at its own",
    arranged.datatable[0] === arranged.navigator[0] &&
      low.datatable[0] > low.navigator[0] &&
      dragged.navigator[3] === low.navigator[3] - 40 &&
      same(let_go, dragged) &&
      high.navigator[0] === high.components[0] &&
      high.datatable[0] === high.navigator[0] &&
      high.navigator[3] === dragged.navigator[3] &&
      high.components[3] === dragged.components[3] &&
      high.datatable[3] === arranged.datatable[3],
    { arranged, low, dragged, let_go, high },
  );
  await b.shot("o-high-after-low-drag");
  await b.size(LOW);
  const lowAgain = await b.frames();
  const right = lowAgain.datatable[0] + lowAgain.datatable[2];
  const middle = lowAgain.datatable[1] + lowAgain.datatable[3] / 2;
  await b.page.mouse.move(right + 1, middle);
  await b.page.mouse.down();
  await b.page.mouse.move(right + 40, middle, { steps: 4 });
  await b.page.mouse.move(right + 71, middle, { steps: 4 });
  const widened = await b.frames();
  await b.page.mouse.up();
  await b.page.waitForTimeout(800);
  const widenedLetGo = await b.frames();
  await b.size(TALL);
  const highOne = await b.frames();
  await b.size(LOW);
  await b.reload();
  const lowLoaded = await b.frames();
  check(
    "O the width of the column the low window made: let go as left, one column in a high window, that width again in the low one (loaded again too)",
    widened.datatable[2] > lowAgain.datatable[2] + 50 &&
      same(widenedLetGo, widened) &&
      same(highOne, high) &&
      same(lowLoaded, widened),
    { lowAgain, widened, widenedLetGo, highOne, lowLoaded },
  );
  await b.close();

  // P — a Builder first opened in a low window
  b = await builder("panel first run low live", { width: 1700, height: 460 });
  await b.toggle(T.components, true);
  const lowFirst = await b.frames();
  await b.size(TALL);
  const grown = await b.frames();
  check(
    "P Components opened in a Builder first opened 460 high: in a high window it has its own height (520)",
    lowFirst.components[3] < 460 && grown.components[3] === 520,
    { lowFirst, grown },
  );
  await b.close();

  // Q — a panel opened where its column has no room for it (at the panels' own heights)
  b = await builder("panel opened without room live", LOW);
  await b.toggle(T.navigator, true);
  await b.toggle(T.data, true);
  const besideLow = await b.frames();
  await b.size(TALL);
  const underHigh = await b.frames();
  await b.size(LOW);
  const besideAgain = await b.frames();
  await b.reload();
  const besideLoaded = await b.frames();
  check(
    "Q Data opened beside the Navigator in a window 560 high: beside there at the column's width (228), under the Navigator in a high window, beside again — and loaded again — in the low one",
    besideLow.datatable[0] > besideLow.navigator[0] &&
      besideLow.datatable[2] === 228 &&
      underHigh.datatable[0] === underHigh.navigator[0] &&
      underHigh.datatable[1] > underHigh.navigator[1] &&
      underHigh.navigator[3] === 320 &&
      underHigh.datatable[3] === 520 &&
      same(besideAgain, besideLow) &&
      same(besideLoaded, besideLow),
    { besideLow, underHigh, besideAgain, besideLoaded },
  );
  await b.close();

  b = await builder("panel opened without room mid live", {
    width: 1700,
    height: 960,
  });
  await b.toggle(T.navigator, true);
  await b.toggle(T.components, true);
  const two = await b.frames();
  await b.toggle(T.data, true);
  const three = await b.frames();
  await b.size(TALL);
  const threeHigh = await b.frames();
  check(
    "Q Data opened where the Navigator and Components leave no room (960 high — their minimums would fit): beside, the two not squeezed; one column in a high window",
    two.components[0] === two.navigator[0] &&
      same(three.navigator, two.navigator) &&
      same(three.components, two.components) &&
      three.datatable[0] > three.navigator[0] &&
      three.datatable[2] === 228 &&
      three.datatable[3] === 520 &&
      threeHigh.datatable[0] === threeHigh.navigator[0] &&
      threeHigh.components[0] === threeHigh.navigator[0] &&
      threeHigh.datatable[3] === 520,
    { two, three, threeHigh },
  );
  await b.close();

  // R — the window's height alone moves no panel from one side to the other
  b = await builder("panel sides kept live", { width: 1700, height: 850 });
  await b.toggle(T.components, true);
  await b.toggle(T.navigator, true);
  await b.toggle(T.data, true);
  /** The shown panels column by column (by their left edge), top to bottom. */
  const sides = (found) =>
    Object.entries(
      Object.groupBy(Object.entries(found), ([, frame]) => frame[0]),
    )
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, panels]) =>
        panels.sort(([, a], [, b]) => a[1] - b[1]).map(([id]) => id),
      );
  const sidesOpened = sides(await b.frames());
  const sidesSeen = {};
  for (const height of [900, 950, 1000, 1100, 1300]) {
    await b.size({ width: 1700, height });
    sidesSeen[height] = sides(await b.frames());
  }
  await b.size(TALL);
  const sidesAllFit = sides(await b.frames());
  await b.size({ width: 1700, height: 850 });
  const sidesBack = sides(await b.frames());
  check(
    "R Components · Navigator · Data opened in a window 850 high: at 900 – 1300 the panels stand on the sides they were opened on, one column in a window with room for all, as opened at 850 again",
    sidesOpened.length === 2 &&
      Object.values(sidesSeen).every((found) => same(found, sidesOpened)) &&
      sidesAllFit.length === 1 &&
      same(sidesBack, sidesOpened),
    { sidesOpened, sidesSeen, sidesAllFit, sidesBack },
  );
  await b.close();

  // S — no room in either column at its own height: the lower one (the higher is not crowded)
  b = await builder("panel lower column live", { width: 1700, height: 960 });
  await b.toggle(T.navigator, true);
  await b.toggle(T.components, true);
  await b.toggle(T.data, true);
  const threeStand = await b.frames();
  await b.menu(T.theme); // (not on the rail: the header menu's Workspace entry)
  const four = await b.frames();
  const fourSeen = {};
  for (const height of [900, 1000, 1100, 1300]) {
    await b.size({ width: 1700, height });
    fourSeen[height] = sides(await b.frames());
  }
  await b.size({ width: 1700, height: 960 });
  await b.reload();
  const fourLoaded = await b.frames();
  check(
    "S Theme opened where the Navigator and Components stand in one column and Data beside (960 high, no room for it in either at its own height): under Data — the two that stand keep their frames, none at its minimum; the same sides at 900 – 1300 and loaded again",
    same(four.navigator, threeStand.navigator) &&
      same(four.components, threeStand.components) &&
      four.theme[0] === four.datatable[0] &&
      four.theme[1] > four.datatable[1] &&
      four.datatable[0] > four.navigator[0] &&
      Math.min(four.theme[3], four.datatable[3]) > 320 &&
      Object.values(fourSeen).every((found) => same(found, sides(four))) &&
      same(fourLoaded, four),
    { threeStand, four, fourSeen, fourLoaded },
  );
  await b.close();

  // T — the column's own panels closed: the first opened beside stands in the column, the other
  //     stays beside (not the two squeezed into one column, the next one empty)
  b = await builder("panel closed place live", { width: 1700, height: 960 });
  await b.toggle(T.navigator, true);
  await b.toggle(T.components, true);
  await b.toggle(T.data, true);
  await b.menu(T.theme);
  const fourStand = await b.frames();
  await b.toggle(T.navigator, false);
  await b.toggle(T.components, false);
  const leftAlone = await b.frames();
  const aloneSeen = {};
  for (const height of [900, 1000, 1090]) {
    await b.size({ width: 1700, height });
    aloneSeen[height] = sides(await b.frames());
  }
  await b.size(TALL);
  const aloneHigh = sides(await b.frames());
  await b.size({ width: 1700, height: 960 });
  await b.reload();
  const aloneLoaded = await b.frames();
  await b.toggle(T.navigator, true);
  await b.toggle(T.components, true);
  const restored = await b.frames();
  check(
    "T Navigator and Components closed where Data and Theme stood beside them (960 high): Data stands in their column and Theme stays beside, both at their own heights (520) — the same sides at 900 – 1090 and loaded again, one column in a high window; the two opened again, the four stand as before",
    same(sides(leftAlone), [["datatable"], ["theme"]]) &&
      leftAlone.datatable[0] === fourStand.navigator[0] &&
      leftAlone.theme[0] === fourStand.theme[0] &&
      leftAlone.datatable[3] === 520 &&
      leftAlone.theme[3] === 520 &&
      Object.values(aloneSeen).every((found) =>
        same(found, sides(leftAlone)),
      ) &&
      same(aloneHigh, [["datatable", "theme"]]) &&
      same(aloneLoaded, leftAlone) &&
      same(restored, fourStand),
    { fourStand, leftAlone, aloneSeen, aloneHigh, aloneLoaded, restored },
  );

  // U — another panel opened there: Data is the column's own now — the closed ones are opened as
  //     any other (not at the places they stood in beside Data and Theme)
  await b.toggle(T.navigator, false);
  await b.toggle(T.components, false);
  const aloneAgain = await b.frames();
  await b.menu(T.site);
  const withSite = await b.frames();
  await b.menu(T.site);
  const siteClosed = await b.frames();
  await b.toggle(T.navigator, true);
  await b.toggle(T.components, true);
  const reopened = await b.frames();
  check(
    "U Site opened where Data stands in the column and Theme beside (as high: its own column, under Data) and closed, then the Navigator and Components opened again: Data and Theme keep their columns throughout, the Navigator stands above Data at their own heights (320 · 520), Components above Theme in the rail's order (520 · 384) — two and two, none at its minimum",
    same(aloneAgain, leftAlone) &&
      same(withSite.theme, leftAlone.theme) &&
      withSite.datatable[0] === leftAlone.datatable[0] &&
      withSite.datatable[3] === 520 &&
      withSite.site[0] === withSite.datatable[0] &&
      withSite.site[1] > withSite.datatable[1] &&
      same(siteClosed, leftAlone) &&
      same(sides(reopened), [
        ["navigator", "datatable"],
        ["components", "theme"],
      ]) &&
      reopened.datatable[0] === leftAlone.datatable[0] &&
      reopened.theme[0] === leftAlone.theme[0] &&
      reopened.navigator[3] === 320 &&
      reopened.datatable[3] === 520 &&
      reopened.components[3] === 520 &&
      reopened.theme[3] > 320,
    { aloneAgain, withSite, siteClosed, reopened },
  );

  // V — the boundary between two columns at their minimum widths (228 · 228): the first grows
  //     into the workspace's free width, the second moved along at its width (before, the two
  //     only traded width — at their minimums the boundary did not move at all)
  const gapX = reopened.navigator[0] + reopened.navigator[2] + 2;
  const gapY = reopened.navigator[1] + reopened.navigator[3] / 2;
  await b.page.mouse.move(gapX, gapY);
  await b.page.mouse.down();
  await b.page.mouse.move(gapX + 80, gapY, { steps: 4 });
  await b.page.mouse.move(gapX + 150, gapY, { steps: 4 });
  const pushed = await b.frames();
  await b.page.mouse.up();
  await b.page.waitForTimeout(800);
  const pushedLetGo = await b.frames();
  await b.reload();
  const pushedLoaded = await b.frames();
  const pushedX = pushedLoaded.navigator[0] + pushedLoaded.navigator[2] + 2;
  await b.page.mouse.move(pushedX, gapY);
  await b.page.mouse.down();
  await b.page.mouse.move(pushedX - 80, gapY, { steps: 4 });
  await b.page.mouse.move(pushedX - 200, gapY, { steps: 4 });
  await b.page.mouse.up();
  await b.page.waitForTimeout(800);
  const traded = await b.frames();
  check(
    "V two columns 228 wide, the boundary between them dragged 150 to the right: the first column is 378 wide, the second stands 150 further at 228 — let go and loaded again the same; dragged back past its minimum, the first is 228 again and the second took the width (378)",
    reopened.navigator[2] === 228 &&
      reopened.theme[2] === 228 &&
      pushed.navigator[2] === 378 &&
      pushed.datatable[2] === 378 &&
      pushed.theme[2] === 228 &&
      pushed.components[2] === 228 &&
      pushed.theme[0] === reopened.theme[0] + 150 &&
      same(sides(pushed), sides(reopened)) &&
      same(pushedLetGo, pushed) &&
      same(pushedLoaded, pushed) &&
      traded.navigator[2] === 228 &&
      traded.theme[2] === 378 &&
      traded.theme[0] === reopened.theme[0],
    { reopened, pushed, pushedLetGo, pushedLoaded, traded },
  );
  await b.shot("v-boundary-pushed");
  await b.close();

  // W — a panel closed leaves room in its column while the column beside is squeezed: the panel
  //     of that one that fits the room at its own height stands there (before, the panels left
  //     never changed columns — one alone above room, three squeezed beside it). The one closed
  //     opened again, all stand as before.
  b = await builder("panel close fill live", { width: 1700, height: 960 });
  await b.toggle(T.components, true);
  await b.menu(T.site);
  await b.menu(T.theme);
  await b.toggle(T.navigator, true);
  await b.toggle(T.data, true);
  const crowded = await b.frames();
  await b.menu(T.theme);
  const filled = await b.frames();
  const filledSeen = {};
  for (const height of [860, 1000, 1090]) {
    await b.size({ width: 1700, height });
    filledSeen[height] = sides(await b.frames());
  }
  await b.size({ width: 1700, height: 960 });
  await b.reload();
  const filledLoaded = await b.frames();
  await b.menu(T.theme);
  const crowdedAgain = await b.frames();
  check(
    "W Components · Theme in the column and the Navigator · Data · Site squeezed beside (960 high), Theme closed: the Navigator stands above Components at its own height (320), Data and Site beside with the room it left (520 · 384), every panel as wide as it was — the same sides at 860 – 1090 and loaded again; Theme opened again, the five stand as before",
    same(sides(crowded), [
      ["components", "theme"],
      ["navigator", "datatable", "site"],
    ]) &&
      same(sides(filled), [
        ["navigator", "components"],
        ["datatable", "site"],
      ]) &&
      filled.navigator[3] === 320 &&
      filled.components[3] === 520 &&
      filled.datatable[3] === 520 &&
      filled.site[3] === 384 &&
      Object.keys(filled).every((id) => filled[id][2] === crowded[id][2]) &&
      Object.values(filledSeen).every((found) => same(found, sides(filled))) &&
      same(filledLoaded, filled) &&
      same(crowdedAgain, crowded),
    { crowded, filled, filledSeen, filledLoaded, crowdedAgain },
  );
  await b.shot("w-close-filled");
  await b.close();

  // X — the panel that fits would make Data's wide column narrow (a column is no wider than its
  //     narrowest panel allows): closing a panel does not change the width of another
  b = await builder("panel close width live", { width: 1700, height: 960 });
  await b.toggle(T.data, true);
  await b.menu(T.theme);
  await b.menu(T.site);
  await b.toggle(T.navigator, true);
  await b.toggle(T.components, true);
  const wideStand = await b.frames();
  await b.menu(T.site);
  const wideClosed = await b.frames();
  check(
    "X Data opened first (its column as wide as the workspace allows), Site under it, three panels squeezed beside; Site closed: the Navigator is not moved into Data's column — Data and the three beside are as wide and where they were",
    wideStand.datatable[2] > 640 &&
      same(sides(wideClosed), [
        ["datatable"],
        ["navigator", "components", "theme"],
      ]) &&
      ["datatable", "navigator", "components", "theme"].every((id) =>
        same(wideClosed[id], wideStand[id]),
      ),
    { wideStand, wideClosed },
  );
  await b.close();

  // Y — a panel took the room of the one closed, then another panel was opened: the closed one
  //     opened again does not put the first back where it would be squeezed beside room (before,
  //     always at its place — the Navigator, Data and Site squeezed in one column, room under
  //     Theme). Two columns by a drop: Theme at the Navigator's left edge.
  b = await builder("panel reopen after change live", {
    width: 1700,
    height: 852,
  });
  await b.toggle(T.components, false);
  await b.toggle(T.data, false);
  await b.toggle(T.navigator, true);
  await b.menu(T.theme);
  const yGrip = await b.page
    .locator('.panel-wrapper[data-panel="theme"] .panel-move-handle')
    .boundingBox();
  const yAt = (await b.frames()).navigator;
  await b.page.mouse.move(
    yGrip.x + yGrip.width / 2,
    yGrip.y + yGrip.height / 2,
  );
  await b.page.mouse.down();
  await b.page.mouse.move(yAt[0] + 80, yAt[1] + yAt[3] / 2, { steps: 8 });
  await b.page.mouse.move(yAt[0] + 3, yAt[1] + yAt[3] / 2, { steps: 6 });
  await b.page.waitForTimeout(300);
  await b.page.mouse.up();
  await b.page.waitForTimeout(900);
  const yTwoColumns = await b.frames();
  await b.menu(T.site);
  const ySiteUnder = await b.frames();
  await b.menu(T.theme);
  const ySiteAlone = await b.frames();
  await b.toggle(T.data, true);
  const yDataOpened = await b.frames();
  await b.menu(T.theme);
  const yThemeBack = await b.frames();
  await b.reload();
  const yLoaded = await b.frames();
  check(
    "Y Theme dropped at the Navigator's left edge (two columns, 800 high), Site squeezed under the Navigator; Theme closed: Site stands in its column at its own height; Data opened under the Navigator; Theme opened again: Site stays under Theme, the Navigator and Data beside — no column of three squeezed beside room, the same loaded again",
    same(sides(yTwoColumns), [["theme"], ["navigator"]]) &&
      same(sides(ySiteUnder), [["theme"], ["navigator", "site"]]) &&
      ySiteUnder.site[3] < 560 &&
      same(sides(ySiteAlone), [["site"], ["navigator"]]) &&
      ySiteAlone.site[3] === 560 &&
      same(sides(yDataOpened), [["site"], ["navigator", "datatable"]]) &&
      same(sides(yThemeBack), [
        ["theme", "site"],
        ["navigator", "datatable"],
      ]) &&
      yThemeBack.theme[3] === 520 &&
      yThemeBack.navigator[3] === 320 &&
      yThemeBack.site[3] >= 160 &&
      yThemeBack.datatable[3] >= 320 &&
      same(yLoaded, yThemeBack),
    {
      yTwoColumns,
      ySiteUnder,
      ySiteAlone,
      yDataOpened,
      yThemeBack,
      yLoaded,
    },
  );
  await b.shot("y-reopen-after-change");
  await b.close();

  // Z — a panel dropped at the side of another stands beside it, though a column of the cluster
  //     shows none of its panels (before, that column was one of the cluster's two: the new
  //     column was folded into the one dropped beside — the two stacked). Theme at the
  //     Navigator's left edge and closed: its column shows nothing. Components opened under the
  //     Navigator, then dropped at the Navigator's left edge.
  b = await builder("panel side drop live", { width: 1700, height: 1052 });
  const zDrop = async (panel, at) => {
    const grip = await b.page
      .locator(`.panel-wrapper[data-panel="${panel}"] .panel-move-handle`)
      .boundingBox();
    await b.page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await b.page.mouse.down();
    await b.page.mouse.move(at[0] + 80, at[1] + at[3] / 2, { steps: 8 });
    await b.page.mouse.move(at[0] + 3, at[1] + at[3] / 2, { steps: 6 });
    await b.page.waitForTimeout(300);
    await b.page.mouse.up();
    await b.page.waitForTimeout(900);
  };
  await b.toggle(T.components, false);
  await b.toggle(T.data, false);
  await b.toggle(T.navigator, true);
  await b.menu(T.theme);
  await zDrop("theme", (await b.frames()).navigator);
  const zTwoColumns = await b.frames();
  await b.menu(T.theme);
  await b.toggle(T.components, true);
  const zStacked = await b.frames();
  await zDrop("components", zStacked.navigator);
  const zBeside = await b.frames();
  await b.reload();
  const zLoaded = await b.frames();
  check(
    "Z Theme dropped at the Navigator's left edge and closed (its column shows nothing), Components opened under the Navigator (1000 high: one column) and dropped at the Navigator's left edge: Components stands left of the Navigator, both at the top at their own heights (520 · 320) — not stacked, the same loaded again",
    same(sides(zTwoColumns), [["theme"], ["navigator"]]) &&
      same(sides(zStacked), [["navigator", "components"]]) &&
      same(sides(zBeside), [["components"], ["navigator"]]) &&
      zBeside.components[1] === zBeside.navigator[1] &&
      zBeside.components[3] === 520 &&
      zBeside.navigator[3] === 320 &&
      same(zLoaded, zBeside),
    { zTwoColumns, zStacked, zBeside, zLoaded },
  );
  await b.shot("z-side-drop");
  await b.close();
} catch (error) {
  check("the run", false, {
    error: String(error.stack ?? error).slice(0, 600),
  });
} finally {
  check("no page error", errors.length === 0, errors.slice(0, 5));
  await browser.close(); // (the projects lived in this run's own browser profiles)
  const pass = results.filter(Boolean).length;
  console.log(`${pass}/${results.length}`);
  process.exit(pass === results.length ? 0 : 1);
}
