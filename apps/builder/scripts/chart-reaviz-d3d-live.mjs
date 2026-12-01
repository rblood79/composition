#!/usr/bin/env node
// Chart waterfall 가로 방향 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 3단계 D3d, headed Chrome).
//   1. Components 패널에서 Waterfall 을 넣는다
//   2. Design 패널 — 「Orientation」 칸
//   3. Orientation Horizontal · 값 글자 켬
//   4. Canvas 를 찍는다 (3-canvas.png — 가로 막대 · 세로 연결선)
//   5. Publish
//      a. 막대가 위에서 아래로 한 줄씩 (y 증가 · 같은 높이), 가로로 긴 막대가 있다
//      b. 연결선 = 세로 점선 (x1 = x2), 막대 수 − 1
//      c. 가운데 막대를 가리키면 툴팁 (Increase · Decrease · Total 중 하나)
//   6. Publish 차트를 잘라 둔다 (4-publish-0.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d3d-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d3d-live";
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
  await page.keyboard.type("chart reaviz d3d live");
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
  for (const name of [/^Waterfall Chart$/i]) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill("waterfall");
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
  const wf = list.find((c) => c.props.chartType === "waterfall");
  record("1. Components panel → waterfall", !!wf, {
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
  await openDesign(wf.id);
  const orientationShown = await shown("Orientation");
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  record("2. Design panel — Orientation field", orientationShown, {
    orientationShown,
  });

  // 3. 값.
  await setProps(wf.sourceId, {
    orientation: "horizontal",
    showValueLabels: true,
  });
  const after = (await charts()).find((c) => c.props.chartType === "waterfall");
  record(
    "3. record carries orientation horizontal",
    after.props.orientation === "horizontal",
    { orientation: after.props.orientation },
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
    () => document.querySelector('[data-chart-family="waterfall"]'),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const dom = await pub.evaluate(() => {
    const layer = document.querySelector('[data-chart-family="waterfall"]');
    const bars = [...layer.querySelectorAll("path")]
      .filter((p) => (p.getAttribute("fill") ?? "").includes("url("))
      .map((p) => {
        const b = p.getBBox();
        return { x: b.x, y: b.y, w: b.width, h: b.height };
      });
    const dashed = [...layer.querySelectorAll("line[stroke-dasharray]")].map(
      (l) => ({
        x1: Number(l.getAttribute("x1")),
        x2: Number(l.getAttribute("x2")),
      }),
    );
    return { bars, dashed };
  });
  const ys = dom.bars.map((b) => b.y);
  record(
    "5a. bars stacked top → bottom with equal height, some wider than tall",
    dom.bars.length > 2 &&
      ys.every((y, i) => i === 0 || y > ys[i - 1]) &&
      new Set(dom.bars.map((b) => Math.round(b.h))).size === 1 &&
      dom.bars.some((b) => b.w > b.h),
    { bars: dom.bars },
  );
  record(
    "5b. connectors are vertical dashed lines (bars − 1)",
    dom.dashed.length === dom.bars.length - 1 &&
      dom.dashed.every((l) => Math.abs(l.x1 - l.x2) < 0.01),
    { dashed: dom.dashed },
  );
  const mid = await pub.evaluate(() => {
    const p = [
      ...document.querySelectorAll('[data-chart-family="waterfall"] path'),
    ].filter((x) => (x.getAttribute("fill") ?? "").includes("url("))[1];
    const r = p.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await pub.mouse.move(mid.x, mid.y);
  await pub.waitForTimeout(500);
  const tip = await pub.evaluate(() => document.body.innerText);
  record(
    "5c. hovering a bar shows its tooltip",
    /Increase|Decrease|Total/.test(tip),
    { tip: tip.slice(0, 300) },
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
