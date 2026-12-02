#!/usr/bin/env node
// ADR-328 Phase 4 live (G4) — 값 모양 확장 (범위 띠 · 계산 선) 과 family · radar base 의 레이어가 실제 Builder (Canvas) →
//   다시 열기 → Publish (scene host) 에서 돈다.
//   A bar + 범위 띠 (high / low) + 추세 + 이동 평균 · B lollipop + 선 + 점 · C waterfall + 선 · D box + 선 ·
//   E candlestick + 선 · F radar + radialArea + radialScatter (단일 선택).
//   1. Builder — 여섯 Chart 가 `layers` 를 받고 Canvas 에 그려진다 (Chart 마다 잘라 둔 화면).
//   2. 다시 열기 — `layers` (범위 띠의 아래 값 · 계산 선 포함) 가 그대로다.
//   3. Publish — 여섯 Chart 를 scene host 가 그린다 (radar 도 Recharts 가 아니다) · 범례에 레이어 이름.
//   4. A — 범위 띠 (불투명도 0.18 의 닫힌 path) 와 추세 직선 (꼭짓점이 한 직선 위) 이 그려져 있다.
//   5. B — lollipop 위 점 레이어 hover = 레이어 이름 · 값.
//   6. F — radar 의 레이어 점 hover = 레이어 이름, 누르면 그 점이 고른 option (aria-selected) · 나머지 neutral.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr328-p4-live.mjs <out-dir> [--headless]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr328-p4-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1400)}\n`,
  );
};

const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({
  headless: process.argv.includes("--headless"),
  channel: "chrome",
});
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1500, height: 1100 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const ROWS = MONTHS.map((month, k) => ({
  id: `r${k}`,
  month,
  sales: 20 + k * 8,
  plan: [40, 22, 51, 30, 62, 45][k],
  low: 12 + k * 7,
  high: 34 + k * 9,
}));
const BOX = ["A", "B", "C"].flatMap((g, gi) =>
  [1, 3, 4, 6, 9].map((v, i) => ({
    id: `${g}${i}`,
    g,
    v: v + gi * 3,
    plan: 4 + gi * 3,
  })),
);
const CANDLES = [
  [10, 14, 9, 12, 11],
  [12, 18, 11, 17, 13],
  [17, 19, 13, 14, 16],
  [14, 16, 10, 11, 14],
  [11, 15, 10, 14, 12],
].map(([o, h, l, c, plan], k) => ({
  id: `c${k}`,
  d: `2026-01-0${k + 1}`,
  o,
  h,
  l,
  c,
  plan,
}));
const LINE = { id: "L1", type: "line", value: "plan", label: "Plan" };
const CHARTS = [
  {
    name: "A",
    chartType: "bar",
    rows: ROWS,
    props: { dimension: "month", metric: "sales" },
    layers: [
      {
        id: "band",
        type: "area",
        value: "high",
        valueLow: "low",
        label: "Range",
      },
      {
        id: "trend",
        type: "line",
        value: "plan",
        label: "Trend",
        derive: { kind: "trend" },
      },
      {
        id: "avg",
        type: "line",
        value: "plan",
        label: "Avg 3",
        derive: { kind: "movingAverage", window: 3 },
      },
    ],
  },
  {
    name: "B",
    chartType: "lollipop",
    rows: ROWS,
    props: { dimension: "month", metric: "sales", orientation: "vertical" },
    layers: [
      LINE,
      { id: "P1", type: "scatter", value: "high", label: "Dots", dotRadius: 6 },
    ],
  },
  {
    name: "C",
    chartType: "waterfall",
    rows: ROWS,
    props: { dimension: "month", metric: "sales" },
    layers: [LINE],
  },
  {
    name: "D",
    chartType: "box",
    rows: BOX,
    props: { dimension: "g", metric: "v" },
    layers: [LINE],
  },
  {
    name: "E",
    chartType: "candlestick",
    rows: CANDLES,
    props: {
      dimension: "d",
      metric: "c",
      openField: "o",
      highField: "h",
      lowField: "l",
    },
    layers: [LINE],
  },
  {
    name: "F",
    chartType: "radar",
    rows: ROWS,
    props: { dimension: "month", metric: "sales", selectionMode: "single" },
    layers: [
      { id: "L1", type: "radialArea", value: "high", label: "High" },
      {
        id: "P1",
        type: "radialScatter",
        value: "plan",
        label: "Plan",
        dotRadius: 6,
      },
    ],
  },
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr328 p4 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const built = await page.evaluate((CHARTS) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const set = (value) => ({ kind: "set", value });
    const ctx = () => ({
      graph: ws.runtime.graph,
      records: ws.root.domInputs,
      selection: () => ws.session.getSnapshot().selection,
      itemOfRecord: (i) => ws.itemOfRecord(i),
      pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
      newId: ws.newId,
    });
    const charts = () =>
      [...ws.root.domInputs.values()].filter(
        (r) => ws.root.typeOf(r) === "Chart",
      );
    const out = [];
    for (const chart of CHARTS) {
      ws.selectRecords([]);
      const before = new Set(charts().map((r) => r.id));
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx(), "Chart").command);
      const record = charts().find((r) => !before.has(r.id));
      let accepted = "accepted";
      try {
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: record.sourceId }],
            props: {
              chartType: set(chart.chartType),
              data: set(chart.rows),
              color: set(""),
              ...Object.fromEntries(
                Object.entries(chart.props).map(([k, v]) => [k, set(v)]),
              ),
              showLegend: set(true),
              showTooltip: set(true),
              layers: set(chart.layers),
            },
          }),
        );
      } catch (e) {
        accepted = String(e?.code ?? e?.message ?? e).slice(0, 120);
      }
      const now = charts().find((r) => r.sourceId === record.sourceId);
      out.push({
        name: chart.name,
        id: record.sourceId,
        accepted,
        layers: now?.props?.layers?.length ?? null,
        width: ws.root.getGeometry([now.id]).get(now.id)?.width ?? 0,
      });
    }
    ws.selectRecords([]);
    return out;
  }, CHARTS);
  // (여섯 Chart 가 한 화면에 들어오게 창을 세로로 늘려 Canvas 를 찍는다.)
  await page.setViewportSize({ width: 1500, height: 5400 });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  await page.setViewportSize({ width: 1500, height: 1100 });
  record(
    "1. builder — six charts (value shapes · family bases · radar) take `layers` and draw",
    built.length === CHARTS.length &&
      built.every(
        (c, i) =>
          c.accepted === "accepted" &&
          c.layers === CHARTS[i].layers.length &&
          c.width > 0,
      ) &&
      errors.length === 0,
    built.map((c) => [c.name, c.accepted, c.layers, c.width]),
  );

  await page.waitForTimeout(2500);
  await page.reload();
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(3500);
  const reopened = await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return [...ws.root.domInputs.values()]
      .filter((r) => ws.root.typeOf(r) === "Chart")
      .map((r) => ({
        chartType: r.props?.chartType,
        layers: r.props?.layers ?? [],
      }));
  });
  await page.screenshot({ path: `${OUT}/2-reopened.png`, fullPage: true });
  record(
    "2. builder — reopened: `layers` kept (valueLow · derive · radius 묶음 포함)",
    reopened.length === CHARTS.length &&
      CHARTS.every(
        (c) =>
          JSON.stringify(
            reopened.find((r) => r.chartType === c.chartType)?.layers,
          ) === JSON.stringify(c.layers),
      ) &&
      errors.length === 0,
    reopened.map((r) => [r.chartType, r.layers.map((l) => l.id)]),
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
    (n) =>
      document.querySelectorAll(".react-aria-Chart [data-chart-family]")
        .length >= n,
    CHARTS.length,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const hosts = await pub.evaluate(() =>
    [...document.querySelectorAll(".react-aria-Chart")].map((el) => ({
      family: el.querySelector("[data-chart-family]")?.dataset.chartFamily,
      marks: Number(
        el.querySelector("[data-chart-family]")?.dataset.chartMarkCount ?? 0,
      ),
      recharts: el.querySelectorAll(
        ".recharts-radar, .recharts-bar-rectangle, .recharts-polar-grid",
      ).length,
      texts: [...el.querySelectorAll("[data-chart-family] text")].map(
        (t) => t.textContent,
      ),
    })),
  );
  await pub.screenshot({ path: `${OUT}/3-publish.png`, fullPage: true });
  const byFamily = (name) => hosts.find((h) => h.family === name);
  record(
    "3. publish — six charts drawn by the scene host, legend carries the layer names",
    hosts.length === CHARTS.length &&
      CHARTS.every((c) => {
        const h = byFamily(c.chartType);
        return (
          h &&
          h.marks > 0 &&
          h.recharts === 0 &&
          c.layers.every((l) => h.texts.includes(l.label))
        );
      }),
    hosts.map((h) => [h.family, h.marks, h.recharts]),
  );

  const chartOf = (name) =>
    pub
      .locator(".react-aria-Chart")
      .filter({ has: pub.locator(`[data-chart-family="${name}"]`) });

  // 4. A — 범위 띠 · 추세 직선.
  const shapes = await chartOf("bar").evaluate((el) => {
    const paths = [...el.querySelectorAll("[data-chart-family] path")];
    const band = paths.filter(
      (p) =>
        Math.abs(Number(p.getAttribute("fill-opacity")) - 0.18) < 0.001 &&
        /Z\s*$/.test(p.getAttribute("d") ?? ""),
    );
    // 직선 path (M · L 뿐, 닫히지 않음) 가운데 꼭짓점이 모두 한 직선 위인 것 = 추세.
    const straight = paths.filter((p) => {
      const d = p.getAttribute("d") ?? "";
      if (/[CAZ]/i.test(d)) return false;
      const pts = [...d.matchAll(/[ML] ?(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(
        (m) => [Number(m[1]), Number(m[2])],
      );
      if (pts.length < 3) return false;
      const [a, b] = [pts[0], pts.at(-1)];
      const slope = (b[1] - a[1]) / (b[0] - a[0]);
      return pts.every(
        ([x, y]) => Math.abs(a[1] + slope * (x - a[0]) - y) < 0.6,
      );
    });
    return { band: band.length, straight: straight.length };
  });
  record(
    "4. range band (closed path, 0.18) and trend line (vertices on one straight line) are drawn",
    shapes.band === 1 && shapes.straight >= 1,
    shapes,
  );

  /** 그 Chart 의 반지름 r 인 원 (점 레이어) 가운데 — 화면 좌표. */
  const dots = (name, r) =>
    chartOf(name).evaluate((el, r) => {
      el.scrollIntoView({ block: "center" });
      const out = [];
      for (const path of el.querySelectorAll("[data-chart-family] path")) {
        const d = path.getAttribute("d") ?? "";
        if (!/a/i.test(d)) continue;
        for (const sub of d.split(/(?=M)/)) {
          const probe = path.cloneNode(false);
          probe.setAttribute("d", sub);
          path.parentNode.append(probe);
          const box = probe.getBoundingClientRect();
          probe.remove();
          if (
            Math.abs(box.width - r * 2) < 1 &&
            Math.abs(box.height - r * 2) < 1
          )
            out.push({
              x: box.x + box.width / 2,
              y: box.y + box.height / 2,
              fill: path.getAttribute("fill") ?? "",
            });
        }
      }
      return out;
    }, r);
  const tip = (name) =>
    chartOf(name).evaluate(
      (el) => el.querySelector(".react-aria-Chart-tooltip")?.textContent ?? "",
    );

  // 5. B — lollipop 위 점 레이어 hover.
  const lolli = await dots("lollipop", 6);
  await pub.mouse.move(lolli[0].x, lolli[0].y);
  await pub.waitForTimeout(500);
  const lolliTip = await tip("lollipop");
  await pub.screenshot({ path: `${OUT}/5-lollipop-hover.png` });
  record(
    "5. hover on a lollipop layer point — the layer's name · value",
    lolli.length === ROWS.length && /Dots/.test(lolliTip),
    { points: lolli.length, tip: lolliTip },
  );

  // 6. F — radar 의 레이어 점 hover · 선택.
  await pub.mouse.move(0, 0);
  const radar = await dots("radar", 6);
  await pub.mouse.move(radar[2].x, radar[2].y);
  await pub.waitForTimeout(500);
  const radarTip = await tip("radar");
  await pub.mouse.click(radar[2].x, radar[2].y);
  await pub.waitForTimeout(800);
  const picked = await chartOf("radar").evaluate((el) =>
    [...el.querySelectorAll('[role="option"][aria-selected="true"]')].map(
      (o) => o.textContent,
    ),
  );
  const after = await dots("radar", 6);
  await pub.screenshot({ path: `${OUT}/6-radar-selected.png` });
  record(
    "6. radar layer point — hover names the layer, press selects that point only (paint · aria-selected)",
    radar.length === ROWS.length &&
      /Plan/.test(radarTip) &&
      picked.length === 1 &&
      /Plan/.test(picked[0]) &&
      after.filter((d) => !d.fill.includes("--chart-others")).length === 1,
    { tip: radarTip, picked, fills: after.map((d) => d.fill) },
  );
  record("E. no page errors", errors.length === 0, errors);
} catch (error) {
  record("X. script error", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  writeFileSync(`${OUT}/result.json`, JSON.stringify(results, null, 2));
  await browser.close();
  process.exit(results.every((r) => r.pass) ? 0 : 1);
}
