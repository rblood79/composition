#!/usr/bin/env node
// Chart 번짐 세기 · 자리 · 불투명도 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 5단계 D5b, headed Chrome).
//   1. Components 패널에서 Bar · Bubble 을 넣는다
//   2. Design 패널 (Bar) — Glow 를 켜기 전에는 Glow Blur · X · Y · Opacity 칸이 없다
//   3. Glow 를 켜면 네 칸이 서고 (기준값 5 · 0 · 0 · 100), Glow Y 에 6 을 치면 문서 glowY 6
//   4. Bar: 세기 8 · 아래 6 · 50 % / Bubble: 번짐 · 세기 3 · 오른쪽 4 — Canvas 를 찍는다 (3-canvas.png)
//   5. Publish
//      a. Bar: 막대 filter 의 feDropShadow σ 8 · dx 0 · dy 6 · flood-opacity 0.5
//      b. Bubble: 원 filter 의 feDropShadow σ 3 · dx 4 · dy 0 · flood-opacity 1
//   6. Publish 차트를 잘라 둔다 (4-publish-N.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d5b-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d5b-live";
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
  await page.keyboard.type("chart reaviz d5b live");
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
    ["bar chart", /^Bar Chart$/i],
    ["bubble", /^Bubble Chart$/i],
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
  const bar = list.find((c) => c.props.chartType === "bar");
  const bub = list.find((c) => c.props.chartType === "bubble");
  record("1. Components panel → bar · bubble", !!bar && !!bub, {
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
  const LABELS = ["Glow Blur", "Glow X", "Glow Y", "Glow Opacity (%)"];
  const fields = async () => {
    const out = {};
    for (const label of LABELS) {
      const box = panel.getByRole("textbox", { name: label });
      out[label] = (await box.count()) > 0 ? await box.inputValue() : null;
    }
    return out;
  };

  await openDesign(bar.id);
  const off = await fields();
  record(
    "2. Glow off — no Glow Blur · X · Y · Opacity fields",
    Object.values(off).every((v) => v === null),
    off,
  );
  await setProps(bar.sourceId, { glow: true });
  await page.waitForTimeout(800);
  const on = await fields();
  const glowY = panel.getByRole("textbox", { name: "Glow Y" });
  await glowY.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/2-panel-bar.png` });
  await glowY.fill("6");
  await glowY.press("Enter");
  await page.waitForTimeout(600);
  const typed = (await charts()).find((c) => c.id === bar.id)?.props.glowY;
  record(
    "3. Glow on — four fields (5 · 0 · 0 · 100), typing 6 in Glow Y writes glowY 6",
    on["Glow Blur"] === "5" &&
      on["Glow X"] === "0" &&
      on["Glow Y"] === "0" &&
      on["Glow Opacity (%)"] === "100" &&
      typed === 6,
    { on, typed },
  );

  await setProps(bar.sourceId, { glowBlur: 8, glowOpacity: 50 });
  await setProps(bub.sourceId, { glow: true, glowBlur: 3, glowX: 4 });
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
  const after = await charts();
  record(
    "4. records carry the glow values",
    after.find((c) => c.id === bar.id)?.props.glowBlur === 8 &&
      after.find((c) => c.id === bub.id)?.props.glowX === 4,
    {
      bar: after.find((c) => c.id === bar.id)?.props,
      bubble: after.find((c) => c.id === bub.id)?.props.glowX,
    },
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
  pub.on("pageerror", (e) => errors.push(`publish: ${e.message}`));
  await pub.bringToFront();
  await pub.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  await pub.waitForFunction(
    () =>
      document.querySelector(".recharts-rectangle[filter]") &&
      document.querySelector('[data-chart-family="bubble"] [filter]'),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const dom = await pub.evaluate(() => {
    const read = (el) => {
      const id = /url\(["']?#([^)"']+)/.exec(
        el.getAttribute("filter") ?? "",
      )?.[1];
      const s = document.querySelector(`filter[id="${id}"] feDropShadow`);
      return s
        ? {
            sigma: Number(s.getAttribute("stdDeviation")),
            dx: Number(s.getAttribute("dx")),
            dy: Number(s.getAttribute("dy")),
            opacity: getComputedStyle(s).floodOpacity,
          }
        : null;
    };
    return {
      bar: read(document.querySelector(".recharts-rectangle[filter]")),
      bubble: read(
        document.querySelector('[data-chart-family="bubble"] [filter]'),
      ),
    };
  });
  record(
    "5a. Bar: feDropShadow σ 8 · dy 6 · 50 %",
    JSON.stringify(dom.bar) ===
      JSON.stringify({ sigma: 8, dx: 0, dy: 6, opacity: "0.5" }),
    dom.bar,
  );
  record(
    "5b. Bubble: feDropShadow σ 3 · dx 4 · 100 %",
    JSON.stringify(dom.bubble) ===
      JSON.stringify({ sigma: 3, dx: 4, dy: 0, opacity: "1" }),
    dom.bubble,
  );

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
