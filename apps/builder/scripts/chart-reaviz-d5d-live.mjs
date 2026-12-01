#!/usr/bin/env node
// Chart sunburst · bubble gradient · sankey 노드 0.9 · word cloud 여백 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」
//   5단계 D5d, headed Chrome).
//   1. Components 패널에서 Sunburst · Bubble · Sankey · Word Cloud 를 넣는다
//   2. Design 패널 (Sunburst) — 「Gradient Fill」 칩 (꺼짐), 누르면 문서 shapeGradient true
//   3. Design 패널 (Word Cloud) — 「Word Spacing」 칸 (3), 10 을 치면 문서 wordPadding 10
//   4. Bubble 도 gradient — Canvas 를 찍는다 (3-canvas.png)
//   5. Publish
//      a. Sunburst · Bubble: 모양 칠이 linearGradient (0.3 → 1 세로)
//      b. Sankey: 노드 rect fill-opacity 0.9, 노드를 가리키면 그 노드 1
//      c. Word Cloud: 낱말이 그려진다
//   6. Publish 차트를 잘라 둔다 (4-publish-N.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d5d-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d5d-live";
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
  await page.keyboard.type("chart reaviz d5d live");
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
  for (const [query, name] of [
    ["sunburst", /^Sunburst$/i],
    ["bubble", /^Bubble Chart$/i],
    ["sankey", /^Sankey Diagram$/i],
    ["word cloud", /^Word Cloud$/i],
  ]) {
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
  const list = await charts();
  const of = (t) => list.find((c) => c.props.chartType === t);
  const sb = of("sunburst");
  const bu = of("bubble");
  const sk = of("sankey");
  const wc = of("wordCloud");
  record(
    "1. Components panel → sunburst · bubble · sankey · wordCloud",
    !!sb && !!bu && !!sk && !!wc,
    { types: list.map((c) => c.props.chartType) },
  );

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
  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  const propOf = async (id, key) =>
    (await charts()).find((c) => c.id === id)?.props[key];

  await openDesign(sb.id);
  const chip = panel.getByRole("button", { name: "Gradient Fill" });
  const before2 = await chip.getAttribute("aria-pressed").catch(() => null);
  await chip.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/2-panel-sunburst.png` });
  await chip.click();
  await page.waitForTimeout(600);
  const on2 = await propOf(sb.id, "shapeGradient");
  record(
    "2. Sunburst panel — Gradient Fill chip (off), click writes shapeGradient true",
    before2 === "false" && on2 === true,
    { before: before2, shapeGradient: on2 },
  );

  await openDesign(wc.id);
  const spacing = panel.getByRole("textbox", { name: "Word Spacing" });
  const shown3 = await spacing.inputValue().catch(() => null);
  await spacing.fill("10");
  await spacing.press("Enter");
  await page.waitForTimeout(600);
  const typed3 = await propOf(wc.id, "wordPadding");
  record(
    "3. Word Cloud panel — Word Spacing (3), typing 10 writes wordPadding 10",
    shown3 === "3" && typed3 === 10,
    { shown: shown3, wordPadding: typed3 },
  );

  await setProps(bu.sourceId, { shapeGradient: true });
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });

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
      ["sunburst", "bubble", "sankey", "wordCloud"].every((t) =>
        document.querySelector(`[data-chart-family="${t}"]`),
      ),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const grads = await pub.evaluate(() =>
    ["sunburst", "bubble"].map((t) => {
      const layer = document.querySelector(`[data-chart-family="${t}"]`);
      const paths = [...layer.querySelectorAll("path[fill^='url(']")];
      const stops = paths.slice(0, 1).flatMap((p) => {
        const id = /url\(#([^)]+)\)/.exec(p.getAttribute("fill"))[1];
        const g = document.querySelector(`linearGradient[id="${id}"]`);
        return g
          ? [
              Number(g.getAttribute("y1")) > Number(g.getAttribute("y2")),
              ...[...g.querySelectorAll("stop")].map((s) =>
                Number(getComputedStyle(s).stopOpacity),
              ),
            ]
          : [];
      });
      return { type: t, filled: paths.length, stops };
    }),
  );
  record(
    "5a. Sunburst · Bubble: gradient fills (bottom → top, 0.3 → 1)",
    grads.every(
      (g) =>
        g.filled > 2 &&
        g.stops[0] === true &&
        Math.abs(g.stops[1] - 0.3) < 1e-6 &&
        g.stops[2] === 1,
    ),
    grads,
  );
  const nodes = () =>
    pub.evaluate(() =>
      [
        ...document.querySelectorAll(
          '[data-chart-family="sankey"] rect[data-chart-focus]',
        ),
      ].map((r) => {
        const b = r.getBoundingClientRect();
        return {
          op: r.getAttribute("fill-opacity"),
          cx: b.x + b.width / 2,
          cy: b.y + b.height / 2,
        };
      }),
    );
  // sankey 는 화면 아래 — 보이게 한 뒤 자리를 잰다.
  await pub.locator('[data-chart-family="sankey"]').scrollIntoViewIfNeeded();
  await pub.waitForTimeout(300);
  const rest = await nodes();
  await pub.mouse.move(rest[0].cx, rest[0].cy);
  await pub
    .waitForFunction(
      () =>
        [
          ...document.querySelectorAll(
            '[data-chart-family="sankey"] rect[data-chart-focus]',
          ),
        ].some((r) => r.getAttribute("fill-opacity") === "1"),
      null,
      { timeout: 5000 },
    )
    .catch(() => {});
  const hovered = await nodes();
  record(
    "5b. Sankey: nodes 0.9, hovered node 1 (그 노드와 이어진 이웃 — reaviz activeNodes)",
    rest.length > 3 &&
      rest.every((n) => n.op === "0.9") &&
      hovered[0].op === "1",
    { rest: rest.map((n) => n.op), hovered: hovered.map((n) => n.op) },
  );
  await pub.mouse.move(1, 1);
  const words = await pub.evaluate(
    () =>
      document.querySelectorAll('[data-chart-family="wordCloud"] text').length,
  );
  record("5c. Word Cloud: words drawn", words > 3, { words });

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
