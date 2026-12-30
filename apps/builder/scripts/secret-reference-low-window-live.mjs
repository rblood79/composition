#!/usr/bin/env node
// Two faults left beside ADR-351 (2026-12-23), in a new project of its own profile:
//   E. a `{{secret.NAME}}` a person gives is stored as given (typed in a header value, or by the
//      Auth tab over a plain token); one the AI gives back still means "unchanged".
//   F. a window too low for a column's panels: the last panel goes on in the next column at its
//      minimum height or more, the import there is usable, and a higher window (also after a
//      reload in the low one, or a panel opened on the other side there) shows the panels as they
//      were arranged.
//   BUILDER_URL=http://localhost:5173 LOCALE=ko-KR node apps/builder/scripts/secret-reference-low-window-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/secret-reference-low-window-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const LOCALE = process.env.LOCALE ?? "ko-KR";
const KO = LOCALE.startsWith("ko");
const T = KO
  ? {
      data: "데이터",
      navigator: "탐색기",
      secretName: "secret 이름",
      design: "디자인",
      components: "컴포넌트",
      insert: "삽입",
    }
  : {
      data: "Data",
      navigator: "Navigator",
      secretName: "Secret name",
      design: "Design",
      components: "Components",
      insert: /^Insert/,
    };
const TALL = { width: 1700, height: 1500 };
const LOW = { width: 1700, height: 560 };

const browser = await chromium.launch({ channel: "chrome" });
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
const ready = () =>
  page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, {
    timeout: 30000,
  });
const show = async (label) => {
  const button = page.locator(
    `.panel-toggle-rail button[aria-label="${label}"]`,
  );
  if ((await button.getAttribute("aria-pressed")) !== "true")
    await button.click();
  await page.waitForTimeout(300);
};
/** The three left panels' frames, rounded. */
const frames = () =>
  page.evaluate(() =>
    Object.fromEntries(
      ["navigator", "components", "datatable"].map((id) => {
        const box = document
          .querySelector(`.panel-wrapper[data-panel="${id}"]`)
          .getBoundingClientRect();
        return [id, [box.x, box.y, box.width, box.height].map(Math.round)];
      }),
    ),
  );
const pressable = (locator) =>
  locator.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.x + box.width / 2,
      box.y + box.height / 2,
    );
    return node.contains(hit);
  });
const oneColumn = (f) =>
  f.navigator[0] === f.components[0] && f.components[0] === f.datatable[0];
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project|새 프로젝트/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("secret reference low window live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await ready();
  await page.waitForTimeout(1500);
  // (Navigator · Components · Data, in that order: one column in a window this high.)
  await show(T.navigator);
  await show(T.components);
  await show(T.data);
  const seed = () =>
    page.evaluate(async () => {
      const module = (path) =>
        import(
          performance
            .getEntriesByType("resource")
            .map((entry) => entry.name)
            .filter((url) => new URL(url).pathname === path)
            .at(-1) ?? path
        );
      const { useDataStore } = await module("/src/builder/stores/data.ts");
      window.__F__ = {
        headers: () =>
          Object.fromEntries(
            window.__COMPOSITION_CATALOG__.workspace.runtime.graph
              .getEntry("data:endpoint:api")
              .headers.map((header) => [header.key, header.value]),
          ),
        endpointId: () => useDataStore.getState().apiEndpoints.get("api").id,
        apply: (change) => useDataStore.getState().applyDataChange(change),
      };
    });
  await seed();
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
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
            headers: [
              { key: "X-Trace", value: "plain", enabled: true },
              {
                key: "Authorization",
                value: "Bearer plain-token",
                enabled: true,
              },
              { key: "X-Signature", value: "raw-sig", enabled: true },
            ],
            queryParams: [],
            bodyType: "none",
            bodyTemplate: "",
            responseMapping: { dataPath: "" },
            executionMode: "client",
          },
        ],
      }),
    );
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
  const headers = () => page.evaluate(() => window.__F__.headers());

  // F — before
  const arranged = await frames();
  check(
    "F a high window: the three panels are one column",
    oneColumn(arranged),
    arranged,
  );
  await shot("f-high");

  // E
  await open(1, "api");
  const tabs = panel.locator(".datatable-api-tabs .panel-tab");
  await tabs.nth(1).click();
  const value = panel
    .locator(".datatable-kv-row")
    .first()
    .locator("input")
    .nth(1);
  await value.fill("");
  await value.pressSequentially("{{secret.TOKEN}}", { delay: 40 });
  await page.waitForTimeout(600);
  let saved = await until(
    headers,
    (got) => got["X-Trace"] === "{{secret.TOKEN}}",
    3000,
  );
  check(
    "E a reference typed in a header value is stored whole",
    saved["X-Trace"] === "{{secret.TOKEN}}" &&
      (await value.inputValue()) === "{{secret.TOKEN}}",
    { saved: saved["X-Trace"], shown: await value.inputValue() },
  );
  await shot("e-typed");
  await tabs.nth(3).click();
  await page.waitForTimeout(400);
  const secretName = panel
    .getByText(T.secretName, { exact: true })
    .locator("xpath=following::input[1]");
  await secretName.fill("MAIN");
  await secretName.blur();
  saved = await until(
    headers,
    (got) => got.Authorization === "Bearer {{secret.MAIN}}",
    3000,
  );
  check(
    "E the Auth tab's reference replaces the plain token",
    saved.Authorization === "Bearer {{secret.MAIN}}",
    { saved: saved.Authorization },
  );
  await shot("e-auth");
  await page.evaluate(() =>
    window.__F__.apply({
      origin: "ai",
      ops: [
        {
          op: "define_api_server",
          server: { key: "api", baseUrl: "https://api.test" },
        },
        {
          op: "define_endpoint",
          endpoint: {
            id: window.__F__.endpointId(),
            name: "api",
            method: "GET",
            server: "api",
            path: "/one",
            headers: [
              {
                key: "X-Signature",
                value: "{{secret.X_SIGNATURE}}",
                enabled: true,
              },
            ],
          },
        },
      ],
    }),
  );
  saved = await headers();
  check(
    "E a reference the AI gives back keeps the stored value",
    saved["X-Signature"] === "raw-sig",
    { saved },
  );

  // F — low
  await page.waitForTimeout(600); // (the layout's save)
  await page.setViewportSize(LOW);
  await page.waitForTimeout(600);
  const low = await frames();
  const surface = await page
    .locator(".panel-dock-surface")
    .evaluate((node) => Math.round(node.getBoundingClientRect().bottom));
  check(
    "F a low window: Data goes on in the next column, no panel under its minimum",
    low.datatable[0] > low.navigator[0] &&
      low.navigator[0] === low.components[0] &&
      low.datatable[3] >= 320 &&
      low.navigator[3] >= 160 &&
      low.components[3] >= 160 &&
      Object.values(low).every(([, y, , h]) => y + h <= surface),
    { low, surface },
  );
  await shot("f-low");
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
    buffer: Buffer.from("id,name,qty\nA,x,1\n"),
  });
  await panel.locator(".datatable-import").waitFor();
  const buttons = panel.locator(".datatable-import-actions button");
  check(
    "F a low window: the import's buttons are in view",
    (await pressable(buttons.first())) && (await pressable(buttons.last())),
    { datatable: (await frames()).datatable },
  );
  await shot("f-low-import");
  await buttons.first().click();
  await panel.locator(".datatable-import").waitFor({ state: "detached" });

  // F — high again
  await page.setViewportSize(TALL);
  await page.waitForTimeout(600);
  let again = await frames();
  check(
    "F a high window again: the panels are as they were arranged",
    JSON.stringify(again) === JSON.stringify(arranged),
    { again, arranged },
  );
  await shot("f-high-again");

  // F — a panel opened on the other side while the window is low
  await page.setViewportSize(LOW);
  await page.waitForTimeout(400);
  await show(T.design);
  await page.waitForTimeout(600); // (the layout's save)
  await shot("f-low-design");
  await page.setViewportSize(TALL);
  await page.waitForTimeout(600);
  again = await frames();
  await page.reload();
  await ready();
  await page.waitForTimeout(1500);
  const kept = await frames();
  check(
    "F the Design panel opened in the low window: the left column is as arranged, also after a reload",
    JSON.stringify(again) === JSON.stringify(arranged) &&
      JSON.stringify(kept) === JSON.stringify(arranged) &&
      (await page
        .locator('.panel-wrapper[data-panel="properties"]')
        .isVisible()),
    { again, kept },
  );

  // F — a reload in the low window, then a high one
  await page.setViewportSize(LOW);
  await page.waitForTimeout(400);
  await page.reload();
  await ready();
  await page.waitForTimeout(1500);
  const reloaded = await frames();
  await page.locator('.panel-wrapper[data-panel="navigator"]').click({
    position: { x: 40, y: 40 },
  });
  await page.waitForTimeout(600); // (a press in a panel saves nothing of the low arrangement)
  await page.setViewportSize(TALL);
  await page.waitForTimeout(600);
  again = await frames();
  check(
    "F loaded in the low window, then a high one: one column again",
    reloaded.datatable[0] > reloaded.navigator[0] &&
      reloaded.datatable[3] >= 320 &&
      JSON.stringify(again) === JSON.stringify(arranged),
    { reloaded, again },
  );
  await shot("f-reloaded-high");
} catch (error) {
  check("the run", false, { error: String(error) });
  await shot("failed").catch(() => {});
} finally {
  check("no page error", errors.length === 0, errors.slice(0, 5));
  await browser.close(); // (the project lived in this run's own browser profile)
  const pass = results.filter(Boolean).length;
  console.log(`${pass}/${results.length}`);
  process.exit(pass === results.length ? 0 : 1);
}
