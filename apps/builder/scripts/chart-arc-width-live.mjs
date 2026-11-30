#!/usr/bin/env node
// Chart 호 두께 (`arcWidth`) live — 호를 그리는 다섯 종류 (사용자 결정 2026-11-30, headed Chrome).
//   1. Canvas — gauge · pie · radial · sunburst · chord 13 개가 그려진다 (page error 0, 캡처)
//   2. 패널 — 다섯 종류 모두 「Arc Width」 칸, pie 에는 「Inner Radius」 없음, Custom 일 때만 「Arc Width (%)」,
//      gauge 의 Ticks 모양은 칸이 숨는다
//   3. Publish — gauge 호 두께: 값 없음 = 5 · Medium = 10 · Thick > 10
//   4. Publish — pie · radial · sunburst 구멍 비율 (안 반지름 / 바깥 반지름): pie 값 없음 = 0 (Full) ·
//      Medium = 0.6 · Custom 70 = 0.3, radial 값 없음 ≈ 0.6, sunburst 값 없음 = 0.4
//   5. Publish — chord 고리: Thick = 기본 (Medium) 의 2 배
//   6. Publish — Full: gauge 는 호 = 반지름의 절반 · 끝 글자 (0 · 100) 가 차트 상자 안, chord 는 연결 띠가 남는다
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-arc-width-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/chart-arc-width-live";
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
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 900 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

// family 표본 행의 역할 이름 (`families/network/index.ts` SAMPLE_PROPS) — 종류만 바꾸면 역할이 비어 설정 오류다.
//   종류만 바꾼 차트의 행은 bar 표본이라 그 종류의 행도 같이 싣는다.
const SUNBURST = {
  pathFields: ["channel", "campaign"],
  metric: "spend",
  data: [
    { channel: "Search", campaign: "Brand", spend: 18 },
    { channel: "Search", campaign: "Generic", spend: 30 },
    { channel: "PMax", campaign: "All products", spend: 25 },
    { channel: "PMax", campaign: "Bestsellers", spend: 12 },
    { channel: "YouTube", campaign: "Remarketing", spend: 9 },
  ],
};
const CHORD = {
  sourceField: "from",
  targetField: "to",
  metric: "value",
  data: [
    { from: "Design", to: "Engineering", value: 42 },
    { from: "Engineering", to: "Design", value: 28 },
    { from: "Product", to: "Design", value: 36 },
    { from: "Product", to: "Engineering", value: 54 },
    { from: "Marketing", to: "Product", value: 31 },
  ],
};
// 값이 없는 차트 = 종류 기본 (옛 문서와 같은 상태). pie 의 옛 도넛 값 (innerRadius 60) 은 읽지 않는다.
const CASES = [
  { name: "gauge", chartType: "gauge", props: {} },
  { name: "gauge-medium", chartType: "gauge", props: { arcWidth: "medium" } },
  { name: "gauge-thick", chartType: "gauge", props: { arcWidth: "thick" } },
  { name: "pie", chartType: "pie", props: { innerRadius: 60 } },
  { name: "pie-medium", chartType: "pie", props: { arcWidth: "medium" } },
  {
    name: "pie-custom70",
    chartType: "pie",
    props: { arcWidth: "custom", arcWidthValue: 70 },
  },
  { name: "radial", chartType: "radial", props: {} },
  { name: "sunburst", chartType: "sunburst", props: SUNBURST },
  { name: "chord", chartType: "chord", props: CHORD },
  {
    name: "chord-thick",
    chartType: "chord",
    props: { ...CHORD, arcWidth: "thick" },
  },
  { name: "gauge-ticks", chartType: "gauge", props: { shape: "ticks" } },
  { name: "gauge-full", chartType: "gauge", props: { arcWidth: "full" } },
  {
    name: "chord-full",
    chartType: "chord",
    props: { ...CHORD, arcWidth: "full" },
  },
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart arc width live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const canvas = await page.evaluate((cases) => {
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
    for (const c of cases) {
      ws.selectRecords([]);
      const before = new Set(charts().map((r) => r.id));
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx(), "Chart").command);
      const chart = charts().find((r) => !before.has(r.id));
      const props = {
        chartType: set(c.chartType),
        showLegend: set(false),
        // 호 · 조각 path 만 재도록 값 이름표를 끈다 (원형 바깥 이름표 선은 호가 아니다).
        showValueLabels: set(false),
      };
      for (const [key, value] of Object.entries(c.props))
        props[key] = set(value);
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: chart.sourceId }],
          props,
        }),
      );
      out.push({
        name: c.name,
        id: chart.id,
        geometry: ws.root.getGeometry([chart.id]).get(chart.id),
      });
    }
    ws.selectRecords([]);
    return out;
  }, CASES);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  record(
    "1. Canvas — thirteen arc charts draw (capture 1-canvas.png)",
    canvas.length === CASES.length &&
      canvas.every((c) => c.geometry?.width > 0) &&
      errors.length === 0,
    canvas.map((c) => ({ name: c.name, w: c.geometry?.width })),
  );

  await page
    .getByRole("button", { name: "Design", exact: true })
    .first()
    .click();
  await page.waitForTimeout(600);
  const panelOf = async (name) => {
    const id = canvas.find((c) => c.name === name).id;
    await page.evaluate(
      (recordId) =>
        window.__COMPOSITION_CATALOG__.workspace.selectRecords([recordId]),
      id,
    );
    await page.waitForTimeout(700);
    return page.evaluate(() => {
      const text = document.body.innerText;
      return {
        arcWidth: /Arc Width(?! \()/.test(text),
        arcWidthValue: text.includes("Arc Width (%)"),
        innerRadius: /Inner radius|Inner Radius|내부 반지름/.test(text),
      };
    });
  };
  const panel = {};
  for (const name of [
    "gauge",
    "pie",
    "pie-custom70",
    "radial",
    "sunburst",
    "chord",
    "gauge-ticks",
  ])
    panel[name] = await panelOf(name);
  await page.screenshot({ path: `${OUT}/2-panel-custom.png` });
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  const shown = ["gauge", "pie", "pie-custom70", "radial", "sunburst", "chord"];
  record(
    "2. Panel — Arc Width on all five types · no Inner Radius on pie · Arc Width (%) only for Custom · hidden for Ticks",
    shown.every((n) => panel[n].arcWidth) &&
      shown.every((n) => !panel[n].innerRadius) &&
      panel["pie-custom70"].arcWidthValue &&
      !panel.pie.arcWidthValue &&
      !panel["gauge-ticks"].arcWidth,
    panel,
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
    (n) => document.querySelectorAll(".react-aria-Chart").length >= n,
    CASES.length,
    { timeout: 60000 },
  );
  // 화면 밖 차트는 보일 때 그린다 — 하나씩 화면에 들인 뒤 그려질 때까지 기다린다.
  for (let i = 0; i < CASES.length; i++) {
    await pub.evaluate(
      (index) =>
        document
          .querySelectorAll(".react-aria-Chart")
          [index].scrollIntoView({ block: "center" }),
      i,
    );
    const drawn = await pub
      .waitForFunction(
        (index) =>
          document
            .querySelectorAll(".react-aria-Chart")
            [index].querySelectorAll("svg path, svg line").length > 0,
        i,
        { timeout: 20000 },
      )
      .then(() => true)
      .catch(() => false);
    if (!drawn) {
      const text = await pub.evaluate(
        (index) =>
          document.querySelectorAll(".react-aria-Chart")[index].textContent,
        i,
      );
      throw new Error(`Publish chart ${CASES[i].name} drew nothing: ${text}`);
    }
    await pub.waitForTimeout(900);
    if (
      ["pie-medium", "radial", "sunburst", "chord-thick"].includes(
        CASES[i].name,
      )
    )
      await pub.screenshot({ path: `${OUT}/3-publish-${CASES[i].name}.png` });
  }

  const measured = await pub.evaluate(() =>
    [...document.querySelectorAll(".react-aria-Chart")].map((chart) => {
      // 호가 둘인 path (바깥 + 안쪽) 의 반지름 쌍 — `A r r …` · `A r,r,…` 두 형식.
      const pairs = [...chart.querySelectorAll("svg path")]
        .map((p) =>
          [
            ...(p.getAttribute("d") ?? "").matchAll(
              /A\s*([\d.]+)[\s,]+[\d.]+/g,
            ),
          ].map((m) => Number(m[1])),
        )
        .filter((radii) => radii.length >= 2)
        .map((radii) => [Math.min(...radii), Math.max(...radii)])
        .filter(([lo, hi]) => hi - lo > 0.5);
      const radii = [...chart.querySelectorAll("svg path")].flatMap((p) =>
        [
          ...(p.getAttribute("d") ?? "").matchAll(/A\s*([\d.]+)[\s,]+[\d.]+/g),
        ].map((m) => Number(m[1])),
      );
      const outer = Math.max(0, ...radii);
      const inner = pairs.length ? Math.min(...pairs.map(([lo]) => lo)) : 0;
      return {
        outer: Math.round(outer * 100) / 100,
        hole: outer ? Math.round((inner / outer) * 1000) / 1000 : null,
        width: pairs.length
          ? Math.round(Math.max(...pairs.map(([lo, hi]) => hi - lo)) * 100) /
            100
          : 0,
        lines: chart.querySelectorAll("svg line").length,
        // 연결 띠 = 2 차 곡선 (`Q`) 이 든 path (chord `ribbonPath`).
        ribbons: [...chart.querySelectorAll("svg path")].filter((p) =>
          /Q/.test(p.getAttribute("d") ?? ""),
        ).length,
        // 끝 글자가 차트 상자 안인가 (gauge — 0 · 100).
        endsInside: (() => {
          const box = chart.getBoundingClientRect();
          const ends = [...chart.querySelectorAll("svg text")].filter((t) =>
            /^(0|100)$/.test(t.textContent ?? ""),
          );
          return (
            ends.length === 2 &&
            ends.every((t) => {
              const r = t.getBoundingClientRect();
              return r.bottom <= box.bottom + 0.5 && r.top >= box.top - 0.5;
            })
          );
        })(),
      };
    }),
  );
  const m = Object.fromEntries(CASES.map((c, i) => [c.name, measured[i]]));
  record(
    "3. Publish — gauge arc: unset = 5 · Medium = 10 · Thick > 10",
    m.gauge.width === 5 &&
      m["gauge-medium"].width === 10 &&
      m["gauge-thick"].width > 10,
    {
      gauge: m.gauge,
      medium: m["gauge-medium"],
      thick: m["gauge-thick"],
    },
  );
  const near = (v, t, tol = 0.02) => v !== null && Math.abs(v - t) <= tol;
  record(
    "4. Publish — hole ratio: pie unset 0 (old innerRadius 60 ignored) · Medium 0.6 · Custom 70 → 0.3 · radial ≈ 0.6 · sunburst 0.4",
    m.pie.hole === 0 &&
      near(m["pie-medium"].hole, 0.6) &&
      near(m["pie-custom70"].hole, 0.3) &&
      m.radial.hole >= 0.59 &&
      m.radial.hole <= 0.67 &&
      near(m.sunburst.hole, 0.4),
    {
      pie: m.pie,
      pieMedium: m["pie-medium"],
      pieCustom70: m["pie-custom70"],
      radial: m.radial,
      sunburst: m.sunburst,
    },
  );
  record(
    "5. Publish — chord ring: Thick = 2 × default (Medium)",
    m.chord.width > 0 &&
      Math.abs(m["chord-thick"].width - m.chord.width * 2) <= 0.6,
    { chord: m.chord, thick: m["chord-thick"] },
  );
  record(
    "6. Publish — Full: gauge arc = half the radius · end labels inside the chart; chord keeps its ribbons",
    Math.abs(m["gauge-full"].width - m["gauge-full"].outer / 2) <= 1 &&
      m["gauge-full"].endsInside &&
      m.gauge.endsInside &&
      m["chord-full"].ribbons > 0 &&
      m.chord.ribbons > 0,
    {
      gaugeFull: m["gauge-full"],
      gauge: m.gauge,
      chordFull: m["chord-full"],
      chordRibbons: m.chord.ribbons,
    },
  );
  record("no page errors", errors.length === 0, errors);
} finally {
  writeFileSync(
    `${OUT}/result.json`,
    JSON.stringify({ results, errors }, null, 2),
  );
  process.stdout.write(
    `errors ${errors.length}: ${errors.slice(0, 5).join(" | ")}\n`,
  );
  await browser.close();
}
