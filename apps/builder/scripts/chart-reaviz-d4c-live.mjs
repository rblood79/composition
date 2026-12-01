#!/usr/bin/env node
// Chart Radial Area · Radial Scatter 옵션 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 4단계 D4c, headed Chrome).
//   1. Components 패널에서 Radial Area · Radial Scatter 를 넣는다
//   2. Design 패널 (Radial Area) — Start · End Angle · Inner Radius · Fill Area · Show Line · Line Width · Show Dots ·
//      「Add reference line」
//   3. Design 패널 (Radial Scatter) — Inner Radius · Dot Radius · 「Add reference line」
//   4. Radial Area: 90° ~ 270° · 면 끔 · 선 4 · 점 · 기준선 300 「Goal」 / Radial Scatter: 안 반지름 40 · 점 6 · 기준선 150 「SLA」
//   5. Canvas 를 찍는다 (3-canvas.png)
//   6. Publish
//      a. Radial Area: 범주 이름이 원 가운데 높이 아래 (3 시 → 6 시 → 9 시 반원), 선 두께 4 · 칠 없음, 점 48 개
//      b. Radial Area: 기준선 원 + 「Goal」
//      c. Radial Scatter: 점 지름 12 · 가장 안쪽 점이 바깥 반지름 40 % 밖, 기준선 「SLA」
//   7. Publish 차트를 잘라 둔다 (4-publish-N.png)
//   8. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-d4c-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-d4c-live";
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
  await page.keyboard.type("chart reaviz d4c live");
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
    ["radial area", /^Radial Area Chart$/i],
    ["radial scatter", /^Radial Scatter Plot$/i],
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
  const ra = list.find((c) => c.props.chartType === "radialArea");
  const rs = list.find((c) => c.props.chartType === "radialScatter");
  record("1. Components panel → radialArea · radialScatter", !!ra && !!rs, {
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
  const shown = async (label) =>
    page
      .getByText(new RegExp(`^${label.replace(/[()%]/g, "\\$&")}$`, "i"))
      .first()
      .isVisible()
      .catch(() => false);

  await openDesign(ra.id);
  const p2 = {};
  for (const label of [
    "Start Angle (deg)",
    "End Angle (deg)",
    "Inner Radius (%)",
    "Line Width",
    "Add reference line",
  ])
    p2[label] = await shown(label);
  // boolean 칸은 앞말 묶음 칩 (「Show」 · 「Fill」 + 칩 글자) — 칩 글자로 찾는다.
  for (const chip of ["Dots", "Outline", "Shape"])
    p2[`chip ${chip}`] = await page
      .locator('.panel-wrapper[data-panel="properties"]')
      .getByText(new RegExp(`^${chip}$`, "i"))
      .first()
      .count()
      .then((n) => n > 0);
  await page.screenshot({ path: `${OUT}/2-panel-area.png` });
  const panelText = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        '.panel-wrapper[data-panel="properties"] .section',
      ),
    ]
      .map(
        (sec) =>
          `${sec.getAttribute("data-section-id")}: ${sec.textContent.replace(/\s+/g, " ").slice(0, 900)}`,
      )
      .join("\n"),
  );
  writeFileSync(`${OUT}/panel-area.txt`, panelText);
  record(
    "2. Radial Area panel — angles · inner radius · fill · line · width · dots · reference lines",
    Object.values(p2).every(Boolean),
    p2,
  );
  await openDesign(rs.id);
  const p3 = {};
  for (const label of ["Inner Radius (%)", "Dot Radius", "Add reference line"])
    p3[label] = await shown(label);
  await page.screenshot({ path: `${OUT}/2-panel-scatter.png` });
  record(
    "3. Radial Scatter panel — inner radius · dot radius · reference lines",
    Object.values(p3).every(Boolean),
    p3,
  );

  await setProps(ra.sourceId, {
    startAngle: 90,
    endAngle: 270,
    fillArea: false,
    lineWidth: 4,
    showDots: true,
    referenceLines: [{ value: 300, label: "Goal", lineType: "dashed" }],
  });
  await setProps(rs.sourceId, {
    innerRadius: 40,
    dotRadius: 6,
    referenceLines: [{ value: 150, label: "SLA" }],
  });
  const after = await charts();
  record(
    "4. records carry the new values",
    after.find((c) => c.id === ra.id)?.props.endAngle === 270 &&
      after.find((c) => c.id === rs.id)?.props.dotRadius === 6,
    {
      area: after.find((c) => c.id === ra.id)?.props.endAngle,
      scatter: after.find((c) => c.id === rs.id)?.props.dotRadius,
    },
  );

  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });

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
      document.querySelector('[data-chart-family="radialArea"]') &&
      document.querySelector('[data-chart-family="radialScatter"]'),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const dom = await pub.evaluate(() => {
    const read = (type) => {
      const layer = document.querySelector(`[data-chart-family="${type}"]`);
      const paths = [...layer.querySelectorAll("path")].map((p) => {
        const b = p.getBBox();
        return {
          x: b.x,
          y: b.y,
          w: b.width,
          h: b.height,
          fill: p.getAttribute("fill") ?? "",
          stroke: p.getAttribute("stroke") ?? "",
          sw: Number(p.getAttribute("stroke-width") ?? 0),
          dash: p.getAttribute("stroke-dasharray") ?? "",
        };
      });
      const texts = [...layer.querySelectorAll("text")].map((t) => {
        const b = t.getBBox();
        return { text: t.textContent, y: b.y + b.height / 2 };
      });
      return { paths, texts };
    };
    return { area: read("radialArea"), scatter: read("radialScatter") };
  });
  // 고리 = 점선 격자 (`1,4`) — 가장 큰 고리의 가운데 = 원 가운데.
  const ringsOf = (d) =>
    d.paths.filter(
      (p) =>
        p.dash
          .trim()
          .split(/[\s,]+/)
          .join(",") === "1,4",
    );
  const centre = (d) => {
    const big = ringsOf(d).sort((a, b) => b.w - a.w)[0];
    return { x: big.x + big.w / 2, y: big.y + big.h / 2, r: big.w / 2 };
  };
  const ac = centre(dom.area);
  const ticks = dom.area.texts.filter((t) => /^\d\d:00$/.test(t.text));
  const curvesA = dom.area.paths.filter((p) => p.sw === 4);
  const dotsA = dom.area.paths.filter(
    (p) => Math.abs(p.w - 6) < 0.6 && p.fill !== "" && p.fill !== "none",
  );
  record(
    "6a. Radial Area: labels on the lower half (90° → 270°), 4px lines without fill, dots",
    ticks.length > 0 &&
      ticks.every((t) => t.y >= ac.y - 2) &&
      curvesA.length === 2 &&
      curvesA.every((p) => p.fill === "none" || p.fill === "") &&
      dotsA.length >= 24,
    {
      centre: ac,
      tickYs: ticks.map((t) => Math.round(t.y)),
      curves: curvesA.map((p) => p.fill),
      dots: dotsA.length,
    },
  );
  record(
    "6b. Radial Area: reference circle + Goal label",
    dom.area.texts.some((t) => t.text === "Goal") &&
      dom.area.paths.some(
        (p) => p.dash !== "" && !ringsOf(dom.area).includes(p),
      ),
    { texts: dom.area.texts.filter((t) => !/^\d\d:00$/.test(t.text)) },
  );
  const sc = centre(dom.scatter);
  const pts = dom.scatter.paths.filter((p) => Math.abs(p.w - 12) < 0.6);
  const inner = Math.min(
    ...pts.map((p) => Math.hypot(p.x + 6 - sc.x, p.y + 6 - sc.y)),
  );
  record(
    "6c. Radial Scatter: 12px dots, none inside 40 % of the radius, SLA reference",
    pts.length > 10 &&
      inner >= sc.r * 0.4 - 1 &&
      dom.scatter.texts.some((t) => t.text === "SLA"),
    { dots: pts.length, inner, radius: sc.r },
  );

  // 7. Publish 차트를 잘라 둔다.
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
