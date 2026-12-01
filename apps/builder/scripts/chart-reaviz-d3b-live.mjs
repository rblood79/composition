#!/usr/bin/env node
// Chart 막대 목표 표시 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 3단계 D3b, headed Chrome).
//   1. Components 패널에서 Bar 하나를 넣는다
//   2. Design 패널 — 데이터에 goal 열이 생기면 「Goal」 칸이 그 열을 보인다 (ADR-312 — 선택 역할은 열이 있을 때만)
//   3. 두 시리즈 · 세 범주 + goal 열
//   4. Canvas 를 찍는다 (3-canvas.png — 막대마다 목표선 · 차이 띠)
//   5. Publish
//      a. 목표선 6 (2px) — 각 선의 가로 = 막대 하나의 폭, 세로 자리 = 목표 값 자리
//      b. 차이 띠 — 같은 값 (목표 = 값) 하나를 뺀 5 개, 폭 1px
//      c. 막대를 가리키면 툴팁에 「A · Target」 · 「B · Target」
//   6. Publish 차트를 잘라 둔다 (4-publish.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d3b-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d3b-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const DATA = [
  { category: "Mon", value: 60, goal: 80, series: "A" },
  { category: "Tue", value: 90, goal: 70, series: "A" },
  { category: "Wed", value: 75, goal: 75, series: "A" },
  { category: "Mon", value: 70, goal: 50, series: "B" },
  { category: "Tue", value: 65, goal: 85, series: "B" },
  { category: "Wed", value: 80, goal: 60, series: "B" },
];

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

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz d3b live");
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
        .map((r) => ({ id: r.id, sourceId: r.sourceId, props: r.props }));
    });
  for (let i = 0; i < 1; i++) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill("bar chart");
    await page.waitForTimeout(400);
    await page
      .locator("button.list-item")
      .filter({ hasText: /^Bar Chart$/i })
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
  const list = await charts();
  record("1. Components panel → one bar chart", list.length === 1, {
    n: list.length,
  });
  const [chart] = list;

  const setProps = (sourceId, values) =>
    page.evaluate(
      ([id, v]) => {
        const h = window.__COMPOSITION_CATALOG__;
        h.workspace.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id }],
            props: Object.fromEntries(
              Object.entries(v).map(([k, val]) => [
                k,
                { kind: "set", value: val },
              ]),
            ),
          }),
        );
      },
      [sourceId, values],
    );

  // 2 · 3. 데이터 + Design 패널.
  await setProps(chart.sourceId, { data: DATA });
  await page.evaluate(
    (id) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([id]),
    chart.id,
  );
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
  await page.waitForTimeout(800);
  const goalShown = await page
    .getByText(/^Goal$/)
    .first()
    .isVisible()
    .catch(() => false);
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  record("2. Design panel — Goal field shown for bar", goalShown, {
    goalShown,
  });
  const after = (await charts())[0];
  record(
    "3. record carries the goal column",
    Array.isArray(after.props.data) &&
      after.props.data.every((r) => typeof r.goal === "number"),
    { data: after.props.data },
  );

  // 4. Canvas.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });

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
      document.querySelectorAll(".react-aria-Chart path.recharts-rectangle")
        .length >= 6,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const dom = await pub.evaluate(() => {
    const c = document.querySelector(".react-aria-Chart");
    const bars = [...c.querySelectorAll("path.recharts-rectangle")].map((p) => {
      const b = p.getBBox();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    });
    const lines = [
      ...c.querySelectorAll('[data-chart-decoration] line[stroke-width="2"]'),
    ].map((l) => ({
      x1: Number(l.getAttribute("x1")),
      x2: Number(l.getAttribute("x2")),
      y: Number(l.getAttribute("y1")),
    }));
    const deltas = [...c.querySelectorAll("[data-chart-decoration] rect")]
      .map((r) => ({
        w: Number(r.getAttribute("width")),
        h: Number(r.getAttribute("height")),
      }))
      .filter((r) => r.w === 1);
    return { bars, lines, deltas };
  });
  // 막대 → 값 축 (같은 바닥의 막대 높이로 px / 값 비율을 잰다): 값 60 막대.
  const floor = Math.max(...dom.bars.map((b) => b.y + b.h));
  const byX = [...dom.bars].sort((a, b) => a.x - b.x);
  const perValue = byX[0].h / 60;
  const goals = [80, 50, 70, 85, 75, 60];
  record(
    "5a. 6 target lines (2px) — one bar wide, at the goal value",
    dom.lines.length === 6 &&
      [...dom.lines]
        .sort((a, b) => a.x1 - b.x1)
        .every(
          (l, i) =>
            Math.abs(l.x1 - byX[i].x) < 0.6 &&
            Math.abs(l.x2 - (byX[i].x + byX[i].w)) < 0.6 &&
            Math.abs(l.y - (floor - goals[i] * perValue)) < 1,
        ),
    { lines: dom.lines, bars: byX, floor, perValue },
  );
  record(
    "5b. 5 delta strips (1px) — the equal one has none",
    dom.deltas.length === 5,
    { deltas: dom.deltas },
  );
  await pub
    .locator(".react-aria-Chart path.recharts-rectangle")
    .first()
    .hover();
  await pub.waitForTimeout(600);
  const tip = await pub.evaluate(() => document.body.innerText);
  record(
    "5c. tooltip shows A · Target and B · Target",
    tip.includes("A · Target") && tip.includes("B · Target"),
    { tip: tip.slice(0, 400) },
  );

  // 6. Publish 차트를 잘라 둔다.
  const cdp = await context.newCDPSession(pub);
  const el = pub.locator(".react-aria-Chart").first();
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox();
  const shot = await cdp.send("Page.captureScreenshot", {
    format: "png",
    clip: { ...box, scale: 1 },
  });
  writeFileSync(`${OUT}/4-publish.png`, Buffer.from(shot.data, "base64"));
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
