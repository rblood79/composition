#!/usr/bin/env node
// ADR-328 Phase 1 live (G1 — 극좌표 묶음): `layers` 가 실제 Builder (Canvas `chart_scene`) 와 Publish (DOM scene host) 에 닿는다.
//   패널의 「Layers」 컨트롤은 Phase 5 라 여기서는 문서 명령 (`setFields`) 으로 `layers` 를 쓴다 — binding 이 받는지 (contract 93),
//   저장 · 다시 열기에 남는지, 두 consumer 가 같은 표식을 그리는지를 본다.
//
//   Chart 셋 (같은 12 행 — month · value · target):
//     A. radialArea   + radialScatter (Goal · 반지름 5)                       — 범주 대상 + 점 대상
//     B. radialColumn + radialArea (띠 40 ~ 70 %) + radialScatter (칸 가운데)  — 칸 base · 반지름 띠
//     C. radialScatter + radialColumn                                          — 점 base · `<레이어 id>:cat-k`
//   1. builder — 세 Chart 가 `layers` 를 받는다 (PROP_NOT_ACCEPTED 없음) · 장면에 그려진다
//   2. builder — 다시 열어도 `layers` 가 그대로다
//   3. Publish — 세 Chart 의 레이어 표식 (A: 점 12 · B: 점 12 · C: base 점 12 + 막대 12 — 바닥 반지름 10) · 범례 (base → 레이어)
//   4. Publish — A 의 레이어 점 hover = 그 점 (Goal), 점 밖 부채꼴 = 범주 (Value)
//   5. Publish — 범례의 레이어 항목을 누르면 (legendToggle) 그 레이어가 사라지고 다시 누르면 돌아온다
//   E. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr328-p1-live.mjs <out-dir> [--headless]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr328-p1-live";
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

const ROWS = Array.from({ length: 12 }, (_, k) => ({
  id: `r${k}`,
  month: `M${k + 1}`,
  value: 10 + k * 5,
  target: 100 - k * 3,
}));
const CHARTS = [
  {
    name: "A",
    chartType: "radialArea",
    layers: [
      {
        id: "L1",
        type: "radialScatter",
        value: "target",
        label: "Goal",
        dotRadius: 5,
      },
    ],
  },
  {
    name: "B",
    chartType: "radialColumn",
    layers: [
      {
        id: "L1",
        type: "radialArea",
        value: "target",
        label: "Band",
        radius: [40, 70],
      },
      {
        id: "L2",
        type: "radialScatter",
        value: "target",
        label: "Goal",
        dotRadius: 5,
      },
    ],
  },
  {
    name: "C",
    chartType: "radialScatter",
    layers: [
      { id: "L1", type: "radialColumn", value: "target", label: "Goal" },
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
  await page.keyboard.type("adr328 p1 live");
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
                dimension: set("month"),
                metric: set("value"),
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
  record(
    "1. builder — three radial charts take `layers` and draw",
    built.length === 3 &&
      built.every((c) => c.accepted === "accepted" && c.geometry?.width > 0) &&
      errors.length === 0,
    built.map((c) => [c.name, c.accepted, c.layers, c.geometry?.width]),
  );

  // 2. 다시 열기 — 저장된 문서에서 `layers` 가 그대로다.
  await page.waitForTimeout(2500);
  await page.reload();
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(2500);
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
    reopened,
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
      document.querySelectorAll(".react-aria-Chart [data-chart-family]")
        .length >= 3,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);

  /** Chart i 의 그림 — 반지름 r 의 원 (상자 2r × 2r) 수 · 범례 글자 · 채운 path 수. */
  const read = () =>
    pub.evaluate(() =>
      [...document.querySelectorAll(".react-aria-Chart")].map((chart) => {
        const paths = [...chart.querySelectorAll("[data-chart-family] path")];
        const boxes = paths.map((p) => p.getBBox());
        const round = (r) =>
          boxes.filter(
            (b) =>
              Math.abs(b.width - r * 2) < 0.1 &&
              Math.abs(b.height - r * 2) < 0.1,
          ).length;
        return {
          // 막대 = 바닥 호 + 옆선. 바닥 호의 반지름 (폭 = 그 반지름의 칸 호) 이 10 이상인 것만 센다.
          bars: paths.filter((p) => {
            const d = p.getAttribute("d") ?? "";
            const foot = / A ([\d.]+) /.exec(d);
            return d.includes(" L ") && !!foot && Number(foot[1]) >= 10;
          }).length,
          dots5: round(5),
          dots3: round(3),
          paths: paths.length,
          texts: [...chart.querySelectorAll("[data-chart-family] text")].map(
            (t) => t.textContent,
          ),
        };
      }),
    );
  const drawn = await read();
  await pub.screenshot({ path: `${OUT}/3-publish.png`, fullPage: true });
  for (const [index, name] of ["a", "b", "c"].entries())
    await pub
      .locator(".react-aria-Chart")
      .nth(index)
      .screenshot({ path: `${OUT}/3-publish-${name}.png` });
  record(
    "3. Publish — layer marks and legend items",
    drawn.length === 3 &&
      drawn[0].dots5 === 12 &&
      drawn[0].texts.includes("Goal") &&
      drawn[1].dots5 === 12 &&
      drawn[1].texts.includes("Band") &&
      drawn[1].texts.includes("Goal") &&
      drawn[2].dots3 === 12 &&
      drawn[2].bars === 12 &&
      drawn[2].texts.includes("Goal"),
    drawn.map((d) => ({
      bars: d.bars,
      dots5: d.dots5,
      dots3: d.dots3,
      paths: d.paths,
      legend: d.texts.filter((t) => ["Goal", "Band", "Value"].includes(t)),
    })),
  );

  // 4. hover — A 의 레이어 점 (가장 오른쪽 점) · 점 밖.
  const dotOf = (index) =>
    pub.evaluate((i) => {
      const chart = document.querySelectorAll(".react-aria-Chart")[i];
      chart.scrollIntoView({ block: "center" });
      const svg = chart.querySelector("[data-chart-family]").ownerSVGElement;
      const origin = svg.getBoundingClientRect();
      const dots = [...chart.querySelectorAll("[data-chart-family] path")]
        .map((p) => p.getBBox())
        .filter((b) => Math.abs(b.width - 10) < 0.1)
        .map((b) => ({
          x: origin.x + b.x + b.width / 2,
          y: origin.y + b.y + b.height / 2,
        }))
        .sort((a, b) => b.x - a.x);
      return dots[0];
    }, index);
  const tipOf = (index) =>
    pub.evaluate(
      (i) =>
        document
          .querySelectorAll(".react-aria-Chart")
          [i].querySelector(".react-aria-Chart-tooltip")?.textContent ?? null,
      index,
    );
  await pub.mouse.move(2, 2);
  const dot = await dotOf(0);
  await pub.mouse.move(dot.x, dot.y, { steps: 4 });
  await pub.waitForTimeout(400);
  const onDot = await tipOf(0);
  await pub.screenshot({ path: `${OUT}/4-hover-dot.png` });
  await pub.mouse.move(dot.x - 14, dot.y + 14, { steps: 4 });
  await pub.waitForTimeout(400);
  const offDot = await tipOf(0);
  record(
    "4. Publish — hover: on the layer dot = that dot, off it = the category",
    !!onDot &&
      onDot.includes("Goal") &&
      !onDot.includes("Value") &&
      !!offDot &&
      offDot.includes("Value") &&
      !offDot.includes("Goal"),
    { onDot, offDot },
  );

  // 5. 범례 토글 — A 의 「Goal」 항목.
  const legendOf = (index, label) =>
    pub.evaluate(
      ({ i, label }) => {
        const chart = document.querySelectorAll(".react-aria-Chart")[i];
        const item = chart.querySelector(
          `[data-chart-legend-toggle][aria-label="${label}"]`,
        );
        if (!item) return null;
        const r = item.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      },
      { i: index, label },
    );
  await pub.mouse.move(2, 2);
  const legend = await legendOf(0, "Goal");
  let toggled = null;
  if (legend) {
    await pub.mouse.click(legend.x, legend.y);
    await pub.waitForTimeout(500);
    const hidden = (await read())[0].dots5;
    await pub.screenshot({ path: `${OUT}/5-hidden.png` });
    const again = await legendOf(0, "Goal");
    await pub.mouse.click(again.x, again.y);
    await pub.waitForTimeout(500);
    toggled = { hidden, shown: (await read())[0].dots5 };
  }
  record(
    "5. Publish — legend toggle hides and shows the layer",
    toggled?.hidden === 0 && toggled?.shown === 12,
    { legend, toggled },
  );
  record("E. no page errors", errors.length === 0, errors);
} finally {
  writeFileSync(
    `${OUT}/result.json`,
    JSON.stringify({ results, errors }, null, 2),
  );
  await browser.close();
}
