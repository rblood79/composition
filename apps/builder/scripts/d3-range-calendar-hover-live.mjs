// RangeCalendar 기간 안 날짜 hover live (2026-12-06, 사용자 결정 「가까운 단계로」): real Builder (headed Chrome),
// Compare Mode. S2 `blue-500` · invalid `negative-300` 대신 가장 가까운 테마 역할 — `--chart-accent-4` · invalid
// `--negative-subtle`. light · dark 테마 둘 다 Preview 의 계산값 = 그 역할 변수의 값 (종전 color-mix 아님).
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-range-calendar-hover-live.mjs <out>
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
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1200)}\n`);
};
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 range calendar hover");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);

const inserted = await page.evaluate(() => {
  const h = window.__COMPOSITION_CATALOG__;
  const ws = h.workspace;
  try {
    ws.selectRecords([]);
    ws.execute(
      h.palette.catalogPaletteInsertPlan(
        {
          graph: ws.runtime.graph,
          records: ws.root.domInputs,
          selection: () => [],
          itemOfRecord: (i) => ws.itemOfRecord(i),
          pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
          newId: ws.newId,
        },
        "RangeCalendar",
      ).command,
    );
  } catch (e) {
    return String(e).slice(0, 200);
  }
  return "RangeCalendar";
});
record("palette insert RangeCalendar", inserted === "RangeCalendar", inserted);
await page.waitForTimeout(1200);

const setProps = (props) =>
  page.evaluate((props) => {
    const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
    const root = ws.root;
    const cal = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "RangeCalendar");
    ws.execute(
      c.setFields({
        targets: [ws.itemOfRecord(cal.id).target],
        props: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, { kind: "set", value: v }])),
      }),
    );
  }, props);
const setTheme = (id, darkMode) =>
  page.evaluate(
    ({ id, darkMode }) => {
      const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
      ws.execute(
        c.createTheme({
          theme: { kind: "theme", id, name: id, tokenIds: [], preset: { tint: "blue", neutral: "neutral", radius: "md", darkMode } },
          activate: true,
        }),
      );
    },
    { id, darkMode },
  );

await setProps({ value: { start: "2026-12-08", end: "2026-12-12" } });
await page.waitForTimeout(1500);
const frame = page.frameLocator("#previewFrame");
const middle = frame.locator('.react-aria-RangeCalendar .react-aria-CalendarCell[data-selected]:not([data-selection-start]):not([data-selection-end])').first();
await middle.waitFor({ timeout: 15000 });

const hoverRead = async (role) => {
  await page.mouse.move(5, 5);
  await page.waitForTimeout(200);
  await middle.hover();
  await page.waitForTimeout(400);
  return page.evaluate((role) => {
    const doc = document.querySelector("#previewFrame").contentDocument;
    const cell = [...doc.querySelectorAll(".react-aria-RangeCalendar .react-aria-CalendarCell[data-hovered]")][0];
    const probe = doc.createElement("div");
    probe.style.background = `var(${role})`;
    doc.body.appendChild(probe);
    const expected = doc.defaultView.getComputedStyle(probe).backgroundColor;
    probe.remove();
    return {
      hovered: !!cell,
      selected: cell?.hasAttribute("data-selected"),
      invalid: cell?.hasAttribute("data-invalid"),
      background: cell ? doc.defaultView.getComputedStyle(cell).backgroundColor : null,
      expected,
      scheme: doc.documentElement.getAttribute("data-theme") ?? doc.documentElement.style.colorScheme,
    };
  }, role);
};

const ok = (m) => m.hovered && m.selected && m.background === m.expected && m.expected !== "rgba(0, 0, 0, 0)";
await setTheme("project:theme:light", "light");
await page.waitForTimeout(1500);
const light = await hoverRead("--chart-accent-4");
record("light: 기간 안 날짜 hover = var(--chart-accent-4)", ok(light), light);
await page.screenshot({ path: `${OUT}/1-light.png` });

await setTheme("project:theme:dark", "dark");
await page.waitForTimeout(1500);
const dark = await hoverRead("--chart-accent-4");
record("dark: 기간 안 날짜 hover = var(--chart-accent-4) (dark 값)", ok(dark) && dark.background !== light.background, { dark, light: light.background });
await page.screenshot({ path: `${OUT}/2-dark.png` });

await setTheme("project:theme:light2", "light");
await setProps({ isInvalid: true });
await page.waitForTimeout(1500);
const invalid = await hoverRead("--negative-subtle");
record("invalid: 기간 안 날짜 hover = var(--negative-subtle)", ok(invalid) && invalid.invalid, invalid);

record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
