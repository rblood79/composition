#!/usr/bin/env node
// Chart reaviz 기본값 맞추기 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 1단계, headed Chrome).
//   1. Components 패널에서 Line · Radar · Pie · Gauge · Sankey · Treemap · Calendar · Sparkline · Bar · Pareto ·
//      Waterfall 을 넣는다 (Line 은 점 켜기, Bar 는 배경 막대 켜기)
//   2. Canvas 를 찍는다 (2-canvas*.png — 눈으로 보는 용도)
//   3. Publish
//      a. 선 점 — 반지름 4 · 흰 고리 1px · 0.5
//      b. radar — 격자 고리 5
//      c. pie — 새 차트 바깥 이름표 = 조각 이름 · 조각을 가리키면 그 조각이 밝다
//      d. gauge — 한 바퀴 (트랙 상자 가로 = 세로) · 끝 값 글자 없음
//      e. sankey — 노드 폭 15
//      f. treemap — 칸 사이 5
//      g. calendar — 빈 날 칠 (step-0) 없음 · 그전 px 간격 (`cellGap: 0`) 을 적어 둔 calendar 도 칸 자리의 30 % 간격
//         (그 전에 Design 패널 — 「Cell Padding」 칸만 보이고 「Cell Gap」 칸은 없다)
//      h. sparkline — 면 빗금 (mask) · 선 두께 3
//      i. bar 배경 막대 — 평소 0 · 막대를 가리키면 그 범주 0.15
//      j. pareto · waterfall — 막대 모서리 0
//   4. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-defaults-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-defaults-live";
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

const INSERTS = [
  ["line chart", /^Line Chart$/i, "line"],
  ["radar", /^Radar Chart$/i, "radar"],
  ["pie chart", /^Pie Chart$/i, "pie"],
  ["gauge", /^Gauge$/i, "gauge"],
  ["sankey", /^Sankey Diagram$/i, "sankey"],
  ["treemap", /^Treemap$/i, "treemap"],
  ["calendar", /^Calendar Heatmap$/i, "calendar"],
  ["sparkline", /^Sparkline$/i, "sparkline"],
  ["bar chart", /^Bar Chart$/i, "bar"],
  ["pareto", /^Pareto Chart$/i, "pareto"],
  ["waterfall", /^Waterfall Chart$/i, "waterfall"],
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz defaults live");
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
        .map((r) => ({
          id: r.id,
          chartType: r.props.chartType,
          shape: r.props.shape,
          showValueLabels: r.props.showValueLabels,
          labelKey: r.props.labelKey,
          nodeWidth: r.props.nodeWidth,
        }));
    });
  for (const [query, name] of INSERTS) {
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
  const of = (t) => made.find((c) => c.chartType === t);
  record(
    "1. Components panel → 11 charts · new gauge = ring · new pie = labels on (names) · new sankey node 15",
    INSERTS.every(([, , t]) => of(t)) &&
      of("gauge")?.shape === "ring" &&
      of("pie")?.showValueLabels === true &&
      of("pie")?.labelKey === "category" &&
      of("sankey")?.nodeWidth === 15 &&
      errors.length === 0,
    { made },
  );
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const all = [...ws.root.domInputs.values()].filter(
      (r) => ws.root.typeOf(r) === "Chart",
    );
    const set = (type, values) =>
      ws.execute(
        h.commands.setFields({
          targets: [
            {
              kind: "node",
              id: all.find((r) => r.props.chartType === type).sourceId,
            },
          ],
          props: Object.fromEntries(
            Object.entries(values).map(([k, v]) => [
              k,
              { kind: "set", value: v },
            ]),
          ),
        }),
      );
    set("line", { showDots: true });
    set("bar", { guideBar: true, showTooltip: true });
    // 그전 판에서 칸을 붙여 저장한 calendar 를 흉내 낸다 — 이제 읽지 않는다 (사용자 결정 2026-12-01).
    set("calendar", { cellGap: 0 });
  });
  // Design 패널 — 그 calendar 를 고르면 「Cell Padding」 칸만 있다.
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const cal = [...ws.root.domInputs.values()].find(
      (r) => ws.root.typeOf(r) === "Chart" && r.props.chartType === "calendar",
    );
    ws.selectRecords([cal.id]);
  });
  const chartTypeShown = () =>
    page
      .getByText(/^Chart type$/i)
      .first()
      .isVisible()
      .catch(() => false);
  if (!(await chartTypeShown())) {
    // 검색 칸에서 focus 를 뺀다 (Escape 는 선택을 푼다).
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Alt+Digit5");
    await page.waitForTimeout(1200);
  }
  const panelHas = (re) =>
    page
      .getByText(re)
      .first()
      .isVisible()
      .catch(() => false);
  const panel = {
    chartType: await chartTypeShown(),
    cellPadding: await panelHas(/^Cell Padding/),
    cellGap: await panelHas(/^Cell Gap$/),
  };
  await page.screenshot({ path: `${OUT}/1-calendar-panel.png` });
  record(
    "1b. calendar with a saved px gap — panel shows Cell Padding, no Cell Gap",
    panel.chartType && panel.cellPadding && !panel.cellGap,
    panel,
  );

  // 2. Canvas.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/2-canvas.png` });
  await page.mouse.move(800, 500);
  for (let k = 1; k <= 8; k++) {
    await page.mouse.wheel(0, 380);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/2-canvas-${k}.png` });
  }

  // 3. Publish.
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
      ["gauge", "sankey", "treemap", "calendar", "sparkline"].every((t) =>
        document.querySelector(`g[data-chart-family='${t}']`),
      ) &&
      document.querySelector(".recharts-line-dots circle") &&
      document.querySelector(".recharts-pie-sector"),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2500);
  const cdp = await context.newCDPSession(pub);
  const all = pub.locator(".react-aria-Chart");
  for (let i = 0; i < (await all.count()); i++) {
    const c = all.nth(i);
    await c.scrollIntoViewIfNeeded();
    await pub.waitForTimeout(250);
    const box = await c.boundingBox();
    const shot = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip: { ...box, scale: 1 },
    });
    writeFileSync(
      `${OUT}/3-publish-${i}.png`,
      Buffer.from(shot.data, "base64"),
    );
  }
  const dom = await pub.evaluate(() => {
    const fam = (t) => document.querySelector(`g[data-chart-family='${t}']`);
    const chartOf = (sel) =>
      document.querySelector(sel)?.closest(".react-aria-Chart");
    // a. 선 점.
    const dot = document.querySelector(".recharts-line-dots circle");
    const dotStyle = dot && getComputedStyle(dot);
    // b. radar 격자 고리 — 장식 층의 닫힌 path (방사선은 line).
    const radar = chartOf(".recharts-radar");
    const rings = radar
      ? [...radar.querySelectorAll("[data-chart-grid] path")].filter((p) =>
          /Z\s*$/.test(p.getAttribute("d") ?? ""),
        ).length
      : -1;
    // c. pie 이름표.
    const pie = chartOf(".recharts-pie");
    const pieLabels = pie
      ? [...pie.querySelectorAll("[data-chart-pie-labels] text")].map(
          (t) => t.textContent,
        )
      : [];
    // d. gauge 트랙 상자.
    const track = [...(fam("gauge")?.querySelectorAll("path") ?? [])]
      .map((p) => p.getBBox())
      .sort((a, b) => b.width * b.height - a.width * a.height)[0];
    const gaugeTexts = [...(fam("gauge")?.querySelectorAll("text") ?? [])].map(
      (t) => t.textContent,
    );
    // e. sankey 노드 폭.
    const nodeWidths = [
      ...new Set(
        [...(fam("sankey")?.querySelectorAll("rect") ?? [])].map(
          (r) => Math.round(Number(r.getAttribute("width")) * 100) / 100,
        ),
      ),
    ];
    // f. treemap — 같은 줄의 이웃 칸 사이.
    const tiles = [...(fam("treemap")?.querySelectorAll("rect") ?? [])].map(
      (r) => ({
        x: Number(r.getAttribute("x")),
        y: Number(r.getAttribute("y")),
        w: Number(r.getAttribute("width")),
      }),
    );
    const gaps = [];
    for (const a of tiles)
      for (const b of tiles)
        if (Math.abs(a.y - b.y) < 0.01 && b.x > a.x + a.w - 0.01) {
          const g = b.x - (a.x + a.w);
          if (g < 12) gaps.push(Math.round(g * 100) / 100);
        }
    // g. calendar 빈 날 칠.
    const calendar = fam("calendar");
    const emptyFills = calendar
      ? [...calendar.querySelectorAll("path")].filter((p) =>
          /step-0/.test(p.getAttribute("fill") ?? ""),
        ).length
      : -1;
    const dayFills = calendar
      ? [...calendar.querySelectorAll("path")].filter((p) =>
          /step-[1-4]/.test(p.getAttribute("fill") ?? ""),
        ).length
      : -1;
    // 칸 간격 — 같은 열에서 바로 아래 칸까지 (칸 높이 / 한 칸 걸음 = 0.7).
    const cells = calendar
      ? [...calendar.querySelectorAll("path")]
          .filter((p) => /step-[1-4]/.test(p.getAttribute("fill") ?? ""))
          .map((p) => p.getBBox())
      : [];
    const ratios = [];
    for (const a of cells) {
      const below = cells
        .filter((b) => Math.abs(b.x - a.x) < 0.01 && b.y > a.y + 0.01)
        .sort((p, q) => p.y - q.y)[0];
      if (below && below.y - a.y < a.height * 2)
        ratios.push(Math.round((a.height / (below.y - a.y)) * 1000) / 1000);
    }
    // h. sparkline.
    const spark = fam("sparkline");
    const sparkMask = spark ? spark.querySelectorAll("[mask]").length : -1;
    const sparkWidths = spark
      ? [...spark.querySelectorAll("path[stroke-width]")].map((p) =>
          p.getAttribute("stroke-width"),
        )
      : [];
    // j. pareto · waterfall 막대 모서리.
    const rounded = (t) =>
      [...(fam(t)?.querySelectorAll("path") ?? [])].filter(
        (p) =>
          /url\(/.test(p.getAttribute("fill") ?? "") &&
          /A/.test(p.getAttribute("d") ?? ""),
      ).length;
    return {
      dot: dot && {
        r: dot.getAttribute("r"),
        stroke: dotStyle.stroke,
        strokeOpacity: dotStyle.strokeOpacity,
        strokeWidth: dotStyle.strokeWidth,
      },
      rings,
      pieLabels,
      track: track && { w: track.width, h: track.height },
      gaugeTexts,
      nodeWidths,
      treemapGaps: [...new Set(gaps)],
      emptyFills,
      dayFills,
      cellRatios: [...new Set(ratios)],
      sparkMask,
      sparkWidths,
      paretoRounded: rounded("pareto"),
      waterfallRounded: rounded("waterfall"),
    };
  });
  record(
    "3a. line dots — r 4 · white ring 1px · 0.5",
    dom.dot?.r === "4" &&
      dom.dot.stroke === "rgb(255, 255, 255)" &&
      dom.dot.strokeOpacity === "0.5" &&
      dom.dot.strokeWidth === "1px",
    dom.dot,
  );
  record("3b. radar — 5 grid rings", dom.rings === 5, { rings: dom.rings });
  record(
    "3c. pie — outside labels show slice names",
    dom.pieLabels.length >= 3 &&
      dom.pieLabels.every((t) => t && !/^\d/.test(t)),
    { pieLabels: dom.pieLabels },
  );
  record(
    "3d. gauge — full ring (track box square) · no end-value labels",
    dom.track &&
      Math.abs(dom.track.w - dom.track.h) < 1 &&
      !dom.gaugeTexts.includes("0") &&
      !dom.gaugeTexts.includes("100"),
    { track: dom.track, gaugeTexts: dom.gaugeTexts },
  );
  record(
    "3e. sankey — node width 15",
    dom.nodeWidths.length > 0 && dom.nodeWidths.every((w) => w === 15),
    { nodeWidths: dom.nodeWidths },
  );
  record(
    "3f. treemap — gap between neighbour tiles 5",
    dom.treemapGaps.length > 0 &&
      dom.treemapGaps.every((g) => Math.abs(g - 5) < 0.6),
    { gaps: dom.treemapGaps },
  );
  record(
    "3g. calendar — empty days not painted",
    dom.emptyFills === 0 && dom.dayFills > 0,
    { emptyFills: dom.emptyFills, dayFills: dom.dayFills },
  );
  record(
    "3g'. calendar with a saved 0px gap — cell / step = 0.7 (30 % gap)",
    dom.cellRatios.length > 0 &&
      dom.cellRatios.every((r) => Math.abs(r - 0.7) < 0.02),
    { ratios: dom.cellRatios },
  );
  record(
    "3h. sparkline — stripes on the area · line width 3",
    dom.sparkMask > 0 && dom.sparkWidths.includes("3"),
    { sparkMask: dom.sparkMask, widths: dom.sparkWidths },
  );
  // i. 배경 막대 hover · pie hover.
  const bar = pub.locator(".react-aria-Chart", {
    has: pub.locator(".recharts-bar"),
  });
  await bar.scrollIntoViewIfNeeded();
  const guidesAtRest = await bar
    .locator(".recharts-bar-background-rectangle")
    .count();
  await bar.locator("path.recharts-rectangle").first().hover();
  await pub.waitForTimeout(400);
  const guides = await bar
    .locator(".recharts-bar-background-rectangle")
    .evaluateAll((els) => els.map((e) => e.getAttribute("fill-opacity")));
  record(
    "3i. bar guide bar — none at rest · hovered category at 0.15",
    guidesAtRest === 0 &&
      guides.length > 0 &&
      guides.every((o) => o === "0.15"),
    { guidesAtRest, guides },
  );
  const pie = pub.locator(".react-aria-Chart", {
    has: pub.locator(".recharts-pie"),
  });
  await pie.scrollIntoViewIfNeeded();
  // 가장 큰 조각의 가운데 각도 · 반지름 절반 자리를 가리킨다 (상자 가운데는 옆 조각일 수 있다).
  const target = await pie.evaluate((el) => {
    const paths = [...el.querySelectorAll(".recharts-pie-sector path")];
    const big = paths
      .map((p) => ({ p, len: p.getTotalLength() }))
      .sort((a, b) => b.len - a.len)[0].p;
    const len = big.getTotalLength();
    const svg = big.ownerSVGElement;
    const m = big.getScreenCTM();
    const mid = big.getPointAtLength(len * 0.25);
    const box = big.getBBox();
    const c = svg.createSVGPoint();
    c.x = (mid.x + (box.x + box.width / 2)) / 2;
    c.y = (mid.y + (box.y + box.height / 2)) / 2;
    const s = c.matrixTransform(m);
    return { x: s.x, y: s.y };
  });
  await pub.mouse.move(target.x, target.y);
  await pub.waitForTimeout(400);
  const brightArcs = await pie.locator("[data-chart-active-arc] path").count();
  record("3c'. pie — hovering a slice with labels on brightens it", brightArcs > 0, {
    brightArcs,
    target,
  });
  record(
    "3j. pareto · waterfall bars — square corners",
    dom.paretoRounded === 0 && dom.waterfallRounded === 0,
    { pareto: dom.paretoRounded, waterfall: dom.waterfallRounded },
  );
  record("4. no page errors", errors.length === 0, errors);
} catch (e) {
  record("harness", false, String(e?.stack ?? e));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  process.exit(failed ? 1 : 0);
}
