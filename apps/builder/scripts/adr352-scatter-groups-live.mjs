#!/usr/bin/env node
// adr352-scatter-groups-live.mjs — ADR-352 산점도의 가리킴 강조 (날짜 묶음) 의 live 확인.
// 실제 Builder 에 Scatter 셋을 팔레트로 놓는다 —
//   dated   : x 를 날짜 열 · 시간축으로 바꾼 것 (새 차트의 시작 값 `hoverStyle: spotlight` · `tooltipPlacement: top` 그대로)
//   numeric : 놓은 그대로 (숫자 x 의 표본 데이터)
//   plain   : dated 와 같은 데이터에 `hoverStyle: default`
// Publish 창에서 포인터를 올려 안내선 · 날짜 배지 · 가리킨 점의 표식 · 점 구름의 흐림 · 툴팁을 재고, Builder 패널의
// 「Hover Style」 · 「Tooltip Placement」 칸이 보이는 조건을 본다. Canvas 는 가리킴이 없다 — 한 장을 같이 찍는다.
//
// 사용: BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr352-scatter-groups-live.mjs --out <dir>
//        인증: apps/builder/scripts/.auth-session.json (없으면 ADR352_AUTH_STATE)
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium, webkit } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : fallback;
};
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const OUT = resolve(arg("out", ".agent/runs/adr352-scatter-groups"));
mkdirSync(OUT, { recursive: true });
const authPath =
  process.env.ADR352_AUTH_STATE ??
  resolve("apps/builder/scripts/.auth-session.json");
if (!existsSync(authPath)) {
  console.error(`인증 파일 없음: ${authPath} (ADR352_AUTH_STATE 로 지정)`);
  process.exit(2);
}
// 참조 카드의 본문 자리 (688 × 344) 와 같은 크기.
const SIZE = { width: 688, height: 344 };
// 참조 `scatter-default` 와 같은 모양의 데이터 — 주 단위 24 시점 × 두 계열 (값은 임의).
const DAY = 86_400_000;
const START = Date.UTC(2026, 4, 18);
const DATED = Array.from({ length: 24 }, (_, i) => {
  const date = new Date(START + i * 7 * DAY).toISOString().slice(0, 10);
  return [
    { date, signups: 150 + ((i * 53) % 190), series: "Organic" },
    { date, signups: 110 + ((i * 37) % 150), series: "Referral" },
  ];
}).flat();

// 선택 · 레이어 확인의 데이터 — 행 key 와 레이어 필드를 더한 것, 그리고 기둥이 점보다 좁은 하루 단위 120 시점.
const KEYED = DATED.map((row, i) => ({
  ...row,
  id: `r${i}`,
  plan: 140 + ((i * 29) % 120),
}));
const DENSE = Array.from({ length: 120 }, (_, i) => {
  const date = new Date(START + i * DAY).toISOString().slice(0, 10);
  return [
    { id: `o${i}`, date, signups: 150 + ((i * 53) % 190), series: "Organic" },
    { id: `f${i}`, date, signups: 110 + ((i * 37) % 150), series: "Referral" },
  ];
}).flat();
// 겹친 점 누르기 — 선 차트의 두 계열이 같은 값.
const SAME = ["Jan", "Feb", "Mar", "Apr"].flatMap((category, i) => [
  { id: `a${i}`, category, value: 20 + i * 10, series: "A" },
  { id: `b${i}`, category, value: 20 + i * 10, series: "B" },
]);
// `ADR352_BROWSER=webkit` 이면 WebKit (점 구름 흐림이 SVG filter 인 이유가 WebKit 이다).
const browser = await (
  process.env.ADR352_BROWSER === "webkit" ? webkit : chromium
).launch({ headless: true });
const context = await browser.newContext({
  storageState: loadStorageState(authPath, new URL(url).origin),
  viewport: { width: 1680, height: 1050 },
  deviceScaleFactor: 2,
  locale: "en-US",
  timezoneId: "UTC",
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.setDefaultTimeout(30000);

await page.goto(`${url}/dashboard`);
await page
  .getByRole("button", { name: /new project/i })
  .first()
  .click();
const nameBox = page.getByRole("textbox", { name: /project name/i });
await nameBox.waitFor();
await nameBox.fill("zz-adr352-scatter-groups");
await nameBox.press("Enter");
await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
await page.waitForLoadState("load");
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
await page.waitForTimeout(1000);

const search = page.getByRole("searchbox", { name: "Search components" });
if (!(await search.isVisible().catch(() => false))) {
  await page.keyboard.press("Alt+Digit2");
  await page.waitForTimeout(500);
}
const chartIds = () =>
  page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return [...ws.root.domInputs.values()]
      .filter((r) => ws.root.typeOf(r) === "Chart")
      .map((r) => r.sourceId);
  });
async function place(props) {
  const before = new Set(await chartIds());
  await search.fill("Scatter Chart");
  await page.waitForTimeout(400);
  await page
    .locator("button.list-item")
    .filter({ hasText: /^Scatter Chart$/i })
    .first()
    .click();
  await page.waitForFunction((n) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return (
      [...ws.root.domInputs.values()].filter(
        (r) => ws.root.typeOf(r) === "Chart",
      ).length > n
    );
  }, before.size);
  const id = (await chartIds()).find((x) => !before.has(x));
  const started = await page.evaluate(
    ([id, size, props]) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const set = (value) => ({ kind: "set", value });
      ws.selectRecords([]);
      const own = ws.runtime.graph.getEntry(id)?.props ?? {};
      const bare = (v) =>
        v && typeof v === "object" && "kind" in v ? v.value : v;
      // 새 차트가 실은 시작 값 (바꾸기 전).
      const started = {
        dimensionScale: bare(own.dimensionScale),
        hoverStyle: bare(own.hoverStyle),
        tooltipPlacement: bare(own.tooltipPlacement),
        gridFade: bare(own.gridFade),
      };
      ws.execute(
        commands.setFields({
          targets: [{ kind: "node", id }],
          sizing: { width: set(size.width), height: set(size.height) },
          props: Object.fromEntries(
            Object.entries({
              isAnimationActive: false,
              showTooltip: true,
              ...props,
            }).map(([k, v]) => [k, set(v)]),
          ),
        }),
      );
      return started;
    },
    [id, SIZE, props],
  );
  return { id, started };
}

const TIME_PROPS = {
  data: DATED,
  dimension: "date",
  metric: "signups",
  color: "series",
  dimensionScale: "time",
};
const CHARTS = [
  ["dated", TIME_PROPS],
  [
    "numeric",
    {
      data: [1, 2, 3, 4, 5, 6].flatMap((x) => [
        { category: x, value: 10 + ((x * 7) % 19), series: "A" },
        { category: x + 0.5, value: 6 + ((x * 11) % 23), series: "B" },
      ]),
      dimensionScale: "category",
    },
  ],
  ["plain", { ...TIME_PROPS, hoverStyle: "default" }],
];
const KEY_PROPS = { ...TIME_PROPS, selectionMode: "single", idKey: "id" };
const EXTRA = [
  ["keyed", { ...KEY_PROPS, data: KEYED }],
  [
    "lineLayer",
    {
      ...TIME_PROPS,
      data: KEYED,
      layers: [{ id: "L1", type: "line", value: "plan" }],
    },
  ],
  [
    "barLayer",
    {
      ...TIME_PROPS,
      data: KEYED,
      layers: [{ id: "L1", type: "bar", value: "plan" }],
    },
  ],
  ["fresh", {}],
  ["dense", { ...KEY_PROPS, data: DENSE }],
  [
    "overlap",
    {
      data: SAME,
      chartType: "line",
      // (놓은 것은 Scatter 라 시간 스케일이 실려 있다 — 범주 x 로 바꾼다.)
      dimensionScale: "category",
      dimension: "category",
      metric: "value",
      color: "series",
      selectionMode: "single",
      idKey: "id",
    },
  ],
];
const placed = {};
for (const [name, props] of [...CHARTS, ...EXTRA])
  placed[name] = await place(props);
console.log(
  `시작 값 ${JSON.stringify(Object.fromEntries(Object.entries(placed).map(([k, v]) => [k, v.started])))}`,
);
await page.waitForTimeout(800);
await page.screenshot({ path: join(OUT, "canvas.png") });

// ── 패널: 칸이 보이는 조건 ─────────────────────────────────────────────────────
const panelLabels = async (id) => {
  await page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const record = [...ws.root.domInputs.values()].find(
      (r) => r.sourceId === id,
    );
    ws.selectRecords([record.id]);
  }, id);
  await page.waitForTimeout(400);
  if (!(await page.getByRole("tab", { name: /^Property$/ }).count()))
    await page
      .getByRole("button", { name: /^Design$/ })
      .first()
      .click();
  await page.waitForTimeout(700);
  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  const section = panel
    .locator("button[aria-expanded]")
    .filter({ hasText: /^Behavior$/ })
    .first();
  if (await section.count()) {
    await section.scrollIntoViewIfNeeded();
    if ((await section.getAttribute("aria-expanded")) === "false")
      await section.click();
    await page.waitForTimeout(500);
  }
  const text = (await panel.innerText()).split("\n").map((s) => s.trim());
  return {
    hoverStyle: text.includes("Hover Style"),
    tooltipPlacement: text.includes("Tooltip Placement"),
  };
};
const panels = {};
for (const [name] of [...CHARTS, ...EXTRA]) {
  panels[name] = await panelLabels(placed[name].id);
  if (name === "dated")
    await page.screenshot({ path: join(OUT, "panel-dated.png") });
}
await page.evaluate(() =>
  window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
);
console.log(`패널 ${JSON.stringify(panels)}`);

// ── Publish: 가리키기 ───────────────────────────────────────────────────────────
const opened = context.waitForEvent("page");
await page
  .getByRole("button", { name: /^(Preview|미리보기)$/ })
  .first()
  .click();
const pub = await opened;
await pub.waitForURL(/\/publish\//, { timeout: 20000 });
pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
await pub.waitForFunction(
  (n) => document.querySelectorAll(".react-aria-Chart").length === n,
  CHARTS.length + EXTRA.length,
  { timeout: 30000 },
);
await pub.waitForFunction(
  () => document.querySelectorAll("[data-chart-scatter-series]").length > 0,
);
await pub.waitForTimeout(800);

const measure = (chart) =>
  chart.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const rel = (node) => {
      const b = node.getBoundingClientRect();
      return {
        x: +(b.x - box.x).toFixed(1),
        y: +(b.y - box.y).toFixed(1),
        w: +b.width.toFixed(1),
        h: +b.height.toFixed(1),
      };
    };
    const all = (selector) => [...el.querySelectorAll(selector)];
    const surface = el.querySelector("[data-chart-targets]");
    const pill = el.querySelector("[data-chart-spotlight-pill]");
    const tip = el.querySelector(".react-aria-Chart-tooltip");
    return {
      pointing: surface?.hasAttribute("data-chart-pointing") ?? false,
      cloud: all("[data-chart-scatter-series]").map((path) => {
        const style = getComputedStyle(path);
        return { opacity: Number(style.opacity), filter: style.filter };
      }),
      blur: all("filter[id$='-point-blur'] feGaussianBlur").map((node) =>
        node.getAttribute("stdDeviation"),
      ),
      guide: all("[data-chart-spotlight-guide]").map(rel),
      glyphs: all("[data-chart-active-glyph]").map(rel),
      points: all("[data-chart-active-point]").map((point) => ({
        ...rel(point),
        r: point.getAttribute("r"),
        ring: point.getAttribute("stroke-width"),
        stroke: getComputedStyle(point).stroke,
      })),
      surface: getComputedStyle(el).backgroundColor,
      pill: pill
        ? {
            text: pill.getAttribute("data-chart-pill-text"),
            ...rel(pill),
            hiddenTicks: all(".chart-decoration-back text, svg text")
              .filter((tick) => tick.style.opacity === "0")
              .map((tick) => ({ text: tick.textContent, ...rel(tick) })),
          }
        : null,
      tooltip: tip
        ? { text: tip.innerText.replace(/\s+/g, " ").trim(), ...rel(tip) }
        : null,
    };
  });

const rows = {};
for (const [i, [name]] of CHARTS.entries()) {
  const chart = pub.locator(".react-aria-Chart").nth(i);
  await chart.scrollIntoViewIfNeeded();
  await pub.mouse.move(2, 2);
  await pub.waitForTimeout(300);
  await chart.screenshot({ path: join(OUT, `${name}-rest.png`) });
  const rest = await measure(chart);
  const box = await chart.boundingBox();
  // 그린 점 하나의 자리 (계열 0 의 가운데쯤 점) — 점 path 의 `M` 은 점마다 셋 (점 · 고리 바깥 · 고리 안쪽).
  const dot = await chart.evaluate((el) => {
    const path = el.querySelector('[data-chart-scatter-series="0"]');
    const origin = el.getBoundingClientRect();
    const svg = path.ownerSVGElement.getBoundingClientRect();
    const moves = [
      ...path.getAttribute("d").matchAll(/M\s*(-?[\d.]+)[ ,](-?[\d.]+)/g),
    ].filter((_, k) => k % 3 === 0);
    const m = moves[Math.floor(moves.length / 2)];
    // (점의 왼쪽 끝 + 반지름 4.)
    return {
      x: Number(m[1]) + 4 + svg.x - origin.x,
      y: Number(m[2]) + svg.y - origin.y,
      count: moves.length,
    };
  });
  // ① 점 위 ② 같은 x 의 그림 영역 위쪽 (점에서 떨어진 자리).
  await pub.mouse.move(box.x + dot.x, box.y + dot.y, { steps: 4 });
  await pub.waitForTimeout(400);
  await chart.screenshot({ path: join(OUT, `${name}-hover.png`) });
  const onDot = await measure(chart);
  await pub.mouse.move(box.x + dot.x, box.y + 70, { steps: 3 });
  await pub.waitForTimeout(400);
  const away = await measure(chart);
  await pub.mouse.move(2, 2);
  await pub.waitForTimeout(400);
  const left = await measure(chart);
  rows[name] = { dot, rest, onDot, away, left };
  console.log(JSON.stringify({ name, dot, onDot, away }));
}

// ── Publish: 선택 (키보드 · 누르기) · 레이어 ────────────────────────────────────
const nthOf = (name) =>
  pub
    .locator(".react-aria-Chart")
    .nth([...CHARTS, ...EXTRA].findIndex(([own]) => own === name));
// (레이어를 얹은 Scatter 는 scene host 가 그린다 — 계열 표시 속성이 없어 흐림 묶음의 점 path 를 읽는다.)
const dotsAt = (chart, si) =>
  chart.evaluate((el, si) => {
    const series = el.querySelector(`[data-chart-scatter-series="${si}"]`);
    const paths = series
      ? [series]
      : [
          ...el.querySelectorAll(
            "path[data-chart-spotlight-dim], [data-chart-spotlight-dim] path",
          ),
        ];
    const origin = el.getBoundingClientRect();
    const svg = paths[0].ownerSVGElement.getBoundingClientRect();
    return paths
      .flatMap((path) => [
        ...path.getAttribute("d").matchAll(/M\s*(-?[\d.]+)[ ,](-?[\d.]+)/g),
      ])
      .filter((_, k) => k % 3 === 0)
      .map((m) => ({
        x: Number(m[1]) + 4 + svg.x - origin.x,
        y: Number(m[2]) + svg.y - origin.y,
      }));
  }, si);
const selectedNames = (chart) =>
  chart.evaluate((el) =>
    [...el.querySelectorAll("[role='option'][aria-selected='true']")].map(
      (option) => option.textContent,
    ),
  );
const extra = {};
{
  const chart = nthOf("keyed");
  await chart.scrollIntoViewIfNeeded();
  await pub.mouse.move(2, 2);
  const dots = [await dotsAt(chart, 0), await dotsAt(chart, 1)];
  await chart.locator("[data-chart-targets]").focus();
  await pub.keyboard.press("Home");
  await pub.waitForTimeout(400);
  await chart.screenshot({ path: join(OUT, "keyed-key1.png") });
  const first = await measure(chart);
  await pub.keyboard.press("ArrowRight");
  await pub.waitForTimeout(400);
  await chart.screenshot({ path: join(OUT, "keyed-key2.png") });
  const second = await measure(chart);
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(500);
  await chart.screenshot({ path: join(OUT, "keyed-selected.png") });
  extra.keyed = {
    dots: [dots[0][0], dots[1][0]],
    first,
    second,
    selected: await selectedNames(chart),
  };
  await pub.evaluate(() => document.activeElement?.blur());
  // 고른 뒤 다른 날짜를 가리킨다 — 선택 밖 점의 활성점은 neutral 이어야 한다.
  const later = (await dotsAt(chart, 0)).at(-3);
  const box = await chart.boundingBox();
  await pub.mouse.move(box.x + later.x, box.y + 70, { steps: 4 });
  await pub.waitForTimeout(400);
  await chart.screenshot({ path: join(OUT, "keyed-unselected-hover.png") });
  extra.keyed.unselectedFills = await chart.evaluate((el) =>
    [...el.querySelectorAll("[data-chart-active-point]")].map((point) =>
      point.getAttribute("fill"),
    ),
  );
  await pub.mouse.move(2, 2);
}
{
  const chart = nthOf("dense");
  await chart.scrollIntoViewIfNeeded();
  const dots = await dotsAt(chart, 0);
  const box = await chart.boundingBox();
  const picked = [];
  for (const i of [31, 60, 97]) {
    await pub.mouse.click(box.x + dots[i].x, box.y + dots[i].y);
    await pub.waitForTimeout(400);
    picked.push({
      want: `${DENSE[i * 2].date}, Organic ${DENSE[i * 2].signups}`,
      got: await selectedNames(chart),
    });
  }
  await chart.screenshot({ path: join(OUT, "dense-selected.png") });
  extra.dense = { gap: dots[1].x - dots[0].x, picked };
}
{
  const chart = nthOf("overlap");
  await chart.scrollIntoViewIfNeeded();
  const at = await chart.evaluate((el) => {
    const dot = [...el.querySelectorAll(".recharts-line-curve")].at(-1);
    const origin = el.getBoundingClientRect();
    const svg = dot.ownerSVGElement.getBoundingClientRect();
    const point = dot.getPointAtLength(0);
    return { x: point.x + svg.x - origin.x, y: point.y + svg.y - origin.y };
  });
  const box = await chart.boundingBox();
  await pub.mouse.click(box.x + at.x, box.y + at.y);
  await pub.waitForTimeout(500);
  await chart.screenshot({ path: join(OUT, "overlap-selected.png") });
  extra.overlap = { at, selected: await selectedNames(chart) };
  await pub.mouse.move(2, 2);
  await chart.locator("[data-chart-targets]").focus();
  const halos = () =>
    chart.evaluate((el) =>
      [...el.querySelectorAll("[data-chart-active-halo]")].map((halo) =>
        halo.getAttribute("fill"),
      ),
    );
  await pub.keyboard.press("Home");
  await pub.waitForTimeout(400);
  extra.overlap.first = await halos();
  await pub.keyboard.press("ArrowRight");
  await pub.waitForTimeout(400);
  await chart.screenshot({ path: join(OUT, "overlap-key2.png") });
  extra.overlap.second = await halos();
  await pub.evaluate(() => document.activeElement?.blur());
}
for (const name of ["lineLayer", "barLayer"]) {
  const chart = nthOf(name);
  await chart.scrollIntoViewIfNeeded();
  await pub.mouse.move(2, 2);
  await pub.waitForTimeout(300);
  await chart.screenshot({ path: join(OUT, `${name}-rest.png`) });
  const dots = await dotsAt(chart, 0);
  const box = await chart.boundingBox();
  const m = dots[Math.floor(dots.length / 2)];
  await pub.mouse.move(box.x + m.x, box.y + m.y, { steps: 4 });
  await pub.waitForTimeout(400);
  await chart.screenshot({ path: join(OUT, `${name}-hover.png`) });
  extra[name] = {
    paths: await chart.evaluate(
      (el) => el.querySelectorAll("[data-chart-family] path").length,
    ),
    state: await measure(chart),
  };
  await pub.mouse.move(2, 2);
}
console.log(
  JSON.stringify({
    keyed: {
      dots: extra.keyed.dots,
      first: extra.keyed.first.glyphs,
      second: extra.keyed.second.glyphs,
      selected: extra.keyed.selected,
    },
    dense: extra.dense,
    lineLayer: extra.lineLayer.paths,
    barLayer: extra.barLayer.paths,
  }),
);

// ── 판정 ────────────────────────────────────────────────────────────────────────
const failed = [];
const check = (label, pass, detail) => {
  console.log(`${pass ? "PASS" : "FAIL"} ${label}`);
  if (!pass) failed.push({ label, detail });
};
const near = (a, b, tolerance = 1.5) => Math.abs(a - b) <= tolerance;
for (const name of ["dated", "numeric"])
  check(
    `${name} 시작 값 — 새 Scatter 는 hoverStyle spotlight · tooltipPlacement top · gridFade`,
    placed[name].started.hoverStyle === "spotlight" &&
      placed[name].started.tooltipPlacement === "top" &&
      placed[name].started.gridFade === true,
    placed[name].started,
  );
check(
  "패널 — Hover Style 은 셋 다, Tooltip Placement 는 날짜 묶음 (dated) 만",
  panels.dated.hoverStyle &&
    panels.numeric.hoverStyle &&
    panels.plain.hoverStyle &&
    panels.dated.tooltipPlacement &&
    !panels.numeric.tooltipPlacement &&
    !panels.plain.tooltipPlacement,
  panels,
);
for (const name of ["dated", "numeric", "plain"]) {
  const { rest, left } = rows[name];
  check(
    `${name} 가리키기 전 · 떠난 뒤 — 흐림 · 표식 · 안내선 · 배지 없음`,
    [rest, left].every(
      (state) =>
        !state.pointing &&
        state.cloud.every((c) => c.opacity === 1 && c.filter === "none") &&
        state.glyphs.length === 0 &&
        state.guide.length === 0 &&
        state.pill === null,
    ),
    { rest, left },
  );
}
{
  const { dot, onDot, away } = rows.dated;
  check("dated — 점 24 개 × 두 계열", dot.count === 24, dot);
  for (const [label, state] of [
    ["점 위", onDot],
    ["점에서 떨어진 자리", away],
  ]) {
    const guide = state.guide[0];
    check(
      `dated ${label} — 안내선 하나 (1px) 가 그 날짜의 x 에 선다`,
      state.guide.length === 1 &&
        guide.w === 1 &&
        near(guide.x + guide.w / 2, dot.x, 1),
      { guide, dot },
    );
    check(
      `dated ${label} — 두 계열의 표식 · 활성점 (반지름 5 · 바탕색 테두리 2)`,
      state.glyphs.length === 2 &&
        state.points.length === 2 &&
        state.points.every(
          (point) =>
            point.r === "5" &&
            point.ring === "2" &&
            point.stroke === state.surface,
        ) &&
        // 표식의 바깥 지름 = (고리 반지름 8 + 두께 1) × 2 × 1.35.
        state.glyphs.every((glyph) => near(glyph.w, 18 * 1.35, 1)),
      { glyphs: state.glyphs, points: state.points, surface: state.surface },
    );
    check(
      `dated ${label} — 점 구름이 0.5 로 옅고 2px 흐려진다`,
      state.pointing &&
        state.cloud.length === 2 &&
        state.cloud.every(
          (c) => c.opacity === 0.5 && c.filter.includes("point-blur"),
        ) &&
        state.blur.join() === "2",
      { cloud: state.cloud, blur: state.blur },
    );
    const pill = state.pill;
    const tick = pill?.hiddenTicks[0];
    check(
      `dated ${label} — 날짜 배지 (「월 일」) 가 안내선 아래 축 자리에 선다`,
      pill !== null &&
        /^[A-Z][a-z]{2} \d{1,2}$/.test(pill.text) &&
        pill.h === 32 &&
        near(pill.x + pill.w / 2, dot.x, 1.5) &&
        (tick === undefined ||
          near(pill.y + pill.h / 2, tick.y + tick.h / 2, 2)),
      pill,
    );
    check(
      `dated ${label} — 툴팁에 두 계열의 값이 같이 나오고 그림 영역 위에 선다`,
      state.tooltip !== null &&
        state.tooltip.text.includes("Organic") &&
        state.tooltip.text.includes("Referral") &&
        state.tooltip.y < 60,
      state.tooltip,
    );
  }
  check(
    "dated — 포인터의 세로 자리가 바뀌어도 툴팁 · 배지는 그대로다",
    onDot.tooltip &&
      away.tooltip &&
      near(onDot.tooltip.y, away.tooltip.y, 1) &&
      onDot.pill?.text === away.pill?.text,
    { on: onDot.tooltip, away: away.tooltip },
  );
}
{
  const { onDot, away } = rows.numeric;
  check(
    "numeric — 가리킨 점 하나만 커지고 구름이 흐려진다, 안내선 · 배지는 없다",
    onDot.glyphs.length === 1 &&
      onDot.points.length === 1 &&
      onDot.pointing &&
      onDot.cloud.every((c) => c.opacity === 0.5) &&
      onDot.guide.length === 0 &&
      onDot.pill === null &&
      onDot.tooltip !== null,
    onDot,
  );
  check(
    "numeric — 점에서 떨어진 자리는 아무것도 가리키지 않는다",
    !away.pointing && away.glyphs.length === 0 && away.tooltip === null,
    away,
  );
}
{
  const { onDot, away } = rows.plain;
  check(
    "plain (Default) — 점 하나의 툴팁만, 흐림 · 표식 · 안내선 · 배지 없음",
    onDot.tooltip !== null &&
      !onDot.tooltip.text.includes("Referral") &&
      !onDot.pointing &&
      onDot.cloud.every((c) => c.opacity === 1 && c.filter === "none") &&
      onDot.glyphs.length === 0 &&
      onDot.guide.length === 0 &&
      onDot.pill === null &&
      onDot.blur.length === 0 &&
      away.tooltip === null,
    { onDot, away },
  );
}

{
  const { dots, first, second, selected } = extra.keyed;
  const center = (g) => ({ x: g.x + g.w / 2, y: g.y + g.h / 2 });
  const on = (state, dot) =>
    state.glyphs.length === 1 &&
    state.points.length === 2 &&
    near(center(state.glyphs[0]).x, dot.x, 1) &&
    near(center(state.glyphs[0]).y, dot.y, 1);
  check(
    "keyed — 키보드: 활성점은 둘, 표식은 가리킨 점에만 (→ 로 다음 계열에 옮는다)",
    on(first, dots[0]) && on(second, dots[1]),
    extra.keyed,
  );
  check(
    "keyed — Enter 는 표식이 선 점 (Referral) 을 고른다",
    selected.length === 1 &&
      selected[0] === `${DATED[1].date}, Referral ${DATED[1].signups}`,
    selected,
  );
}
check(
  "dense — 기둥이 점보다 좁아도 (간격 < 지름) 누른 점이 골라진다",
  extra.dense.gap < 8 &&
    extra.dense.picked.every((p) => p.got.length === 1 && p.got[0] === p.want),
  extra.dense,
);
check(
  "패널 — 레이어를 얹은 날짜 Scatter 에는 Tooltip Placement 칸이 없다 (Hover Style 은 있다)",
  ["lineLayer", "barLayer"].every(
    (name) => panels[name].hoverStyle && !panels[name].tooltipPlacement,
  ),
  { lineLayer: panels.lineLayer, barLayer: panels.barLayer },
);
check(
  "keyed · dense — Tooltip Placement 칸이 있다",
  panels.keyed.tooltipPlacement && panels.dense.tooltipPlacement,
  { keyed: panels.keyed, dense: panels.dense },
);
check(
  "keyed — 고른 뒤 다른 날짜의 활성점은 neutral",
  extra.keyed.unselectedFills.length === 2 &&
    extra.keyed.unselectedFills.every((f) => f.includes("--chart-others")),
  extra.keyed.unselectedFills,
);
check(
  "overlap — 선 차트 키보드: 둘레 원은 가리킨 계열 하나",
  extra.overlap.first.length === 1 && extra.overlap.second.length === 1,
  extra.overlap,
);
check(
  "overlap — 값이 같은 두 계열의 점을 누르면 위에 그린 계열 (B) 이 골라진다",
  extra.overlap.selected.length === 1 &&
    /(^|, )B( |$)/.test(extra.overlap.selected[0]),
  extra.overlap,
);
for (const name of ["lineLayer", "barLayer"])
  check(
    `${name} — 묶지 않는다: 점 하나의 표식, 안내선 · 배지 없음`,
    extra[name].state.glyphs.length === 1 &&
      extra[name].state.guide.length === 0 &&
      extra[name].state.pill === null,
    extra[name],
  );

{
  const chart = nthOf("fresh");
  await chart.scrollIntoViewIfNeeded();
  await pub.mouse.move(2, 2);
  const dots = await dotsAt(chart, 0);
  const box = await chart.boundingBox();
  await pub.mouse.move(box.x + dots[3].x, box.y + dots[3].y, { steps: 4 });
  await pub.waitForTimeout(400);
  await chart.screenshot({ path: join(OUT, "fresh-hover.png") });
  const state = await measure(chart);
  check(
    "fresh — 놓은 그대로의 Scatter: 시간 스케일 · 날짜 8 개 · 가리키면 날짜 묶음 (두 계열)",
    placed.fresh.started.dimensionScale === "time" &&
      dots.length === 8 &&
      state.guide.length === 1 &&
      state.glyphs.length === 2 &&
      /^[A-Z][a-z]{2} \d{1,2}$/.test(state.pill?.text ?? "") &&
      panels.fresh.tooltipPlacement,
    { started: placed.fresh.started, dots: dots.length, state },
  );
  await pub.mouse.move(2, 2);
}

writeFileSync(
  join(OUT, "scatter-groups.json"),
  `${JSON.stringify({ at: new Date().toISOString(), url, placed, panels, rows, extra, failed, errors }, null, 1)}\n`,
);
if (failed.length) console.log(`실패 ${JSON.stringify(failed)}`);
console.log(
  `실패 ${failed.length} · page error ${errors.length} → ${join(OUT, "scatter-groups.json")}`,
);
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
