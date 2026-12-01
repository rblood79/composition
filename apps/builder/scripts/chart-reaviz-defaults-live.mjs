#!/usr/bin/env node
// Chart reaviz 기본 그리기 대조 live (사용자 2026-12-01 「추천 순서대로」 1번 묶음, headed Chrome).
//   1. Components 패널에서 Bar · Marimekko · Heatmap · Line 을 넣는다
//   2. Bar 를 누적으로 바꾸면 Properties 의 Range Lines 가 켜져 보인다 · Line 에 점을 켜면 Dot Position 칸이 생긴다
//   3. Line 의 Dot Position = Last · Canvas 를 찍는다 (3-canvas*.png)
//   4. Publish — 누적 막대 칸 gradient (5 % 0.1 → 90 % 0.7) · 값 끝 선 3px, marimekko 칸 gradient · 끝 선 3px · 열
//      틈 10, heatmap 칸 틈 = 짧은 변의 30 %, 선의 보이는 점 = 시리즈마다 끝 점 하나
//   5. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-defaults-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-defaults-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1600)}\n`,
  );
};

// 저장된 세션은 발급한 주소와 프로토콜 · 호스트가 같은 주소 (포트만 다른 병렬 서버) 에만 옮긴다 — 다른 배포본에
//   라이선스 토큰을 넣지 않는다 (Codex 판독 2026-12-01). 맞는 세션이 없으면 /signin 으로 가 하니스가 실패한다.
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

const CHARTS = [
  ["bar", /^Bar chart$/i, "bar"],
  ["marimekko", /^Marimekko Chart$/i, "marimekko"],
  ["heatmap", /^Heatmap$/, "heatmap"],
  ["line", /^Line chart$/i, "line"],
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz defaults live");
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
        .map((r) => ({ id: r.id, chartType: r.props.chartType }));
    });
  for (const [query, name] of CHARTS) {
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
  const made = await charts();
  record(
    "1. Components panel → bar · marimekko · heatmap · line insert",
    CHARTS.every(([, , type]) => made.some((c) => c.chartType === type)) &&
      errors.length === 0,
    { made: made.map((c) => c.chartType) },
  );
  const idOf = (type) => made.find((c) => c.chartType === type).id;
  const setProps = (type, values) =>
    page.evaluate(
      ([id, vals]) => {
        const h = window.__COMPOSITION_CATALOG__;
        const rec = h.workspace.root.domInputs.get(id);
        h.workspace.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: rec.sourceId }],
            props: Object.fromEntries(
              Object.entries(vals).map(([k, v]) => [
                k,
                { kind: "set", value: v },
              ]),
            ),
          }),
        );
      },
      [idOf(type), values],
    );
  const openProps = async (type) => {
    await page.evaluate(
      (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
      idOf(type),
    );
    await page.waitForTimeout(800);
    if (
      !(await page
        .getByText(/^Chart type$/i)
        .first()
        .isVisible()
        .catch(() => false))
    ) {
      await page.keyboard.press("Alt+Digit5");
      await page.waitForTimeout(800);
    }
  };
  const lineOf = (text, label) =>
    text
      .split("\n")
      .some((line) => line.trim().toLowerCase() === label.toLowerCase());

  // 2. 누적 → Range Lines 켜짐 (값 없음 — 패널 기준값) · 점 켬 → Dot Position 칸.
  await setProps("bar", { stackType: "stacked" });
  await openProps("bar");
  // 패널의 Range Lines 스위치 (RAC Switch — 숨은 checkbox input 의 checked).
  const rangeProbe = await page.evaluate(() => {
    const el = [...document.querySelectorAll("*")].find(
      (e) => e.children.length === 0 && e.textContent?.trim() === "Range Lines",
    );
    if (!el) return { found: false };
    el.scrollIntoView({ block: "center" });
    const ctl = el.closest("button, label, [role='switch'], [role='checkbox']");
    const input = ctl?.querySelector("input[type='checkbox']");
    return {
      found: true,
      tag: ctl?.tagName ?? null,
      html: (ctl ?? el.parentElement).outerHTML.slice(0, 400),
      on: input
        ? input.checked
        : ctl?.getAttribute("aria-pressed") === "true" ||
          ctl?.hasAttribute("data-selected") ||
          ctl?.getAttribute("aria-checked") === "true",
    };
  });
  writeFileSync(
    `${OUT}/2-range-probe.json`,
    JSON.stringify(rangeProbe, null, 2),
  );
  const rangeOn = rangeProbe.found ? rangeProbe.on : null;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/2-panel-bar.png` });
  const barStored = await page.evaluate(
    (id) =>
      window.__COMPOSITION_CATALOG__.workspace.root.domInputs.get(id).props,
    idOf("bar"),
  );
  await openProps("line");
  const lineBefore = await page.evaluate(() => document.body.innerText);
  await setProps("line", { showDots: true });
  await page.waitForTimeout(800);
  const lineAfter = await page.evaluate(() => document.body.innerText);
  await page.screenshot({ path: `${OUT}/2-panel-line.png` });
  writeFileSync(`${OUT}/2-panel-line.txt`, lineAfter);
  record(
    "2. Properties — stacked bar shows Range Lines on (value unset) · Dot Position appears only with dots on",
    rangeOn === true &&
      barStored.rangeLines === undefined &&
      !lineOf(lineBefore, "Dot Position") &&
      lineOf(lineAfter, "Dot Position"),
    {
      rangeOn,
      storedRangeLines: barStored.rangeLines ?? null,
      dotBefore: lineOf(lineBefore, "Dot Position"),
      dotAfter: lineOf(lineAfter, "Dot Position"),
    },
  );

  // 3. 점 자리 = Last → Canvas.
  await setProps("line", { dotPosition: "last" });
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
  await page.mouse.move(800, 500);
  for (let k = 1; k <= 3; k++) {
    await page.mouse.wheel(0, 360);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${OUT}/3-canvas-${k}.png` });
  }
  record(
    "3. Canvas captured after the edits (3-canvas*.png — screenshot only, pixels not judged; page errors 0)",
    errors.length === 0,
    {
      errors,
    },
  );

  // 4. Publish.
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
      document.querySelectorAll(".react-aria-Chart").length >= 4 &&
      document.querySelector("g[data-chart-family='marimekko']") &&
      document.querySelector("g[data-chart-family='heatmap']") &&
      document.querySelector("path.recharts-rectangle") &&
      document.querySelector(".recharts-line-curve"),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const cdp = await context.newCDPSession(pub);
  const all = pub.locator(".react-aria-Chart");
  for (let i = 0; i < (await all.count()); i++) {
    const c = all.nth(i);
    await c.scrollIntoViewIfNeeded();
    await pub.waitForTimeout(300);
    const box = await c.boundingBox();
    const shot = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip: { ...box, scale: 1 },
    });
    writeFileSync(
      `${OUT}/4-publish-${i}.png`,
      Buffer.from(shot.data, "base64"),
    );
  }
  const dom = await pub.evaluate(() => {
    const charts = [...document.querySelectorAll(".react-aria-Chart")];
    const has = (sel) => charts.find((c) => c.querySelector(sel));
    const family = (t) => has(`g[data-chart-family='${t}']`);
    // 칠이 gradient 인 요소의 stop (offset · 불투명도).
    const stopsOf = (root, el) => {
      const id = (el.getAttribute("fill") ?? "").match(/url\(#(.+)\)/)?.[1];
      if (!id) return null;
      return [...root.querySelectorAll(`[id="${id}"] stop`)].map(
        (s) => `${s.getAttribute("offset")}:${s.style.stopOpacity}`,
      );
    };
    const reavizStacked = (s) =>
      JSON.stringify(s) === JSON.stringify(["0.05:0.1", "0.9:0.7"]);
    const bar = has("path.recharts-rectangle");
    const barCells = [...bar.querySelectorAll("path.recharts-rectangle")];
    const barRanges = [
      ...bar.querySelectorAll(".recharts-bar-rectangle path[fill='none']"),
    ].map((p) => p.getAttribute("stroke-width"));
    const mari = family("marimekko");
    const mariG = mari.querySelector("g[data-chart-family='marimekko']");
    const mariCells = [...mariG.querySelectorAll("path")].filter((p) =>
      /url\(#/.test(p.getAttribute("fill") ?? ""),
    );
    const mariRanges = [...mariG.querySelectorAll("path")].filter(
      (p) => p.getAttribute("stroke-width") === "3",
    );
    const mariBoxes = mariCells.map((p) => p.getBBox());
    const xs = [
      ...new Set(mariBoxes.map((b) => Math.round(b.x * 100) / 100)),
    ].sort((a, b) => a - b);
    const first = mariBoxes.find((b) => Math.round(b.x * 100) / 100 === xs[0]);
    const heat = family("heatmap").querySelector(
      "g[data-chart-family='heatmap']",
    );
    // 칸 = 모서리 둥근 path (빈 칸 포함) — 같은 행 두 칸 사이 틈 / 칸 걸음.
    const cells = [...heat.querySelectorAll("path")]
      .map((p) => p.getBBox())
      .filter((b) => b.width > 4 && b.height > 4 && b.width < 200);
    const row = cells
      .filter((b) => Math.abs(b.y - cells[0].y) < 0.5)
      .sort((a, b) => a.x - b.x);
    const step = row[1].x - row[0].x;
    const gap = step - row[0].width;
    const line = has(".recharts-line-curve");
    const dots = [...line.querySelectorAll(".recharts-dot")];
    const shown = dots.filter((d) => getComputedStyle(d).display !== "none");
    const curves = line.querySelectorAll(".recharts-line-curve").length;
    const xsDots = dots.map((d) => Number(d.getAttribute("cx")));
    return {
      barCells: barCells.length,
      barStacked: barCells.filter((c) => reavizStacked(stopsOf(bar, c))).length,
      barRanges,
      mariCells: mariCells.length,
      mariStacked: mariCells.filter((c) => reavizStacked(stopsOf(mari, c)))
        .length,
      mariRanges: mariRanges.length,
      mariGap: xs.length > 1 ? xs[1] - (first.x + first.width) : null,
      heatGapRatio: gap / Math.min(row[0].width + gap, cells[0].height + gap),
      dots: dots.length,
      shown: shown.length,
      curves,
      shownAtLast: shown.every(
        (d) => Number(d.getAttribute("cx")) === Math.max(...xsDots),
      ),
    };
  });
  record(
    "4. Publish — stacked bar cells reaviz gradient + 3px range lines, marimekko gradient · 3px lines · gap 10, heatmap gap 30 %, line shows only the last dot per series",
    dom.barCells > 0 &&
      dom.barStacked === dom.barCells &&
      dom.barRanges.length === dom.barCells &&
      dom.barRanges.every((w) => w === "3") &&
      dom.mariCells > 0 &&
      dom.mariStacked === dom.mariCells &&
      dom.mariRanges === dom.mariCells &&
      Math.abs(dom.mariGap - 10) < 0.6 &&
      Math.abs(dom.heatGapRatio - 0.3) < 0.03 &&
      dom.shown === dom.curves &&
      dom.dots > dom.shown &&
      dom.shownAtLast,
    dom,
  );
  record("5. no page errors", errors.length === 0, errors);
} catch (e) {
  record("harness", false, String(e?.stack ?? e));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  process.exit(failed ? 1 : 0);
}
