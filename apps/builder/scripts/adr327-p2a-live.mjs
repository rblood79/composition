#!/usr/bin/env node
// ADR-327 Phase 2-a live (2026-12-02, headed Chrome) — 기존 7 종류의 hover · 키보드 · 툴팁이 공용 대상 hook 으로 옮겨진 뒤.
//   1. Canvas — line · line (같은 syncId) · bar (배경 막대) · pie Chart (장면 · page error 0)
//   2. Publish — line hover: 툴팁이 열리고 포인터를 따른다 (같은 범주 안 이동 → 툴팁도 같은 만큼) · 점선 안내선
//   3. Publish — 같은 syncId 의 다른 line Chart 에 동기화 안내선이 그려진다
//   4. Publish — bar hover: 가리킨 범주의 막대만 밝다 · 배경 막대는 그 범주에만
//   5. Publish — pie hover: 가리킨 조각만 밝다
//   6. Publish — 키보드: Tab 으로 첫 Chart 에 오면 첫 범주 툴팁 · → 로 다음 범주
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr327-p2a-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr327-p2a-live";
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
  await page.keyboard.type("adr327 p2a live");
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
    for (const [chartType, extra] of [
      ["line", { syncId: set("g1") }],
      ["line", { syncId: set("g1") }],
      ["bar", { guideBar: set(true) }],
      ["pie", {}],
    ]) {
      ws.selectRecords([]);
      const before = new Set(charts().map((r) => r.id));
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx(), "Chart").command);
      const chart = charts().find((r) => !before.has(r.id));
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: chart.sourceId }],
          props: { chartType: set(chartType), showTooltip: set(true), ...extra },
        }),
      );
      out.push({ chartType, geometry: ws.root.getGeometry([chart.id]).get(chart.id) });
    }
    ws.selectRecords([]);
    return out;
  });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  record(
    "1. Canvas — line · line (syncId) · bar (guide) · pie draw",
    canvas.length === 4 && canvas.every((c) => c.geometry?.width > 0) && errors.length === 0,
    canvas,
  );

  const popup = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) => ["Preview", "미리보기"].includes(b.getAttribute("aria-label")))
      ?.click(),
  );
  const pub = await popup;
  pub.on("pageerror", (e) => errors.push(`publish: ${e.message}`));
  await pub.bringToFront();
  await pub.waitForURL((url) => String(url) !== "about:blank", { timeout: 30000 });
  await pub.waitForFunction(
    () => document.querySelectorAll("[data-chart-targets]").length >= 4,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1000);

  const boxOf = (index) =>
    pub.evaluate((i) => {
      const t = document.querySelectorAll("[data-chart-targets]")[i];
      t.scrollIntoView({ block: "center" });
      const r = t.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    }, index);
  const tipOf = (index) =>
    pub.evaluate((i) => {
      const t = document.querySelectorAll("[data-chart-targets]")[i];
      const tip = t.querySelector(":scope > .react-aria-Chart-tooltip");
      if (!tip) return null;
      const b = tip.getBoundingClientRect();
      return { left: b.left, top: b.top, text: tip.textContent };
    }, index);

  // 2. line — 포인터를 따르는 툴팁 · 안내선
  await pub.mouse.move(2, 2);
  let box = await boxOf(0);
  await pub.mouse.move(box.x + box.w * 0.5, box.y + box.h * 0.35, { steps: 4 });
  await pub.waitForTimeout(300);
  const a = await tipOf(0);
  await pub.mouse.move(box.x + box.w * 0.5 + 3, box.y + box.h * 0.6, { steps: 3 });
  await pub.waitForTimeout(300);
  const b = await tipOf(0);
  const cursor = await pub.evaluate(() => {
    const t = document.querySelectorAll("[data-chart-targets]")[0];
    // (the overlay is the target box's sibling — the same chart surface.)
    const l = t.parentElement.querySelector("[data-chart-interaction] line");
    if (!l) return null;
    const cs = getComputedStyle(l);
    return { dash: cs.strokeDasharray, cap: cs.strokeLinecap, width: cs.strokeWidth };
  });
  // 3. 동기화 — 둘째 line 의 front overlay 에 안내선
  const synced = await pub.evaluate(() => {
    const t = document.querySelectorAll("[data-chart-targets]")[1];
    return t.parentElement.querySelectorAll("[data-chart-interaction] line, [data-chart-front] line").length;
  });
  await pub.screenshot({ path: `${OUT}/2-line-hover.png` });
  record(
    "2. Publish — line tooltip follows the pointer (same band) · dashed mark line",
    a !== null && b !== null && a.text === b.text &&
      Math.abs(b.top - a.top - box.h * 0.25) < 2 &&
      cursor !== null && cursor.cap === "round",
    { a, b, dy: b && a ? b.top - a.top : null, expect: box.h * 0.25, cursor },
  );
  record("3. Publish — the other chart of syncId g1 draws a sync line", synced > 0, { synced });

  // 4. bar
  await pub.mouse.move(2, 2);
  box = await boxOf(2);
  await pub.mouse.move(box.x + box.w * 0.3, box.y + box.h * 0.5, { steps: 4 });
  await pub.waitForTimeout(400);
  const bar = await pub.evaluate(() => {
    const t = document.querySelectorAll("[data-chart-targets]")[2];
    const layers = [...t.querySelectorAll(".recharts-bar-rectangle")];
    const bright = layers.filter((g) => getComputedStyle(g).filter !== "none");
    return {
      layers: layers.length,
      bright: bright.length,
      guides: t.querySelectorAll(".recharts-bar-background-rectangle").length,
      tooltip: t.querySelector(".react-aria-Chart-tooltip")?.textContent ?? null,
    };
  });
  await pub.screenshot({ path: `${OUT}/3-bar-hover.png` });
  record(
    "4. Publish — bar hover: only the pointed category is bright · guide bar on it only",
    bar.bright > 0 && bar.bright < bar.layers && bar.guides > 0 && bar.tooltip !== null,
    bar,
  );

  // 5. pie
  await pub.mouse.move(2, 2);
  box = await boxOf(3);
  await pub.mouse.move(box.x + box.w * 0.5 + box.h * 0.2, box.y + box.h * 0.45, { steps: 4 });
  await pub.waitForTimeout(400);
  const pie = await pub.evaluate(() => {
    const t = document.querySelectorAll("[data-chart-targets]")[3];
    return {
      arcs: t.querySelectorAll("[data-chart-active-arc]").length,
      tooltip: t.querySelector(".react-aria-Chart-tooltip")?.textContent ?? null,
    };
  });
  await pub.screenshot({ path: `${OUT}/4-pie-hover.png` });
  record("5. Publish — pie hover: one slice bright · tooltip", pie.arcs === 1 && pie.tooltip !== null, pie);

  // 6. 키보드
  await pub.mouse.move(2, 2);
  await pub.evaluate(() => {
    document.activeElement?.blur?.();
    window.scrollTo(0, 0);
  });
  let first = null;
  for (let i = 0; i < 40 && !first; i++) {
    await pub.keyboard.press("Tab");
    first = await pub.evaluate(() => {
      const t = document.activeElement;
      if (!t?.matches?.("[data-chart-targets]")) return null;
      return t.querySelector(":scope > .react-aria-Chart-tooltip")?.textContent ?? "(none)";
    });
  }
  await pub.keyboard.press("ArrowRight");
  await pub.waitForTimeout(200);
  const second = await pub.evaluate(
    () => document.activeElement.querySelector(":scope > .react-aria-Chart-tooltip")?.textContent ?? null,
  );
  await pub.screenshot({ path: `${OUT}/5-keyboard.png` });
  record(
    "6. Publish — keyboard: Tab opens the first category's tooltip · → the next",
    first !== null && first !== "(none)" && second !== null && second !== first,
    { first, second },
  );
  record("no page errors", errors.length === 0, errors);
} finally {
  writeFileSync(`${OUT}/result.json`, JSON.stringify({ results, errors }, null, 2));
  process.stdout.write(`errors ${errors.length}: ${errors.slice(0, 5).join(" | ")}\n`);
  await browser.close();
}
