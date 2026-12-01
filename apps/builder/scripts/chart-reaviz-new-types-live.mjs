#!/usr/bin/env node
// Chart reaviz 에만 있던 종류 live (사용자 2026-12-01 「3. 새 종류 추가」, headed Chrome).
//   1. Components 패널에서 Bar List · Meter · Sonar · Radial Area · Radial Scatter · Venn · Word Cloud 를 넣는다
//   2. Properties — 종류 칸에 새 이름이 보인다
//   3. Canvas 를 찍는다 (3-canvas*.png)
//   4. Publish — 종류마다 scene 과 같은 그림 요소 (막대 6 · 칸 11 중 7 켜짐 · 1px 막대 80 · 둥근 gradient 면 2 · 점 72 ·
//      원 3 + 영역 값 7 · 팔레트 색 낱말)
//   5. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-new-types-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-new-types-live";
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

// 저장된 세션은 발급한 주소와 프로토콜 · 호스트가 같은 주소 (포트만 다른 병렬 서버) 에만 옮긴다 — 다른 배포본에
//   라이선스 토큰을 넣지 않는다 (Codex 판독 2026-12-01). 맞는 세션이 없으면 /signin 으로 가 하니스가 실패한다.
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

const CHARTS = [
  ["bar list", /^Bar List$/, "barList", "Bar List"],
  ["meter", /^Meter$/, "meter", "Meter"],
  ["sonar", /^Sonar Chart$/, "sonar", "Sonar Chart"],
  ["radial area", /^Radial Area Chart$/, "radialArea", "Radial Area Chart"],
  [
    "radial scatter",
    /^Radial Scatter Plot$/,
    "radialScatter",
    "Radial Scatter Plot",
  ],
  ["venn", /^Venn Diagram$/, "venn", "Venn Diagram"],
  ["word cloud", /^Word Cloud$/, "wordCloud", "Word Cloud"],
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz new types live");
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
        .map((r) => ({ id: r.id, chartType: r.props.chartType }));
    });
  for (const [query, name] of CHARTS) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill(query);
    await page.waitForTimeout(400);
    await page
      .locator("button.list-item")
      .filter({ hasText: name })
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
  const made = await charts();
  record(
    "1. Components panel → 7 new chart types insert",
    CHARTS.every(([, , type]) => made.some((c) => c.chartType === type)) &&
      errors.length === 0,
    { made: made.map((c) => c.chartType) },
  );
  // 2. 종류 칸.
  const panel = {};
  for (const [, , type, label] of CHARTS) {
    const id = made.find((c) => c.chartType === type).id;
    await page.evaluate(
      (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
      id,
    );
    await page.waitForTimeout(700);
    if (
      !(await page
        .getByText(/^Chart type$/i)
        .first()
        .isVisible()
        .catch(() => false))
    ) {
      await page.keyboard.press("Alt+Digit5");
      await page.waitForTimeout(700);
    }
    const text = await page.evaluate(() => document.body.innerText);
    panel[type] = text
      .split("\n")
      .some((l) => l.trim().toLowerCase() === label.toLowerCase());
  }
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  record(
    "2. Properties — chart type field shows each new type",
    Object.values(panel).every(Boolean),
    panel,
  );
  // 3. Canvas.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
  await page.mouse.move(800, 500);
  for (let k = 1; k <= 7; k++) {
    await page.mouse.wheel(0, 350);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/3-canvas-${k}.png` });
  }
  record(
    "3. Canvas captured (3-canvas*.png — screenshot only, pixels not judged; page errors 0)",
    errors.length === 0,
    { errors },
  );
  // 4. Publish.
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
    (types) =>
      types.every((t) => document.querySelector(`g[data-chart-family='${t}']`)),
    CHARTS.map((c) => c[2]),
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const cdp = await context.newCDPSession(pub);
  const all = pub.locator(".react-aria-Chart");
  for (let i = 0; i < (await all.count()); i++) {
    const c = all.nth(i);
    await c.scrollIntoViewIfNeeded();
    await pub.waitForTimeout(300);
    const box = await c.boundingBox();
    const shot = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip: { ...box, scale: 1 },
    });
    writeFileSync(
      `${OUT}/4-publish-${i}.png`,
      Buffer.from(shot.data, "base64"),
    );
  }
  const dom = await pub.evaluate(() => {
    const g = (t) => document.querySelector(`g[data-chart-family='${t}']`);
    const count = (t, sel) => g(t).querySelectorAll(sel).length;
    const radialFills = [
      ...g("radialArea").querySelectorAll("path[fill^='url(']"),
    ].filter((p) => {
      const id = p.getAttribute("fill").match(/url\(#(.+)\)/)[1];
      return p.ownerSVGElement.querySelector(`radialGradient[id="${id}"]`);
    }).length;
    const meterPaths = [...g("meter").querySelectorAll("path")];
    const words = [...g("wordCloud").querySelectorAll("text")];
    return {
      barList: count("barList", "rect, path"),
      meter: meterPaths.length,
      meterLit: meterPaths.filter((p) =>
        /chart-series-1/.test(p.getAttribute("fill") ?? ""),
      ).length,
      sonar: count("sonar", "rect, path"),
      radialAreaFills: radialFills,
      radialScatterDots: count("radialScatter", "path[fill*='chart-series']"),
      vennCircles: count("venn", "path"),
      vennTexts: count("venn", "text"),
      words: words.length,
      wordsColored: words.filter((t) =>
        /chart-series-/.test(t.getAttribute("fill") ?? ""),
      ).length,
    };
  });
  record(
    "4. Publish — bar list 6 bars, meter 11 cells (7 lit), sonar 80 bars, radial area 2 radial-gradient areas, radial scatter 72 dots, venn 3 circles + 3 names + 7 values, word cloud palette-coloured words",
    dom.barList === 6 &&
      dom.meter === 11 &&
      dom.meterLit === 7 &&
      dom.sonar === 80 &&
      dom.radialAreaFills === 2 &&
      dom.radialScatterDots === 72 &&
      dom.vennCircles === 3 &&
      dom.vennTexts === 10 &&
      dom.words > 10 &&
      dom.wordsColored === dom.words,
    dom,
  );
  record("5. no page errors", errors.length === 0, errors);
} catch (e) {
  record("harness", false, String(e?.stack ?? e));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  process.exit(failed ? 1 : 0);
}
