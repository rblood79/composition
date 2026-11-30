#!/usr/bin/env node
// Chart family hover live — reaviz 대조에서 놓친 동작 1 · 2 · 3 (사용자 2026-11-30, headed Chrome).
//   1. Canvas — pareto · heatmap · treemap (3 단계) · chord · gauge 가 그려진다 (Canvas 에는 hover 가 없다)
//   2. Publish pareto — 막대를 가리키면 그 막대 하나만 밝기 filter, 벗어나면 돌아온다
//   3. Publish heatmap — 칸 하나만 밝아진다
//   4. Publish treemap — 칸 하나만 밝아지고 툴팁 제목이 뿌리 아래 전체 경로 (A › B › C)
//   5. Publish gauge — 가리키면 값 호가 밝아진다
//   7. Publish waffle — 칸 여럿을 차례로 가리켜 매번 포인터 아래 칸이 강조된 그림인지 (항목 둘레 상자가 겹쳐도 —
//      Codex 판독), gauge 는 값 호 시작 쪽 (12 시에서 먼 곳) 이 잡히고 값 밖 트랙 · 가운데는 강조하지 않는다
//   6. Publish chord — 마디를 가리키면 이어진 띠 · 이웃 마디만 남고, 띠의 출발 끝 쪽 (가운데 점에서 먼 곳) 을 가리키면
//      그 띠 · 양 끝 마디만 남는다 (0.3), 벗어나면 돌아온다
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-family-hover-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/chart-family-hover-live";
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

const PARETO = [
  ["brand", 420],
  ["shoes", 260],
  ["running", 180],
  ["sale", 120],
  ["socks", 60],
].map(([keyword, spend]) => ({ keyword, spend }));
const HEAT = ["Mon", "Tue", "Wed"].flatMap((day, d) =>
  ["9", "12", "15", "18"].map((hour, h) => ({
    day,
    hour,
    orders: 10 + d * 7 + h * 5,
  })),
);
const TREE = [
  ["Asia", "Korea", "Seoul", 50],
  ["Asia", "Korea", "Busan", 30],
  ["Asia", "Japan", "Tokyo", 40],
  ["Europe", "France", "Paris", 25],
  ["Europe", "Germany", "Berlin", 20],
].map(([a, b, c, v]) => ({ a, b, c, v }));
const CHORD = [
  ["Engineering", "Product", 22],
  ["Marketing", "Product", 31],
  ["Marketing", "Design", 26],
  ["Design", "Marketing", 12],
  ["Data", "Product", 18],
  ["Data", "Marketing", 24],
].map(([from, to, value]) => ({ from, to, value }));
const GAUGE = [{ label: "Score", value: 72, target: 80 }];
const WAFFLE = [
  ["New", 37],
  ["Returning", 29],
  ["Loyal", 21],
  ["Lapsed", 13],
].map(([segment, customers]) => ({ segment, customers }));

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart family hover live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const geometry = await page.evaluate(
    ([pareto, heat, tree, chord, gauge, waffle]) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const set = (value) => ({ kind: "set", value });
      const charts = () =>
        [...ws.root.domInputs.values()].filter(
          (r) => ws.root.typeOf(r) === "Chart",
        );
      const insert = (props) => {
        ws.selectRecords([]);
        const known = new Set(charts().map((r) => r.id));
        ws.execute(
          h.palette.catalogPaletteInsertPlan(
            {
              graph: ws.runtime.graph,
              records: ws.root.domInputs,
              selection: () => ws.session.getSnapshot().selection,
              itemOfRecord: (i) => ws.itemOfRecord(i),
              pageContent: () => ({
                kind: "node",
                id: "project:node:home-body",
              }),
              newId: ws.newId,
            },
            "Chart",
          ).command,
        );
        const c = charts().find((r) => !known.has(r.id));
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: c.sourceId }],
            props: { ...props, isAnimationActive: set(false) },
          }),
        );
        return c;
      };
      const made = [
        insert({
          chartType: set("pareto"),
          dimension: set("keyword"),
          metric: set("spend"),
          data: set(pareto),
        }),
        insert({
          chartType: set("heatmap"),
          dimension: set("hour"),
          rowField: set("day"),
          metric: set("orders"),
          data: set(heat),
        }),
        insert({
          chartType: set("treemap"),
          pathFields: set(["a", "b", "c"]),
          metric: set("v"),
          data: set(tree),
        }),
        insert({
          chartType: set("chord"),
          sourceField: set("from"),
          targetField: set("to"),
          metric: set("value"),
          data: set(chord),
        }),
        insert({
          chartType: set("gauge"),
          dimension: set("label"),
          metric: set("value"),
          goalField: set("target"),
          valueMin: set(0),
          valueMax: set(100),
          data: set(gauge),
        }),
        insert({
          chartType: set("waffle"),
          dimension: set("segment"),
          metric: set("customers"),
          data: set(waffle),
        }),
      ];
      ws.selectRecords([]);
      return made.map((c) => ws.root.getGeometry([c.id]).get(c.id));
    },
    [PARETO, HEAT, TREE, CHORD, GAUGE, WAFFLE],
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  record(
    "1. Canvas — pareto · heatmap · treemap · chord · gauge draw (capture 1-canvas.png)",
    geometry.every((g) => g?.width > 0) && errors.length === 0,
    geometry,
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
      ["pareto", "heatmap", "treemap", "chord", "gauge", "waffle"].every((t) =>
        document.querySelector(`g[data-chart-family='${t}']`),
      ),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(800);

  const chartOf = (type) =>
    pub
      .locator(".react-aria-Chart")
      .filter({ has: pub.locator(`g[data-chart-family='${type}']`) })
      .first();
  const read = (chart) =>
    chart.evaluate((el) => {
      const hot = [...el.querySelectorAll("[data-chart-hot]")];
      const focus = [...el.querySelectorAll("[data-chart-focus]")];
      return {
        tooltip:
          el
            .querySelector("[data-chart-target]")
            ?.getAttribute("data-chart-target") ?? null,
        title:
          el.querySelector(".react-aria-Chart-tooltip")?.textContent ?? null,
        hot: hot.length,
        // filter 가 이 차트 안의 밝기 filter 를 가리키는지 (feFuncR slope).
        filterSlopes: hot.map((m) => {
          const id = /#([^)]+)\)/.exec(m.getAttribute("filter") ?? "")?.[1];
          return (
            el
              .querySelector(`filter[id="${id}"] feFuncR`)
              ?.getAttribute("slope") ?? null
          );
        }),
        dimmed: focus.filter((m) => m.hasAttribute("data-chart-dim")).length,
        opacities: [
          ...new Set(focus.map((m) => getComputedStyle(m).opacity)),
        ].sort(),
      };
    });
  // 벗어나기 — 다른 차트의 왼쪽 위 (그림 밖 여백). 좌표 이동은 element 스크린샷 뒤 Chrome 이 되돌린다 (하니스 함정).
  const leave = async (other) => {
    await chartOf(other).hover({ position: { x: 3, y: 3 } });
    await pub.waitForTimeout(400);
  };
  /** 차트 그림 층의 요소 하나 (고르는 함수) 의 가운데를 가리킨다. 그 요소의 화면 상자도 돌려준다. */
  const hoverInside = async (type, pick) => {
    const chart = chartOf(type);
    await chart.scrollIntoViewIfNeeded();
    await pub.waitForTimeout(300);
    const at = await chart.evaluate(pick);
    await pub.mouse.move(at.x, at.y);
    await pub.waitForTimeout(400);
    const state = await read(chart);
    const hotBox = await chart.evaluate((el) => {
      const b = el.querySelector("[data-chart-hot]")?.getBoundingClientRect();
      return b ? { l: b.left, t: b.top, r: b.right, b: b.bottom } : null;
    });
    await chart.screenshot({ path: `${OUT}/${type}-hover.png` });
    return { at, state, hotBox };
  };
  const contains = (box, at) =>
    box !== null &&
    at.x >= box.l - 1 &&
    at.x <= box.r + 1 &&
    at.y >= box.t - 1 &&
    at.y <= box.b + 1;
  const lit = (s) =>
    s.hot >= 1 && s.filterSlopes.every((v) => v === "1.2");

  // 2. pareto — 가장 큰 막대 (gradient 칠 path).
  const p = await hoverInside("pareto", (el) => {
    const bars = [
      ...el.querySelectorAll("g[data-chart-family] path[fill^='url(']"),
    ]
      .map((m) => m.getBoundingClientRect())
      .sort((a, b) => b.height - a.height);
    const b = bars[0];
    return { x: b.left + b.width / 2, y: b.top + b.height * 0.6 };
  });
  await leave("heatmap");
  const pLeft = await read(chartOf("pareto"));
  record(
    "2. Publish pareto — hovering a bar brightens only that bar (filter slope 1.2), leaving restores",
    p.state.tooltip?.startsWith("row-") &&
      p.state.hot === 1 &&
      lit(p.state) &&
      contains(p.hotBox, p.at) &&
      pLeft.hot === 0,
    { ...p, pLeft },
  );

  // 3. heatmap — 가운데 근처 칸.
  const hm = await hoverInside("heatmap", (el) => {
    const cells = [...el.querySelectorAll("g[data-chart-family] path")]
      .map((m) => m.getBoundingClientRect())
      .filter(
        (b) =>
          b.width > 10 &&
          b.height > 10 &&
          b.width < el.getBoundingClientRect().width / 2,
      );
    const b = cells[Math.floor(cells.length / 2)];
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  await leave("pareto");
  const hmLeft = await read(chartOf("heatmap"));
  record(
    "3. Publish heatmap — hovering a cell brightens only that cell, leaving restores",
    hm.state.tooltip?.startsWith("cell-") &&
      hm.state.hot === 1 &&
      lit(hm.state) &&
      contains(hm.hotBox, hm.at) &&
      hmLeft.hot === 0,
    { ...hm, hmLeft },
  );

  // 4. treemap — 가장 큰 칸 (Seoul).
  const tm = await hoverInside("treemap", (el) => {
    const cells = [...el.querySelectorAll("g[data-chart-family] rect")]
      .map((m) => m.getBoundingClientRect())
      .sort((a, b) => b.width * b.height - a.width * a.height);
    const b = cells[0];
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  await leave("pareto");
  const tmLeft = await read(chartOf("treemap"));
  record(
    "4. Publish treemap — hovering a cell brightens it and the tooltip title is the whole path (Asia › Korea › Seoul)",
    tm.state.tooltip?.startsWith("leaf-") &&
      tm.state.hot === 1 &&
      lit(tm.state) &&
      contains(tm.hotBox, tm.at) &&
      (tm.state.title ?? "").includes("Asia › Korea › Seoul") &&
      tmLeft.hot === 0,
    { ...tm, tmLeft },
  );

  /** 포인터 아래 맨 위 요소가 강조된 그림인지. */
  const hotUnder = (at) =>
    pub.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.closest("[data-chart-hot]") != null,
      at,
    );
  // 5. gauge — 값 호 (두 번째 칠 path) 의 시작 쪽 · 값 밖 트랙 · 가운데. 화면 좌표는 스크롤한 다음 잰다.
  await chartOf("gauge").scrollIntoViewIfNeeded();
  await pub.waitForTimeout(300);
  const gp = await chartOf("gauge").evaluate((el) => {
    const [track, value] = [
      ...el.querySelectorAll("g[data-chart-family] path[fill-rule='evenodd']"),
    ];
    const box = track.getBBox();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.width / 2;
    const R = box.width / 2 - 1.5;
    const svg = track.ownerSVGElement;
    const screen = (deg) => {
      const pt = svg.createSVGPoint();
      pt.x = cx + R * Math.sin((deg * Math.PI) / 180);
      pt.y = cy - R * Math.cos((deg * Math.PI) / 180);
      const inValue = value.isPointInFill(pt);
      const s = pt.matrixTransform(track.getScreenCTM());
      return { x: s.x, y: s.y, inValue };
    };
    const c = svg.createSVGPoint();
    c.x = cx;
    c.y = cy;
    const centre = c.matrixTransform(track.getScreenCTM());
    return {
      start: screen(-110),
      track: screen(115),
      centre: { x: centre.x, y: centre.y },
    };
  });
  const gaugeAt = async (at) => {
    await pub.mouse.move(at.x, at.y);
    await pub.waitForTimeout(400);
    return { ...(await read(chartOf("gauge"))), under: await hotUnder(at) };
  };
  const gStart = await gaugeAt(gp.start);
  await chartOf("gauge").screenshot({ path: `${OUT}/gauge-hover.png` });
  const gTrack = await gaugeAt(gp.track);
  const gCentre = await gaugeAt(gp.centre);
  await leave("pareto");
  const gLeft = await read(chartOf("gauge"));
  record(
    "5. Publish gauge — the value arc start (far from 12 o'clock) is hit and brightens the arc under the pointer; the track past the value and the centre do not brighten; leaving restores",
    gp.start.inValue &&
      !gp.track.inValue &&
      gStart.tooltip === "value" &&
      gStart.hot === 1 &&
      lit(gStart) &&
      gStart.under &&
      gTrack.hot === 0 &&
      gCentre.hot === 0 &&
      gLeft.hot === 0,
    { gp, gStart, gTrack, gCentre, gLeft },
  );

  // 7. waffle — 칸 12 개를 고르게 골라 차례로 가리킨다.
  const waffle = chartOf("waffle");
  await waffle.scrollIntoViewIfNeeded();
  await pub.waitForTimeout(300);
  const cellPoints = await waffle.evaluate((el) => {
    const cells = [...el.querySelectorAll("g[data-chart-family] path")]
      .map((m) => m.getBoundingClientRect())
      .filter((b) => b.width > 4 && Math.abs(b.width - b.height) < 1);
    const step = Math.max(1, Math.floor(cells.length / 12));
    return cells
      .filter((_, i) => i % step === step - 1)
      .map((b) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 }));
  });
  const waffleHits = [];
  for (const at of cellPoints) {
    await pub.mouse.move(at.x, at.y);
    await pub.waitForTimeout(150);
    const s = await read(waffle);
    waffleHits.push({ tooltip: s.tooltip, hot: s.hot, under: await hotUnder(at) });
  }
  await waffle.screenshot({ path: `${OUT}/waffle-hover.png` });
  await leave("pareto");
  const wLeft = await read(waffle);
  const filled = waffleHits.filter((h) => h.tooltip !== null);
  record(
    "7. Publish waffle — every hovered cell is part of the brightened item (cell-shaped hit, overlapping item boxes), leaving restores",
    filled.length >= 8 &&
      filled.every((h) => h.under && h.hot > 0) &&
      new Set(filled.map((h) => h.tooltip)).size >= 3 &&
      wLeft.hot === 0,
    { waffleHits, wLeft },
  );

  // 6. chord — 마디 (호) 와 띠.
  const chordChart = chartOf("chord");
  const onGroup = await hoverInside("chord", (el) => {
    // 마디 호 = evenodd 고리 path (띠는 evenodd 가 아니다) — 가장 긴 호의 가운데 근처 안쪽 점.
    const rings = [
      ...el.querySelectorAll("g[data-chart-family] path[fill-rule='evenodd']"),
    ];
    const svg = rings[0].ownerSVGElement;
    const pt = svg.createSVGPoint();
    for (const ring of rings) {
      const box = ring.getBBox();
      for (let i = 0; i < 400; i++) {
        pt.x = box.x + ((i * 37) % 100) / 100 * box.width;
        pt.y = box.y + ((i * 61) % 100) / 100 * box.height;
        if (ring.isPointInFill(pt)) {
          const s = pt.matrixTransform(ring.getScreenCTM());
          return { x: s.x, y: s.y };
        }
      }
    }
    return null;
  });
  const onRibbon = await hoverInside("chord", (el) => {
    // 띠 = evenodd 가 아닌 path. 첫 띠의 출발 끝 (path 첫 점) 에서 원 가운데로 조금 들어간 자리.
    const ribbon = [
      ...el.querySelectorAll("g[data-chart-family] path[data-chart-focus]"),
    ].find((m) => m.getAttribute("fill-rule") !== "evenodd");
    const svg = ribbon.ownerSVGElement;
    const [, x0, y0] = /^M\s*([\d.-]+)[ ,]([\d.-]+)/.exec(
      ribbon.getAttribute("d"),
    );
    const box = ribbon.getBBox();
    const pt = svg.createSVGPoint();
    for (let t = 0.04; t < 0.5; t += 0.02) {
      pt.x = Number(x0) + (box.x + box.width / 2 - Number(x0)) * t;
      pt.y = Number(y0) + (box.y + box.height / 2 - Number(y0)) * t;
      if (ribbon.isPointInFill(pt)) {
        const s = pt.matrixTransform(ribbon.getScreenCTM());
        return { x: s.x, y: s.y };
      }
    }
    return null;
  });
  await leave("pareto");
  const chordLeft = await read(chordChart);
  record(
    "6. Publish chord — hovering a group keeps its ribbons and neighbours, hovering a ribbon near its end keeps that ribbon and its two groups (0.3 for the rest), leaving restores",
    onGroup.state.tooltip?.startsWith("group-") &&
      onGroup.state.dimmed > 0 &&
      onGroup.state.opacities.join() === "0.3,1" &&
      onRibbon.state.tooltip?.startsWith("chord-") &&
      onRibbon.state.dimmed > 0 &&
      onRibbon.state.opacities.join() === "0.3,1" &&
      chordLeft.dimmed === 0 &&
      chordLeft.opacities.join() === "1",
    { onGroup, onRibbon, chordLeft },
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
