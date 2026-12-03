#!/usr/bin/env node
// Chart 보조 축 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 2단계 D2c — reaviz `secondaryAxis`, headed Chrome).
//   1. Components 패널에서 Bar 를 넣는다
//   2. Design 패널 — 「Secondary Axis」 칸이 보이고, Show Axis 를 끄면 숨는다
//   3. Secondary Axis = Both · 격자 켬
//   4. Canvas 를 찍는다 (3-canvas.png — 위 · 오른쪽에도 축)
//   5. Publish
//      a. 축선 넷 — 그림 위 · 아래 가로선, 왼쪽 · 오른쪽 세로선
//      b. 위 X 축 글자 = 아래 X 축 글자 (같은 범주) · 위 축선 위에, 오른쪽 Y 축 글자 = 왼쪽 Y 축 글자 · 오른쪽 축선 오른쪽
//      c. 모든 축 글자가 차트 상자 안
//   6. Publish 차트를 잘라 둔다 (4-publish-0.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-secondary-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-secondary-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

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
  await page.keyboard.type("chart reaviz secondary live");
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
  await search.fill("bar chart");
  await page.waitForTimeout(400);
  await page
    .locator("button.list-item")
    .filter({ hasText: /^Bar Chart$/i })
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
  const [chart] = await charts();
  record("1. Components panel → bar chart", Boolean(chart), {});

  const setProps = (values) =>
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
      [chart.sourceId, values],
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
  const fieldShown = () =>
    page
      .getByText(/^Secondary Axis$/)
      .first()
      .isVisible()
      .catch(() => false);
  const shownOn = await fieldShown();
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  await setProps({ showAxis: false });
  await page.waitForTimeout(800);
  const shownOff = await fieldShown();
  await setProps({ showAxis: true });
  record(
    "2. Design panel — Secondary Axis shown · hidden when Show Axis is off",
    shownOn && !shownOff,
    { shownOn, shownOff },
  );

  // 3. 값.
  await setProps({ secondaryAxis: "both", gridLine: "dashed" });
  const [after] = await charts();
  record(
    "3. record carries secondaryAxis both",
    after.props.secondaryAxis === "both",
    { secondaryAxis: after.props.secondaryAxis },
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
    () => document.querySelector(".react-aria-Chart .recharts-bar-rectangle"),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const dom = await pub.evaluate(() => {
    const c = document.querySelector(".react-aria-Chart");
    const svg = c.querySelector("svg").getBoundingClientRect();
    const num = (el, a) => Number(el.getAttribute(a));
    const lines = [...c.querySelectorAll("[data-chart-decoration] line")].map(
      (l) => ({
        x1: num(l, "x1"),
        y1: num(l, "y1"),
        x2: num(l, "x2"),
        y2: num(l, "y2"),
      }),
    );
    // 축선 = 50 px 넘는 선 (눈금선은 짧다).
    const axisLines = lines.filter(
      (l) => Math.abs(l.x2 - l.x1) > 50 || Math.abs(l.y2 - l.y1) > 50,
    );
    const hLines = axisLines.filter((l) => l.y1 === l.y2).map((l) => l.y1);
    const vLines = axisLines.filter((l) => l.x1 === l.x2).map((l) => l.x1);
    const texts = [...c.querySelectorAll("[data-chart-decoration] text")].map(
      (t) => {
        const r = t.getBoundingClientRect();
        return {
          text: t.lastChild?.textContent ?? "",
          x: num(t, "x"),
          y: num(t, "y"),
          anchor: t.getAttribute("text-anchor"),
          box: {
            l: r.left - svg.left,
            r: r.right - svg.left,
            t: r.top - svg.top,
            b: r.bottom - svg.top,
          },
        };
      },
    );
    return { w: svg.width, h: svg.height, hLines, vLines, texts };
  });
  const top = Math.min(...dom.hLines);
  const bottom = Math.max(...dom.hLines);
  const left = Math.min(...dom.vLines);
  const right = Math.max(...dom.vLines);
  record(
    "5a. four axis lines — top · bottom horizontal, left · right vertical",
    dom.hLines.length === 2 && dom.vLines.length === 2,
    { hLines: dom.hLines, vLines: dom.vLines },
  );
  const above = dom.texts.filter((t) => t.box.b <= top + 0.5);
  // 아래 축 글자 줄 — 범례 (더 아래) 는 빼고 축선 바로 아래 한 줄만.
  const below = dom.texts.filter(
    (t) => t.box.t >= bottom - 0.5 && t.box.t <= bottom + 20,
  );
  const leftOf = dom.texts.filter(
    (t) => t.box.r <= left + 0.5 && t.box.t > top - 8 && t.box.b < bottom + 8,
  );
  const rightOf = dom.texts.filter(
    (t) => t.box.l >= right - 0.5 && t.box.t > top - 8 && t.box.b < bottom + 8,
  );
  const words = (list) => list.map((t) => t.text).sort();
  record(
    "5b. top X labels = bottom X labels (above the top line) · right Y labels = left Y labels (right of the line, start)",
    above.length > 0 &&
      JSON.stringify(words(above)) === JSON.stringify(words(below)) &&
      rightOf.length > 0 &&
      JSON.stringify(words(rightOf)) === JSON.stringify(words(leftOf)) &&
      rightOf.every((t) => t.anchor === "start"),
    {
      above: words(above),
      below: words(below),
      leftOf: words(leftOf),
      rightOf: words(rightOf),
    },
  );
  record(
    "5c. every axis label inside the chart box",
    dom.texts.every(
      (t) =>
        t.box.l >= -1 &&
        t.box.r <= dom.w + 1 &&
        t.box.t >= -1 &&
        t.box.b <= dom.h + 1,
    ),
    { w: dom.w, h: dom.h },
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
  writeFileSync(`${OUT}/4-publish-0.png`, Buffer.from(shot.data, "base64"));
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
