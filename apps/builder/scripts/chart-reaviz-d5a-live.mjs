#!/usr/bin/env node
// Chart 기준선 두께 · scatter x 세로선 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 5단계 D5a, headed Chrome).
//   1. Components 패널에서 Scatter · Bar 를 넣는다
//   2. Design 패널 (Scatter) — 「Add reference line」 을 누르면 행에 Thickness · Axis 칸이 선다
//   3. Thickness 칸에 3 을 치면 record 의 기준선 두께가 3 (패널 → 문서)
//   4. Design 패널 (Bar) — 기준선 행에 Thickness 는 있고 Axis 는 없다
//   5. Scatter: x 세로선 (두께 3 · 「Mid」) + 값 축 선 / Bar: 두께 4 기준선 — Canvas 를 찍는다 (3-canvas.png)
//   6. Publish
//      a. Scatter: 세로선 하나 (x1 = x2, 두께 3) + 「Mid」 + 가로선 하나 (두께 1)
//      b. Bar: 기준선 두께 4
//   7. Publish 차트를 잘라 둔다 (4-publish-N.png)
//   8. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d5a-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d5a-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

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
  await page.keyboard.type("chart reaviz d5a live");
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
  for (const [query, name] of [
    ["scatter", /^Scatter Chart$/i],
    ["bar chart", /^Bar Chart$/i],
  ]) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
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
  const list = await charts();
  const sc = list.find((c) => c.props.chartType === "scatter");
  const bar = list.find((c) => c.props.chartType === "bar");
  record("1. Components panel → scatter · bar", !!sc && !!bar, {
    types: list.map((c) => c.props.chartType),
  });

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
  const openDesign = async (id) => {
    await page.evaluate(
      (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
      id,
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
    await page.waitForTimeout(600);
  };
  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  const refRow = () => panel.locator(".chart-reference-row").first();

  await openDesign(sc.id);
  await panel.getByRole("button", { name: "Add reference line" }).click();
  await page.waitForTimeout(600);
  const thicknessBox = refRow().getByRole("textbox", { name: "Thickness" });
  const p2 = {
    thickness: await thicknessBox.isVisible().catch(() => false),
    thicknessValue: await thicknessBox.inputValue().catch(() => null),
    axis: await refRow()
      .getByText("Y (value)")
      .first()
      .isVisible()
      .catch(() => false),
  };
  await refRow().scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/2-panel-scatter.png` });
  record(
    "2. Scatter panel — reference row has Thickness (1) and Axis (Y)",
    p2.thickness && p2.thicknessValue === "1" && p2.axis,
    p2,
  );

  await thicknessBox.fill("3");
  await thicknessBox.press("Enter");
  await page.waitForTimeout(600);
  const lines3 = (await charts()).find((c) => c.id === sc.id)?.props
    .referenceLines;
  record(
    "3. typing 3 in Thickness writes the line's thickness",
    Array.isArray(lines3) && lines3[0]?.thickness === 3,
    { referenceLines: lines3 },
  );

  await setProps(bar.sourceId, { referenceLines: [{ value: 0 }] });
  await openDesign(bar.id);
  await page.waitForTimeout(400);
  const p4 = {
    thickness: await refRow()
      .getByRole("textbox", { name: "Thickness" })
      .isVisible()
      .catch(() => false),
    axis: await refRow()
      .getByText(/Y \(value\)|X \(vertical line\)/)
      .count(),
  };
  record(
    "4. Bar panel — Thickness only (no Axis)",
    p4.thickness && p4.axis === 0,
    p4,
  );

  await setProps(sc.sourceId, {
    referenceLines: [
      { value: 2, axis: "x", thickness: 3, label: "Mid" },
      { value: 5 },
    ],
  });
  await setProps(bar.sourceId, {
    referenceLines: [{ value: 25, thickness: 4, label: "Base" }],
  });
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
  const after = await charts();
  record(
    "5. records carry the lines",
    after.find((c) => c.id === sc.id)?.props.referenceLines?.[0]?.axis ===
      "x" &&
      after.find((c) => c.id === bar.id)?.props.referenceLines?.[0]
        ?.thickness === 4,
    {
      scatter: after.find((c) => c.id === sc.id)?.props.referenceLines,
      bar: after.find((c) => c.id === bar.id)?.props.referenceLines,
    },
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
    () => document.querySelectorAll("[data-chart-reference-front]").length >= 2,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const dom = await pub.evaluate(() =>
    [...document.querySelectorAll(".react-aria-Chart")].map((chart) => ({
      // 막대 층이 없는 차트가 scatter (Recharts 산점도 점은 시리즈당 path 하나 — 층 class 가 없다).
      scatter: !chart.querySelector(".recharts-bar"),
      lines: [
        ...chart.querySelectorAll(
          "[data-chart-reference-front] line, [data-chart-grid] line[stroke*='--chart-reference']",
        ),
      ].map((l) => ({
        x1: Number(l.getAttribute("x1")),
        x2: Number(l.getAttribute("x2")),
        y1: Number(l.getAttribute("y1")),
        y2: Number(l.getAttribute("y2")),
        sw: l.getAttribute("stroke-width"),
      })),
      texts: [
        ...chart.querySelectorAll("[data-chart-reference-front] text"),
      ].map((t) => t.textContent),
    })),
  );
  const scDom = dom.find((d) => d.scatter);
  const barDom = dom.find((d) => !d.scatter);
  const vertical = scDom?.lines.filter((l) => l.x1 === l.x2 && l.y1 !== l.y2);
  const horizontal = scDom?.lines.filter((l) => l.y1 === l.y2 && l.x1 !== l.x2);
  record(
    "6a. Scatter: vertical x line (3px) + Mid, horizontal value line (1px)",
    vertical?.length === 1 &&
      vertical[0].sw === "3" &&
      horizontal?.length === 1 &&
      horizontal[0].sw === "1" &&
      scDom.texts.includes("Mid"),
    scDom ?? dom,
  );
  record(
    "6b. Bar: reference line 4px + Base",
    barDom?.lines.length === 1 &&
      barDom.lines[0].sw === "4" &&
      barDom.texts.includes("Base"),
    barDom ?? dom,
  );

  const cdp = await context.newCDPSession(pub);
  const els = pub.locator(".react-aria-Chart");
  for (let n = 0; n < (await els.count()); n++) {
    const el = els.nth(n);
    await el.scrollIntoViewIfNeeded();
    const b = await el.boundingBox();
    const shot = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip: { ...b, scale: 1 },
    });
    writeFileSync(
      `${OUT}/4-publish-${n}.png`,
      Buffer.from(shot.data, "base64"),
    );
  }
  // 9. 종류 변경 왕복 (판독 2026-12-02) — x 선을 둔 scatter 를 Line 으로: 차트는 그대로 그리고 (설정 오류 아님), 그 행에는
  //    Axis 칸이 남아 Y 로 되돌릴 수 있다.
  await setProps(sc.sourceId, { chartType: "line" });
  await page.waitForTimeout(800);
  // 새 Publish 를 연다 (열린 창은 그대로 두고 — 종류 변경 뒤의 문서를 처음부터 그린다).
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  const popup2 = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub2 = await popup2;
  pub2.on("pageerror", (e) => errors.push(`publish 2: ${e.message}`));
  await pub2.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  const switched = await pub2
    .waitForFunction(
      () =>
        [...document.querySelectorAll(".react-aria-Chart")].some((c) =>
          c.querySelector(".recharts-line-curve"),
        ),
      null,
      { timeout: 30000 },
    )
    .then(() => true)
    .catch(() => false);
  const invalid = await pub2.evaluate(() =>
    [...document.querySelectorAll(".react-aria-Chart")].some((c) =>
      (c.textContent ?? "").includes("Check chart settings"),
    ),
  );
  await page.bringToFront();
  await openDesign(sc.id);
  const axisKept = await panel
    .locator(".chart-reference-row")
    .first()
    .getByText("X (vertical line)")
    .first()
    .isVisible()
    .catch(() => false);
  record(
    "9. scatter with an x line → Line: chart still draws, row keeps the Axis select (X)",
    switched && !invalid && axisKept,
    { switched, invalid, axisKept },
  );
  // 10. 같은 차트를 Pie 로 (Codex 종료 판독 2026-12-02) — x 선만 남은 차트는 설정 오류가 아니다. y 선은 지워 둔다.
  await setProps(sc.sourceId, {
    chartType: "pie",
    referenceLines: [{ value: 2, axis: "x", thickness: 3, label: "Mid" }],
  });
  await page.waitForTimeout(800);
  const popup3 = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub3 = await popup3;
  pub3.on("pageerror", (e) => errors.push(`publish 3: ${e.message}`));
  await pub3.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  const pieDrawn = await pub3
    .waitForFunction(
      () => document.querySelectorAll(".recharts-pie-sector").length > 0,
      null,
      { timeout: 30000 },
    )
    .then(() => true)
    .catch(() => false);
  const pieInvalid = await pub3.evaluate(() =>
    [...document.querySelectorAll(".react-aria-Chart")].some((c) =>
      (c.textContent ?? "").includes("Check chart settings"),
    ),
  );
  await page.bringToFront();
  record(
    "10. same chart with only the x line → Pie: pie draws (no Check chart settings)",
    pieDrawn && !pieInvalid,
    { pieDrawn, pieInvalid },
  );
  // 11. 값 축 (y) 기준선이 있는 차트를 Pie 로 (사용자 2026-12-02 「d5 전부터 있던 문제 수정해」) — 경고 · 쉼이라
  //     원형은 그리고, 기준선은 그리지 않는다.
  await setProps(sc.sourceId, {
    chartType: "pie",
    referenceLines: [
      { value: 20, label: "Goal" },
      { value: 2, axis: "x", label: "Mid" },
    ],
  });
  await page.waitForTimeout(800);
  const popup4 = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub4 = await popup4;
  pub4.on("pageerror", (e) => errors.push(`publish 4: ${e.message}`));
  await pub4.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  const yPieDrawn = await pub4
    .waitForFunction(
      () => document.querySelectorAll(".recharts-pie-sector").length > 0,
      null,
      { timeout: 30000 },
    )
    .then(() => true)
    .catch(() => false);
  const yPie = await pub4.evaluate(() => ({
    invalid: [...document.querySelectorAll(".react-aria-Chart")].some((c) =>
      (c.textContent ?? "").includes("Check chart settings"),
    ),
    // Pie 차트 안만 — 같은 페이지의 Bar 는 자기 기준선을 그린다.
    refs: [...document.querySelectorAll(".react-aria-Chart")]
      .filter((c) => c.querySelector(".recharts-pie-sector"))
      .reduce(
        (n, c) => n + c.querySelectorAll("[data-chart-reference-front]").length,
        0,
      ),
  }));
  // 원형 등장 애니메이션이 끝난 뒤 찍는다.
  await pub4.waitForTimeout(2000);
  await pub4.screenshot({ path: `${OUT}/11-y-line-pie.png` });
  await page.bringToFront();
  record(
    "11. chart with a y (value) line → Pie: pie draws, no reference line, no Check chart settings",
    yPieDrawn && !yPie.invalid && yPie.refs === 0,
    { yPieDrawn, ...yPie },
  );
  record("8. page errors 0", errors.length === 0, { errors });
} catch (e) {
  record("harness", false, { error: String(e?.stack ?? e) });
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
}
