#!/usr/bin/env node
// ADR-328 Phase 2 · 3 live (G2 · G3 — 직교 묶음): 레이어가 있는 bar · line · area Chart 가 실제 Builder (Canvas `chart_scene`) 에
//   그려진다. 패널의 「Layers」 컨트롤은 Phase 5 라 문서 명령 (`setFields`) 으로 `layers` 를 쓴다.
//
//   Chart 셋 (같은 8 행 — month · date · sales · plan · rate):
//     A. bar  + line (Plan) + line (Rate — 둘째 값 축) + scatter (Plan · 반지름 5)
//     B. line + bar (Plan)                      — 막대 레이어가 있어 선도 칸 가운데
//     C. area (시간 축 — 불규칙 날짜) + bar (Plan) — 연속 축 위 막대 (폭 = 최소 간격)
//   1. builder — 세 Chart 가 `layers` 를 받고 장면에 그려진다 (Canvas 스크린샷 — Chart 마다)
//   2. builder — 다시 열어도 `layers` 가 그대로다
//   E. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr328-p2-live.mjs <out-dir> [--headless]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr328-p2-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const HEADLESS = process.argv.includes("--headless");

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1400)}\n`,
  );
};

const state = JSON.parse(
  readFileSync(
    process.env.AUTH_STATE ?? `${REPO}/apps/builder/scripts/.auth-session.json`,
    "utf8",
  ),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({
  headless: HEADLESS,
  channel: "chrome",
});
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1500, height: 1100 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const DAYS = [1, 2, 3, 6, 7, 12, 13, 20];
const ROWS = DAYS.map((day, k) => ({
  id: `r${k}`,
  month: `M${k + 1}`,
  date: `2026-01-${String(day).padStart(2, "0")}`,
  sales: 20 + ((k * 37) % 60),
  plan: 50 + ((k * 13) % 30),
  rate: Math.round((0.2 + ((k * 7) % 10) / 14) * 100) / 100,
}));
const CHARTS = [
  {
    name: "A",
    chartType: "bar",
    props: { dimension: "month" },
    layers: [
      { id: "L1", type: "line", value: "plan", label: "Plan" },
      {
        id: "L2",
        type: "line",
        value: "rate",
        label: "Rate",
        axis: "secondary",
        showDots: true,
      },
      {
        id: "L3",
        type: "scatter",
        value: "plan",
        label: "Plan pt",
        dotRadius: 5,
      },
    ],
  },
  {
    name: "B",
    chartType: "line",
    props: { dimension: "month" },
    layers: [{ id: "L1", type: "bar", value: "plan", label: "Plan" }],
  },
  {
    name: "C",
    chartType: "area",
    props: { dimension: "date", dimensionScale: "time" },
    layers: [{ id: "L1", type: "bar", value: "plan", label: "Plan" }],
  },
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr328 p2 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const built = await page.evaluate(
    ({ CHARTS, ROWS }) => {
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
                data: set(ROWS),
                metric: set("sales"),
                ...Object.fromEntries(
                  Object.entries(chart.props).map(([k, v]) => [k, set(v)]),
                ),
                showLegend: set(true),
                showTooltip: set(true),
                legendToggle: set(true),
                layers: set(chart.layers),
              },
            }),
          );
        } catch (e) {
          accepted = String(e?.code ?? e?.message ?? e).slice(0, 80);
        }
        const now = charts().find((r) => r.sourceId === record.sourceId);
        out.push({
          name: chart.name,
          id: record.sourceId,
          accepted,
          layers: now?.props?.layers?.length ?? null,
          geometry: ws.root.getGeometry([now.id]).get(now.id),
        });
      }
      ws.selectRecords([]);
      return out;
    },
    { CHARTS, ROWS },
  );
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  // Chart 마다 Canvas 를 잘라 둔다 (화면 좌표 — 선택 상자 API 의 장면 상자를 화면으로).
  const boxes = await page.evaluate(
    (ids) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const charts = [...ws.root.domInputs.values()].filter(
        (r) => ws.root.typeOf(r) === "Chart" && ids.includes(r.sourceId),
      );
      return charts.map((r) => ws.root.getGeometry([r.id]).get(r.id));
    },
    built.map((c) => c.id),
  );
  record(
    "1. builder — three cartesian charts take `layers` and draw",
    built.length === 3 &&
      built.every((c) => c.accepted === "accepted" && c.geometry?.width > 0) &&
      errors.length === 0,
    built.map((c) => [c.name, c.accepted, c.layers, c.geometry?.width]),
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
        layers: (r.props?.layers ?? []).map((l) => [l.id, l.type, l.value]),
      }));
  });
  await page.screenshot({ path: `${OUT}/2-reopened.png` });
  record(
    "2. builder — reopened: `layers` kept",
    reopened.length === 3 &&
      CHARTS.every((c) => {
        const found = reopened.find((r) => r.chartType === c.chartType);
        return (
          JSON.stringify(found?.layers) ===
          JSON.stringify(c.layers.map((l) => [l.id, l.type, l.value]))
        );
      }),
    { reopened, boxes },
  );
  record("E. no page errors", errors.length === 0, errors);
} catch (error) {
  record("X. script error", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  writeFileSync(`${OUT}/result.json`, JSON.stringify(results, null, 2));
  await browser.close();
  process.exit(results.every((r) => r.pass) ? 0 : 1);
}
