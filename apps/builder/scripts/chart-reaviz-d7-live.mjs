#!/usr/bin/env node
// Chart reaviz 7단계 D7 live — Calendar 월 보기 (`calendarView: "month"`, reaviz `CalendarHeatmap` `view="month"`)
//   (사용자 2026-12-02 「시작해」, headed Chrome).
//   1. Components 패널에서 「Calendar Heatmap」 을 넣는다
//   2. Design 패널 — 「Calendar view」 칸이 Year
//   2b. 패널 Preset 칸에서 「Month」 → calendarView month · 칸 Month, Week Start 1 → Custom
//   3. Canvas 해 보기를 찍는다
//   4. 월 보기 + 1 월 31 일 → Publish: 31 칸 · 5 주 × 7 · 첫 주 4 칸 · 「January」 · 요일 이름 없음 · 툴팁 날짜
//   5. 월요일 시작 → 첫 주 5 칸
//   6. 6 주 달 (2025-03) → 6 열 · 31 칸
//   7. Year 로 되돌림 → 짧은 달 이름 · 요일 이름
//   8. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d7-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d7-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1600)}\n`,
  );
};

const state = loadStorageState(
  `${REPO}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 900 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz d7 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const search = page.getByRole("searchbox", { name: "Search components" });
  if (!(await search.isVisible().catch(() => false))) {
    await page.keyboard.press("Alt+Digit2");
    await page.waitForTimeout(500);
  }
  const charts = () =>
    page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()]
        .filter((r) => ws.root.typeOf(r) === "Chart")
        .map((r) => ({ id: r.id, sourceId: r.sourceId, props: r.props }));
    });

  await search.fill("calendar heatmap");
  await page.waitForTimeout(400);
  await page
    .locator("button.list-item")
    .filter({ hasText: /^Calendar Heatmap$/ })
    .first()
    .click();
  await page.waitForFunction(
    () => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()].some(
        (r) => ws.root.typeOf(r) === "Chart",
      );
    },
    null,
    { timeout: 20000 },
  );
  const rc = (await charts())[0];
  record(
    "1. Components panel → Calendar Heatmap",
    rc?.props.chartType === "calendar",
    {
      chartType: rc?.props.chartType,
      calendarView: rc?.props.calendarView,
      dimension: rc?.props.dimension,
      metric: rc?.props.metric,
    },
  );
  if (rc?.props.chartType !== "calendar")
    throw new Error("calendar not inserted");
  const setProps = (sourceId, values) =>
    page.evaluate(
      ([id, v]) => {
        const h = window.__COMPOSITION_CATALOG__;
        h.workspace.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id }],
            props: Object.fromEntries(
              Object.entries(v).map(([k, val]) => [
                k,
                { kind: "set", value: val },
              ]),
            ),
          }),
        );
      },
      [sourceId, values],
    );

  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  // 2. Design 패널 — 보기 칸 (Calendar view · Year) 과 프리셋 Month.
  await page.evaluate(
    (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
    rc.id,
  );
  if (
    !(await page
      .getByText(/^Chart type$/i)
      .first()
      .isVisible()
      .catch(() => false))
  ) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Alt+Digit5");
    await page.waitForTimeout(1200);
  }
  await page.waitForTimeout(800);
  const panelText = await panel.evaluate((root) =>
    root.innerText.split("\n").map((l) => l.trim()),
  );
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  const viewLabel = panelText.find((l) => /^calendar view$/i.test(l));
  record(
    "2. Design panel — Calendar view field shows Year",
    !!viewLabel && panelText.includes("Year"),
    {
      viewLabel,
      year: panelText.includes("Year"),
      month: panelText.includes("Month"),
    },
  );

  // 2b. 패널의 Preset 칸에서 「Month」 를 고른다 → 문서 calendarView month · 칸이 Month. 이어서 Week Start 1 → Custom.
  const presetButton = () =>
    panel.getByRole("button", { name: /Preset/ }).first();
  await presetButton().click();
  await page.waitForTimeout(400);
  await page
    .getByRole("option", { name: /^Month$/ })
    .first()
    .click();
  await page.waitForTimeout(1000);
  const afterPreset = (await charts())[0];
  const presetText = (await presetButton().textContent())?.trim();
  await page.screenshot({ path: `${OUT}/2b-panel-month-preset.png` });
  await setProps(rc.sourceId, { weekStart: 1 });
  await page.waitForTimeout(800);
  const customText = (await presetButton().textContent())?.trim();
  record(
    "2b. Preset 「Month」 from the panel → calendarView month, preset reads Month; Week Start 1 → Custom",
    afterPreset?.props.calendarView === "month" &&
      /Month/.test(presetText ?? "") &&
      /Custom/.test(customText ?? ""),
    { calendarView: afterPreset?.props.calendarView, presetText, customText },
  );
  await setProps(rc.sourceId, { weekStart: 0 });

  const FAMILY = "g[data-chart-family='calendar']";
  const openPublish = async (tag) => {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const popup = context.waitForEvent("page", { timeout: 30000 });
    await page.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((b) =>
          ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
        )
        ?.click(),
    );
    const pub = await popup;
    pub.on("pageerror", (e) => errors.push(`publish ${tag}: ${e.message}`));
    await pub.bringToFront();
    await pub.waitForURL((url) => String(url) !== "about:blank", {
      timeout: 30000,
    });
    return pub;
  };

  const waitCells = (pub) =>
    pub
      .waitForFunction((sel) => document.querySelector(sel), FAMILY, {
        timeout: 30000,
      })
      .then(() => pub.waitForTimeout(1200));
  const read = (pub) =>
    pub.evaluate((sel) => {
      const g = document.querySelector(sel);
      if (!g) return { cells: 0, missing: true };
      const cells = [...g.querySelectorAll("path")].filter((p) => {
        const f = p.getAttribute("fill") ?? "";
        return f !== "" && f !== "none";
      });
      const boxes = cells.map((p) => p.getBBox());
      const xs = [...new Set(boxes.map((b) => Math.round(b.x)))].sort(
        (a, b) => a - b,
      );
      const ys = [...new Set(boxes.map((b) => Math.round(b.y)))].sort(
        (a, b) => a - b,
      );
      const firstCol = boxes.filter((b) => Math.round(b.x) === xs[0]).length;
      return {
        cells: cells.length,
        columns: xs.length,
        rows: ys.length,
        firstCol,
        texts: [...g.ownerSVGElement.querySelectorAll("text")].map(
          (t) => t.textContent,
        ),
        invalid: [...document.querySelectorAll(".react-aria-Chart")].some((c) =>
          (c.textContent ?? "").includes("Check chart settings"),
        ),
      };
    }, FAMILY);
  const days = (y, m, n, v = 5) =>
    Array.from({ length: n }, (_, i) => ({
      [rc.props.dimension]:
        `${y}-${String(m).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`,
      [rc.props.metric]: v,
    }));

  // 3. 기본 (해 보기) Canvas.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/3-canvas-year.png` });

  // 4. 월 보기 — 1 월 31 일 모두 값 5. 일요일 시작: 5 주 · 첫 주 4 칸 (수 ~ 토) · 「January」 · 요일 이름 없음.
  await setProps(rc.sourceId, {
    calendarView: "month",
    data: days(2025, 1, 31),
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/4-canvas-month.png` });
  const pub1 = await openPublish("month");
  await waitCells(pub1);
  const m1 = await read(pub1);
  // 가리키기 — 가운데 칸.
  const tip = await pub1.evaluate((sel) => {
    const g = document.querySelector(sel);
    const p = [...g.querySelectorAll("path")].filter(
      (x) => (x.getAttribute("fill") ?? "none") !== "none",
    )[15];
    const b = p.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }, FAMILY);
  await pub1.mouse.move(tip.x, tip.y);
  await pub1.waitForTimeout(600);
  const tipText = await pub1.evaluate(
    () =>
      document.querySelector(".react-aria-Chart-tooltip")?.textContent ?? null,
  );
  await pub1.screenshot({ path: `${OUT}/4-publish-month-hover.png` });
  record(
    "4. Month view (Sunday start) — 31 cells, 5 columns × 7 rows, first column 4, label January, no weekday names, tooltip 2025-01-xx",
    m1.cells === 31 &&
      m1.columns === 5 &&
      m1.rows === 7 &&
      m1.firstCol === 4 &&
      m1.texts.includes("January") &&
      !m1.texts.some((t) => ["Mon", "Wed", "Fri"].includes(t)) &&
      /2025-01-\d\d/.test(tipText ?? "") &&
      !m1.invalid,
    { ...m1, tipText },
  );
  await page.bringToFront();

  // 5. 월요일 시작 + 월 보기 — 첫 주 5 칸 (수 ~ 일).
  await setProps(rc.sourceId, { weekStart: 1 });
  await page.waitForTimeout(800);
  const pub2 = await openPublish("monday");
  await waitCells(pub2);
  const m2 = await read(pub2);
  record(
    "5. Monday start + Month — first column 5 cells, 5 columns",
    m2.cells === 31 && m2.firstCol === 5 && m2.columns === 5,
    m2,
  );
  await page.bringToFront();

  // 6. 6 주 달 (2025-03, 1 일 토요일 · 일요일 시작) — 6 열 · 31 칸 · March.
  await setProps(rc.sourceId, { weekStart: 0, data: days(2025, 3, 31) });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/6-canvas-march.png` });
  const pub3 = await openPublish("march");
  await waitCells(pub3);
  const m3 = await read(pub3);
  record(
    "6. six-week month (March 2025) — 6 columns, 31 cells, label March",
    m3.cells === 31 && m3.columns === 6 && m3.texts.includes("March"),
    m3,
  );
  await page.bringToFront();

  // 7. 패널에서 Year 로 되돌림 — 짧은 달 이름 · 요일 이름.
  await setProps(rc.sourceId, {
    calendarView: "year",
    data: [...days(2025, 1, 31), ...days(2025, 2, 28)],
  });
  await page.waitForTimeout(800);
  const pub4 = await openPublish("year");
  await waitCells(pub4);
  const m4 = await read(pub4);
  record(
    "7. back to Year — 59 cells, Jan · Feb · Mon · Wed · Fri, no January",
    m4.cells === 59 &&
      ["Jan", "Feb", "Mon", "Wed", "Fri"].every((t) => m4.texts.includes(t)) &&
      !m4.texts.includes("January"),
    m4,
  );
  await page.bringToFront();
  record("8. page errors 0", errors.length === 0, { errors });
} catch (e) {
  record("harness", false, String(e?.stack ?? e));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  process.exit(failed ? 1 : 0);
}
