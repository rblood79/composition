#!/usr/bin/env node
// Chart reaviz 축 · 격자 옵션 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 2단계 D2a, headed Chrome).
//   1. Components 패널에서 Bar · Line 을 넣는다
//   2. Design 패널 — bar 에 새 칸 (Axis Line · Tick Lines · Tick Labels · Label Max Length · X / Y Axis Position ·
//      Tick Spacing · Grid Direction · Grid Stripes), line 에는 Grid Stripes 가 없다
//   3. bar = 긴 범주 이름 + X 위 · Y 오른쪽 · 눈금선 끔 · 격자 가로선만 · 줄무늬, line = Y 오른쪽 + 선 끝 이름표
//   4. Canvas 를 찍는다 (3-canvas*.png)
//   5. Publish
//      a. bar 범주 글자 말줄임 「Quarterly revenue…」 + `<title>` 전체 글자
//      b. X 축선이 막대 위 · 글자는 축선 위, Y 축선이 막대 오른쪽 · 글자는 그 오른쪽
//      b'. 값 라벨 — 축 끝까지 닿는 막대의 라벨도 위 X 축선 아래 (막대 안으로)
//      c. 눈금선 없음 (장식 층 선 = 축선 둘)
//      d. 격자 = 가로선만 · 줄무늬 띠 2 (범주 0 · 2)
//      e. line 끝 이름표가 오른쪽 축 글자 바깥 · 차트 상자 안
//   6. Canvas 와 Publish 의 bar 를 같은 크기로 잘라 둔다 (4-*.png — 눈으로 대조)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-axes-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-axes-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const LONG = "Quarterly revenue for the northern region";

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
  ["bar chart", /^Bar Chart$/i, "bar"],
  ["line chart", /^Line Chart$/i, "line"],
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz axes live");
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
  const chartCount = () =>
    page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()].filter(
        (r) => ws.root.typeOf(r) === "Chart",
      ).length;
    });
  for (const [query, name] of INSERTS) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = await chartCount();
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
  record("1. Components panel → bar · line", (await chartCount()) === 2, {
    errors,
  });

  // 2. Design 패널.
  const select = (type) =>
    page.evaluate((t) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const r = [...ws.root.domInputs.values()].find(
        (x) => ws.root.typeOf(x) === "Chart" && x.props.chartType === t,
      );
      ws.selectRecords([r.id]);
    }, type);
  const setProps = (type, values) =>
    page.evaluate(
      ([t, v]) => {
        const h = window.__COMPOSITION_CATALOG__;
        const ws = h.workspace;
        const r = [...ws.root.domInputs.values()].find(
          (x) => ws.root.typeOf(x) === "Chart" && x.props.chartType === t,
        );
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: r.sourceId }],
            props: Object.fromEntries(
              Object.entries(v).map(([k, val]) => [
                k,
                { kind: "set", value: val },
              ]),
            ),
          }),
        );
      },
      [type, values],
    );
  // 격자 방향은 격자선을 켜야 보인다.
  await setProps("bar", { gridLine: "dashed" });
  await select("bar");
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
  const panelHas = (re) =>
    page
      .getByText(re)
      .first()
      .isVisible()
      .catch(() => false);
  const LABELS = [
    /^Axis Line$/,
    /^Tick Lines$/,
    /^Tick Labels$/,
    /^Label Max Length$/,
    /^X Axis Position$/,
    /^Y Axis Position$/,
    /^Tick Spacing$/,
    /^Grid Direction$/,
    /^Grid Stripes$/,
  ];
  const barPanel = {};
  for (const re of LABELS) barPanel[re.source] = await panelHas(re);
  await page.screenshot({ path: `${OUT}/2-bar-panel.png`, fullPage: false });
  await select("line");
  await page.waitForTimeout(800);
  const linePanel = {
    stripes: await panelHas(/^Grid Stripes$/),
    yPos: await panelHas(/^Y Axis Position$/),
  };
  record(
    "2. Design panel — bar shows the 9 axis · grid fields, line has no Grid Stripes",
    (await chartTypeShown()) &&
      Object.values(barPanel).every(Boolean) &&
      !linePanel.stripes &&
      linePanel.yPos,
    { barPanel, linePanel },
  );

  // 3. 값.
  await setProps("bar", {
    data: [
      { category: LONG, value: 12, series: "A" },
      { category: "Tue", value: 30, series: "A" },
      { category: "Wed", value: 18, series: "A" },
      { category: "Thu", value: 24, series: "A" },
    ],
    xAxisPosition: "start",
    yAxisPosition: "end",
    tickLines: false,
    gridDirection: "y",
    gridStripes: true,
    // 가장 큰 막대 (30) 가 값 축 끝 — 막대 위 값 라벨이 위 축 글자 자리로 나가면 막대 안으로 뒤집혀야 한다.
    showValueLabels: true,
  });
  await setProps("line", { yAxisPosition: "end", endLabels: true });
  const props = await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return [...ws.root.domInputs.values()]
      .filter((r) => ws.root.typeOf(r) === "Chart")
      .map((r) => ({
        chartType: r.props.chartType,
        xAxisPosition: r.props.xAxisPosition,
        yAxisPosition: r.props.yAxisPosition,
        gridStripes: r.props.gridStripes,
      }));
  });
  record(
    "3. records carry the new props",
    props.some((p) => p.chartType === "bar" && p.gridStripes === true) &&
      props.some((p) => p.chartType === "line" && p.yAxisPosition === "end"),
    { props },
  );

  // 4. Canvas.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
  const canvasRects = await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return [...ws.root.domInputs.values()]
      .filter((r) => ws.root.typeOf(r) === "Chart")
      .map((r) => ({ type: r.props.chartType, id: r.id }));
  });
  void canvasRects;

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
      document.querySelector(".recharts-bar-rectangle path") &&
      document.querySelector(".recharts-line-curve"),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const dom = await pub.evaluate((long) => {
    const charts = [...document.querySelectorAll(".react-aria-Chart")];
    const bar = charts.find((c) => c.querySelector(".recharts-bar-rectangle"));
    const line = charts.find((c) => c.querySelector(".recharts-line-curve"));
    const num = (el, a) => Number(el.getAttribute(a));
    // 막대 칠 범위.
    const bars = [...bar.querySelectorAll(".recharts-bar-rectangle path")].map(
      (p) => p.getBBox(),
    );
    const barTop = Math.min(...bars.map((b) => b.y));
    const barRight = Math.max(...bars.map((b) => b.x + b.width));
    const decoLines = [
      ...bar.querySelectorAll("[data-chart-decoration] line"),
    ].map((l) => ({
      x1: num(l, "x1"),
      y1: num(l, "y1"),
      x2: num(l, "x2"),
      y2: num(l, "y2"),
    }));
    const xLine = decoLines.find((l) => l.y1 === l.y2);
    const yLine = decoLines.find((l) => l.x1 === l.x2);
    const texts = [...bar.querySelectorAll("[data-chart-decoration] text")];
    const tickText = (t) => t.lastChild?.textContent ?? "";
    const shortened = texts.find((t) => tickText(t) === "Quarterly revenue…");
    const catTexts = texts.filter((t) =>
      ["Quarterly revenue…", "Tue", "Wed", "Thu"].includes(tickText(t)),
    );
    const valTexts = texts.filter((t) => /^\d+$/.test(tickText(t)));
    const grid = bar.querySelector("[data-chart-grid]");
    const gridLines = [...grid.querySelectorAll("line")].map((l) => ({
      y1: num(l, "y1"),
      y2: num(l, "y2"),
    }));
    const stripes = [...grid.querySelectorAll("rect, path")].length;
    // line 끝 이름표 · 오른쪽 축 글자.
    const lt = [...line.querySelectorAll("text")];
    const lineVal = lt
      .filter((t) => /^\d+$/.test(t.lastChild?.textContent ?? ""))
      .map((t) => t.getBBox());
    const valRight = Math.max(...lineVal.map((b) => b.x + b.width));
    const svgW = line.querySelector("svg").getBoundingClientRect().width;
    const ends = lt
      .filter(
        (t) =>
          !/^\d+$/.test(t.lastChild?.textContent ?? "") &&
          t.getAttribute("text-anchor") === "start" &&
          t.getBBox().x > valRight - 1,
      )
      .map((t) => {
        const b = t.getBBox();
        return { text: t.textContent, x: b.x, right: b.x + b.width };
      });
    // 값 라벨 (Recharts 라벨 목록) — 위끝이 위 X 축선 아래.
    const valueLabelTops = [
      ...bar.querySelectorAll(".recharts-label-list text"),
    ].map((t) => t.getBBox().y);
    return {
      valueLabelTops,
      barTop,
      barRight,
      xLine,
      yLine,
      decoLineCount: decoLines.length,
      shortenedTitle: shortened?.querySelector("title")?.textContent ?? null,
      catAbove: catTexts.every((t) => num(t, "y") < (xLine?.y1 ?? -1)),
      catCount: catTexts.length,
      valRightOfAxis: valTexts.every(
        (t) =>
          num(t, "x") > (yLine?.x1 ?? 1e9) &&
          t.getAttribute("text-anchor") === "start",
      ),
      valCount: valTexts.length,
      gridAllHorizontal:
        gridLines.length > 0 && gridLines.every((l) => l.y1 === l.y2),
      gridLines: gridLines.length,
      stripes,
      ends,
      valRight,
      svgW,
      long,
    };
  }, LONG);
  record(
    "5a. bar category label shortened to 18 + <title> full text",
    dom.shortenedTitle === LONG,
    { title: dom.shortenedTitle },
  );
  record(
    "5b. X axis on top (labels above), Y axis on the right (labels right · start)",
    dom.xLine &&
      dom.yLine &&
      dom.xLine.y1 <= dom.barTop + 0.5 &&
      dom.yLine.x1 >= dom.barRight - 0.5 &&
      dom.catAbove &&
      dom.catCount === 4 &&
      dom.valRightOfAxis &&
      dom.valCount > 0,
    dom,
  );
  record(
    "5b'. value labels stay below the top X axis line (flip into the bar)",
    dom.valueLabelTops.length === 4 &&
      dom.valueLabelTops.every((y) => y >= dom.xLine.y1 - 0.5),
    { tops: dom.valueLabelTops, axis: dom.xLine?.y1 },
  );
  record(
    "5c. tick lines off — decoration lines = the two axis lines",
    dom.decoLineCount === 2,
    { n: dom.decoLineCount },
  );
  record(
    "5d. grid = horizontal lines only + 2 stripes",
    dom.gridAllHorizontal && dom.stripes === 2,
    { lines: dom.gridLines, stripes: dom.stripes },
  );
  record(
    "5e. line end labels (2 series) outside the right axis labels, inside the box",
    dom.ends.length === 2 &&
      dom.ends.every((e) => e.x >= dom.valRight && e.right <= dom.svgW + 0.5),
    { ends: dom.ends, valRight: dom.valRight, svgW: dom.svgW },
  );

  // 6. 같은 bar 를 Canvas · Publish 에서 잘라 둔다.
  const cdp = await context.newCDPSession(pub);
  const charts = pub.locator(".react-aria-Chart");
  for (let i = 0; i < (await charts.count()); i++) {
    const c = charts.nth(i);
    await c.scrollIntoViewIfNeeded();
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
