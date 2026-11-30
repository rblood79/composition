#!/usr/bin/env node
// Chart reaviz 프로퍼티 live (사용자 2026-12-01 「다른 차트도 맞지 않는 옵션 제거 · 누락된 reaviz prop 추가」, headed Chrome).
//   1. Components 패널에서 Bar · Pie · Scatter · Line · Gauge · Sankey · Treemap · Heatmap · Sparkline 을 넣는다
//   2. Properties — 종류마다 새 칸이 보이고, 그 종류가 읽지 않는 칸은 없다 (scatter 는 축 · 격자 칸이 생겼다)
//   3. 새 prop 값을 넣고 Canvas 를 찍는다 (3-canvas*.png)
//   4. Publish — 막대 모서리 · 배경 막대 · 끝 선, 원형 조각 모서리, 선 두께, 산점도 번짐, gauge 모서리, sankey 오른쪽
//      정렬 · 안쪽 이름, treemap 틈 · 가운데 글자, heatmap 칸 모서리, sparkline 빗금 · 번짐
//   5. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-props-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-props-live";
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

const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 900 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

// 넣을 차트 — [검색어, 팔레트 이름, chartType, 넣을 값, 보여야 할 칸, 보이면 안 되는 칸].
const CHARTS = [
  [
    "bar",
    /^Bar chart$/i,
    "bar",
    { barRadius: 6, barGap: 4, guideBar: true, rangeLines: true },
    ["Bar Radius", "Bar Padding (%)", "Bar Gap", "Guide Bar", "Range Lines"],
    ["Explode", "Line Width", "Dot Radius"],
  ],
  [
    "pie",
    /^Pie chart$/i,
    "pie",
    { padAngle: 4, cornerRadius: 6, explode: true },
    ["Gap Angle (deg)", "Corner Radius", "Explode"],
    ["Bar Radius", "Line Width"],
  ],
  [
    "scatter",
    /^Scatter chart$/i,
    "scatter",
    { dotRadius: 8, glow: true },
    ["Dot Radius", "Glow"],
    ["Bar Radius", "Explode"],
  ],
  [
    "line",
    /^Line chart$/i,
    "line",
    { lineWidth: 1.5 },
    ["Line Width"],
    ["Bar Radius", "Explode", "Dot Radius"],
  ],
  [
    "gauge",
    /^Gauge$/,
    "gauge",
    { cornerRadius: 6, arcWidth: "thick" },
    ["Corner Radius"],
    ["Bar Radius", "Explode"],
  ],
  [
    "sankey",
    /^Sankey Diagram$/,
    "sankey",
    { nodeAlign: "right", nodeLabelPosition: "inside" },
    ["Node Alignment", "Node Label Position"],
    ["Tile Padding", "Corner Radius"],
  ],
  [
    "treemap",
    /^Treemap$/,
    "treemap",
    { tilePadding: 8, tileLabelAlign: "middle" },
    ["Tile Padding", "Tile Label Alignment"],
    ["Node Alignment", "Cell Radius"],
  ],
  [
    "heatmap",
    /^Heatmap$/,
    "heatmap",
    { cellPadding: 30, cellRadius: 6 },
    ["Cell Padding (%)", "Cell Radius"],
    ["Tile Padding", "Bar Radius"],
  ],
  [
    "sparkline",
    /^Sparkline$/,
    "sparkline",
    { curve: "step", fillPattern: "stripes", glow: true },
    ["Curve", "Fill Pattern", "Glow"],
    ["Bar Radius", "Cell Radius"],
  ],
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz props live");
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
  const add = async (query, name) => {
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
  };
  for (const [query, name] of CHARTS) await add(query, name);
  const made = await charts();
  record(
    "1. Components panel → 9 chart types insert",
    CHARTS.every(([, , type]) => made.some((c) => c.chartType === type)) &&
      errors.length === 0,
    { made: made.map((c) => c.chartType) },
  );

  // 2. Properties — 종류마다 새 칸이 보이고 다른 종류의 칸은 없다.
  const panelText = async (id) => {
    await page.evaluate(
      (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
      id,
    );
    await page.waitForTimeout(800);
    if (
      !(await page
        .getByText(/^Chart type$/i)
        .first()
        .isVisible()
        .catch(() => false))
    ) {
      await page.keyboard.press("Alt+Digit5");
      await page.waitForTimeout(800);
    }
    return page.evaluate(() => document.body.innerText);
  };
  const lineOf = (text, label) =>
    text
      .split("\n")
      .some((line) => line.trim().toLowerCase() === label.toLowerCase());
  const panel = {};
  for (const [, , type, , shown, hidden] of CHARTS) {
    const chart = made.find((c) => c.chartType === type);
    const text = await panelText(chart.id);
    writeFileSync(`${OUT}/2-panel-${type}.txt`, text);
    panel[type] = {
      missing: shown.filter((l) => !lineOf(text, l)),
      extra: hidden.filter((l) => lineOf(text, l)),
    };
    if (type === "scatter") {
      await page.screenshot({ path: `${OUT}/2-panel-scatter.png` });
      // 산점도의 축 · 격자 칸 (그전 없었다) — 「Show」 묶음 아래 Axis · Grid (i18n).
      panel[type].axisGrid = ["Axis", "Grid"].filter((l) => !lineOf(text, l));
    }
    if (type === "bar")
      await page.screenshot({ path: `${OUT}/2-panel-bar.png` });
  }
  record(
    "2. Properties — every type shows its new reaviz fields and none of the other types' (scatter shows Axis · Grid)",
    Object.values(panel).every(
      (p) =>
        p.missing.length === 0 &&
        p.extra.length === 0 &&
        (p.axisGrid ?? []).length === 0,
    ),
    panel,
  );

  // 3. 값 넣기 → Canvas.
  await page.evaluate(
    ([list, chartsMade]) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      for (const [, , type, values] of list) {
        const rec = ws.root.domInputs.get(
          chartsMade.find((c) => c.chartType === type).id,
        );
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: rec.sourceId }],
            props: Object.fromEntries(
              Object.entries(values).map(([k, v]) => [
                k,
                { kind: "set", value: v },
              ]),
            ),
          }),
        );
      }
      ws.selectRecords([]);
    },
    [CHARTS.map((c) => c.slice(0, 4)), made],
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
  await page.mouse.move(800, 500);
  for (let k = 1; k <= 4; k++) {
    await page.mouse.wheel(0, 360);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${OUT}/3-canvas-${k}.png` });
  }
  const stored = await page.evaluate(
    (ids) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return ids.map((id) => ws.root.domInputs.get(id).props);
    },
    made.map((c) => c.id),
  );
  record(
    "3. values written to the documents and Canvas draws (3-canvas*.png)",
    CHARTS.every(([, , type, values]) => {
      const p = stored[made.findIndex((c) => c.chartType === type)];
      return Object.entries(values).every(([k, v]) => p[k] === v);
    }) && errors.length === 0,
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
    () =>
      document.querySelectorAll(".react-aria-Chart").length >= 9 &&
      document.querySelector("g[data-chart-family='sankey']") &&
      document.querySelector("path.recharts-rectangle"),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const cdp = await context.newCDPSession(pub);
  const charts9 = pub.locator(".react-aria-Chart");
  for (let i = 0; i < (await charts9.count()); i++) {
    const c = charts9.nth(i);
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
    const charts = [...document.querySelectorAll(".react-aria-Chart")];
    const family = (t) =>
      charts.find((c) => c.querySelector(`g[data-chart-family='${t}']`));
    const has = (sel) => charts.find((c) => c.querySelector(sel));
    const barChart = has("path.recharts-rectangle");
    const bars = [...barChart.querySelectorAll("path.recharts-rectangle")];
    const pieChart = has("path.recharts-sector");
    const sectors = pieChart
      ? [...pieChart.querySelectorAll("path.recharts-sector")]
      : [];
    const lineChart = has(".recharts-line-curve");
    const scatter = has("[data-chart-scatter-series]");
    const gauge = family("gauge");
    const sankey = family("sankey");
    const treemap = family("treemap");
    const heat = family("heatmap");
    const spark = family("sparkline");
    const sankeyRects = sankey
      ? [...sankey.querySelectorAll("g[data-chart-family] rect")].map((r) =>
          Number(r.getAttribute("x")),
        )
      : [];
    return {
      barRounded:
        bars.length > 0 && bars.every((b) => /a 6,6/.test(b.getAttribute("d"))),
      guides: barChart.querySelectorAll(".recharts-bar-background-rectangle")
        .length,
      bars: bars.length,
      ranges: [
        ...barChart.querySelectorAll("path[fill='none'][stroke-width='1']"),
      ].length,
      pieCorner:
        sectors.length > 0 &&
        sectors.every((s) => /A 6 6 /.test(s.getAttribute("d"))),
      lineWidth: lineChart
        ? [...lineChart.querySelectorAll(".recharts-line-curve")].map((c) =>
            c.getAttribute("stroke-width"),
          )
        : [],
      scatterGlow: scatter
        ? [...scatter.querySelectorAll("[data-chart-scatter-series]")].every(
            (p) => /url\(#/.test(p.getAttribute("filter") ?? ""),
          )
        : false,
      gaugeCorner: gauge
        ? [...gauge.querySelectorAll("path")].filter((p) =>
            /A 6 6 /.test(p.getAttribute("d") ?? ""),
          ).length
        : 0,
      sankeyText: sankey
        ? [...sankey.querySelectorAll("text")].map((t) =>
            t.getAttribute("text-anchor"),
          )
        : [],
      sankeyRects,
      treemapAnchors: treemap
        ? [
            ...new Set(
              [...treemap.querySelectorAll("text")].map((t) =>
                t.getAttribute("text-anchor"),
              ),
            ),
          ]
        : [],
      heatRadius: heat
        ? [...heat.querySelectorAll("path")].filter((p) =>
            /A6,6 /.test(p.getAttribute("d") ?? ""),
          ).length
        : 0,
      sparkMask: spark ? spark.querySelectorAll("[mask]").length : 0,
      sparkGlow: spark ? spark.querySelectorAll("[filter]").length : 0,
    };
  });
  record(
    "4. Publish — bar rounded · guide bars · range lines, pie rounded sectors, line width 1.5, scatter glow, gauge rounded arcs, treemap middle labels, heatmap rounded cells, sparkline stripes · glow",
    dom.barRounded &&
      dom.guides === dom.bars &&
      dom.ranges === dom.bars &&
      dom.pieCorner &&
      dom.lineWidth.length > 0 &&
      dom.lineWidth.every((w) => w === "1.5") &&
      dom.scatterGlow &&
      dom.gaugeCorner >= 2 &&
      // 칸 이름은 가운데 (묶음 머리글은 늘 왼쪽 — `start`).
      dom.treemapAnchors.includes("middle") &&
      dom.heatRadius > 0 &&
      dom.sparkMask > 0 &&
      dom.sparkGlow > 0,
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
