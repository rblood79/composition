#!/usr/bin/env node
// Chart reaviz 대조 7차 live — 1 · 2 · 3번 (사용자 결정 2026-11-30, headed Chrome).
//   1. Canvas — gauge · pie · radial · radar (기준선) · radial (기준선) 이 그려진다 (page error 0, 캡처)
//   2. 패널 — radar · radial 에 기준선 칸 (Reference Lines), pie 에는 없음
//   3. Publish — pie 조각 hover: 가리킨 조각만 밝기 filter (`[data-chart-active-arc]`) · radial 은 키보드로 연 범주의 링
//   4. Publish — radar 기준선 = 원 (path, 기준선 토큰 · 파선 · 이름표), radial 기준선 = 방사선 (line)
//   5. Publish — gauge 가운데 숫자가 세어 올라 (마지막 값보다 작은 수가 보임) 마지막 값으로 끝난다
//   6. Publish — animation 을 끄면 숫자가 처음부터 마지막 값이고 움직이지 않는다 (Codex 판독 — 세는 도중 끄기는
//      Publish 가 실시간 편집을 받지 않아 browser 테스트가 맡는다)
//   7. Publish — 누적 설정이 남은 radar 의 기준선 원 = 누적 없는 radar 의 원 (Codex 판독)
//   8. Publish — 0 아래 radar 기준선은 그리지 않고 radar 가 기준선 없을 때와 같다 (Codex 판독)
//   9. Publish — family 진입 fade 가 그려진 그림에 한 번 (gauge · sankey — 전에는 gauge 는 0 번, 늦은 종류는 빈 장면)
//   10. Publish — fade 중 방향키로 가리켜도 그림 층이 그대로이고 fade 가 이어진다 (Codex 판독)
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-7th-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/chart-7th-live";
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
// family 진입 fade 기록 — Publish 창에서 그림 층 (`[data-chart-family]`) 에 걸린 animate 호출.
await context.addInitScript(() => {
  window.__fadeLog = [];
  const orig = Element.prototype.animate;
  Element.prototype.animate = function (...args) {
    if (this.hasAttribute?.("data-chart-family"))
      window.__fadeLog.push({
        type: this.getAttribute("data-chart-family"),
        children: this.childElementCount,
      });
    return orig.apply(this, args);
  };
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const REF_RADAR = [{ value: 50, label: "Goal", lineType: "dashed" }];
const REF_RADIAL = [{ value: 25, label: "Quarter" }];
const CASES = [
  {
    name: "gauge",
    chartType: "gauge",
    props: {
      isAnimationActive: true,
      animationBegin: 0,
      animationDuration: 4000,
    },
  },
  { name: "pie", chartType: "pie", props: { showTooltip: true } },
  { name: "radial", chartType: "radial", props: { showTooltip: true } },
  {
    name: "radar-ref",
    chartType: "radar",
    props: { referenceLines: REF_RADAR },
  },
  {
    name: "radial-ref",
    chartType: "radial",
    props: { referenceLines: REF_RADIAL },
  },
  // 누적 설정이 남은 radar — 원 크기가 누적 없는 radar 와 같아야 한다 (Codex 판독 — DOM 만 누적 범위였다).
  // 0 아래 기준선 — 그리지 않고 값 범위 · 눈금도 기준선 없는 radar 와 같다 (Codex 판독).
  {
    name: "radar-neg",
    chartType: "radar",
    props: {
      referenceLines: [{ value: -30, label: "Neg" }],
      gridLine: "dashed",
      showAxis: true,
    },
  },
  {
    name: "radar-plain",
    chartType: "radar",
    props: { gridLine: "dashed", showAxis: true },
  },
  {
    name: "sankey-anim",
    chartType: "sankey",
    props: {
      isAnimationActive: true,
      animationBegin: 0,
      animationDuration: 600,
      sourceField: "from",
      targetField: "to",
      metric: "value",
      data: [
        { from: "Search", to: "Signup", value: 40 },
        { from: "Ads", to: "Signup", value: 25 },
        { from: "Signup", to: "Paid", value: 30 },
      ],
    },
  },
  {
    name: "radar-stacked",
    chartType: "radar",
    props: { referenceLines: REF_RADAR, stackType: "stacked" },
  },
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart 7th live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const canvas = await page.evaluate((cases) => {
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
    const charts = () =>
      [...ws.root.domInputs.values()].filter(
        (r) => ws.root.typeOf(r) === "Chart",
      );
    const out = [];
    for (const c of cases) {
      ws.selectRecords([]);
      const before = new Set(charts().map((r) => r.id));
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx(), "Chart").command);
      const chart = charts().find((r) => !before.has(r.id));
      const props = {
        chartType: set(c.chartType),
        showLegend: set(false),
        // 호 · 조각 path 만 재도록 값 이름표를 끈다 (원형 바깥 이름표 선은 호가 아니다).
        showValueLabels: set(false),
      };
      for (const [key, value] of Object.entries(c.props))
        props[key] = set(value);
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: chart.sourceId }],
          props,
        }),
      );
      out.push({
        name: c.name,
        id: chart.id,
        sourceId: chart.sourceId,
        geometry: ws.root.getGeometry([chart.id]).get(chart.id),
      });
    }
    ws.selectRecords([]);
    return out;
  }, CASES);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  // Canvas 아래쪽 차트 (radar · radial 기준선) — 휠로 내려 캡처.
  await page.mouse.move(700, 500);
  for (let k = 1; k <= 4; k++) {
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/1-canvas-${k}.png` });
  }
  record(
    "1. Canvas — five charts draw (capture 1-canvas.png)",
    canvas.length === CASES.length &&
      canvas.every((c) => c.geometry?.width > 0) &&
      errors.length === 0,
    canvas.map((c) => ({ name: c.name, w: c.geometry?.width })),
  );

  await page
    .getByRole("button", { name: "Design", exact: true })
    .first()
    .click();
  await page.waitForTimeout(600);
  const panelOf = async (name) => {
    const id = canvas.find((c) => c.name === name).id;
    await page.evaluate(
      (recordId) =>
        window.__COMPOSITION_CATALOG__.workspace.selectRecords([recordId]),
      id,
    );
    await page.waitForTimeout(700);
    return page.evaluate(() =>
      /Add reference line|기준선 추가|Reference line/i.test(
        document.body.innerText,
      ),
    );
  };
  const panel = {};
  for (const name of ["radar-ref", "radial", "pie"])
    panel[name] = await panelOf(name);
  await page.screenshot({ path: `${OUT}/2-panel-radar.png` });
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  record(
    "2. Panel — Reference Lines on radar · radial, not on pie",
    panel["radar-ref"] && panel.radial && !panel.pie,
    panel,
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
  // 5. gauge 숫자 — 처음 보일 때부터 짧은 간격으로 읽는다.
  await pub.waitForFunction(
    () => document.querySelector("text[data-chart-count-to]"),
    null,
    { timeout: 60000 },
  );
  // 10. fade 중 방향키 — 그림 층이 그대로이고 fade 가 이어진다 (Codex 판독).
  await pub.evaluate(() => {
    window.__layer = document.querySelector("g[data-chart-family='gauge']");
    window.__layer
      .closest(".react-aria-Chart")
      .querySelector("[data-chart-targets]")
      ?.focus();
  });
  await pub.keyboard.press("ArrowRight");
  await pub.waitForTimeout(150);
  const keyed = await pub.evaluate(() => {
    const now = document.querySelector("g[data-chart-family='gauge']");
    return {
      same: now === window.__layer,
      animations: now.getAnimations().length,
      opacity: Number(getComputedStyle(now).opacity),
    };
  });
  record(
    "10. Publish — arrow key during the entrance fade keeps the layer and the fade",
    keyed.same && keyed.animations === 1 && keyed.opacity < 1,
    keyed,
  );
  const counted = await pub.evaluate(async () => {
    const el = document.querySelector("text[data-chart-count-to]");
    const to = el.getAttribute("data-chart-count-to");
    const seen = [];
    const t0 = performance.now();
    while (performance.now() - t0 < 5500) {
      seen.push(
        el.isConnected
          ? el.textContent
          : document.querySelector("text[data-chart-count-to]")?.textContent,
      );
      await new Promise((r) => setTimeout(r, 100));
    }
    return { to, seen };
  });
  const nums = counted.seen.map((t) =>
    Number(String(t).replace(/[^\d.-]/g, "")),
  );
  record(
    "5. Publish — gauge number counts up and ends on the value",
    nums.some((v) => v < Number(counted.to)) &&
      counted.seen[counted.seen.length - 1] === counted.to &&
      nums.every((v, i) => i === 0 || v >= nums[i - 1]),
    { to: counted.to, seen: [...new Set(counted.seen)].slice(0, 30) },
  );

  // 6. animation 끄기 — builder 에서 끈 뒤 Publish 를 새로 연다 (Publish 는 연 때의 사본이라 실시간 편집을
  //   받지 않는다 — 세는 도중 끄는 경우는 `chartCount.browser.test.tsx` 가 실제 다시 그리기로 본다).
  const gaugeSource = canvas.find((c) => c.name === "gauge").sourceId;
  await page.evaluate((sourceId) => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
      h.commands.setFields({
        targets: [{ kind: "node", id: sourceId }],
        props: { isAnimationActive: { kind: "set", value: false } },
      }),
    );
  }, gaugeSource);
  await page.waitForTimeout(500);
  const popup2 = context.waitForEvent("page", { timeout: 30000 });
  await page.bringToFront();
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub2 = await popup2;
  pub2.on("pageerror", (e) => errors.push(`publish2: ${e.message}`));
  await pub2.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  await pub2.waitForFunction(
    () => document.querySelector("text[data-chart-count-to]"),
    null,
    { timeout: 60000, polling: 16 },
  );
  const still = await pub2.evaluate(async () => {
    const read = () => document.querySelector("text[data-chart-count-to]");
    const to = read().getAttribute("data-chart-count-text");
    const seen = [];
    const t0 = performance.now();
    while (performance.now() - t0 < 2000) {
      seen.push(read().textContent);
      await new Promise((r) => setTimeout(r, 16));
    }
    return { to, texts: [...new Set(seen)], samples: seen.length };
  });
  await pub2.close();
  await pub.bringToFront();
  record(
    "6. Publish — with animation off the number is final from the first paint and never moves",
    still.texts.length === 1 && still.texts[0] === still.to,
    still,
  );

  for (let i = 0; i < CASES.length; i++) {
    await pub.evaluate(
      (index) =>
        document
          .querySelectorAll(".react-aria-Chart")
          [index].scrollIntoView({ block: "center" }),
      i,
    );
    await pub.waitForFunction(
      (index) =>
        document
          .querySelectorAll(".react-aria-Chart")
          [index].querySelectorAll("svg path, svg line").length > 0,
      i,
      { timeout: 20000 },
    );
    await pub.waitForTimeout(900);
  }

  // 3. hover — pie 조각에 포인터, radial 은 키보드.
  const chartAt = (name) => CASES.findIndex((c) => c.name === name);
  await pub.evaluate(
    (index) =>
      document
        .querySelectorAll(".react-aria-Chart")
        [index].scrollIntoView({ block: "center" }),
    chartAt("pie"),
  );
  await pub.waitForTimeout(400);
  const sector = pub
    .locator(".react-aria-Chart")
    .nth(chartAt("pie"))
    .locator(".recharts-pie-sector path")
    .nth(1);
  const sb = await sector.boundingBox();
  // 조각의 상자 가운데가 조각 밖일 수 있다 — 조각 path 위의 점을 찾는다.
  const point = await sector.evaluate((p) => {
    const len = p.getTotalLength();
    const svg = p.ownerSVGElement;
    for (let k = 1; k < 40; k++) {
      const a = p.getPointAtLength((len * k) / 40);
      const b = p.getPointAtLength((len * ((k + 20) % 40)) / 40);
      const m = svg.createSVGPoint();
      m.x = (a.x + b.x) / 2;
      m.y = (a.y + b.y) / 2;
      if (p.isPointInFill(m)) {
        const r = svg.getBoundingClientRect();
        return { x: r.left + m.x, y: r.top + m.y };
      }
    }
    return null;
  });
  await pub.mouse.move(
    point?.x ?? sb.x + sb.width / 2,
    point?.y ?? sb.y + sb.height / 2,
  );
  await pub.waitForTimeout(600);
  const pieHover = await pub.evaluate((index) => {
    const chart = document.querySelectorAll(".react-aria-Chart")[index];
    const active = chart.querySelectorAll("[data-chart-active-arc]");
    const g = active[0];
    const id = /#([^"')]+)/.exec(g?.getAttribute("filter") ?? "")?.[1];
    return {
      active: active.length,
      sectors: chart.querySelectorAll(".recharts-pie-sector path").length,
      filter: id ? document.getElementById(id)?.tagName : null,
      tooltip: !!chart.querySelector(".react-aria-Chart-tooltip"),
    };
  }, chartAt("pie"));
  await pub.screenshot({ path: `${OUT}/3-publish-pie-hover.png` });
  await pub.mouse.move(5, 5);
  await pub.evaluate((index) => {
    const chart = document.querySelectorAll(".react-aria-Chart")[index];
    chart.scrollIntoView({ block: "center" });
    chart.querySelector('svg[role="application"]')?.focus();
  }, chartAt("radial"));
  await pub.keyboard.press("ArrowRight");
  await pub.waitForTimeout(600);
  const radialHover = await pub.evaluate((index) => {
    const chart = document.querySelectorAll(".react-aria-Chart")[index];
    return {
      active: chart.querySelectorAll("[data-chart-active-arc]").length,
      rings: chart.querySelectorAll("path.recharts-radial-bar-sector").length,
    };
  }, chartAt("radial"));
  await pub.screenshot({ path: `${OUT}/3-publish-radial-hover.png` });
  record(
    "3. Publish — hover brightens only the pointed arc (pie one slice · radial the category ring)",
    pieHover.active === 1 &&
      pieHover.filter?.toLowerCase() === "filter" &&
      radialHover.active > 0 &&
      radialHover.active < radialHover.rings,
    { pieHover, radialHover },
  );

  // 4. 기준선.
  const refs = await pub.evaluate(
    ([radar, radial]) => {
      const at = (i) => document.querySelectorAll(".react-aria-Chart")[i];
      const circle = at(radar).querySelector(
        "path[stroke*='--chart-reference']",
      );
      const spoke = at(radial).querySelector(
        "line[stroke*='--chart-reference']",
      );
      const texts = (i) =>
        [...at(i).querySelectorAll("svg text")].map((t) => t.textContent);
      return {
        circle: circle
          ? {
              arcs: (circle.getAttribute("d").match(/A/g) ?? []).length,
              dash: circle.getAttribute("stroke-dasharray"),
              stroke: getComputedStyle(circle).stroke,
              fill: circle.getAttribute("fill"),
            }
          : null,
        spoke: spoke
          ? {
              len: Math.hypot(
                spoke.x2.baseVal.value - spoke.x1.baseVal.value,
                spoke.y2.baseVal.value - spoke.y1.baseVal.value,
              ),
              stroke: getComputedStyle(spoke).stroke,
            }
          : null,
        radarLabel: texts(radar).includes("Goal"),
        radialLabel: texts(radial).includes("Quarter"),
      };
    },
    [chartAt("radar-ref"), chartAt("radial-ref")],
  );
  await pub.evaluate(
    (index) =>
      document
        .querySelectorAll(".react-aria-Chart")
        [index].scrollIntoView({ block: "center" }),
    chartAt("radar-ref"),
  );
  await pub.waitForTimeout(300);
  await pub.screenshot({ path: `${OUT}/4-publish-radar-ref.png` });
  await pub.evaluate(
    (index) =>
      document
        .querySelectorAll(".react-aria-Chart")
        [index].scrollIntoView({ block: "center" }),
    chartAt("radial-ref"),
  );
  await pub.waitForTimeout(300);
  await pub.screenshot({ path: `${OUT}/4-publish-radial-ref.png` });
  record(
    "4. Publish — radar reference = dashed circle with label · radial reference = spoke with label",
    refs.circle?.arcs === 2 &&
      refs.circle.dash === "6 4" &&
      refs.circle.fill === "none" &&
      refs.circle.stroke !== "none" &&
      refs.radarLabel &&
      refs.spoke?.len > 10 &&
      refs.radialLabel,
    refs,
  );
  const rings = await pub.evaluate(
    ([a, b]) =>
      [a, b].map((i) => {
        const chart = document.querySelectorAll(".react-aria-Chart")[i];
        const circle = chart.querySelector("path[stroke*='--chart-reference']");
        const r = Number(
          /A\s*([\d.]+)/.exec(circle?.getAttribute("d") ?? "")?.[1],
        );
        return r;
      }),
    [chartAt("radar-ref"), chartAt("radar-stacked")],
  );
  await pub.evaluate(
    (index) =>
      document
        .querySelectorAll(".react-aria-Chart")
        [index].scrollIntoView({ block: "center" }),
    chartAt("radar-stacked"),
  );
  await pub.waitForTimeout(300);
  await pub.screenshot({ path: `${OUT}/7-publish-radar-stacked.png` });
  record(
    "7. Publish — radar with a leftover stackType: reference circle = the unstacked radar's circle",
    rings[0] > 0 && Math.abs(rings[0] - rings[1]) < 0.5,
    { unstacked: rings[0], stacked: rings[1] },
  );
  const neg = await pub.evaluate(
    ([a, b]) => {
      const at = (i) => document.querySelectorAll(".react-aria-Chart")[i];
      const shape = (i) =>
        [...at(i).querySelectorAll("svg path, svg text")]
          .map((el) => el.getAttribute("d") ?? el.textContent)
          .join("|");
      return {
        refs: at(a).querySelectorAll("[stroke*='--chart-reference']").length,
        label: [...at(a).querySelectorAll("svg text")].some(
          (t) => t.textContent === "Neg",
        ),
        same: shape(a) === shape(b),
      };
    },
    [chartAt("radar-neg"), chartAt("radar-plain")],
  );
  record(
    "8. Publish — a radar reference below 0 is not drawn and leaves the radar exactly as without it",
    neg.refs === 0 && !neg.label && neg.same,
    neg,
  );
  const fades = await pub.evaluate(() => window.__fadeLog);
  record(
    "9. Publish — family entrance fade runs once on the drawn chart (gauge · sankey)",
    ["gauge", "sankey"].every(
      (t) =>
        fades.filter((f) => f.type === t).length === 1 &&
        fades.find((f) => f.type === t).children > 2,
    ),
    fades,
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
