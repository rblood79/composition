#!/usr/bin/env node
// Chart 범례 · 툴팁 · 안내선 · 막대 hover live (2026-11-30 — reaviz 대조 6차 1 · 2 · 3 · 5 · 6 · 7 · 8, headed Chrome).
//   1. Canvas — bar · line · bar Chart 를 놓고 범례 · 툴팁을 켠다 (장면이 그려진다 · page error 0, 캡처)
//   2. Publish — 범례: 색 표시 15×3 띠 · 띠 ↔ 글자 8 · 글자 12px (축 글자 11px)
//   3. Publish — line hover: 툴팁 제목 14px · 값 줄 12px · 줄마다 5×15 색 띠 = 시리즈 색
//   4. Publish — line hover: 안내선 점선 4 4 · 둥근 끝 · 1px · 색 = 축 토큰
//   5. Publish — bar hover: 안내 띠 없음 · 가리킨 범주의 막대만 밝기 filter (둘째 bar Chart 의 막대는 그대로)
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-hover-legend-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/chart-hover-legend-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1200)}\n`,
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

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart hover legend live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const canvas = await page.evaluate(() => {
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
    for (const chartType of ["bar", "line", "bar"]) {
      ws.selectRecords([]);
      const before = new Set(charts().map((r) => r.id));
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx(), "Chart").command);
      const chart = charts().find((r) => !before.has(r.id));
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: chart.sourceId }],
          props: {
            chartType: set(chartType),
            showTooltip: set(true),
            showLegend: set(true),
          },
        }),
      );
      out.push({
        chartType,
        geometry: ws.root.getGeometry([chart.id]).get(chart.id),
      });
    }
    ws.selectRecords([]);
    return out;
  });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  record(
    "1. Canvas — bar · line Chart draw with the legend on (capture 1-canvas.png)",
    canvas.length === 3 &&
      canvas.every((c) => c.geometry?.width > 0) &&
      errors.length === 0,
    canvas,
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
    () => document.querySelectorAll(".react-aria-Chart svg text").length > 0,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  await pub.screenshot({ path: `${OUT}/2-publish.png`, fullPage: true });

  const legend = await pub.evaluate(() =>
    [...document.querySelectorAll(".react-aria-Chart")].map((chart) => {
      const svg = chart.querySelector("svg.recharts-surface");
      const texts = [...svg.querySelectorAll("text")];
      const scaled = texts.filter((t) =>
        (t.getAttribute("font-size") ?? "").endsWith("em"),
      );
      const swatches = [...svg.querySelectorAll("rect")]
        .map((r) => r.getBoundingClientRect())
        .filter(
          (b) => Math.abs(b.width - 15) < 0.1 && Math.abs(b.height - 3) < 0.1,
        );
      const first = scaled[0]?.getBoundingClientRect();
      return {
        axisFont: [
          ...new Set(
            texts
              .filter((t) => !scaled.includes(t))
              .map((t) => getComputedStyle(t).fontSize),
          ),
        ],
        legendFont: [
          ...new Set(scaled.map((t) => getComputedStyle(t).fontSize)),
        ],
        legendLabels: scaled.map((t) => t.textContent),
        swatches: swatches.length,
        gap:
          first && swatches[0]
            ? Math.round((first.left - swatches[0].right) * 10) / 10
            : null,
      };
    }),
  );
  record(
    "2. Publish — legend = 15×3 strips · 8px to the label · 12px label (axis 11px)",
    legend.length === 3 &&
      legend.every(
        (l) =>
          l.swatches > 0 &&
          l.swatches === l.legendLabels.length &&
          l.legendFont.join() === "12px" &&
          l.axisFont.join() === "11px" &&
          Math.abs(l.gap - 8) <= 1,
      ),
    legend,
  );

  const boxOf = (index) =>
    pub.evaluate((i) => {
      const chart = document.querySelectorAll(".react-aria-Chart")[i];
      chart.scrollIntoView({ block: "center" });
      const r = chart
        .querySelector("svg.recharts-surface")
        .getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    }, index);
  const hover = async (index) => {
    await pub.mouse.move(2, 2);
    const plot = await boxOf(index);
    for (const fx of [0.3, 0.5, 0.7]) {
      await pub.mouse.move(plot.x + plot.w * fx, plot.y + plot.h * 0.45, {
        steps: 5,
      });
      await pub.waitForTimeout(400);
      if (
        await pub.evaluate(
          () => document.querySelector(".react-aria-Chart-tooltip") !== null,
        )
      )
        return true;
    }
    return false;
  };

  // line (둘째 차트)
  const lineOpen = await hover(1);
  const line = await pub.evaluate(() => {
    const chart = document.querySelectorAll(".react-aria-Chart")[1];
    const tip = chart.querySelector(".react-aria-Chart-tooltip");
    if (!tip) return null;
    const title = tip.querySelector("[data-chart-tooltip-title]");
    const rows = [...tip.querySelectorAll("[data-chart-tooltip-row]")];
    const curves = [...chart.querySelectorAll(".recharts-line-curve")].map(
      (c) => getComputedStyle(c).stroke,
    );
    const cursor = chart.querySelector(".recharts-tooltip-cursor");
    const cs = cursor ? getComputedStyle(cursor) : null;
    return {
      title: title?.textContent,
      titleFont: title ? getComputedStyle(title).fontSize : null,
      rowFont: rows[0] ? getComputedStyle(rows[0]).fontSize : null,
      swatches: rows.map((row) => {
        const s = row.querySelector("[data-chart-tooltip-swatch]");
        const b = s?.getBoundingClientRect();
        return s
          ? {
              color: getComputedStyle(s).backgroundColor,
              w: b.width,
              h: b.height,
            }
          : null;
      }),
      curves,
      cursor: cs
        ? {
            dash: cs.strokeDasharray,
            cap: cs.strokeLinecap,
            width: cs.strokeWidth,
            stroke: cs.stroke,
          }
        : null,
      axisColor: getComputedStyle(
        chart.querySelector("svg.recharts-surface text"),
      ).fill,
      surface: {
        radius: getComputedStyle(tip).borderTopLeftRadius,
        fontSize: getComputedStyle(tip).fontSize,
      },
    };
  });
  await pub.screenshot({ path: `${OUT}/3-line-hover.png` });
  record(
    "3. Publish — line tooltip: 14px title over 12px rows · a 5×15 strip per row in the series colour",
    lineOpen &&
      line !== null &&
      line.titleFont === "14px" &&
      line.rowFont === "12px" &&
      line.swatches.length > 0 &&
      line.swatches.every(
        (s) => s && Math.abs(s.w - 5) < 0.1 && Math.abs(s.h - 15) < 0.1,
      ) &&
      line.swatches.every((s, i) => s.color === line.curves[i]) &&
      line.surface.radius === "8px",
    line,
  );
  record(
    "4. Publish — line mark line: dashed 4 4 · round caps · 1px · the axis colour",
    line?.cursor != null &&
      line.cursor.dash.replace(/px/g, "").replace(/,\s*/g, " ") === "4 4" &&
      line.cursor.cap === "round" &&
      line.cursor.width === "1px" &&
      line.cursor.stroke === line.axisColor,
    { cursor: line?.cursor, axisColor: line?.axisColor },
  );

  // bar (첫 차트)
  const barOpen = await hover(0);
  const bar = await pub.evaluate(() => {
    const chart = document.querySelectorAll(".react-aria-Chart")[0];
    const layers = [...chart.querySelectorAll(".recharts-bar-rectangle")];
    const rule =
      chart.querySelector("[data-chart-active-bars] style")?.textContent ?? "";
    const active = /data-chart-bar="([^"]+)"/.exec(rule)?.[1] ?? null;
    const bright = layers.filter((g) => getComputedStyle(g).filter !== "none");
    return {
      cursor: chart.querySelector(".recharts-tooltip-cursor") !== null,
      layers: layers.length,
      active,
      bright: bright.length,
      brightIndexes: [
        ...new Set(
          bright.map((g) =>
            g.querySelector("[data-chart-bar]")?.getAttribute("data-chart-bar"),
          ),
        ),
      ],
      tooltip: chart.querySelector(".react-aria-Chart-tooltip")?.textContent,
      // 문서의 다른 요소 (다른 차트) 에 밝기 filter 가 걸리지 않는다.
      brightElsewhere: [
        ...document.querySelectorAll(".recharts-bar-rectangle"),
      ].filter(
        (g) => !chart.contains(g) && getComputedStyle(g).filter !== "none",
      ).length,
    };
  });
  await pub.screenshot({ path: `${OUT}/4-bar-hover.png` });
  record(
    "5. Publish — bar hover: no band · only the pointed category's bars carry the brightness filter",
    barOpen &&
      bar.cursor === false &&
      bar.active !== null &&
      bar.bright > 0 &&
      bar.bright < bar.layers &&
      bar.brightIndexes.join() === bar.active &&
      bar.brightElsewhere === 0,
    bar,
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
