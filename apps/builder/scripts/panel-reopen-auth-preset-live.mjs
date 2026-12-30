#!/usr/bin/env node
// Four observations left after the low-window fix (2026-12-23), each in a new project of its own
// browser profile:
//   G. a panel closed and opened again in a window lower than the arrangement stands where it was
//      (also after a reload between the two), and a higher window shows the panels as arranged.
//   H. the Data panel opens over the whole width the first time (ADR-288); narrowed by the user and
//      closed, it opens again at that width.
//   I. the API editor's tabs are shown in a Data panel 228 wide (icon tabs — the selected one
//      carries its label, the others their name as `aria-label`).
//   J. the Auth tab changes only the entry it wrote: rows named like an API key and another
//      secret reference stay through edits one after another (another tab looked at in between),
//      and the secret is carried by one row.
//   K. panels never opened at their place: two opened in the low window stand in the second column
//      as they would in the window the arrangement was made in; one opened alone in a window lower
//      than its own height stays in its column.
//   BUILDER_URL=http://localhost:5173 LOCALE=ko-KR node apps/builder/scripts/panel-reopen-auth-preset-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/panel-reopen-auth-preset-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const LOCALE = process.env.LOCALE ?? "ko-KR";
const T = LOCALE.startsWith("ko")
  ? {
      data: "데이터",
      navigator: "탐색기",
      components: "컴포넌트",
      design: "디자인",
      theme: "테마",
      settings: "설정",
      secretName: "secret 이름",
      auth: "인증",
      apiKey: "API Key",
      none: "없음",
      where: "위치",
      query: "쿼리",
      keyName: "키 이름",
    }
  : {
      data: "Data",
      navigator: "Navigator",
      components: "Components",
      design: "Design",
      theme: "Theme",
      settings: "Settings",
      secretName: "Secret name",
      auth: "Auth",
      apiKey: "API key",
      none: "None",
      where: "In",
      query: "Query",
      keyName: "Key name",
    };
const TALL = { width: 1700, height: 1500 };
const MEDIUM = { width: 1700, height: 1000 };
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
async function builder(name) {
  const context = await browser.newContext({
    storageState: loadStorageState(
      new URL("./.auth-session.json", import.meta.url).pathname,
      new URL(BASE).origin,
    ),
    locale: LOCALE,
    viewport: TALL,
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
  const size = async (viewport) => {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(600);
  };
  const reload = async () => {
    await page.reload();
    await ready();
  };
  /** A panel with no rail button here: the header menu's entry (a toggle). */
  const menu = async (label) => {
    await page.locator("button.header-menu-button").click();
    await page.waitForTimeout(400);
    await page
      .locator('[role="menu"] [role^="menuitem"]')
      .filter({ hasText: new RegExp(`^${label}(⌥\\d|⌘,)?$`) })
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

try {
  // G · I · J — Navigator · Components · Data, in that order: one column in a window this high.
  let b = await builder("panel reopen auth preset live");
  for (const label of [T.navigator, T.components, T.data])
    await b.toggle(label, true);
  const arranged = await b.frames();
  check(
    "G a high window: the three panels are one column, 228 wide",
    arranged.navigator[0] === arranged.datatable[0] &&
      arranged.datatable[2] === 228,
    arranged,
  );

  await b.page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
      h.commands.setDataEntries({
        label: "data",
        puts: [
          {
            kind: "apiServer",
            id: "data:apiServer:api",
            name: "api",
            key: "api",
            baseUrl: "https://api.test",
            credentials: "same-origin",
          },
          {
            kind: "endpoint",
            id: "data:endpoint:api",
            name: "api",
            method: "GET",
            serverId: "data:apiServer:api",
            path: "/one",
            headers: [
              { key: "X-API-Key", value: "raw", enabled: true },
              {
                key: "Authorization",
                value: "Bearer {{secret.A}}",
                enabled: true,
              },
            ],
            queryParams: [
              { key: "key", value: "k", type: "string", required: false },
              { key: "token", value: "t", type: "string", required: false },
            ],
            bodyType: "none",
            bodyTemplate: "",
            responseMapping: { dataPath: "" },
            executionMode: "client",
          },
        ],
      }),
    );
  });
  await b.page.waitForTimeout(800);
  const panel = b.page.locator(".datatable-panel");
  await panel.locator(".panel-tab").nth(1).click();
  await b.page.waitForTimeout(400);
  await panel
    .locator(".elementItem")
    .filter({ hasText: "api" })
    .first()
    .click();
  await b.page.waitForTimeout(800);

  // I
  const tabs = panel.locator(".datatable-api-tabs .panel-tab");
  const labels = await tabs.evaluateAll((nodes) =>
    nodes.map((node) => {
      const tab = node.getBoundingClientRect();
      const icon = node.querySelector("svg")?.getBoundingClientRect();
      const label = node.querySelector(".panel-tab-label");
      // (The text's own width against its box — `scrollWidth` rounds a cut of under a pixel away.)
      const range = document.createRange();
      if (label) range.selectNodeContents(label);
      return {
        name: node.getAttribute("aria-label"),
        icon: Boolean(
          icon &&
          icon.width >= 12 &&
          icon.left >= tab.left &&
          icon.right <= tab.right + 0.5,
        ),
        selected: node.hasAttribute("data-selected"),
        label: label?.textContent ?? null,
        whole: label
          ? range.getBoundingClientRect().width <=
            label.getBoundingClientRect().width
          : null,
      };
    }),
  );
  check(
    "I a Data panel 228 wide: the API editor's five tabs are shown — each its icon and name, the selected one its whole label",
    labels.length === 5 &&
      labels.every((tab) => tab.name && tab.icon) &&
      labels.filter((tab) => tab.selected).length === 1 &&
      labels.every((tab) => (tab.selected ? tab.whole === true : !tab.label)),
    labels,
  );
  await b.shot("i-api-tabs-228");

  // J
  const entry = () =>
    b.page.evaluate(() => {
      const found =
        window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
          "data:endpoint:api",
        );
      return {
        headers: found.headers.map((header) => [header.key, header.value]),
        query: found.queryParams.map((query) => [query.key, query.value]),
      };
    });
  await tabs.nth(3).click();
  await b.page.waitForTimeout(400);
  const secretName = panel
    .getByText(T.secretName, { exact: true })
    .locator("xpath=following::input[1]");
  await secretName.fill("B");
  await secretName.blur();
  await b.page.waitForTimeout(900);
  const saved = await entry();
  check(
    "J the secret renamed in the Auth tab: the bearer header changes, the rows named like an API key stay",
    same(saved, {
      headers: [
        ["X-API-Key", "raw"],
        ["Authorization", "Bearer {{secret.B}}"],
      ],
      query: [
        ["key", "k"],
        ["token", "t"],
      ],
    }),
    saved,
  );
  // J — edits one after another, another tab looked at in between
  const body = panel.locator('.datatable-api-tabs [role="tabpanel"]');
  const choose = async (field, option) => {
    await body
      .locator(`button[aria-haspopup="listbox"][aria-label="${field}"]`)
      .click();
    await b.page.waitForTimeout(300);
    await b.page.getByRole("option", { name: option, exact: true }).click();
    await b.page.waitForTimeout(800);
  };
  const type = async (legend, value) => {
    const input = body
      .getByText(legend, { exact: true })
      .locator("xpath=following::input[1]");
    await input.fill(value);
    await input.press("Tab");
    await b.page.waitForTimeout(800);
  };
  const lookAway = async () => {
    await tabs.nth(1).click();
    await b.page.waitForTimeout(300);
    await tabs.nth(3).click();
    await b.page.waitForTimeout(400);
  };
  await b.page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const found = h.workspace.runtime.graph.getEntry("data:endpoint:api");
    h.workspace.execute(
      h.commands.setDataEntries({
        label: "data",
        puts: [
          {
            ...found,
            headers: [
              { key: "X-Signature", value: "{{secret.SIG}}", enabled: true },
              { key: "X-Auth-Token", value: "abc", enabled: true },
              {
                key: "Authorization",
                value: "Bearer {{secret.B}}",
                enabled: true,
              },
            ],
          },
        ],
      }),
    );
  });
  await b.page.waitForTimeout(800);
  await lookAway();
  const others = [
    ["X-Signature", "{{secret.SIG}}"],
    ["X-Auth-Token", "abc"],
  ];
  const steps = [];
  await choose(T.auth, T.apiKey);
  steps.push(await entry());
  await lookAway();
  await type(T.keyName, "X-Service-Key");
  steps.push(await entry());
  await choose(T.where, T.query);
  steps.push(await entry());
  await type(T.keyName, "api_key");
  steps.push(await entry());
  await lookAway();
  await choose(T.auth, T.none);
  steps.push(await entry());
  await lookAway();
  const shownNone = await body
    .locator(`button[aria-haspopup="listbox"][aria-label="${T.auth}"]`)
    .innerText();
  const rows = [
    ["key", "k"],
    ["token", "t"],
  ];
  check(
    "J API Key chosen, named, moved to the query, named again, then no preset: only the tab's own row changes",
    same(steps, [
      { headers: [...others, ["X-API-Key", "{{secret.B}}"]], query: rows },
      { headers: [...others, ["X-Service-Key", "{{secret.B}}"]], query: rows },
      { headers: others, query: [...rows, ["X-Service-Key", "{{secret.B}}"]] },
      { headers: others, query: [...rows, ["api_key", "{{secret.B}}"]] },
      { headers: others, query: rows },
    ]) && shownNone.includes(T.none),
    { steps, shownNone },
  );
  // J — an edit undone: the tab shows the edit before it, and the next edit replaces that entry
  const undo = async () => {
    await b.page.evaluate(() => document.activeElement?.blur?.());
    await b.page.keyboard.press("Meta+z");
    await b.page.waitForTimeout(900);
  };
  const keyNameShown = () =>
    body
      .getByText(T.keyName, { exact: true })
      .locator("xpath=following::input[1]")
      .inputValue();
  await choose(T.auth, T.apiKey);
  await type(T.keyName, "X-Renamed");
  await undo();
  const afterUndo = { shown: await keyNameShown(), saved: await entry() };
  await type(T.keyName, "X-Third");
  const afterEdit = await entry();
  // (No preset names no secret: the key chosen after it carries the endpoint's own name.)
  const carried = afterUndo.saved.headers.at(-1)?.[1];
  check(
    "J the key's rename undone, then named again: the tab shows the entry it wrote before, and replaces that one",
    afterUndo.shown === "X-API-Key" &&
      /^\{\{secret\.\w+\}\}$/.test(carried ?? "") &&
      same(afterUndo.saved.headers, [...others, ["X-API-Key", carried]]) &&
      same(afterEdit, {
        headers: [...others, ["X-Third", carried]],
        query: rows,
      }),
    { afterUndo, afterEdit },
  );
  // J — no preset, then an Authorization header written elsewhere: the tab shows it
  await choose(T.auth, T.none);
  await b.page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const found = h.workspace.runtime.graph.getEntry("data:endpoint:api");
    h.workspace.execute(
      h.commands.setDataEntries({
        label: "data",
        puts: [
          {
            ...found,
            headers: [
              ...found.headers,
              {
                key: "Authorization",
                value: "Bearer {{secret.ELSEWHERE}}",
                enabled: true,
              },
            ],
          },
        ],
      }),
    );
  });
  await b.page.waitForTimeout(800);
  const elsewhere = await body
    .getByText(T.secretName, { exact: true })
    .locator("xpath=following::input[1]")
    .inputValue()
    .catch(() => "(no secret field)");
  check(
    "J no preset, then a bearer header written elsewhere: the Auth tab shows it",
    elsewhere === "ELSEWHERE",
    { elsewhere, saved: await entry() },
  );
  await tabs.nth(1).click();
  await b.page.waitForTimeout(300);
  await b.shot("j-headers-after-edits");

  // G — closed and opened again where the window shows the column in two
  await b.size(LOW);
  const low = await b.frames();
  check(
    "G a low window: Data goes on in the next column",
    low.datatable[0] > low.navigator[0] && low.datatable[2] === 228,
    low,
  );
  await b.toggle(T.components, false);
  const closed = await b.frames();
  await b.toggle(T.components, true);
  let again = await b.frames();
  check(
    "G Components closed and opened again in the low window: shown as before",
    !("components" in closed) && same(again, low),
    { closed, again },
  );
  await b.shot("g-low-reopened");
  await b.toggle(T.components, false);
  await b.reload();
  await b.toggle(T.components, true);
  again = await b.frames();
  check(
    "G closed, the page loaded again, opened: shown as before",
    same(again, low),
    again,
  );
  await b.toggle(T.data, false);
  await b.toggle(T.data, true);
  again = await b.frames();
  check(
    "G Data closed and opened again in the low window: shown as before, 228 wide",
    same(again, low),
    again,
  );
  await b.size(MEDIUM);
  const medium = await b.frames();
  await b.toggle(T.components, false);
  await b.toggle(T.components, true);
  again = await b.frames();
  check(
    "G a window that only squeezes the column: closed and opened again, shown as before",
    medium.datatable[0] === medium.navigator[0] && same(again, medium),
    { medium, again },
  );
  await b.size(TALL);
  again = await b.frames();
  check(
    "G a high window again: the panels are as they were arranged",
    same(again, arranged),
    { again, arranged },
  );
  await b.shot("g-high-again");

  // K — two panels never opened there, opened in the low window
  await b.size(LOW);
  await b.menu(T.theme);
  await b.menu(T.settings);
  const lowFive = await b.frames();
  await b.shot("k-low-two-new");
  await b.size(TALL);
  again = await b.frames();
  const surfaceBottom = await b.page
    .locator(".panel-dock-surface")
    .evaluate((node) => Math.round(node.getBoundingClientRect().bottom));
  check(
    "K Theme and Settings first opened in the low window: in view there, and in a high window the three as arranged with the two in the next column",
    Object.values(lowFive).every(([, y, , h]) => y + h <= 560) &&
      same(
        Object.fromEntries(
          ["navigator", "components", "datatable"].map((id) => [id, again[id]]),
        ),
        arranged,
      ) &&
      again.theme[0] > arranged.navigator[0] &&
      again.settings[0] === again.theme[0] &&
      again.settings[1] > again.theme[1] &&
      Object.values(again).every(([, y, , h]) => y + h <= surfaceBottom),
    { lowFive, again },
  );
  await b.shot("k-high-two-new");
  await b.menu(T.theme);
  await b.menu(T.settings);

  // H — every left panel closed, Data opened again alone: where and as wide as the user had it
  for (const label of [T.navigator, T.components, T.data])
    await b.toggle(label, false);
  await b.toggle(T.data, true);
  again = await b.frames();
  check(
    "H Data closed with its column and opened again alone: its column and width as arranged",
    same(Object.keys(again), ["datatable"]) &&
      again.datatable[0] === arranged.datatable[0] &&
      again.datatable[2] === arranged.datatable[2] &&
      again.datatable[3] === arranged.datatable[3],
    again,
  );
  await b.close();

  // H — a first opening, in a profile where Data was never opened
  b = await builder("panel reopen data width live");
  await b.toggle(T.data, true);
  const first = (await b.frames()).datatable;
  const surface = await b.page
    .locator(".panel-dock-surface")
    .evaluate((node) => Math.round(node.getBoundingClientRect().width));
  check(
    "H the first opening: Data is as wide as the workspace (ADR-288)",
    first[2] === surface,
    { first, surface },
  );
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
  }, first[0] + first[2]);
  await b.page.mouse.move(handle[0], handle[1]);
  await b.page.mouse.down();
  await b.page.mouse.move(handle[0] - 500, handle[1], { steps: 8 });
  await b.page.mouse.move(handle[0] - 1000, handle[1], { steps: 8 });
  await b.page.mouse.up();
  await b.page.waitForTimeout(700);
  const narrowed = (await b.frames()).datatable;
  await b.toggle(T.data, false);
  await b.toggle(T.data, true);
  const reopened = (await b.frames()).datatable;
  await b.reload();
  const loaded = (await b.frames()).datatable;
  check(
    "H narrowed by the user, closed and opened again (and loaded again): the width the user gave it",
    narrowed[2] < first[2] - 500 &&
      same(reopened, narrowed) &&
      same(loaded, narrowed),
    { narrowed, reopened, loaded },
  );
  await b.shot("h-data-narrowed-reopened");
  // (Another panel opened for the first time in the same column in between takes its own width.)
  await b.toggle(T.data, false);
  await b.toggle(T.navigator, true);
  const between = (await b.frames()).navigator;
  await b.toggle(T.navigator, false);
  await b.toggle(T.data, true);
  const after = (await b.frames()).datatable;
  await b.toggle(T.data, false);
  await b.toggle(T.navigator, true);
  const navigatorAgain = (await b.frames()).navigator;
  check(
    "H Navigator first opened while Data was closed: each opens again at the width it was closed at",
    between[2] === 228 &&
      same(after, narrowed) &&
      same(navigatorAgain, between),
    { between, after, navigatorAgain },
  );
  await b.close();

  // K — opened alone in a window lower than its own height (a profile where nothing was opened)
  b = await builder("panel reopen alone low live");
  await b.size({ width: 1700, height: 500 });
  await b.toggle(T.design, true);
  await b.toggle(T.components, true);
  const alone = await b.frames();
  const dock = await b.page.locator(".panel-dock-surface").evaluate((node) => {
    const box = node.getBoundingClientRect();
    return [Math.round(box.left), Math.round(box.right)];
  });
  await b.size(MEDIUM);
  await b.toggle(T.navigator, true);
  const stacked = await b.frames();
  check(
    "K Design and Components each opened alone in a window 500 high: at their own edge; Navigator opened in a higher window stacks in the same column",
    alone.properties[0] + alone.properties[2] === dock[1] &&
      alone.components[0] === dock[0] &&
      stacked.navigator[0] === stacked.components[0] &&
      stacked.properties[0] + stacked.properties[2] === dock[1],
    { alone, dock, stacked },
  );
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
