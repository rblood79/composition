#!/usr/bin/env node
// Chart 선 gradient · 값 0 구간 끊기 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 5단계 D5c, headed Chrome).
//   1. Components 패널에서 Line · Area 를 넣는다
//   2. Design 패널 (Line) — 「Line Gradient」 · 「Line Through Zeros」 칸 (Line Through Zeros 는 켜진 채)
//   3. 「Line Through Zeros」 를 눌러 끄면 문서 showZeroStroke false
//   4. Line: 값 5 0 0 0 5 0 0 5 · 선 gradient / Area: 같은 값 · 0 구간 끊기 — Canvas 를 찍는다 (3-canvas.png)
//   5. Publish
//      a. Line: 선 path 가 둘로 끊기고 (M 2) 세로 gradient (0.3 → 1), Recharts 선은 숨고 점 8 그대로
//      b. Area: 채우기는 한 덩어리, 위 경계선은 둘로 끊김
//   6. Publish 차트를 잘라 둔다 (4-publish-N.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d5c-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d5c-live";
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
  await page.keyboard.type("chart reaviz d5c live");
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
    ["line chart", /^Line Chart$/i],
    ["area chart", /^Area Chart$/i],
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
  const ln = list.find((c) => c.props.chartType === "line");
  const ar = list.find((c) => c.props.chartType === "area");
  record("1. Components panel → line · area", !!ln && !!ar, {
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

  await openDesign(ln.id);
  // boolean 칸은 칩 (ToggleButton — `aria-pressed`).
  const through = panel.getByRole("button", { name: "Line Through Zeros" });
  const gradient = panel.getByRole("button", { name: "Line Gradient" });
  const p2 = {
    gradient: await gradient.isVisible().catch(() => false),
    through: await through.isVisible().catch(() => false),
    throughOn: await through.getAttribute("aria-pressed").catch(() => null),
  };
  await through.scrollIntoViewIfNeeded().catch(() => {});
  await page.screenshot({ path: `${OUT}/2-panel-line.png` });
  record(
    "2. Line panel — Line Gradient · Line Through Zeros (on)",
    p2.gradient && p2.through && p2.throughOn === "true",
    p2,
  );
  await through.click();
  await page.waitForTimeout(600);
  const off = (await charts()).find((c) => c.id === ln.id)?.props
    .showZeroStroke;
  record(
    "3. clicking Line Through Zeros writes showZeroStroke false",
    off === false,
    {
      showZeroStroke: off,
    },
  );

  const data = [5, 0, 0, 0, 5, 0, 0, 5].map((value, i) => ({
    category: `c${i}`,
    value,
  }));
  await setProps(ln.sourceId, { data, lineGradient: true, showDots: true });
  await setProps(ar.sourceId, { data, showZeroStroke: false });
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
  const after = await charts();
  record(
    "4. records carry the options",
    after.find((c) => c.id === ln.id)?.props.lineGradient === true &&
      after.find((c) => c.id === ar.id)?.props.showZeroStroke === false,
    {
      line: [
        after.find((c) => c.id === ln.id)?.props.lineGradient,
        after.find((c) => c.id === ln.id)?.props.showZeroStroke,
      ],
      area: after.find((c) => c.id === ar.id)?.props.showZeroStroke,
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
    () => document.querySelectorAll("[data-chart-series-style]").length >= 2,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const dom = await pub.evaluate(() =>
    [...document.querySelectorAll(".react-aria-Chart")].map((chart) => {
      const layer = chart.querySelector("[data-chart-series-style]");
      const paths = [...(layer?.querySelectorAll("path[d]") ?? [])].map(
        (p) => ({
          d: p.getAttribute("d"),
          fill: p.getAttribute("fill"),
          stroke: p.getAttribute("stroke"),
        }),
      );
      const strokeUrl = paths.find((p) => /^url\(/.test(p.stroke ?? ""));
      const gid = strokeUrl
        ? /url\(#([^)]+)\)/.exec(strokeUrl.stroke)[1]
        : null;
      const grad = gid
        ? chart.querySelector(`linearGradient[id="${gid}"]`)
        : null;
      return {
        area: !!chart.querySelector(".recharts-area"),
        paths: paths.map((p) => ({
          m: (p.d.match(/M/g) ?? []).length,
          fill: p.fill,
          stroke: p.stroke,
        })),
        stops: grad
          ? [...grad.querySelectorAll("stop")].map((s) => [
              Number(s.getAttribute("offset")),
              Number(getComputedStyle(s).stopOpacity),
            ])
          : null,
        rechartsStroke: [
          ...chart.querySelectorAll(
            ".recharts-line-curve, .recharts-area-curve",
          ),
        ].map((c) => c.getAttribute("stroke")),
        dots: chart.querySelectorAll(".recharts-line-dot").length,
      };
    }),
  );
  const lnDom = dom.find((d) => !d.area);
  const arDom = dom.find((d) => d.area);
  record(
    "5a. Line: path split in two (M 2), vertical gradient 0.3 → 1, Recharts line hidden, 8 dots",
    lnDom?.paths.some((p) => p.m === 2 && /^url\(/.test(p.stroke ?? "")) &&
      JSON.stringify(lnDom.stops) ===
        JSON.stringify([
          [0, 0.3],
          [0.8, 1],
        ]) &&
      lnDom.rechartsStroke.every((s) => s === "none") &&
      lnDom.dots === 8,
    lnDom ?? dom,
  );
  const fills = arDom?.paths.filter((p) => p.fill && p.fill !== "none") ?? [];
  const strokes = arDom?.paths.filter((p) => p.fill === "none") ?? [];
  record(
    "5b. Area: fill one piece, top line split in two",
    fills.length === 1 &&
      fills[0].m === 1 &&
      strokes.length === 1 &&
      strokes[0].m === 2,
    arDom ?? dom,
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
  // 8. Area 값이 몰린 경우 (90 ~ 100) 의 선 gradient — 위 경계선 상자 기준 (Codex 종료 판독 2026-12-02): gradient 아래
  //    끝 = 선의 가장 낮은 점 (면 바닥이 아니다).
  await setProps(ar.sourceId, {
    data: [90, 100, 95, 98].map((value, i) => ({ category: `c${i}`, value })),
    lineGradient: true,
    showZeroStroke: true,
  });
  await page.waitForTimeout(800);
  const popup2 = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub2 = await popup2;
  pub2.on("pageerror", (e) => errors.push(`publish 2: ${e.message}`));
  await pub2.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  await pub2.waitForFunction(
    () =>
      document.querySelector(
        ".react-aria-Chart:has(.recharts-area) [data-chart-series-style] path[stroke^='url(']",
      ),
    null,
    { timeout: 30000 },
  );
  const areaLine = await pub2.evaluate(() => {
    const p = document.querySelector(
      ".react-aria-Chart:has(.recharts-area) [data-chart-series-style] path[stroke^='url(']",
    );
    const id = /url\(#([^)]+)\)/.exec(p.getAttribute("stroke"))[1];
    const g = document.querySelector(`linearGradient[id="${id}"]`);
    const b = p.getBBox();
    return {
      lineTop: b.y,
      lineBottom: b.y + b.height,
      y1: Number(g.getAttribute("y1")),
      y2: Number(g.getAttribute("y2")),
    };
  });
  await page.bringToFront();
  record(
    "8. Area 90 ~ 100: line gradient spans the top line (bottom stop at the line's lowest point)",
    Math.abs(areaLine.y1 - areaLine.lineBottom) < 2 &&
      Math.abs(areaLine.y2 - areaLine.lineTop) < 2,
    areaLine,
  );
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
