#!/usr/bin/env node
// Chart hover live — 남은 family 종류 강조 · 값 라벨 범례 흐리기 (사용자 2026-12-01 「1, 2 진행」, headed Chrome).
//   1. Canvas — dumbbell · candlestick · slope · stream · ridgeline · bar (값 라벨 · 범례) 가 그려진다
//   2. Publish dumbbell — 연결선 가운데를 가리키면 그 줄의 선 · 두 점이 밝아지고, 포인터 아래 맨 위 요소가 강조된 `line`
//   3. Publish candlestick — 봉을 가리키면 심지 · 몸통이 밝아진다, 벗어나면 돌아온다
//   4. Publish slope — 선의 ¼ 자리 (가운데 점에서 먼 곳) 를 가리켜도 그 선이 맞고 포인터 아래가 강조된 그림
//   5. Publish stream — 열을 가리키면 그 자리에 점선 안내선 (`4 4` · 1px), 벗어나면 없다
//   6. Publish ridgeline — 윗 줄 자리로 솟은 봉우리를 가리키면 그 봉우리가 밝아진다
//   7. Publish bar — 범례 둘째 항목을 가리키면 다른 시리즈의 값 라벨이 0.3, 그 시리즈 라벨은 1, 벗어나면 돌아온다
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-hover-lines-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/chart-hover-lines-live";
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

const DUMBBELL = [
  ["Seoul", 3.2, 4.6],
  ["Busan", 2.1, 2.6],
  ["Daegu", 1.9, 2.2],
  ["Incheon", 2.3, 3.1],
].map(([region, before, after]) => ({ region, before, after }));
const CANDLE = Array.from({ length: 12 }, (_, i) => {
  const open = 100 + Math.sin(i) * 8;
  const close = open + (i % 3 === 0 ? -4 : 5);
  return {
    date: `2026-11-${String(i + 1).padStart(2, "0")}`,
    open,
    close,
    high: Math.max(open, close) + 3,
    low: Math.min(open, close) - 3,
  };
});
const SLOPE = [
  ["Alpha", 18, 31],
  ["Beta", 27, 22],
  ["Gamma", 12, 16],
  ["Delta", 35, 29],
].flatMap(([brand, a, b]) => [
  { period: "2025", brand, share: a },
  { period: "2026", brand, share: b },
]);
const STREAM = ["W1", "W2", "W3", "W4", "W5", "W6"].flatMap((week, w) =>
  ["Rock", "Jazz", "Pop"].map((genre, g) => ({
    week,
    genre,
    hours: 10 + ((w * 7 + g * 5) % 13),
  })),
);
const RIDGE = ["North", "South", "East", "West"].flatMap((region, r) =>
  Array.from({ length: 40 }, (_, i) => ({
    region,
    hours: 20 + r * 3 + Math.sin(i * 1.7 + r) * 8 + (i % 5),
  })),
);
const BAR = ["Mon", "Tue", "Wed", "Thu"].flatMap((day, d) =>
  ["A", "B", "C"].map((team, t) => ({ day, team, sales: 10 + d * 4 + t * 6 })),
);

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart hover lines live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const geometry = await page.evaluate(
    ([dumbbell, candle, slope, stream, ridge, bar]) => {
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
          chartType: set("dumbbell"),
          dimension: set("region"),
          startField: set("before"),
          endField: set("after"),
          data: set(dumbbell),
        }),
        insert({
          chartType: set("candlestick"),
          dimension: set("date"),
          openField: set("open"),
          highField: set("high"),
          lowField: set("low"),
          metric: set("close"),
          data: set(candle),
        }),
        insert({
          chartType: set("slope"),
          dimension: set("period"),
          color: set("brand"),
          metric: set("share"),
          data: set(slope),
        }),
        insert({
          chartType: set("stream"),
          dimension: set("week"),
          color: set("genre"),
          metric: set("hours"),
          data: set(stream),
        }),
        insert({
          chartType: set("ridgeline"),
          dimension: set("region"),
          metric: set("hours"),
          data: set(ridge),
        }),
        insert({
          chartType: set("bar"),
          dimension: set("day"),
          color: set("team"),
          metric: set("sales"),
          showLegend: set(true),
          showValueLabels: set(true),
          data: set(bar),
        }),
      ];
      ws.selectRecords([]);
      return made.map((c) => ws.root.getGeometry([c.id]).get(c.id));
    },
    [DUMBBELL, CANDLE, SLOPE, STREAM, RIDGE, BAR],
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  record(
    "1. Canvas — dumbbell · candlestick · slope · stream · ridgeline · bar draw (capture 1-canvas.png)",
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
  const cdp = await context.newCDPSession(pub);
  await pub.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  const FAMILY = ["dumbbell", "candlestick", "slope", "stream", "ridgeline"];
  await pub.waitForFunction(
    (types) =>
      types.every((t) =>
        document.querySelector(`g[data-chart-family='${t}']`),
      ) && document.querySelector("[data-chart-legend-key]"),
    FAMILY,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(800);

  const chartOf = (type) =>
    type === "bar"
      ? pub
          .locator(".react-aria-Chart")
          .filter({ has: pub.locator("[data-chart-legend-key]") })
          .filter({ hasNot: pub.locator("g[data-chart-family]") })
          .first()
      : pub
          .locator(".react-aria-Chart")
          .filter({ has: pub.locator(`g[data-chart-family='${type}']`) })
          .first();
  const read = (chart) =>
    chart.evaluate((el) => {
      const hot = [...el.querySelectorAll("[data-chart-hot]")];
      return {
        tooltip:
          el
            .querySelector("[data-chart-target]")
            ?.getAttribute("data-chart-target") ?? null,
        hot: hot.length,
        hotTags: hot.map((m) => m.tagName).sort(),
        filterSlopes: hot.map((m) => {
          const id = /#([^)]+)\)/.exec(m.getAttribute("filter") ?? "")?.[1];
          return (
            el
              .querySelector(`filter[id="${id}"] feFuncR`)
              ?.getAttribute("slope") ?? null
          );
        }),
        guide: (() => {
          const g = el.querySelector(
            "[data-chart-interaction] line[stroke-dasharray]",
          );
          return g
            ? {
                dash: g.getAttribute("stroke-dasharray"),
                width: g.getAttribute("stroke-width"),
                cap: g.getAttribute("stroke-linecap"),
              }
            : null;
        })(),
      };
    });
  const leave = async (other) => {
    await chartOf(other).hover({ position: { x: 3, y: 3 } });
    await pub.waitForTimeout(400);
  };
  /** 차트 안의 한 자리 (화면 좌표를 고르는 함수 — 스크롤한 다음 잰다) 를 가리킨다. */
  const hoverAt = async (type, pick) => {
    const chart = chartOf(type);
    await chart.scrollIntoViewIfNeeded();
    await pub.waitForTimeout(300);
    const at = await chart.evaluate(pick);
    await pub.mouse.move(at.x, at.y);
    await pub.waitForTimeout(400);
    const s = await read(chart);
    const under = await pub.evaluate(({ x, y }) => {
      const e = document.elementFromPoint(x, y);
      const hot = e?.closest("[data-chart-hot]");
      return hot ? hot.tagName : null;
    }, at);
    // CDP 로 직접 찍는다 — Playwright 스크린샷 (element · page clip 둘 다) 은 찍는 동안 hover 가 풀린 화면이 남았다
    //   (하니스 함정 2026-12-01: 툴팁 · 강조 없는 그림).
    const box = await chart.boundingBox();
    const shot = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip: { ...box, scale: 1 },
    });
    writeFileSync(`${OUT}/${type}-hover.png`, Buffer.from(shot.data, "base64"));
    return { at, state: s, under };
  };
  const lit = (s) => s.hot >= 1 && s.filterSlopes.every((v) => v === "1.2");

  // 2. dumbbell — 가장 긴 연결선 (굵기 4 line) 의 가운데.
  const db = await hoverAt("dumbbell", (el) => {
    const lines = [...el.querySelectorAll("g[data-chart-family] line")]
      .filter((l) => l.getAttribute("stroke-width") === "4")
      .map((l) => l.getBoundingClientRect())
      .sort((a, b) => b.width - a.width);
    const b = lines[0];
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  await leave("candlestick");
  const dbLeft = await read(chartOf("dumbbell"));
  record(
    "2. Publish dumbbell — hovering the connector brightens that row's line and both dots; the topmost element under the pointer is the brightened line; leaving restores",
    db.state.tooltip?.startsWith("row-") &&
      db.state.hot === 3 &&
      lit(db.state) &&
      db.under === "line" &&
      dbLeft.hot === 0,
    { ...db, dbLeft },
  );

  // 3. candlestick — 가장 큰 몸통.
  const cd = await hoverAt("candlestick", (el) => {
    const bodies = [...el.querySelectorAll("g[data-chart-family] path")]
      .map((m) => m.getBoundingClientRect())
      .filter((b) => b.width > 3 && b.height > 3)
      .sort((a, b) => b.height - a.height);
    const b = bodies[0];
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  await leave("dumbbell");
  const cdLeft = await read(chartOf("candlestick"));
  record(
    "3. Publish candlestick — hovering a candle brightens its wick and body, leaving restores",
    cd.state.tooltip?.startsWith("candle-") &&
      cd.state.hotTags.includes("line") &&
      cd.state.hotTags.includes("path") &&
      lit(cd.state) &&
      cd.under !== null &&
      cdLeft.hot === 0,
    { ...cd, cdLeft },
  );

  // 4. slope — 선 (line 또는 path M..L..) 의 ¼ 자리. 다른 선과 6px 이상 떨어진 자리를 고른다.
  const sl = await hoverAt("slope", (el) => {
    const svg = el.querySelector("g[data-chart-family]").ownerSVGElement;
    const ctm = svg.getScreenCTM();
    const segs = [
      ...el.querySelectorAll("g[data-chart-family] line"),
    ]
      .filter((l) => l.getAttribute("stroke-width") !== "1")
      .map((l) => [
        [+l.getAttribute("x1"), +l.getAttribute("y1")],
        [+l.getAttribute("x2"), +l.getAttribute("y2")],
      ])
      .filter(([a, b]) => a[0] !== b[0]);
    const dist = (p, [a, b]) => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const t = Math.max(
        0,
        Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)),
      );
      return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
    };
    for (const s of segs) {
      const p = [
        s[0][0] + (s[1][0] - s[0][0]) * 0.25,
        s[0][1] + (s[1][1] - s[0][1]) * 0.25,
      ];
      if (segs.some((o) => o !== s && dist(p, o) < 6)) continue;
      const pt = svg.createSVGPoint();
      pt.x = p[0];
      pt.y = p[1];
      const q = pt.matrixTransform(ctm);
      return { x: q.x, y: q.y };
    }
    return null;
  });
  await leave("dumbbell");
  const slLeft = await read(chartOf("slope"));
  record(
    "4. Publish slope — hovering a quarter of the way along a line (far from its middle) hits that line and brightens its line and dots; leaving restores",
    sl.state.tooltip?.startsWith("item-") &&
      sl.state.hot === 3 &&
      lit(sl.state) &&
      sl.under !== null &&
      slLeft.hot === 0,
    { ...sl, slLeft },
  );

  // 4b. slope 교차점 — 두 선이 만나는 자리. 포인터 아래 맨 위 요소 (보이는 선) 가 밝아진 선이어야 한다.
  const cross = await hoverAt("slope", (el) => {
    const svg = el.querySelector("g[data-chart-family]").ownerSVGElement;
    const segs = [...el.querySelectorAll("g[data-chart-family] line")]
      .filter((l) => l.getAttribute("stroke-width") !== "1")
      .map((l) => ["x1", "y1", "x2", "y2"].map((k) => +l.getAttribute(k)))
      .filter(([x1, , x2]) => x1 !== x2);
    for (const [ax, ay, bx, by] of segs)
      for (const [cx, cy, dx, dy] of segs) {
        if (ax === cx && ay === cy) continue;
        const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
        if (Math.abs(den) < 1e-9) continue;
        const s = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den;
        const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
        if (s <= 0.1 || s >= 0.9 || u <= 0.1 || u >= 0.9) continue;
        const pt = svg.createSVGPoint();
        pt.x = ax + (bx - ax) * s;
        pt.y = ay + (by - ay) * s;
        const q = pt.matrixTransform(svg.getScreenCTM());
        return { x: q.x, y: q.y };
      }
    return null;
  });
  await leave("dumbbell");
  record(
    "4b. Publish slope — at a crossing of two lines the line drawn on top is the one hit and brightened (the topmost element under the pointer is hot)",
    cross.at !== null &&
      cross.state.tooltip?.startsWith("item-") &&
      cross.under === "line",
    cross,
  );

  // 5. stream — 그림 가운데.
  const st = await hoverAt("stream", (el) => {
    const b = el
      .querySelector("g[data-chart-family] path")
      .getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  await leave("dumbbell");
  const stLeft = await read(chartOf("stream"));
  record(
    "5. Publish stream — hovering a column draws a dashed guide line (4 4, 1px, round caps) like the line and area charts, leaving removes it",
    st.state.tooltip?.startsWith("col-") &&
      st.state.guide?.dash === "4 4" &&
      st.state.guide?.width === "1" &&
      st.state.guide?.cap === "round" &&
      st.state.hot === 0 &&
      stLeft.guide === null,
    { ...st, stLeft },
  );

  // 6. ridgeline — 둘째 줄 면의 봉우리 (가장 위 점) 바로 아래.
  const rg = await hoverAt("ridgeline", (el) => {
    const areas = [
      ...el.querySelectorAll("g[data-chart-family] path[fill-opacity]"),
    ];
    const area = areas[1];
    const pts = [
      ...area.getAttribute("d").matchAll(/([\d.-]+),([\d.-]+)/g),
    ].map((m) => [+m[1], +m[2]]);
    const base = pts[0][1];
    const peak = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
    const prevBase = [
      ...areas[0].getAttribute("d").matchAll(/([\d.-]+),([\d.-]+)/g),
    ][0][2];
    const svg = area.ownerSVGElement;
    const pt = svg.createSVGPoint();
    pt.x = peak[0];
    pt.y = peak[1] + 3;
    const q = pt.matrixTransform(svg.getScreenCTM());
    return { x: q.x, y: q.y, aboveBand: peak[1] + 3 < +prevBase, base };
  });
  await leave("dumbbell");
  const rgLeft = await read(chartOf("ridgeline"));
  record(
    "6. Publish ridgeline — a peak rising into the row above is hit as its own ridge and brightens under the pointer; leaving restores",
    rg.at.aboveBand &&
      rg.state.tooltip === "ridge-1" &&
      lit(rg.state) &&
      rg.under !== null &&
      rgLeft.hot === 0,
    { ...rg, rgLeft },
  );

  // 7. bar — 범례 둘째 항목.
  const bar = chartOf("bar");
  await bar.scrollIntoViewIfNeeded();
  await pub.waitForTimeout(300);
  await bar.locator("[data-chart-legend-key]").nth(1).hover();
  await pub.waitForTimeout(500);
  const labelsOf = () =>
    bar.evaluate((el) => {
      const key = el
        .querySelectorAll("[data-chart-legend-key]")[1]
        .getAttribute("data-chart-legend-key");
      const op = (e) => {
        let o = 1;
        for (let n = e; n && n !== el; n = n.parentElement)
          o *= Number(getComputedStyle(n).opacity);
        return Math.round(o * 100) / 100;
      };
      return [...el.querySelectorAll(".recharts-label-list text")].map((t) => ({
        mine: t.closest(`.chart-key-${key}`) !== null,
        opacity: op(t),
      }));
    });
  const on = await labelsOf();
  await bar.screenshot({ path: `${OUT}/bar-legend-hover.png` });
  await leave("dumbbell");
  const off = await labelsOf();
  record(
    "7. Publish bar — hovering the second legend item dims the other series' value labels to 0.3 and keeps its own at 1; leaving restores",
    on.length === 12 &&
      on.filter((l) => l.mine).length === 4 &&
      on.every((l) => l.opacity === (l.mine ? 1 : 0.3)) &&
      off.every((l) => l.opacity === 1),
    { on, off },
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
