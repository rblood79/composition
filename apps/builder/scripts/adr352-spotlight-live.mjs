#!/usr/bin/env node
// adr352-spotlight-live.mjs — ADR-352 Phase 1-C (가리킴 강조 `hoverStyle: spotlight` · 위쪽 고정 툴팁) 의 live 확인.
// 실제 Builder 에 Line · Area · Bar · Pie 를 팔레트로 놓고 (새 차트의 시작 값 그대로) Publish 창에서 포인터를 올려
//   · 저장 값 (새 차트가 `hoverStyle: spotlight` · `tooltipPlacement: top` 으로 시작하는지)
//   · 가리키기 전 · 가리킨 뒤 화면
//   · 계산된 불투명도 · 다시 긋는 선 · 가리킨 점 · 조각 이동 거리 · 툴팁 자리
// 를 남긴다. Canvas 는 가리킴이 없다 — 가리키기 전 화면과 같은지 한 장을 같이 찍는다.
//
// 사용: BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr352-spotlight-live.mjs --out <dir>
//        인증: apps/builder/scripts/.auth-session.json (없으면 ADR352_AUTH_STATE)
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : fallback;
};
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const OUT = resolve(arg("out", ".agent/runs/adr352-spotlight"));
mkdirSync(OUT, { recursive: true });
const authPath =
  process.env.ADR352_AUTH_STATE ??
  resolve("apps/builder/scripts/.auth-session.json");
if (!existsSync(authPath)) {
  console.error(`인증 파일 없음: ${authPath} (ADR352_AUTH_STATE 로 지정)`);
  process.exit(2);
}
const SIZE = { width: 520, height: 300 };

const browser = await chromium.launch({ headless: true });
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
await nameBox.fill("zz-adr352-spotlight");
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
async function place(label) {
  const before = new Set(await chartIds());
  await search.fill(label);
  await page.waitForTimeout(400);
  await page
    .locator("button.list-item")
    .filter({ hasText: new RegExp(`^${label}$`, "i") })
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
  return page.evaluate(
    ([id, size]) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const set = (value) => ({ kind: "set", value });
      ws.selectRecords([]);
      const own = ws.runtime.graph.getEntry(id)?.props ?? {};
      const bare = (v) =>
        v && typeof v === "object" && "kind" in v ? v.value : v;
      // 새 차트가 실은 시작 값 (바꾸기 전).
      const started = {
        hoverStyle: bare(own.hoverStyle),
        tooltipPlacement: bare(own.tooltipPlacement),
      };
      ws.execute(
        commands.setFields({
          targets: [{ kind: "node", id }],
          sizing: { width: set(size.width), height: set(size.height) },
          props: { isAnimationActive: set(false), showTooltip: set(true) },
        }),
      );
      return started;
    },
    [id, SIZE],
  );
}

const CHARTS = [
  ["line", "Line Chart"],
  ["area", "Area Chart"],
  ["bar", "Bar Chart"],
  ["pie", "Pie Chart"],
];
const started = {};
for (const [name, label] of CHARTS) started[name] = await place(label);
console.log(`시작 값 ${JSON.stringify(started)}`);
await page.waitForTimeout(800);
await page.screenshot({ path: join(OUT, "canvas.png") });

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
  CHARTS.length,
  { timeout: 30000 },
);
await pub.waitForFunction(
  () => document.querySelectorAll(".recharts-line-curve").length > 0,
);
await pub.waitForTimeout(800);

const measure = (chart) =>
  chart.evaluate((el) => {
    const op = (node) => Number(getComputedStyle(node).opacity);
    const set = (selector) => [
      ...new Set([...el.querySelectorAll(selector)].map(op)),
    ];
    const frame = el.getBoundingClientRect();
    const tip = el.querySelector(".react-aria-Chart-tooltip");
    const tipBox = tip?.getBoundingClientRect();
    const arcs = [...el.querySelectorAll(".chart-spotlight-arc")].map((arc) => {
      const m = new DOMMatrixReadOnly(getComputedStyle(arc).transform);
      return {
        shift: +Math.hypot(m.m41, m.m42).toFixed(1),
        opacity: op(arc),
      };
    });
    return {
      line: set(".recharts-line-curve"),
      area: set(".recharts-area-curve, .recharts-area-area"),
      bar: set(".recharts-bar-rectangle").sort(),
      spotlightLines: el.querySelectorAll("[data-chart-spotlight-line]").length,
      activePoints: [...el.querySelectorAll("[data-chart-active-point]")].map(
        (dot) => Number(dot.getAttribute("r")),
      ),
      halos: [...el.querySelectorAll("[data-chart-active-halo]")].map((dot) =>
        Number(dot.getAttribute("r")),
      ),
      arcs,
      // 안내선 (실선 · 양 끝 흐림) · 범주 배지 · 배지가 가린 눈금 글자 · 점 테두리 (참조 재측정 2026-12-25).
      guide: [...el.querySelectorAll("[data-chart-spotlight-guide] rect")].map(
        (rect) => ({
          w: Number(rect.getAttribute("width")),
          h: Number(rect.getAttribute("height")),
        }),
      ),
      dashedGuide: el.querySelectorAll("[data-chart-interaction] line").length,
      pill: (() => {
        const pill = el.querySelector("[data-chart-spotlight-pill]");
        if (!pill) return null;
        const box = pill.getBoundingClientRect();
        const style = getComputedStyle(pill);
        // 배지가 가린 눈금 글자와의 세로 가운데 차 (배지는 그 글자의 자리에 선다) · 테마의 큰 그림자와 같은가 ·
        //   칸마다 창에 든 줄 (굴림 — 칸에는 값이 쌓여 있다).
        const under = [...el.querySelectorAll('text[data-chart-text="tick"]')]
          .filter((tick) => tick.style.opacity === "0")
          .map((tick) => tick.getBoundingClientRect())[0];
        const probe = document.createElement("div");
        probe.style.boxShadow = "var(--shadow-lg)";
        el.append(probe);
        const shadowLg = getComputedStyle(probe).boxShadow;
        probe.remove();
        const shown = [...pill.querySelectorAll("[data-chart-pill-col]")].map(
          (col) => {
            const win = col.getBoundingClientRect();
            const mid = win.top + win.height / 2;
            const row = [...col.querySelectorAll("[data-chart-pill-row]")].find(
              (own) => {
                const rect = own.getBoundingClientRect();
                return rect.top <= mid && rect.bottom >= mid;
              },
            );
            return {
              text: row?.textContent ?? null,
              rows: col.querySelectorAll("[data-chart-pill-row]").length,
              window: +win.height.toFixed(1),
            };
          },
        );
        return {
          text: pill.getAttribute("data-chart-pill-text"),
          tickDelta: under
            ? +(
                box.top +
                box.height / 2 -
                (under.top + under.height / 2)
              ).toFixed(1)
            : null,
          shadow: style.boxShadow,
          shadowIsLg: style.boxShadow === shadowLg && shadowLg !== "none",
          shown,
          top: +(box.top - frame.top).toFixed(1),
          center: +(box.left + box.width / 2 - frame.left).toFixed(1),
          height: +box.height.toFixed(1),
          inside:
            box.left >= frame.left - 0.5 && box.right <= frame.right + 0.5,
          bg: style.backgroundColor,
          color: style.color,
          font: `${style.fontSize}/${style.lineHeight} ${style.fontWeight}`,
          padX: style.paddingLeft,
          radius: style.borderRadius,
        };
      })(),
      hiddenTicks: [...el.querySelectorAll('text[data-chart-text="tick"]')]
        .filter((tick) => tick.style.opacity === "0")
        .map((tick) => tick.textContent),
      pointRings: [...el.querySelectorAll("[data-chart-active-point]")].map(
        (dot) => dot.getAttribute("stroke-width"),
      ),
      tooltip: tipBox
        ? {
            title: tip.firstElementChild?.textContent ?? null,
            top: +(tipBox.top - frame.top).toFixed(1),
            left: +(tipBox.left - frame.left).toFixed(1),
          }
        : null,
    };
  });

const rows = [];
for (const [i, [name]] of CHARTS.entries()) {
  const chart = pub.locator(".react-aria-Chart").nth(i);
  await chart.scrollIntoViewIfNeeded();
  await pub.mouse.move(2, 2);
  await pub.waitForTimeout(300);
  await chart.screenshot({ path: join(OUT, `${name}-rest.png`) });
  const rest = await measure(chart);
  const box = await chart.boundingBox();
  // 가리킬 자리 — 선 · 면 · 막대는 가운데쯤의 범주, 원형은 중심에서 오른쪽 위.
  const at =
    name === "pie"
      ? { x: box.x + box.width / 2 + 50, y: box.y + box.height / 2 - 30 }
      : { x: box.x + box.width * 0.55, y: box.y + box.height * 0.55 };
  await pub.mouse.move(at.x, at.y, { steps: 4 });
  await pub.waitForTimeout(400);
  await chart.screenshot({ path: join(OUT, `${name}-hover.png`) });
  const hover = await measure(chart);
  // 같은 범주에서 세로 자리만 바꾼다 — 위쪽 고정 툴팁은 그대로여야 한다.
  let moved = null;
  if (name !== "pie") {
    await pub.mouse.move(at.x, box.y + box.height * 0.3, { steps: 3 });
    await pub.waitForTimeout(300);
    moved = (await measure(chart)).tooltip;
  }
  rows.push({ name, rest, hover, moved });
  console.log(JSON.stringify({ name, hover, moved }));
}

// ── 판독 수리 확인 (2026-12-25): 종류를 바꿔 남은 키 · 툴팁을 끈 차트 · 막대 점의 색 · 원형의 전환 시간 ──────────
//   Builder 에서 값을 바꾸고 Publish 를 다시 연다 (Publish 창은 여는 순간의 사본이다).
const pieTransition = await pub
  .locator(".react-aria-Chart")
  .nth(3)
  .evaluate((el) => {
    const arc = el.querySelector(".chart-spotlight-arc");
    const style = arc ? getComputedStyle(arc) : null;
    return style
      ? {
          property: style.transitionProperty,
          duration: style.transitionDuration,
        }
      : null;
  });
// Pie 조각을 누른 뒤의 키보드 (기존 결함 — 누르면 초점이 body 로 빠져 방향키 · Escape 가 먹지 않았다).
const pieClick = await (async () => {
  const chart = pub.locator(".react-aria-Chart").nth(3);
  await chart.scrollIntoViewIfNeeded();
  const box = await chart.boundingBox();
  const at = { x: box.x + box.width / 2 + 50, y: box.y + box.height / 2 - 30 };
  await pub.mouse.move(2, 2);
  await pub.mouse.move(at.x, at.y, { steps: 4 });
  await pub.waitForTimeout(300);
  const read = () =>
    chart.evaluate((el) => ({
      focusInside: el.contains(document.activeElement),
      focus: document.activeElement?.tagName ?? null,
      title:
        el.querySelector(".react-aria-Chart-tooltip")?.firstElementChild
          ?.textContent ?? null,
      active: el.querySelectorAll("[data-chart-active-arc]").length,
    }));
  await pub.mouse.click(at.x, at.y);
  await pub.waitForTimeout(300);
  const clicked = await read();
  await pub.keyboard.press("ArrowRight");
  await pub.waitForTimeout(300);
  const stepped = await read();
  // (키를 쓴 뒤의 초점 테두리는 그림 상자의 것이어야 한다 — 누른 조각에 남지 않는다.)
  await chart.screenshot({ path: join(OUT, "pie-click-arrow.png") });
  await pub.keyboard.press("Escape");
  await pub.waitForTimeout(300);
  const escaped = await read();
  await chart.screenshot({ path: join(OUT, "pie-click-keys.png") });
  return { clicked, stepped, escaped };
})();
await pub.close();
const kept = await page.evaluate(() => {
  const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
  const set = (value) => ({ kind: "set", value });
  const ids = [...ws.root.domInputs.values()]
    .filter((r) => ws.root.typeOf(r) === "Chart")
    .map((r) => r.sourceId);
  const patch = (id, props) =>
    ws.execute(commands.setFields({ targets: [{ kind: "node", id }], props }));
  // line → radial (패널의 종류 변경과 같은 patch — `chartType` 만 쓴다).
  patch(ids[0], { chartType: set("radial") });
  // area: 툴팁 끔 + 선택 켬 (대상은 남는다).
  patch(ids[1], { showTooltip: set(false), selectionMode: set("single") });
  // bar: 범주색.
  patch(ids[2], { colorBy: set("category") });
  // pie → 축과 범례를 끈 line (그림 영역이 상자 바닥까지 — 배지가 상자 안에 남아야 한다, 독립 확인 2026-12-25).
  patch(ids[3], {
    chartType: set("line"),
    showAxis: set(false),
    showLegend: set(false),
  });
  const bare = (v) => (v && typeof v === "object" && "kind" in v ? v.value : v);
  const own = ws.runtime.graph.getEntry(ids[0])?.props ?? {};
  return {
    chartType: bare(own.chartType),
    hoverStyle: bare(own.hoverStyle),
    tooltipPlacement: bare(own.tooltipPlacement),
  };
});
await page.waitForTimeout(600);
const reopened = context.waitForEvent("page");
await page
  .getByRole("button", { name: /^(Preview|미리보기)$/ })
  .first()
  .click();
const pub2 = await reopened;
await pub2.waitForURL(/\/publish\//, { timeout: 20000 });
pub2.on("pageerror", (e) => errors.push(`publish2: ${e}`));
await pub2.waitForFunction(
  (n) => document.querySelectorAll(".react-aria-Chart").length === n,
  CHARTS.length,
  { timeout: 30000 },
);
await pub2.waitForFunction(
  () => document.querySelectorAll(".recharts-area-curve").length > 0,
);
await pub2.waitForTimeout(800);
const hoverAt = async (index, fx, fy, shot) => {
  const chart = pub2.locator(".react-aria-Chart").nth(index);
  await chart.scrollIntoViewIfNeeded();
  await pub2.mouse.move(2, 2);
  await pub2.waitForTimeout(200);
  const box = await chart.boundingBox();
  await pub2.mouse.move(box.x + box.width * fx, box.y + box.height * fy, {
    steps: 4,
  });
  await pub2.waitForTimeout(400);
  if (shot) await chart.screenshot({ path: join(OUT, shot) });
  return chart;
};
const radial = await (
  await hoverAt(0, 0.5, 0.2, "radial-left-keys-hover.png")
).evaluate((el) => {
  const frame = el.getBoundingClientRect();
  const tip = el.querySelector(".react-aria-Chart-tooltip");
  return {
    spotlightArcs: el.querySelectorAll(".chart-spotlight-arc").length,
    activeArcs: el.querySelectorAll("[data-chart-active-arc]").length,
    rules: el.querySelectorAll("[data-chart-spotlight-rules]").length,
    tooltipTop: tip
      ? +(tip.getBoundingClientRect().top - frame.top).toFixed(1)
      : null,
  };
});
const quiet = await (
  await hoverAt(1, 0.55, 0.55, "area-tooltip-off-hover.png")
).evaluate((el) => ({
  area: [
    ...new Set(
      [...el.querySelectorAll(".recharts-area-curve, .recharts-area-area")].map(
        (node) => Number(getComputedStyle(node).opacity),
      ),
    ),
  ],
  rules: el.querySelectorAll("[data-chart-spotlight-rules]").length,
  spotlightLines: el.querySelectorAll("[data-chart-spotlight-line]").length,
  active: el
    .querySelector("[data-chart-targets]")
    ?.getAttribute("aria-activedescendant"),
}));
const dotColor = async (fx, shot) =>
  (await hoverAt(2, fx, 0.6, shot)).evaluate((el) => {
    const dot = el.querySelector("[data-chart-active-point]");
    return dot
      ? {
          index: dot.getAttribute("data-chart-active-point"),
          fill: getComputedStyle(dot).fill,
          // (테두리 = 차트 바탕색 — 흰 고리가 아니다.)
          stroke: getComputedStyle(dot).stroke,
          surface: getComputedStyle(el).backgroundColor,
          title:
            el.querySelector(".react-aria-Chart-tooltip")?.firstElementChild
              ?.textContent ?? null,
        }
      : null;
  });
const barDots = [
  await dotColor(0.3, "bar-category-color-hover.png"),
  await dotColor(0.7),
];
const bare = await (
  await hoverAt(3, 0.5, 0.5, "line-no-axis-hover.png")
).evaluate((el) => {
  const pill = el.querySelector("[data-chart-spotlight-pill]");
  const frame = el.getBoundingClientRect();
  const box = pill?.getBoundingClientRect();
  return box
    ? {
        text: pill.getAttribute("data-chart-pill-text"),
        top: +(box.top - frame.top).toFixed(1),
        bottom: +(box.bottom - frame.top).toFixed(1),
        height: +frame.height.toFixed(1),
        ticks: el.querySelectorAll('text[data-chart-text="tick"]').length,
      }
    : null;
});
const repairs = { kept, pieTransition, pieClick, radial, quiet, barDots, bare };
console.log(`수리 확인 ${JSON.stringify(repairs)}`);

const find = (name) => rows.find((row) => row.name === name);
const failed = [];
const check = (label, pass, detail) => {
  if (!pass) failed.push({ label, detail });
};
for (const name of ["line", "area", "bar"]) {
  check(
    `${name} 시작 값`,
    started[name].hoverStyle === "spotlight" &&
      started[name].tooltipPlacement === "top",
    started[name],
  );
  const { hover, moved, rest } = find(name);
  check(`${name} 가리키기 전`, rest.spotlightLines === 0, rest);
  check(
    `${name} 툴팁 위쪽 고정`,
    hover.tooltip !== null &&
      moved !== null &&
      Math.abs(hover.tooltip.top - moved.top) < 1 &&
      hover.tooltip.top < 60,
    { hover: hover.tooltip, moved },
  );
}
for (const name of ["line", "area"]) {
  const { hover } = find(name);
  check(
    `${name} 안내선 · 배지 · 점`,
    hover.guide.length === 1 &&
      hover.guide[0].w === 1 &&
      hover.dashedGuide === 0 &&
      hover.pill !== null &&
      hover.pill.text === hover.tooltip?.title &&
      hover.pill.inside &&
      hover.pill.height === 32 &&
      hover.hiddenTicks.includes(hover.pill.text) &&
      // (참조와 같게 — 가린 눈금 글자의 자리 · 큰 그림자 · 창에 든 줄이 가리킨 이름.)
      hover.pill.tickDelta !== null &&
      Math.abs(hover.pill.tickDelta) < 1.5 &&
      hover.pill.shadowIsLg &&
      hover.pill.shown.length > 0 &&
      hover.pill.shown.every((col) => col.window === 24) &&
      hover.pill.shown.map((col) => col.text).join(" ") === hover.pill.text &&
      hover.pointRings.every((ring) => ring === null) &&
      hover.halos.length === 2,
    hover,
  );
}
check(
  "bar 배지 · 점 테두리 (둘레 원 · 안내선 없음)",
  find("bar").hover.pill !== null &&
    find("bar").hover.guide.length === 0 &&
    find("bar").hover.halos.length === 0 &&
    find("bar").hover.pointRings.every((ring) => ring === "2"),
  find("bar").hover,
);
check(
  "line 흐림 + 구간",
  find("line").hover.line.join() === "0.3" &&
    find("line").hover.spotlightLines === 2,
  find("line").hover,
);
check(
  "area 흐림 + 구간",
  find("area").hover.area.join() === "0.6" &&
    find("area").hover.spotlightLines === 2,
  find("area").hover,
);
check(
  "bar 흐림 + 끝 점",
  find("bar").hover.bar.join() === "0.3,1" &&
    find("bar").hover.activePoints.length === 2,
  find("bar").hover,
);
check("pie 시작 값", started.pie.hoverStyle === "spotlight", started.pie);
check(
  "pie 에는 배지 · 안내선 없음",
  find("pie").hover.pill === null && find("pie").hover.guide.length === 0,
  find("pie").hover.pill,
);
const arcs = find("pie").hover.arcs;
check(
  "pie 조각 이동 + 흐림",
  arcs.filter((arc) => arc.shift > 0).length === 1 &&
    arcs.filter((arc) => arc.shift === 0).every((arc) => arc.opacity === 0.4),
  arcs,
);

check(
  "종류 변경 뒤 키 보존",
  kept.chartType === "radial" &&
    kept.hoverStyle === "spotlight" &&
    kept.tooltipPlacement === "top",
  kept,
);
check(
  "radial 에 남은 키 미적용",
  radial.spotlightArcs === 0 &&
    radial.rules === 0 &&
    // (계열이 둘이라 가리킨 범주의 호는 고리마다 하나 — 기존 밝기 표시.)
    radial.activeArcs >= 1 &&
    radial.tooltipTop !== null,
  radial,
);
check(
  "툴팁 끈 area 는 흐려지지 않음",
  quiet.area.join() === "1" &&
    quiet.rules === 0 &&
    quiet.spotlightLines === 0 &&
    Boolean(quiet.active),
  quiet,
);
check(
  "bar 점 테두리 = 차트 바탕색",
  barDots.every((dot) => dot && dot.stroke === dot.surface),
  barDots,
);
check(
  "축 · 범례를 끈 line 의 배지가 차트 상자 안",
  bare !== null &&
    bare.ticks === 0 &&
    bare.top >= 0 &&
    bare.bottom <= bare.height + 0.5,
  bare,
);
check(
  "bar 범주색 점",
  barDots.every(Boolean) &&
    barDots[0].title !== barDots[1].title &&
    barDots[0].fill !== barDots[1].fill,
  barDots,
);
check(
  "pie 누른 뒤 키보드",
  pieClick.clicked.focus === "DIV" &&
    pieClick.stepped.focus === "DIV" &&
    pieClick.stepped.title !== pieClick.clicked.title &&
    pieClick.escaped.title === null &&
    pieClick.escaped.active === 0,
  pieClick,
);
check(
  "pie 전환 시간",
  pieTransition !== null &&
    pieTransition.property.includes("transform") &&
    pieTransition.duration.startsWith("0.12s"),
  pieTransition,
);

writeFileSync(
  join(OUT, "spotlight.json"),
  `${JSON.stringify({ at: new Date().toISOString(), url, started, rows, repairs, failed, errors }, null, 1)}\n`,
);
if (failed.length) console.log(`실패 ${JSON.stringify(failed)}`);
console.log(
  `실패 ${failed.length} · page error ${errors.length} → ${join(OUT, "spotlight.json")}`,
);
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
