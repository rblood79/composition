#!/usr/bin/env node
// ADR-327 Phase 2-e live (2026-12-02, headed Chrome) — Phase 2 의 칠 · 숨김 입력을 더한 뒤 선택을 켜지 않은 Chart 가 그대로다 (HC1).
//   선택 · 숨김 prop 은 Chart binding 이 아직 받지 않는다 (Phase 3 · 4) — builder 에서 켤 수 없어 그 동작은 parity · 브라우저 테스트가 본다.
//   1. Canvas — bar (2 시리즈) · pie · Bar List · Sankey Chart 가 그려진다 (장면 · page error 0)
//   2. builder — Chart 에 selectionMode · defaultSelectedKeys · defaultHiddenSeries 를 쓰면 PROP_NOT_ACCEPTED (Phase 3 · 4 전)
//   3. Publish — 네 Chart 가 그려지고 neutral (others) 칠이 없다 (선택 · 숨김 없음 = 그대로)
//   4. Publish — bar hover 툴팁 · Bar List hover 밝기 (대상 그대로)
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr327-p2e-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr327-p2e-live";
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
  await page.getByRole("button", { name: /new project/i }).first().click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr327 p2e live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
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
    const charts = () => [...ws.root.domInputs.values()].filter((r) => ws.root.typeOf(r) === "Chart");
    const out = [];
    for (const chartType of ["bar", "pie", "barList", "sankey"]) {
      ws.selectRecords([]);
      const before = new Set(charts().map((r) => r.id));
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx(), "Chart").command);
      const chart = charts().find((r) => !before.has(r.id));
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: chart.sourceId }],
          props: { chartType: set(chartType), showTooltip: set(true) },
        }),
      );
      out.push({ chartType, id: chart.sourceId, geometry: ws.root.getGeometry([chart.id]).get(chart.id) });
    }
    // 2. 선택 · 숨김 prop 은 아직 받지 않는다.
    const refused = [];
    for (const [key, value] of [
      ["selectionMode", "multiple"],
      ["defaultSelectedKeys", ["x"]],
      ["defaultHiddenSeries", ["x"]],
    ]) {
      try {
        ws.execute(h.commands.setFields({ targets: [{ kind: "node", id: out[0].id }], props: { [key]: set(value) } }));
        refused.push([key, "accepted"]);
      } catch (e) {
        refused.push([key, String(e?.code ?? e?.message ?? e).slice(0, 60)]);
      }
    }
    ws.selectRecords([]);
    return { out, refused };
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  record(
    "1. Canvas — bar · pie · Bar List · Sankey draw",
    canvas.out.length === 4 && canvas.out.every((c) => c.geometry?.width > 0) && errors.length === 0,
    canvas.out.map((c) => [c.chartType, c.geometry?.width, c.geometry?.height]),
  );
  record(
    "2. builder — selection / hide props not accepted yet (Phase 3 · 4)",
    canvas.refused.every(([, r]) => r.includes("PROP_NOT_ACCEPTED")),
    canvas.refused,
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
  await pub.waitForFunction(() => document.querySelectorAll(".react-aria-Chart svg").length >= 4, null, { timeout: 60000 });
  await pub.waitForTimeout(1500);
  const drawn = await pub.evaluate(() =>
    [...document.querySelectorAll(".react-aria-Chart")].map((c) => ({
      svgs: c.querySelectorAll("svg").length,
      others: [...c.querySelectorAll("[fill], stop")].filter((el) =>
        (el.getAttribute("fill") ?? el.getAttribute("style") ?? "").includes("--chart-others"),
      ).length,
      marks: c.querySelector("[data-chart-mark-count]")?.getAttribute("data-chart-mark-count") ?? null,
      bars: c.querySelectorAll(".recharts-bar-rectangle, .recharts-pie-sector").length,
    })),
  );
  await pub.screenshot({ path: `${OUT}/3-publish.png`, fullPage: true });
  record(
    "3. Publish — four charts draw, nothing neutral (no selection · no hide)",
    drawn.length === 4 && drawn.every((d) => d.svgs > 0 && d.others === 0) && drawn.every((d) => d.bars > 0 || Number(d.marks) > 0),
    drawn,
  );

  const boxOf = (index) =>
    pub.evaluate((i) => {
      const t = document.querySelectorAll("[data-chart-targets]")[i];
      t.scrollIntoView({ block: "center" });
      const r = t.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    }, index);
  await pub.mouse.move(2, 2);
  let box = await boxOf(0);
  await pub.mouse.move(box.x + box.w * 0.3, box.y + box.h * 0.5, { steps: 4 });
  await pub.waitForTimeout(400);
  const barTip = await pub.evaluate(() => document.querySelectorAll("[data-chart-targets]")[0].querySelector(".react-aria-Chart-tooltip")?.textContent ?? null);
  await pub.mouse.move(2, 2);
  box = await boxOf(2);
  await pub.mouse.move(box.x + box.w * 0.5, box.y + 20, { steps: 4 });
  await pub.waitForTimeout(400);
  const listTip = await pub.evaluate(() => {
    const t = document.querySelectorAll("[data-chart-targets]")[2];
    return { tip: t.querySelector(".react-aria-Chart-tooltip")?.textContent ?? null, bright: t.querySelectorAll("[data-chart-bright], [filter]").length };
  });
  await pub.screenshot({ path: `${OUT}/4-hover.png` });
  record("4. Publish — bar tooltip · Bar List hover (targets unchanged)", barTip !== null && listTip.tip !== null, { barTip, listTip });
  record("no page errors", errors.length === 0, errors);
} finally {
  writeFileSync(`${OUT}/result.json`, JSON.stringify({ results, errors }, null, 2));
  await browser.close();
}
