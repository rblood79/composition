// Components panel tabs (2026-12-22, ADR-329 사용자 결정 3 (a)): `Components | Blocks` under one
// search. In the real Builder: the Components tab is the palette and inserts; the Blocks tab lists
// no component; the query survives a tab change and the closed tab shows a dot while it has
// matches; the tab body scrolls; arrow keys move between the tabs.
//
//   BUILDER_URL=http://localhost:5174 node apps/builder/scripts/components-panel-tabs-live.mjs <out>
//   (AUTH_STATE=<path> when the session file is in another checkout)
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const AUTH =
  process.env.AUTH_STATE ?? "apps/builder/scripts/.auth-session.json";
const state = JSON.parse(readFileSync(AUTH, "utf8"));
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const errors = [];
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}\n`,
  );
};
try {
  const context = await browser.newContext({
    storageState: state,
    viewport: { width: 1600, height: 1000 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  await page.goto(`${BASE}/dashboard`, { timeout: 60000 });
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click({ timeout: 60000 });
  await page.waitForTimeout(300);
  await page.keyboard.type("Components panel tabs");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 60000 });
  await page.waitForSelector(".app:not(.builder-booting)", { timeout: 60000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 60000 },
  );
  await page.waitForTimeout(1000);

  const search = page.getByLabel("Search components");
  if (!(await search.isVisible().catch(() => false)))
    await page
      .getByRole("button", { name: "Components", exact: true })
      .first()
      .click();
  await search.waitFor();
  const panel = page.locator(".panel:has(.component-search-field)");
  const tab = (name) => panel.getByRole("tab", { name, exact: true });
  const items = panel.locator(".list-item");
  const nodes = () =>
    page.evaluate(
      () => window.__COMPOSITION_CATALOG__.workspace.root.canvasInputs.size,
    );
  const box = await panel.boundingBox();
  const row = await panel.locator(".panel-tabrow").boundingBox();
  record(
    "opens-on-components",
    (await tab("Components").getAttribute("aria-selected")) === "true" &&
      (await items.count()) > 100,
    { items: await items.count(), panel: box, tabrow: row },
  );
  await panel.screenshot({ path: `${OUT}/components.png` });

  const scroll = await panel.locator(".panel-contents").evaluate((el) => {
    el.scrollTop = 500;
    return {
      top: el.scrollTop,
      client: el.clientHeight,
      full: el.scrollHeight,
    };
  });
  record("body-scrolls", scroll.top > 0 && scroll.full > scroll.client, scroll);

  await tab("Blocks").click();
  record(
    "blocks-lists-no-component",
    (await items.count()) === 0 &&
      (await panel.getByText("No blocks yet").isVisible()),
    { items: await items.count() },
  );
  await panel.screenshot({ path: `${OUT}/blocks.png` });

  await search.fill("checkbox");
  const dot = tab("Components").locator(".panel-icon-tab-dot");
  await dot.waitFor();
  const hint = await tab("Components").locator("[title]").getAttribute("title");
  await panel.screenshot({ path: `${OUT}/blocks-search.png` });
  record("closed-tab-marks-matches", true, { hint });

  await tab("Blocks").focus();
  await page.keyboard.press("ArrowLeft");
  await items.first().waitFor();
  const names = await items.allTextContents();
  record(
    "query-survives-arrow-tab-change",
    (await search.inputValue()) === "checkbox" && names.length < 10,
    { names },
  );
  await panel.screenshot({ path: `${OUT}/components-search.png` });

  const before = await nodes();
  await items
    .filter({ hasText: /^Checkbox$/ })
    .first()
    .click();
  await page.waitForTimeout(800);
  const after = await nodes();
  record("insert-works", after > before, { before, after });

  await search.fill("");
  await panel.getByText("Recently used").waitFor();
  await tab("Blocks").click();
  record(
    "recent-belongs-to-components",
    (await panel.getByText("Recently used").count()) === 0,
    {},
  );
  await page.screenshot({ path: `${OUT}/builder.png` });
} catch (error) {
  record("harness", false, { message: String(error).slice(0, 600) });
} finally {
  record("console-clean", errors.length === 0, { errors: errors.slice(0, 5) });
  writeFileSync(`${OUT}/result.json`, JSON.stringify(results, null, 2));
  await browser.close();
}
process.exit(results.every((r) => r.pass) ? 0 : 1);
