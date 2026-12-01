#!/usr/bin/env node
// Chart family 막대 공용 옵션 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 3단계 D3c, headed Chrome).
//   1. Components 패널에서 Pareto · Marimekko 를 넣는다
//   2. Design 패널 — Pareto 에 「Bar Radius」 · 「Bar Padding (%)」 · 「Guide Bar」 · 「Fill Pattern」, Marimekko 에 「Bar Gap」
//   3. Pareto: 모서리 8 · 빗금 · 배경 막대, Marimekko: 열 사이 0
//   4. Canvas 를 찍는다 (3-canvas.png — 둥근 Pareto 막대 · 붙은 Marimekko 열)
//   5. Publish
//      a. Pareto 막대 path 가 둥근 모서리 (arc) · 빗금 mask
//      b. Pareto 막대를 가리키면 그림 아래 배경 막대 (0.15) 하나
//      c. Marimekko 열 사이 0 (열 시작 = 앞 열 끝)
//   6. Publish 차트를 잘라 둔다 (4-publish-*.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d3c-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d3c-live";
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
  await page.keyboard.type("chart reaviz d3c live");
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
  for (const name of [/^Pareto Chart$/i, /^Marimekko Chart$/i]) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill(String(name).includes("Pareto") ? "pareto" : "marimekko");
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
  const list = await charts();
  const pareto = list.find((c) => c.props.chartType === "pareto");
  const mekko = list.find((c) => c.props.chartType === "marimekko");
  record("1. Components panel → pareto + marimekko", !!pareto && !!mekko, {
    types: list.map((c) => c.props.chartType),
  });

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
  const openDesign = async (id) => {
    await page.evaluate(
      (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
      id,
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
    await page.waitForTimeout(600);
  };
  const shown = async (label) =>
    page
      .getByText(new RegExp(`^${label.replace(/[()%]/g, "\\$&")}$`))
      .first()
      .isVisible()
      .catch(() => false);
  await openDesign(pareto.id);
  const pPanel = {
    radius: await shown("Bar Radius"),
    padding: await shown("Bar Padding (%)"),
    guide: await shown("Guide Bar"),
    pattern: await shown("Fill Pattern"),
  };
  await page.screenshot({ path: `${OUT}/2-panel-pareto.png` });
  await openDesign(mekko.id);
  const mPanel = {
    gap: await shown("Bar Gap"),
    radius: await shown("Bar Radius"),
  };
  record(
    "2. Design panel — pareto bar options · marimekko Bar Gap",
    Object.values(pPanel).every(Boolean) &&
      Object.values(mPanel).every(Boolean),
    { pPanel, mPanel },
  );

  // 3. 값.
  await setProps(pareto.sourceId, {
    barRadius: 8,
    fillPattern: "stripes",
    guideBar: true,
  });
  await setProps(mekko.sourceId, { barGap: 0 });
  const after = await charts();
  const p2 = after.find((c) => c.props.chartType === "pareto");
  const m2 = after.find((c) => c.props.chartType === "marimekko");
  record(
    "3. records carry the props",
    p2.props.barRadius === 8 &&
      p2.props.fillPattern === "stripes" &&
      p2.props.guideBar === true &&
      m2.props.barGap === 0,
    { pareto: p2.props.barRadius, gap: m2.props.barGap },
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
      document.querySelector('[data-chart-family="pareto"]') &&
      document.querySelector('[data-chart-family="marimekko"]'),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const bars = await pub.evaluate(() =>
    [...document.querySelectorAll('[data-chart-family="pareto"] path')]
      .filter((p) => (p.getAttribute("fill") ?? "").includes("url("))
      .map((p) => ({ d: p.getAttribute("d"), mask: p.getAttribute("mask") })),
  );
  record(
    "5a. pareto bars rounded (arc) with stripes mask",
    bars.length > 0 &&
      bars.every((b) => /[aA]/.test(b.d) && (b.mask ?? "").includes("url(")),
    { n: bars.length, sample: bars.slice(0, 2) },
  );
  const surface = pub
    .locator('[data-chart-family="pareto"]')
    .locator("xpath=ancestor::*[@data-chart-targets][1]");
  const box = await surface.boundingBox();
  const barBox = await pub.evaluate(() => {
    const p = [
      ...document.querySelectorAll('[data-chart-family="pareto"] path'),
    ].filter((x) => (x.getAttribute("fill") ?? "").includes("url("))[0];
    const r = p.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height - 4 };
  });
  await pub.mouse.move(barBox.x, barBox.y);
  await pub.waitForTimeout(500);
  const guide = await pub.evaluate(() => {
    const g = document.querySelector("[data-chart-guide-bar] path");
    return g
      ? {
          opacity: g.getAttribute("fill-opacity"),
          count: document.querySelectorAll("[data-chart-guide-bar] path")
            .length,
        }
      : null;
  });
  record(
    "5b. hovering a pareto bar shows one guide bar (0.15) under the marks",
    guide !== null && guide.count === 1 && Number(guide.opacity) === 0.15,
    { guide, box },
  );
  const gaps = await pub.evaluate(() => {
    const rects = [
      ...document.querySelectorAll(
        '[data-chart-family="marimekko"] rect, [data-chart-family="marimekko"] path',
      ),
    ]
      .filter((r) => (r.getAttribute("fill") ?? "").includes("url("))
      .map((r) => {
        const b = r.getBBox();
        return { x: Math.round(b.x * 10) / 10, r: b.x + b.width };
      });
    const cols = new Map();
    for (const c of rects) cols.set(c.x, c.r);
    const xs = [...cols.entries()].sort((a, b) => a[0] - b[0]);
    return xs.slice(1).map((c, i) => c[0] - xs[i][1]);
  });
  record(
    "5c. marimekko columns touch (gap 0)",
    gaps.length > 0 && gaps.every((g) => Math.abs(g) < 0.6),
    { gaps },
  );

  // 6. Publish 차트를 잘라 둔다.
  const cdp = await context.newCDPSession(pub);
  const els = pub.locator(".react-aria-Chart");
  for (let n = 0; n < (await els.count()); n++) {
    const el = els.nth(n);
    await el.scrollIntoViewIfNeeded();
    const b = await el.boundingBox();
    const shot = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip: { ...b, scale: 1 },
    });
    writeFileSync(
      `${OUT}/4-publish-${n}.png`,
      Buffer.from(shot.data, "base64"),
    );
  }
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
