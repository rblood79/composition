#!/usr/bin/env node
// Chart reaviz utils 대조 live (사용자 2026-12-01 「넣어」 — 눈금 수 · 이름 줄바꿈 · 연속 범례 · 숫자 세기, headed Chrome).
//   1. Components 패널에서 Bar Chart 여섯 · Treemap · Funnel Chart · Heatmap · Gauge 를 넣는다
//   2. 값 넣기 — 둘째 막대 가로 · treemap / funnel 긴 이름 · heatmap 범례 오른쪽
//   3. Canvas 를 찍는다 (3-canvas*.png — 눈으로 보는 용도)
//   4. Publish
//      a. 가로 막대 값 눈금 — 넓은 창에서 좁은 창보다 많다 (축 길이 ÷ 75)
//      b. 세로 막대 값 눈금 간격 — 30px 의 절반 ~ 두 배 사이 (축 길이 ÷ 30 을 1 · 2 · 5 단계로 맞춘 결과)
//      c. treemap 긴 이름 — 말줄임 없이 두 줄 이상
//      d. funnel 긴 이름 — 말줄임 없이 두 줄 이상, 전환율이 그 아래
//      e. heatmap 범례 — 색 단계 gradient 띠 하나 (폭 25) · 양 끝 글자가 숫자
//      f. gauge 숫자 세기 — 새 gauge 의 animation 1000 ms, 마지막 글자까지 0.7 ~ 1.0 초 (시간의 81 %)
//      g · h · i · j. 소수 값 막대 (0.053 · 0.005 아래 · 1e-7 · 집계 최솟값 0.0001) — 막대가 모두 보이고 축 글자가 서로 다르다
//   5. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-utils-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-utils-live";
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
// 숫자 세기 기록 — 세는 글자 (`data-chart-count-to`) 의 글자가 바뀐 시각을 문서가 열릴 때부터 모은다.
await context.addInitScript(() => {
  window.__countLog = [];
  const note = () => {
    const el = document.querySelector("text[data-chart-count-to]");
    if (!el) return;
    const text = el.textContent ?? "";
    const log = window.__countLog;
    if (log.length === 0 || log[log.length - 1].text !== text)
      log.push({ t: performance.now(), text });
  };
  const start = () =>
    new MutationObserver(note).observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  if (document.documentElement) start();
  else document.addEventListener("DOMContentLoaded", start);
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const LONG_TILE = "Enterprise annual subscription renewals";
const LONG_STAGE = "Checkout payment details confirmed";
const INSERTS = [
  ["bar chart", /^Bar Chart$/i],
  ["bar chart", /^Bar Chart$/i],
  ["bar chart", /^Bar Chart$/i],
  ["bar chart", /^Bar Chart$/i],
  ["bar chart", /^Bar Chart$/i],
  ["bar chart", /^Bar Chart$/i],
  ["treemap", /^Treemap$/i],
  ["funnel", /^Funnel Chart$/i],
  ["heatmap", /^Heatmap$/i],
  ["gauge", /^Gauge$/i],
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz utils live");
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
        .map((r) => ({
          id: r.id,
          chartType: r.props.chartType,
          animationDuration: r.props.animationDuration,
        }));
    });
  for (const [query, name] of INSERTS) {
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
  const gauge = made.find((c) => c.chartType === "gauge");
  record(
    "1. Components panel → bar ×6 · treemap · funnel · heatmap · gauge (new gauge animation 1000 ms)",
    made.length === INSERTS.length &&
      gauge?.animationDuration === 1000 &&
      made
        .filter((c) => c.chartType !== "gauge")
        .every((c) => c.animationDuration === 600) &&
      errors.length === 0,
    { made },
  );

  // 2. 값 넣기.
  await page.evaluate(
    ([tile, stage]) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const all = [...ws.root.domInputs.values()].filter(
        (r) => ws.root.typeOf(r) === "Chart",
      );
      const of = (type) => all.filter((r) => r.props.chartType === type);
      const set = (rec, values) =>
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: rec.sourceId }],
            props: Object.fromEntries(
              Object.entries(values).map(([k, v]) => [
                k,
                { kind: "set", value: v },
              ]),
            ),
          }),
        );
      set(of("bar")[1], { orientation: "horizontal", showAxis: true });
      set(of("bar")[0], { showAxis: true });
      // 셋째 막대 — 소수 값 (Codex 판독 2026-12-01: 눈금 단계가 0.01 보다 잘아지면 상한이 반올림에 깎여 막대가
      //   그림 위로 나갔다). 저장된 행의 숫자 열만 바꾼다.
      const decimals = [0.02, 0.053, 0.031, 0.044, 0.012, 0.027, 0.038, 0.049];
      set(of("bar")[2], {
        showAxis: true,
        data: of("bar")[2].props.data.map((row, i) => {
          const next = { ...row };
          for (const k of Object.keys(next))
            if (typeof next[k] === "number")
              next[k] = decimals[i % decimals.length];
          return next;
        }),
      });
      // 넷째 막대 — 0.005 아래 값 (Codex 수리 검증: 축 범위가 [0, 0] 이 돼 막대 높이가 0 이었다).
      const tiny = [
        0.0015, 0.003, 0.0022, 0.0041, 0.0008, 0.0035, 0.0027, 0.0019,
      ];
      set(of("bar")[3], {
        showAxis: true,
        data: of("bar")[3].props.data.map((row, i) => {
          const next = { ...row };
          for (const k of Object.keys(next))
            if (typeof next[k] === "number") next[k] = tiny[i % tiny.length];
          return next;
        }),
      });
      // 다섯째 막대 — 1e-7 범위 (Codex 판독 셋째: 같은 뿌리 — 늘 소수 둘째 자리 반올림).
      const micro = [5e-8, 1e-7, 7e-8, 9e-8, 3e-8, 6e-8, 8e-8, 4e-8];
      set(of("bar")[4], {
        showAxis: true,
        data: of("bar")[4].props.data.map((row, i) => {
          const next = { ...row };
          for (const k of Object.keys(next))
            if (typeof next[k] === "number") next[k] = micro[i % micro.length];
          return next;
        }),
      });
      // 여섯째 막대 — 일별 400 행 (1 과 0.0001 번갈아) 을 최솟값으로 집계 (Codex 판독 넷째: 집계 뒤 눈금의
      //   글자 자리를 원본 축에서 가져와 전부 「0」 이었다). 열 이름은 저장된 행 그대로.
      const sampleRow = of("bar")[5].props.data[0];
      const textCols = Object.keys(sampleRow).filter(
        (k) => typeof sampleRow[k] === "string",
      );
      const numCol = Object.keys(sampleRow).find(
        (k) => typeof sampleRow[k] === "number",
      );
      set(of("bar")[5], {
        showAxis: true,
        budgetOverflow: "aggregate",
        budgetAggregate: "min",
        data: Array.from({ length: 400 }, (_, i) => ({
          ...Object.fromEntries(textCols.slice(1).map((k) => [k, "A"])),
          [textCols[0]]: new Date(Date.UTC(2025, 0, 1 + i))
            .toISOString()
            .slice(0, 10),
          [numCol]: i % 2 ? 0.0001 : 1,
        })),
      });
      // 표본 행의 열 이름은 역할의 기본 열 이름으로 저장된다 (ADR-312) — 열은 그대로 두고 이름 글자만 바꾼다.
      const relabel = (rec, names) => {
        const rows = rec.props.data.map((row) => ({ ...row }));
        const textKeys = Object.keys(rows[0]).filter(
          (k) => typeof rows[0][k] === "string",
        );
        const key = textKeys.at(-1);
        rows.forEach((row, i) => {
          if (names[i] !== undefined) row[key] = names[i];
        });
        return rows;
      };
      set(of("treemap")[0], {
        showValueLabels: true,
        data: relabel(of("treemap")[0], [
          tile,
          "Self serve monthly plans",
          "Onboarding and training",
        ]),
      });
      set(of("funnel")[0], {
        data: relabel(of("funnel")[0], [
          "Landing page visit",
          "Product detail viewed",
          stage,
          "Order placed and paid",
          "Repeat purchase within month",
        ]),
      });
      set(of("heatmap")[0], { showLegend: true, legendPosition: "right" });
      ws.selectRecords([]);
    },
    [LONG_TILE, LONG_STAGE],
  );
  await page.waitForTimeout(2500);
  record("2. values set (no page error)", errors.length === 0, { errors });

  // 3. Canvas.
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
  await page.mouse.move(800, 500);
  for (let k = 1; k <= 9; k++) {
    await page.mouse.wheel(0, 350);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/3-canvas-${k}.png` });
  }
  record(
    "3. Canvas captured (3-canvas*.png — screenshot only, pixels not judged; page errors 0)",
    errors.length === 0,
    { errors },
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
      ["treemap", "funnel", "heatmap", "gauge"].every((t) =>
        document.querySelector(`g[data-chart-family='${t}']`),
      ) && document.querySelectorAll(".recharts-bar-rectangle").length > 0,
    null,
    { timeout: 60000 },
  );
  // 세기가 끝날 때까지.
  await pub.waitForTimeout(2500);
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

  // 값 눈금 — 축은 scene 이 그린다 (Recharts 축은 숨김): 장식 층의 숫자 글자 가운데 x 가 같은 묶음 = 세로 값 축,
  //   y 가 같은 묶음 = 가로 값 축.
  const barTicks = () =>
    pub.evaluate(() =>
      [...document.querySelectorAll(".react-aria-Chart")]
        .filter((c) => c.querySelector(".recharts-bar-rectangle"))
        .map((c) => {
          const nums = [
            ...c.querySelectorAll("g[data-chart-decoration] > text"),
          ]
            .filter((t) => /^-?[\d.,]+%?$/.test((t.textContent ?? "").trim()))
            .map((t) => ({
              text: t.textContent.trim(),
              x: Number(t.getAttribute("x")),
              y: Number(t.getAttribute("y")),
              // 글자 왼끝 — 차트 상자 왼쪽에서 (음수면 상자 밖).
              left:
                Math.round(
                  (t.getBoundingClientRect().left -
                    c.getBoundingClientRect().left) *
                    10,
                ) / 10,
            }));
          const same = (k) => new Set(nums.map((t) => t[k])).size === 1;
          const barHeights = [
            ...c.querySelectorAll(".recharts-bar-rectangle path"),
          ].map((p) => Math.round(p.getBBox().height * 10) / 10);
          const barTop = Math.min(
            ...[...c.querySelectorAll(".recharts-bar-rectangle path")].map(
              (p) => p.getBBox().y,
            ),
          );
          const box = c.getBoundingClientRect();
          return {
            w: Math.round(box.width),
            h: Math.round(box.height),
            barTop: Math.round(barTop * 10) / 10,
            barHeights,
            x: nums.length > 1 && same("y") ? nums : [],
            y: nums.length > 1 && same("x") ? nums : [],
          };
        }),
    );
  const numeric = (ticks) => ticks.length > 0;
  const wide = await barTicks();
  // 가로 막대 = 값 눈금이 x 축에 있는 차트.
  const horizontalAt = (list) => list.find((c) => numeric(c.x));
  const verticalAt = (list) => list.find((c) => numeric(c.y));
  await pub.setViewportSize({ width: 520, height: 900 });
  await pub.waitForTimeout(1500);
  const narrow = await barTicks();
  await pub.setViewportSize({ width: 1400, height: 900 });
  await pub.waitForTimeout(1500);
  const hw = horizontalAt(wide);
  const hn = horizontalAt(narrow);
  record(
    "4a. Publish — horizontal bar value ticks follow the axis length (wide window > narrow window)",
    Boolean(hw && hn) && hw.x.length > hn.x.length && hw.w > hn.w,
    {
      wide: hw && { w: hw.w, ticks: hw.x.map((t) => t.text) },
      narrow: hn && { w: hn.w, ticks: hn.x.map((t) => t.text) },
    },
  );
  const v = verticalAt(wide);
  const ys = v ? v.y.map((t) => t.y).sort((a, b) => a - b) : [];
  const gaps = ys.slice(1).map((y, i) => y - ys[i]);
  record(
    "4b. Publish — vertical bar value tick spacing 15 ~ 60px (axis length ÷ 30, snapped to 1 · 2 · 5 steps)",
    gaps.length >= 2 && gaps.every((g) => g >= 15 && g <= 60),
    {
      h: v?.h,
      ticks: v?.y.map((t) => t.text),
      gaps: gaps.map((g) => Math.round(g * 10) / 10),
    },
  );

  // 소수 값 막대 셋 — 눈금 · 축 끝은 단계의 자리까지 (그전 늘 소수 둘째 자리): 막대가 모두 보이고 (높이 > 1)
  //   가장 높은 막대가 맨 위 눈금 아래, 축 글자가 서로 다르다.
  for (const [id, name, marker] of [
    ["4g", "values up to 0.053 (step 0.002)", "0.054"],
    ["4h", "values under 0.005", "0.0042"],
    ["4i", "values around 1e-7", "0.0000001"],
    ["4j", "400 daily rows aggregated by minimum (0.0001)", "0.0001"],
  ]) {
    // 맨 위 눈금 글자로 차트를 찾는다 (글자는 끝자리 0 을 뺀다 — 「0.05」 · 「0.004」).
    const chart = wide.find(
      (c) => c.y.length > 2 && c.y.some((t) => t.text === marker),
    );
    const top = chart ? Math.min(...chart.y.map((t) => t.y)) : NaN;
    record(
      `${id}. Publish — bar chart with ${name}: every bar is drawn (height > 1) under the top tick, tick labels all different and inside the chart box`,
      Boolean(chart) &&
        chart.barHeights.length > 0 &&
        chart.barHeights.every((h) => h > 1) &&
        chart.barTop >= top - 1 &&
        chart.y.every((t) => t.left >= 0) &&
        new Set(chart.y.map((t) => t.text)).size === chart.y.length,
      chart
        ? {
            ticks: chart.y.map((t) => t.text).slice(-4),
            tickCount: chart.y.length,
            barHeights: chart.barHeights,
            barTop: chart.barTop,
            topTickY: top,
            tickLeftMin: Math.min(...chart.y.map((t) => t.left)),
          }
        : { seen: wide.map((c) => c.y.map((t) => t.text).slice(-3)) },
    );
  }

  const readFamily = () =>
    pub.evaluate(
      ([tile, stage]) => {
        const g = (t) => document.querySelector(`g[data-chart-family='${t}']`);
        const texts = (t) =>
          [...g(t).querySelectorAll("text")].map((el) => {
            const r = el.getBoundingClientRect();
            return {
              text: el.textContent,
              x: Math.round(Number(el.getAttribute("x")) * 10) / 10,
              y: Math.round(Number(el.getAttribute("y")) * 10) / 10,
              w: Math.round(r.width),
            };
          });
        // 긴 이름의 줄들 — 첫 단어로 시작하는 글자와 같은 x 에서 아래로 이어지는 글자를 이름이 다 찰 때까지.
        const linesOf = (list, full) => {
          const first = list.find((t) => full.startsWith(t.text) && t.text);
          if (!first) return [];
          const column = list
            .filter((t) => t.x === first.x && t.y >= first.y)
            .sort((a, b) => a.y - b.y);
          const lines = [];
          for (const t of column) {
            lines.push(t);
            if (lines.map((l) => l.text).join(" ") === full) return lines;
            if (!full.startsWith(lines.map((l) => l.text).join(" "))) return [];
          }
          return [];
        };
        const tm = texts("treemap");
        const fn = texts("funnel");
        const tileLines = linesOf(tm, tile);
        const stageLines = linesOf(fn, stage);
        const last = stageLines.at(-1);
        const below = last
          ? fn
              .filter((t) => t.x === last.x && t.y > last.y)
              .sort((a, b) => a.y - b.y)[0]
          : null;
        const hm = g("heatmap");
        const svg = hm.ownerSVGElement;
        const bands = [...svg.querySelectorAll("linearGradient")].filter((lg) =>
          [...lg.querySelectorAll("stop")].some((s) =>
            s.style.stopColor.includes("--chart-paint-step"),
          ),
        );
        const band = bands[0]
          ? svg.querySelector(`path[fill="url(#${bands[0].id})"]`)
          : null;
        const bandBox = band?.getBBox();
        const stopColors = bands[0]
          ? [...bands[0].querySelectorAll("stop")].map(
              (s) => getComputedStyle(s).stopColor,
            )
          : [];
        // 범례 글자 — 띠와 같은 세로 줄 (가운데가 띠 가운데) 의 글자.
        const legendTexts = bandBox
          ? [...hm.querySelectorAll("text")]
              .filter(
                (el) =>
                  Math.abs(
                    Number(el.getAttribute("x")) -
                      (bandBox.x + bandBox.width / 2),
                  ) < 0.6,
              )
              .map((el) => el.textContent)
          : [];
        return {
          tileLines,
          tmEllipsis: tm.filter((t) => t.text.includes("…")).map((t) => t.text),
          stageLines,
          stageBelow: below,
          bands: bands.length,
          stops: bands[0]?.querySelectorAll("stop").length ?? 0,
          stopColors,
          bandBox: bandBox && {
            w: Math.round(bandBox.width * 10) / 10,
            h: Math.round(bandBox.height * 10) / 10,
          },
          legendTexts,
          swatches: hm.querySelectorAll("rect").length,
        };
      },
      [LONG_TILE, LONG_STAGE],
    );
  const family = await readFamily();
  // 이름 줄바꿈은 칸 · 열이 이름보다 좁을 때 — 좁은 창에서 읽는다 (넓은 창에서는 한 줄에 들어간다).
  await pub.setViewportSize({ width: 520, height: 900 });
  await pub.waitForTimeout(1500);
  const tight = await readFamily();
  for (const [i, type] of [
    [0, "treemap"],
    [1, "funnel"],
  ]) {
    const el = pub.locator(`g[data-chart-family='${type}']`).first();
    await el.scrollIntoViewIfNeeded();
    await pub.waitForTimeout(300);
    await pub.screenshot({ path: `${OUT}/4-publish-narrow-${i}-${type}.png` });
  }
  await pub.setViewportSize({ width: 1400, height: 900 });
  await pub.waitForTimeout(800);
  record(
    "4c. Publish — treemap long name: one line when the tile is wide, wraps between words in a narrow window (≥ 2 lines, whole name, no ellipsis on it)",
    family.tileLines.length === 1 &&
      tight.tileLines.length >= 2 &&
      tight.tileLines.every((t) => !t.text.includes("…")),
    { wide: family.tileLines, narrow: tight.tileLines },
  );
  record(
    "4d. Publish — funnel long stage name: one line when the column is wide, wraps in a narrow window (≥ 2 lines, whole name) with the rate line below it",
    family.stageLines.length === 1 &&
      tight.stageLines.length >= 2 &&
      tight.stageLines.every((t) => !t.text.includes("…")) &&
      Boolean(tight.stageBelow) &&
      /%/.test(tight.stageBelow.text),
    {
      wide: family.stageLines,
      narrow: tight.stageLines,
      below: tight.stageBelow,
    },
  );
  record(
    "4e. Publish — heatmap legend is one gradient band (4 step colours, width 25, taller than 100) with numeric end labels, no swatch rects",
    family.bands === 1 &&
      family.stops === 4 &&
      new Set(family.stopColors).size === 4 &&
      family.bandBox?.w === 25 &&
      family.bandBox.h > 100 &&
      family.legendTexts.length === 2 &&
      family.legendTexts.every((t) => /^-?[\d.,]+[A-Za-z%]?$/.test(t.trim())) &&
      family.swatches === 0,
    {
      bands: family.bands,
      stopColors: family.stopColors,
      bandBox: family.bandBox,
      legendTexts: family.legendTexts,
      swatches: family.swatches,
    },
  );
  const log = await pub.evaluate(() => window.__countLog ?? []);
  // 첫 세기 구간 — 마지막 값보다 작은 수가 처음 보인 때부터 마지막 값으로 돌아온 때까지 (창 크기를 바꾼 뒤의
  //   다시 그리기는 뺀다).
  const num = (text) => Number(String(text).replace(/[^\d.-]/g, ""));
  const final = num(log[0]?.text);
  const i0 = log.findIndex((e) => e.text !== "" && num(e.text) < final);
  const i1 =
    i0 < 0 ? -1 : log.findIndex((e, i) => i > i0 && num(e.text) === final);
  const counting = i0 >= 0 && i1 > i0 ? log.slice(i0, i1 + 1) : [];
  const span = counting.length > 1 ? counting.at(-1).t - counting[0].t : 0;
  record(
    // 감속 (ease-out cubic) 이라 반올림한 글자는 시간의 81 % 에서 마지막 값이 된다 (73: 1 − (1 − t)³ ≥ 72.5 / 73).
    //   1000 ms → 약 810 ms, 그전 600 ms 였다면 약 490 ms.
    "4f. Publish — gauge number counts up over the 1 s animation (text reaches the value at ~0.81 s: 700 ~ 1000 ms, many steps)",
    counting.length > 10 && span >= 700 && span <= 1000,
    {
      steps: counting.length,
      ms: Math.round(span),
      first: counting[0]?.text,
      last: counting.at(-1)?.text,
      final,
    },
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
