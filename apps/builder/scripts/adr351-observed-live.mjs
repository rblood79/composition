#!/usr/bin/env node
// The four faults seen beside ADR-351 (2026-12-23), in a new project of its own profile:
//   A. the API editor's URL follows an undo; pressing it and leaving saves nothing.
//   B. an import preview in a low panel: its buttons in view and pressable.
//   C. the variable table in the narrowest panel: names readable, the delete button reached sideways.
//   D. the Preview of a document that needs the formula engine, whose chunk fails: the page shows
//      and follows edits.
//   BUILDER_URL=http://localhost:5173 LOCALE=ko-KR node apps/builder/scripts/adr351-observed-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/adr351-observed-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const LOCALE = process.env.LOCALE ?? "ko-KR";
const KO = LOCALE.startsWith("ko");
const T = KO
  ? { data: "데이터", insert: "삽입", compare: /^비교 모드/, apply: "가져오기" }
  : { data: "Data", insert: /^Insert/, compare: /^Compare/, apply: "Import" };

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  storageState: loadStorageState(
    new URL("./.auth-session.json", import.meta.url).pathname,
    new URL(BASE).origin,
  ),
  locale: LOCALE,
  viewport: { width: 1700, height: 1100 },
});
await context.addInitScript(
  (locale) => localStorage.setItem("composition-locale", locale),
  LOCALE,
);
const page = await context.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const until = async (read, ok, ms = 10000) => {
  const end = Date.now() + ms;
  let got = await read();
  while (!ok(got) && Date.now() < end) {
    await page.waitForTimeout(100);
    got = await read();
  }
  return got;
};
/** Drag the Data panel's right and bottom edges to a size. */
const size = async (width, height) => {
  const wrapper = page.locator('.panel-wrapper[data-panel="datatable"]');
  const edges = page.locator(`[role=separator][aria-label*="${T.data}"]`);
  for (const [i, axis, want] of [
    [0, "width", width],
    [1, "height", height],
  ]) {
    const box = await wrapper.boundingBox();
    const edge = await edges.nth(i).boundingBox();
    const x = edge.x + edge.width / 2;
    const y = edge.y + edge.height / 2;
    const by = want - box[axis];
    const [dx, dy] = axis === "width" ? [by, 0] : [0, by];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 5 });
    await page.mouse.move(x + dx, y + dy, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(400);
  }
  const box = await wrapper.boundingBox();
  return [Math.round(box.width), Math.round(box.height)];
};
/** Drawn, inside the panel, and what a press there hits. */
const pressable = (locator) =>
  locator.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.x + box.width / 2,
      box.y + box.height / 2,
    );
    return node.contains(hit);
  });
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project|새 프로젝트/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr351 observed live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  const ready = () =>
    page.waitForFunction(
      () => window.__COMPOSITION_CATALOG__?.workspace,
      null,
      { timeout: 30000 },
    );
  await ready();
  await page.waitForTimeout(1500);
  const rail = page.locator(
    `.panel-toggle-rail button[aria-label="${T.data}"]`,
  );
  if ((await rail.getAttribute("aria-pressed")) !== "true") await rail.click();
  await page.evaluate(async () => {
    const module = (path) =>
      import(
        performance
          .getEntriesByType("resource")
          .map((entry) => entry.name)
          .filter((url) => new URL(url).pathname === path)
          .at(-1) ?? path
      );
    const { useDataStore } = await module("/src/builder/stores/data.ts");
    const { useDataTableEditorStore } = await module(
      "/src/builder/panels/datatable/stores/dataTableEditorStore.ts",
    );
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    ws.execute(
      h.commands.setDataEntries({
        label: "data",
        puts: [
          {
            kind: "collection",
            id: "data:collection:imp",
            name: "Imp",
            useMockData: true,
            mockData: [],
            schema: [{ id: "imp-id", key: "id", type: "string" }],
          },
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
            headers: [],
            queryParams: [],
            bodyType: "none",
            bodyTemplate: "",
            responseMapping: { dataPath: "" },
            executionMode: "client",
          },
        ],
      }),
    );
    await useDataStore.getState().applyDataChange({
      origin: "user",
      ops: Array.from({ length: 6 }, (_, i) => ({
        op: "define_variable",
        definition: { name: `variable${i}`, type: "string", scope: "global" },
      })),
    });
    window.__F__ = {
      editor: () => useDataTableEditorStore.getState(),
      state: () => useDataStore.getState(),
      path: () => ws.runtime.graph.getEntry("data:endpoint:api").path,
    };
  });
  await page.waitForTimeout(800);
  const panel = page.locator(".datatable-panel");
  const open = async (tab, name) => {
    await panel.locator(".panel-tab").nth(tab).click();
    await page.waitForTimeout(400);
    const close = panel.locator(".datatable-body-header button").last();
    if (await close.count()) await close.click();
    await page.waitForTimeout(300);
    await panel
      .locator(".elementItem")
      .filter({ hasText: name })
      .first()
      .click();
    await page.waitForTimeout(800);
  };

  // A
  await open(1, "api");
  const url = panel.locator(".datatable-api-url");
  const path = () => page.evaluate(() => window.__F__.path());
  await url.fill("https://api.test/two");
  await panel.locator(".datatable-body-header").click();
  await until(path, (got) => got === "/two");
  const undo = () =>
    page.evaluate(() => window.__COMPOSITION_CATALOG__.workspace.undo());
  await undo();
  let shown = await until(
    () => url.inputValue(),
    (got) => got === "https://api.test/one",
  );
  await url.click();
  await panel.locator(".datatable-body-header").click();
  await page.waitForTimeout(600);
  check(
    "A the URL follows the undo; press and leave saves nothing",
    shown === "https://api.test/one" && (await path()) === "/one",
    { shown, saved: await path() },
  );
  await shot("a-undone");

  // B
  const csv = [
    "id,name,qty,lead,boss,since,note,more",
    "A,x,1,2,3,2026-01-01,n,m",
  ].join("\n");
  for (const [w, h] of [
    [900, 520],
    [700, 360],
    [300, 420],
    [300, 100], // (the smallest the panel goes)
  ]) {
    await size(900, 700);
    await open(0, "Imp");
    await panel.getByRole("button", { name: T.insert }).first().click();
    await page.waitForTimeout(300);
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("menuitem").filter({ hasText: /CSV/ }).first().click();
    await (
      await chooser
    ).setFiles({
      name: "rows.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });
    await panel.locator(".datatable-import").waitFor();
    const got = await size(w, h);
    const buttons = panel.locator(".datatable-import-actions button");
    const ok = [
      await pressable(buttons.first()),
      await pressable(buttons.last()),
    ];
    const cols = await panel
      .locator(".datatable-import-cols")
      .evaluate((node) => [node.clientHeight, node.scrollHeight]);
    check(`B ${w}×${h} the import's buttons are in view`, ok[0] && ok[1], {
      got,
      ok,
      cols,
    });
    await shot(`b-${w}x${h}`);
    // (A choice reached by keyboard is not left under the pinned buttons.)
    const choices = panel.locator(
      ".datatable-import-cols button, .datatable-import [role=radio], .datatable-import input[type=radio]",
    );
    const hidden = [];
    await panel.locator(".datatable-import-cols button").first().focus();
    for (let i = 0; i < 9; i++) {
      const under = await page.evaluate(() => {
        const node = document.activeElement;
        const bar = document
          .querySelector(".datatable-import-actions")
          .getBoundingClientRect();
        const box = (node.closest("label") ?? node).getBoundingClientRect();
        return !node.closest(".datatable-import-actions") &&
          box.bottom > bar.top + 1
          ? node.getAttribute("aria-label") || node.textContent || node.tagName
          : null;
      });
      if (under) hidden.push(under);
      await page.keyboard.press("Tab");
      await page.waitForTimeout(60);
    }
    check(
      `B ${w}×${h} no focused choice under the buttons`,
      hidden.length === 0,
      { choices: await choices.count(), hidden },
    );
    await buttons.first().click();
    await panel.locator(".datatable-import").waitFor({ state: "detached" });
  }

  // C
  await size(900, 520);
  await panel.locator(".panel-tab").nth(2).click();
  await page.waitForTimeout(400);
  await panel.locator(".elementItem").first().click();
  await panel.locator(".variable-table").waitFor();
  const got = await size(300, 520);
  const table = await panel.locator(".variable-table-wrap").evaluate((wrap) => {
    const name = wrap.querySelector(
      ".variable-table__cell-name .variable-table__text",
    );
    return {
      name: [name.clientWidth, name.scrollWidth, name.textContent],
      wrap: [wrap.clientWidth, wrap.scrollWidth],
    };
  });
  check(
    "C the narrowest panel: the name is whole",
    table.name[0] > 0 && table.name[1] <= table.name[0],
    { got, ...table },
  );
  await shot("c-narrow");
  const wrap = await panel.locator(".variable-table-wrap").boundingBox();
  await page.mouse.move(wrap.x + 60, wrap.y + 60);
  await page.mouse.wheel(400, 0);
  await page.waitForTimeout(400);
  check(
    "C the wheel brings the delete button in",
    await pressable(panel.locator(".variable-table__delete").first()),
    {},
  );
  await shot("c-narrow-end");
  await size(900, 520);
  check(
    "C a wide panel does not scroll sideways",
    await panel
      .locator(".variable-table-wrap")
      .evaluate((node) => node.scrollWidth <= node.clientWidth),
    {},
  );

  // D
  await page.evaluate(async () => {
    const h = window.__COMPOSITION_CATALOG__;
    const put = () =>
      h.workspace.execute(
        h.commands.setDataEntries({
          label: "calc",
          puts: [
            {
              kind: "collection",
              id: "data:collection:calc",
              name: "Calc",
              keyField: "calc-id",
              useMockData: true,
              mockData: [
                { id: "A", raw: null },
                { id: "B", raw: "A" },
              ],
              schema: [
                { id: "calc-id", key: "id", type: "string" },
                { id: "calc-raw", key: "raw", type: "string" },
                {
                  id: "calc-up",
                  key: "up",
                  type: "string",
                  formula: "'calc-raw'",
                  reference: {
                    collectionId: "calc",
                    keyField: "calc-id",
                    hierarchy: { name: "H", kind: "containment" },
                  },
                },
                {
                  id: "calc-n",
                  key: "n",
                  type: "number",
                  rollup: {
                    from: { collectionId: "calc", field: "calc-up" },
                    fn: "count",
                  },
                },
              ],
            },
          ],
        }),
      );
    // (The first step that needs the formula engine is refused, and starts its load.)
    for (let i = 0; ; i++)
      try {
        return void put();
      } catch (error) {
        if (error.code !== "DERIVED_ENGINE_NOT_READY" || i > 50) throw error;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
  });
  await rail.click();
  const components = page.locator(
    `.panel-toggle-rail button[aria-label="${KO ? "컴포넌트" : "Components"}"]`,
  );
  if ((await components.getAttribute("aria-pressed")) !== "true")
    await components.click();
  await page
    .locator('.panel-wrapper[data-panel="components"]')
    .getByRole("button", { name: KO ? "텍스트" : "Text", exact: true })
    .first()
    .click();
  await page.waitForTimeout(2500); // (the autosave)
  let failed = 0;
  await page.route(/collections\/formula\/instance\.ts/, (route) => {
    if (route.request().frame() === page.mainFrame()) return route.continue();
    failed += 1;
    return route.abort();
  });
  await page.reload();
  await ready();
  await page.waitForTimeout(500);
  const write = (value) =>
    page.evaluate((value) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const record = [...ws.root.canvasInputs.values()].find(
        (item) => ws.root.typeOf(item) === "Text",
      );
      ws.execute(
        h.commands.setFields({
          targets: [ws.positionOfRecord(record.id).target],
          props: { children: { kind: "set", value } },
        }),
      );
    }, value);
  await write("before");
  await page.getByRole("button", { name: T.compare }).first().click();
  const preview = async () => {
    for (const frame of page.frames())
      if (frame !== page.mainFrame()) {
        const text = await frame
          .evaluate(() => document.body.innerText.trim())
          .catch(() => "");
        if (text) return text;
      }
    return "";
  };
  shown = await until(preview, (text) => text.includes("before"), 20000);
  check(
    "D the engine's chunk fails: the Preview shows the page",
    failed > 0 && shown.includes("before"),
    { failed, shown },
  );
  await write("after");
  shown = await until(preview, (text) => text.includes("after"));
  check("D and follows the next edit", shown.includes("after"), { shown });
  await components.click();
  await page.waitForTimeout(400);
  await shot("d-preview");
  check("page errors 0", errors.length === 0, errors);
} catch (error) {
  results.push(false);
  console.log("FAIL", error.message);
  await shot("error");
} finally {
  await browser.close();
}
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
