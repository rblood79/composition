#!/usr/bin/env node
// Chart reaviz 대조 8차 live — 1번 heatmap 칸 (사용자 결정 2026-11-30, headed Chrome).
//   1. Canvas — 빈 칸이 있는 heatmap 이 그려진다 (page error 0, 캡처 1-canvas.png)
//   2. Publish — 칸 간격 = 짧은 변의 10 % (가로 · 세로 같음) · 모서리 2 · 빈 칸은 옅은 칠 (step-0 토큰, 투명 아님)
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-8th-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/chart-8th-live";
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

// 3 열 × 3 줄 — (Wed, 12h) 는 값 없음 (빈 칸).
const HOURS = ["9h", "12h", "15h"];
const DAYS = ["Mon", "Tue", "Wed"];
const DATA = DAYS.flatMap((day, d) =>
  HOURS.flatMap((hour, h) =>
    day === "Wed" && hour === "12h"
      ? []
      : [{ hour, day, orders: 10 + d * 7 + h * 5 }],
  ),
);

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart 8th live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const chart = await page.evaluate((data) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const set = (value) => ({ kind: "set", value });
    const charts = () =>
      [...ws.root.domInputs.values()].filter(
        (r) => ws.root.typeOf(r) === "Chart",
      );
    ws.selectRecords([]);
    const before = new Set(charts().map((r) => r.id));
    ws.execute(
      h.palette.catalogPaletteInsertPlan(
        {
          graph: ws.runtime.graph,
          records: ws.root.domInputs,
          selection: () => ws.session.getSnapshot().selection,
          itemOfRecord: (i) => ws.itemOfRecord(i),
          pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
          newId: ws.newId,
        },
        "Chart",
      ).command,
    );
    const c = charts().find((r) => !before.has(r.id));
    ws.execute(
      h.commands.setFields({
        targets: [{ kind: "node", id: c.sourceId }],
        props: {
          chartType: set("heatmap"),
          dimension: set("hour"),
          rowField: set("day"),
          metric: set("orders"),
          data: set(data),
          showLegend: set(false),
        },
      }),
    );
    ws.selectRecords([]);
    return {
      id: c.id,
      geometry: ws.root.getGeometry([c.id]).get(c.id),
    };
  }, DATA);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  record(
    "1. Canvas — heatmap with an empty cell draws (capture 1-canvas.png)",
    chart.geometry?.width > 0 && errors.length === 0,
    chart,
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
      document.querySelectorAll("g[data-chart-family='heatmap'] path").length >=
      9,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(800);
  await pub
    .locator(".react-aria-Chart")
    .first()
    .screenshot({ path: `${OUT}/2-publish-heatmap.png` });
  const cells = await pub.evaluate(() => {
    const paths = [
      ...document.querySelectorAll("g[data-chart-family='heatmap'] path"),
    ].filter((p) => /--chart-paint-step-/.test(p.getAttribute("fill") ?? ""));
    return paths.map((p) => {
      const b = p.getBBox();
      return {
        x: b.x,
        y: b.y,
        w: b.width,
        h: b.height,
        fill: p.getAttribute("fill"),
        computed: getComputedStyle(p).fill,
        arc: /A2,2 /.test(p.getAttribute("d") ?? ""),
      };
    });
  });
  const xs = [...new Set(cells.map((c) => Math.round(c.x * 10) / 10))].sort(
    (a, b) => a - b,
  );
  const ys = [...new Set(cells.map((c) => Math.round(c.y * 10) / 10))].sort(
    (a, b) => a - b,
  );
  const cw = xs[1] - xs[0];
  const ch = ys[1] - ys[0];
  const gapX = cw - cells[0].w;
  const gapY = ch - cells[0].h;
  const want = Math.min(cw, ch) * 0.1;
  const empty = cells.filter((c) => /step-0/.test(c.fill));
  record(
    "2. Publish — gap = 10 % of the short side (both axes), corner 2, empty cell uses the step-0 fill",
    cells.length === 9 &&
      Math.abs(gapX - want) < 0.2 &&
      Math.abs(gapY - want) < 0.2 &&
      cells.every((c) => c.arc) &&
      empty.length === 1 &&
      empty[0].computed !== "none" &&
      !/rgba\(0, 0, 0, 0\)/.test(empty[0].computed),
    {
      n: cells.length,
      cw,
      ch,
      gapX,
      gapY,
      want,
      empty: empty.map((c) => c.computed),
      fills: [...new Set(cells.map((c) => c.computed))],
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
