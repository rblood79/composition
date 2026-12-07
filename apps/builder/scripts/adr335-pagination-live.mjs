#!/usr/bin/env node
// ADR-335 Phase 1 — Pagination live (headed Chrome, real Builder + Preview window).
//
// A new project (dev handle `__COMPOSITION_CATALOG__`): a 250-row mock collection, a ListBox bound to
// it with row display 「Pages」 20 a page, and two Paginations connected to that list (리뷰 Round 3
// 시나리오 — 250 행 · 20 행씩). In the Preview window:
//   ① page 1: first row Row 1, both Paginations' Previous disabled, Next enabled
//   ② press 「3」 in the first Pagination: first row Row 41, both show page 3 current, Previous enabled
//   ③ Next: Row 61 · page 4; page-last: Row 241 · Next disabled
//   ④ keyboard: Tab to the first Pagination's Next, Enter → next page
//   ⑤ site language ko (`LANG=ko`): the step words 이전 · 다음, the landmark 「페이지 탐색」
//
//   BUILDER_URL=http://localhost:5173 [LANG=ko] node apps/builder/scripts/adr335-pagination-live.mjs
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const LANG = process.env.LANG === "ko" ? "ko" : "en";
const REPO = process.cwd();
const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();
const errors = [];
const watch = (p, name) => {
  p.on("pageerror", (e) => errors.push(`${name} pageerror: ${e.message}`));
  p.on("console", (m) => {
    if (m.type() === "error" && !/favicon/.test(m.location()?.url ?? ""))
      errors.push(`${name} console: ${m.text().slice(0, 300)}`);
  });
};
watch(page, "builder");
const result = { lang: LANG };
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project|새 프로젝트/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type(`zz-adr335-pagination-${LANG}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    {
      timeout: 30000,
    },
  );
  await page.waitForTimeout(1500);
  result.setup = await page.evaluate((LANG) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.root.runtime.graph;
    const C = h.commands;
    const set = (value) => ({ kind: "set", value });
    ws.execute(C.setSiteSettings({ patch: { lang: LANG } }));
    ws.execute(
      C.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:rows",
            name: "Rows",
            schema: [
              { id: "f-id", key: "id", type: "string" },
              { id: "f-label", key: "label", type: "string", label: "Label" },
            ],
            mockData: Array.from({ length: 250 }, (_, i) => ({
              id: `r${i + 1}`,
              label: `Row ${i + 1}`,
            })),
            useMockData: true,
          },
        ],
        label: "rows",
      }),
    );
    const body = g.getEntry(ws.session.getSnapshot().pageId).children[0];
    const insert = (id, type) =>
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id,
              definitionId: h.palette.catalogPaletteDefinitionId(
                g.library,
                type,
              ),
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
    const list = "project:node:adr335-list";
    insert("project:node:adr335-pager-a", "Pagination");
    insert(list, "ListBox");
    insert("project:node:adr335-pager-b", "Pagination");
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: list }],
        h.binding.catalogBindingRef({
          source: "dataTable",
          collectionId: "rows",
          name: "Rows",
        }),
      ),
    );
    ws.execute(h.rowDisplay.setRowDisplay(list, { mode: "pages", size: 20 }));
    // (The first Pagination's 「Rows per page」 Select — its label in the site's language.)
    ws.execute(
      C.setFields({
        targets: [{ kind: "node", id: "project:node:adr335-pager-a" }],
        props: { showRowsPerPage: set(true) },
      }),
    );
    for (const pager of [
      "project:node:adr335-pager-a",
      "project:node:adr335-pager-b",
    ])
      ws.execute(h.rowDisplay.setPagination(pager, list));
    void set;
    return { body, contract: g.library.contractVersion };
  }, LANG);
  await page.waitForTimeout(1200);
  const popup = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub = await popup;
  watch(pub, "preview");
  await pub.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  await pub.waitForSelector('[data-catalog-id*="adr335-list"] [role=option]', {
    state: "attached",
    timeout: 60000,
  });
  await pub.waitForTimeout(800);
  const read = () =>
    pub.evaluate(() => {
      const pagers = [
        ...document.querySelectorAll("nav.react-aria-Pagination"),
      ];
      const option = document.querySelector(
        '[data-catalog-id*="adr335-list"] [role=option]',
      );
      return {
        rowsPerPage: document
          .querySelector(
            ".react-aria-Pagination .react-aria-Select .react-aria-Label",
          )
          ?.textContent?.trim(),
        firstRow: option?.textContent?.trim(),
        pagers: pagers.map((nav) => ({
          name: nav.getAttribute("aria-label"),
          current: nav
            .querySelector('[aria-current="page"]')
            ?.textContent?.trim(),
          buttons: [...nav.querySelectorAll("button")]
            .filter((b) => !b.closest(".react-aria-Select"))
            .map(
              (b) =>
                `${b.textContent.trim()}:${b.getAttribute("slot") ?? "-"}${b.disabled ? ":disabled" : ""}`,
            ),
        })),
      };
    });
  const click = async (selector) => {
    await pub.locator(selector).first().click();
    await pub.waitForTimeout(700);
  };
  const A = '[data-catalog-id*="adr335-pager-a"]';
  result.page1 = await read();
  await click(`${A} button[slot="page-3"]`);
  result.page3 = await read();
  await click(`${A} button[slot="next"]`);
  result.page4 = await read();
  await click(`${A} button[slot="page-last"]`);
  result.last = await read();
  await click(`${A} button[slot="page-first"]`);
  result.backToFirst = await read();
  // (Keyboard: focus the first Pagination's Next, Enter.)
  await pub.locator(`${A} button[slot="next"]`).first().focus();
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(700);
  result.keyboardNext = await read();
  result.focusVisible = await pub.evaluate(
    () => document.activeElement?.getAttribute("data-focus-visible") ?? null,
  );
} catch (error) {
  result.failure = String(error?.stack ?? error);
} finally {
  result.errors = errors;
  console.log(JSON.stringify(result, null, 1));
  await browser.close();
}
