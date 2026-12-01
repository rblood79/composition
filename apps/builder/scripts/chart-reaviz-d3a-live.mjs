#!/usr/bin/env node
// Chart 막대 옵션 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 3단계 D3a, headed Chrome).
//   1. Components 패널에서 Bar 하나를 넣는다
//   2. Design 패널 — 「Min value」 · 「Max value」 (i18n 화면 문구) · 「Group Gap」 이 보이고, 「Range Line Width」 · 「Range Line
//      Position」 은 값 끝 선을 켜야 보인다. 누적이면 Min value · Group Gap 이 숨는다
//   3. 두 시리즈 · 세 범주, valueMin 50 · valueMax 120 · groupPadding 24 · 값 끝 선 4px bottom
//   4. Canvas 를 찍는다 (3-canvas.png)
//   5. Publish
//      a. 값 축 눈금 글자에 50 · 120 이 있고 0 은 없다 · 모든 막대 아래 끝이 같은 바닥 (그림 바닥)
//      b. 묶음 사이 = 24px (범주 둘째 · 셋째 묶음 시작 − 앞 묶음 끝)
//      c. 값 끝 선 4px · 막대 아래 끝 안쪽 (선 가운데 = 막대 아래 − 2)
//   6. Publish 차트를 잘라 둔다 (4-publish.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d3a-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d3a-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const DATA = [
  { category: "Mon", value: 60, series: "A" },
  { category: "Tue", value: 90, series: "A" },
  { category: "Wed", value: 75, series: "A" },
  { category: "Mon", value: 70, series: "B" },
  { category: "Tue", value: 65, series: "B" },
  { category: "Wed", value: 80, series: "B" },
];

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1800)}\n`,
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
  await page.keyboard.type("chart reaviz d3a live");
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
  for (let i = 0; i < 1; i++) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill("bar chart");
    await page.waitForTimeout(400);
    await page
      .locator("button.list-item")
      .filter({ hasText: /^Bar Chart$/i })
      .first()
      .click();
    await page.waitForFunction(
      (n) => {
        const ws = window.__COMPOSITION_CATALOG__.workspace;
        return (
          [...ws.root.domInputs.values()].filter(
            (r) => ws.root.typeOf(r) === "Chart",
          ).length > n
        );
      },
      before,
      { timeout: 20000 },
    );
  }
  const list = await charts();
  record("1. Components panel → one bar chart", list.length === 1, {
    n: list.length,
  });
  const [chart] = list;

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

  // 2. Design 패널.
  await page.evaluate(
    (id) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([id]),
    chart.id,
  );
  const chartTypeShown = () =>
    page
      .getByText(/^Chart type$/i)
      .first()
      .isVisible()
      .catch(() => false);
  if (!(await chartTypeShown())) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Alt+Digit5");
    await page.waitForTimeout(1200);
  }
  const shown = async (label) =>
    page
      .getByText(new RegExp(`^${label}$`))
      .first()
      .isVisible()
      .catch(() => false);
  const panel = async () => ({
    min: await shown("Min value"),
    max: await shown("Max value"),
    group: await shown("Group Gap"),
    width: await shown("Range Line Width"),
    position: await shown("Range Line Position"),
  });
  const before = await panel();
  await setProps(chart.sourceId, { rangeLines: true });
  await page.waitForTimeout(800);
  const lines = await panel();
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  await setProps(chart.sourceId, { stackType: "stacked" });
  await page.waitForTimeout(800);
  const stacked = await panel();
  await setProps(chart.sourceId, { stackType: "dodged" });
  record(
    "2. Design panel — range · group shown, line fields after Range Lines, stacked hides Min · Group",
    before.min &&
      before.max &&
      before.group &&
      !before.width &&
      !before.position &&
      lines.width &&
      lines.position &&
      !stacked.min &&
      stacked.max &&
      !stacked.group,
    { before, lines, stacked },
  );

  // 3. 값.
  await setProps(chart.sourceId, {
    data: DATA,
    valueMin: 50,
    valueMax: 120,
    groupPadding: 24,
    rangeLineWidth: 4,
    rangeLinePosition: "bottom",
  });
  const after = (await charts())[0];
  record(
    "3. record carries the props",
    after.props.valueMin === 50 &&
      after.props.valueMax === 120 &&
      after.props.groupPadding === 24 &&
      after.props.rangeLineWidth === 4 &&
      after.props.rangeLinePosition === "bottom",
    after.props,
  );

  // 4. Canvas.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });

  // 5. Publish.
  const popup = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub = await popup;
  pub.on("pageerror", (e) => errors.push(`publish: ${e.message}`));
  await pub.bringToFront();
  await pub.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  await pub.waitForFunction(
    () =>
      document.querySelectorAll(".react-aria-Chart path.recharts-rectangle")
        .length >= 6,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const dom = await pub.evaluate(() => {
    const c = document.querySelector(".react-aria-Chart");
    const nums = (d) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    const bars = [...c.querySelectorAll("path.recharts-rectangle")].map((p) => {
      const b = p.getBBox();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    });
    const lines = [
      ...c.querySelectorAll('.recharts-bar-rectangle path[fill="none"]'),
    ].map((p) => ({
      d: p.getAttribute("d"),
      y: nums(p.getAttribute("d"))[1],
      width: Number(p.getAttribute("stroke-width")),
    }));
    const ticks = [...c.querySelectorAll("[data-chart-decoration] text")].map(
      (t) => t.lastChild?.textContent ?? t.textContent,
    );
    return { bars, lines, ticks };
  });
  const bottoms = dom.bars.map((b) => b.y + b.h);
  const floor = Math.max(...bottoms);
  record(
    "5a. value axis 50 … 120 (no 0) · every bar starts at the same floor",
    dom.ticks.includes("50") &&
      dom.ticks.includes("120") &&
      !dom.ticks.includes("0") &&
      bottoms.every((y) => Math.abs(y - floor) < 0.6),
    { ticks: dom.ticks, bottoms },
  );
  const sorted = [...dom.bars].sort((a, b) => a.x - b.x);
  const gaps = [1, 2].map(
    (g) => sorted[g * 2].x - (sorted[g * 2 - 1].x + sorted[g * 2 - 1].w),
  );
  record(
    "5b. group gap = 24px",
    gaps.every((g) => Math.abs(g - 24) < 0.6),
    { gaps },
  );
  record(
    "5c. range lines 4px inside the bar bottom (center = bottom − 2)",
    dom.lines.length === 6 &&
      dom.lines.every(
        (l) => l.width === 4 && Math.abs(l.y - (floor - 2)) < 0.6,
      ),
    { floor, lines: dom.lines },
  );

  // 6. Publish 차트를 잘라 둔다.
  const cdp = await context.newCDPSession(pub);
  const el = pub.locator(".react-aria-Chart").first();
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox();
  const shot = await cdp.send("Page.captureScreenshot", {
    format: "png",
    clip: { ...box, scale: 1 },
  });
  writeFileSync(`${OUT}/4-publish.png`, Buffer.from(shot.data, "base64"));
  record("7. page errors 0", errors.length === 0, { errors });
} catch (e) {
  record("harness", false, { error: String(e?.stack ?? e) });
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
}
