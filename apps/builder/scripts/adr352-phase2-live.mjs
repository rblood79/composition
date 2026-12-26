#!/usr/bin/env node
// adr352-phase2-live.mjs — ADR-352 Phase 2 (상세 고정 · 범례 연결 · 새 설정) 의 live 확인. 실제 Builder 에 팔레트로 놓고
// 값을 저장한 뒤 Canvas · Publish 를 같이 찍고, Publish 에서 가리키기 · 누르기 · 키보드 · 좁은 창 · 확대를 확인한다.
// 사용: BUILDER_URL=http://localhost:5174 ADR352_AUTH_STATE=<file> node apps/builder/scripts/adr352-phase2-live.mjs --out <dir>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : fallback;
};
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const OUT = resolve(arg("out", ".agent/runs/adr352-phase2"));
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
await nameBox.fill("zz-adr352-phase2");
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

const DATA = {
  daily: Array.from({ length: 14 }, (_, i) => ({
    category: `2026-10-${String(i + 1).padStart(2, "0")}`,
    value: Math.round(40 * Math.sin(i / 2)) + (i % 3),
    cost: 10 + i,
  })),
  channels: [
    ["Organic", 4250],
    ["Paid", 3120],
    ["Referral", 1480],
    ["Partners", 860],
  ].map(([category, value]) => ({ category, value })),
  long: Array.from({ length: 16 }, (_, i) => ({
    category: `아주 긴 이름을 가진 정비 항목 번호 ${i + 1}`,
    value: 100 + i * 7,
  })),
};
// [이름, 팔레트 이름, 저장할 props]
const CHARTS = [
  [
    "line",
    "Line Chart",
    {
      data: DATA.daily,
      dimensionScale: "time",
      signColors: true,
      showLegend: true,
      gainLabel: "Profit",
      lossLabel: "Loss",
      groupEvents: true,
      tooltipPin: true,
      guideLine: "point",
      tooltipCompare: "previousDay",
      tooltipFields: [{ field: "cost", label: "Cost", aggregate: "sum" }],
      annotations: [
        { type: "event", x: "2026-10-06", label: "Release" },
        { type: "event", x: "2026-10-06", label: "Incident" },
      ],
    },
  ],
  [
    "funnel",
    "Funnel Chart",
    {
      data: DATA.channels,
      showLegend: true,
      legendPosition: "right",
      legendValues: "both",
      legendBar: true,
      hoverStyle: "spotlight",
    },
  ],
  [
    "half",
    "Pie Chart",
    {
      data: DATA.channels,
      pieSpan: "half",
      arcWidth: "medium",
      showTotal: true,
      centerValue: "share",
      showValueLabels: false,
      legendValues: "share",
    },
  ],
  [
    "ring",
    "Radial Chart",
    {
      data: DATA.channels,
      valueMax: 5000,
      showLegend: true,
      legendPosition: "right",
      legendValues: "both",
      legendBar: true,
      hoverStyle: "spotlight",
    },
  ],
  ["sankey", "Sankey Diagram", { showLegend: true, legendPosition: "top" }],
  ["calendar", "Calendar Heatmap", { showLegend: true, hoverStyle: "grow" }],
  [
    "dumbbell",
    "Dumbbell Chart",
    {
      showLegend: true,
      legendPosition: "right",
      legendValues: "value",
      showValueLabels: true,
      valueLabelEnds: "both",
    },
  ],
  ["candle", "Candlestick", { guideLine: "plain", shapeGradient: true }],
  [
    "spark",
    "Sparkline",
    {
      guideLine: "solid",
      hoverStyle: "spotlight",
      tooltipCompare: "previous",
      hintText: "Hover a day",
    },
  ],
  ["radar", "Radar Chart", { hoverStyle: "spotlight", legendValues: "value" }],
  [
    "longnames",
    "Pie Chart",
    {
      data: DATA.long,
      showLegend: true,
      legendPosition: "bottom",
      legendValues: "value",
      tooltipPin: true,
    },
  ],
];
async function place(label, props) {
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
  await page.evaluate(
    ([id, size, props]) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const set = (value) => ({ kind: "set", value });
      ws.selectRecords([]);
      ws.execute(
        commands.setFields({
          targets: [{ kind: "node", id }],
          sizing: { width: set(size.width), height: set(size.height) },
          props: Object.fromEntries(
            Object.entries({
              isAnimationActive: false,
              showTooltip: true,
              ...props,
            }).map(([key, value]) => [key, set(value)]),
          ),
        }),
      );
    },
    [id, SIZE, props],
  );
  return id;
}
const report = { checks: [], errors };
const check = (name, ok, detail) => {
  report.checks.push({ name, ok: !!ok, detail });
  console.log(
    `${ok ? "PASS" : "FAIL"} ${name} ${detail === undefined ? "" : JSON.stringify(detail)}`,
  );
};
const attempt = async (name, run) => {
  try {
    await run();
  } catch (error) {
    check(name, false, String(error).split("\n")[0]);
  }
};
const ids = {};
for (const [name, label, props] of CHARTS)
  ids[name] = await place(label, props);
await page.waitForTimeout(1200);
const stored = (key, name) =>
  page.evaluate(
    ([id, key]) => {
      const v =
        window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(id)
          ?.props?.[key];
      return v && typeof v === "object" && "value" in v ? v.value : v;
    },
    [ids[name], key],
  );
const select = (name) =>
  page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const record = [...ws.root.domInputs.values()].find(
      (r) => r.sourceId === id,
    );
    ws.selectRecords([record.id ?? record.key ?? id]);
  }, ids[name]);

// ── Canvas: 차트마다 화면 상자를 찍는다 ────────────────────────────────
await page.screenshot({ path: join(OUT, "canvas.png") });

// ── 저장 왕복: 새로고침 뒤 같은 값 ──────────────────────────────────────
await attempt("저장 · 새로고침", async () => {
  await page.waitForTimeout(2500);
  await page.reload();
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForTimeout(1500);
  const lost = [];
  for (const [name, , props] of CHARTS)
    for (const [key, value] of Object.entries(props))
      if (
        key !== "data" &&
        JSON.stringify(await stored(key, name)) !== JSON.stringify(value)
      )
        lost.push(`${name}.${key}`);
  check("저장 · 새로고침 뒤 값이 그대로다", lost.length === 0, lost);
});

const opened = context.waitForEvent("page");
await page
  .getByRole("button", { name: /^(Preview|미리보기)$/ })
  .first()
  .click();
const pub = await opened;
await pub.waitForURL(/\/publish\//, { timeout: 20000 });
pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
await pub.waitForFunction(
  (n) =>
    document.querySelectorAll(".react-aria-Chart").length === n &&
    document.querySelectorAll("[data-chart-targets]").length === n,
  CHARTS.length,
  { timeout: 30000 },
);
await pub.waitForTimeout(1000);
const at = Object.fromEntries(
  CHARTS.map(([name], i) => [name, pub.locator(".react-aria-Chart").nth(i)]),
);
const opacities = (chart, selector) =>
  chart.evaluate(
    (el, s) =>
      [...el.querySelectorAll(s)].map((n) =>
        Number(getComputedStyle(n).opacity),
      ),
    selector,
  );
const shot = (name, state) =>
  at[name].screenshot({ path: join(OUT, `${name}-${state}.png`) });
const hover = async (name, fx, fy) => {
  await at[name].scrollIntoViewIfNeeded();
  const box = await at[name].locator("[data-chart-targets]").boundingBox();
  await pub.mouse.move(2, 2);
  await pub.mouse.move(box.x + box.width * fx, box.y + box.height * fy, {
    steps: 4,
  });
  await pub.waitForTimeout(400);
};
for (const [name] of CHARTS) {
  await at[name].scrollIntoViewIfNeeded();
  await shot(name, "rest");
}
const SPOTS = {
  line: [0.45, 0.5],
  funnel: [0.12, 0.5],
  half: [0.4, 0.5],
  ring: [0.26, 0.5],
  sankey: [0.5, 0.5],
  calendar: [0.3, 0.45],
  dumbbell: [0.45, 0.4],
  candle: [0.4, 0.5],
  spark: [0.4, 0.5],
  radar: [0.5, 0.35],
  longnames: [0.5, 0.25],
};
// 그린 표식의 가운데를 가리키는 종류 (고리 · 칸은 비율 자리로 맞히기 어렵다).
const MARKS = {
  half: ".recharts-pie-sector path",
  ring: ".recharts-radial-bar-sector",
  calendar: "[data-chart-family] .chart-key-4 path",
};
/** 도형의 윤곽 안쪽 점 — 호의 상자 가운데는 구멍일 수 있다. */
const hoverMark = async (name) => {
  await at[name].scrollIntoViewIfNeeded();
  const spot = await at[name]
    .locator(MARKS[name])
    .first()
    .evaluate((el) => {
      const box = el.getBBox();
      const m = el.getScreenCTM();
      for (let i = 1; i < 40; i++)
        for (let k = 1; k < 40; k++) {
          const p = new DOMPoint(
            box.x + (box.width * i) / 40,
            box.y + (box.height * k) / 40,
          );
          if (
            [2, -2].every((d) =>
              el.isPointInFill(new DOMPoint(p.x + d, p.y + d)),
            )
          )
            return { x: p.x * m.a + m.e, y: p.y * m.d + m.f };
        }
      return null;
    });
  await pub.mouse.move(2, 2);
  await pub.mouse.move(spot.x, spot.y, { steps: 4 });
  await pub.waitForTimeout(400);
};
for (const [name] of CHARTS)
  await attempt(`${name} 가리키기`, async () => {
    if (MARKS[name]) await hoverMark(name);
    else await hover(name, ...SPOTS[name]);
    await shot(name, "hover");
    const text = await at[name]
      .locator(".react-aria-Chart-tooltip")
      .first()
      .textContent({ timeout: 3000 });
    check(`${name} 가리키면 툴팁이 뜬다`, !!text, text);
  });

const legendHover = async (name, label, marks) =>
  attempt(`${name} 범례 → 그림`, async () => {
    await pub.mouse.move(2, 2);
    await at[name]
      .locator("g[data-chart-legend-key]")
      .filter({ hasText: label })
      .first()
      .hover();
    await pub.waitForTimeout(400);
    await shot(name, "legend");
    const o = await opacities(at[name], marks);
    check(
      `${name} 범례를 가리키면 나머지가 흐려진다`,
      o.some((v) => v < 0.5) && o.some((v) => v === 1),
      [...new Set(o)],
    );
  });
await legendHover("line", "Loss", ".chart-key-900,.chart-key-901");
await legendHover("funnel", "Paid", ".chart-key");
await legendHover("ring", "Paid", ".chart-key");
await legendHover("dumbbell", "", ".chart-key");
await legendHover("sankey", "", ".chart-key");

await attempt("고정", async () => {
  await hover("line", 0.45, 0.5);
  await pub.mouse.down();
  await pub.mouse.up();
  const dialog = pub.locator("[data-chart-pinned]");
  await dialog.waitFor({ timeout: 3000 });
  const before = await dialog.textContent();
  await pub.waitForTimeout(500);
  await pub.screenshot({ path: join(OUT, "line-pinned.png") });
  await hover("line", 0.8, 0.5);
  check(
    "고정한 값은 다른 곳을 가리켜도 그대로다",
    (await dialog.textContent()) === before,
    before,
  );
  await pub.keyboard.press("Escape");
  await pub.waitForTimeout(300);
  check(
    "Escape 가 고정만 푼다",
    (await dialog.count()) === 0 &&
      (await at.line.evaluate((el) => el.contains(document.activeElement))),
  );
  await pub.keyboard.press("End");
  await pub.keyboard.press("Enter");
  await dialog.waitFor({ timeout: 3000 });
  check(
    "키보드 End · Enter 로 고정한다",
    (await dialog.textContent()).startsWith("2026-10-14"),
    await dialog.textContent(),
  );
  await pub.keyboard.press("Escape");
});
await attempt("긴 이름 16개", async () => {
  await at.longnames.scrollIntoViewIfNeeded();
  const more = at.longnames.locator("[data-chart-legend-more]");
  check("긴 이름 16개 — +N 목록이 있다", (await more.count()) === 1);
  await more.click();
  const list = pub.locator(".chart-legend-list");
  await list.waitFor({ timeout: 3000 });
  await pub.screenshot({ path: join(OUT, "longnames-list.png") });
  check(
    "목록에 마지막 항목의 값이 있다",
    (await list.textContent()).includes("번호 16205"),
  );
  await pub.keyboard.press("Escape");
});
// (200% = 1280×800 창의 브라우저 확대 — 페이지에는 절반 크기의 창이다. CSS `zoom` 은 차트를 두 배로 다시 재어 다른 그림이 된다.)
for (const [label, viewport] of [
  ["360px", { width: 360, height: 740 }],
  ["200%", { width: 640, height: 400 }],
])
  await attempt(label, async () => {
    await pub.setViewportSize(viewport);
    await pub.waitForTimeout(600);
    await at.line.scrollIntoViewIfNeeded();
    const button = at.line.locator("[data-chart-pin]");
    const dialog = pub.locator("[data-chart-pinned]");
    const outside = [];
    let left = 0;
    for (let i = 0; i < 6; i++) {
      await button.click();
      await dialog.waitFor({ timeout: 3000 });
      await pub.waitForTimeout(300);
      const box = await dialog.boundingBox();
      if (i === 0)
        await pub.screenshot({
          path: join(OUT, `pin-${label.replace("%", "")}.png`),
        });
      if (
        box.x < -1 ||
        box.y < -1 ||
        box.x + box.width > viewport.width + 1 ||
        box.y + box.height > viewport.height + 1
      )
        outside.push(box);
      await pub.keyboard.press("Escape");
      await pub.waitForTimeout(200);
      left += await dialog.count();
    }
    check(
      `${label} — 고정한 상세가 창 안에 있다 (6회)`,
      outside.length === 0,
      outside,
    );
    check(`${label} — Escape 뒤 닫힌다 (6회)`, left === 0);
  });
// 고대비 (forced-colors) — 범례 값 · 고정 대화상자의 글자와 경계가 보인다.
await attempt("고대비", async () => {
  await pub.setViewportSize({ width: 1280, height: 800 });
  await pub.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  await pub.waitForTimeout(400);
  await at.line.scrollIntoViewIfNeeded();
  await at.line.locator("[data-chart-pin]").click();
  const dialog = pub.locator("[data-chart-pinned]");
  await dialog.waitFor({ timeout: 3000 });
  await pub.waitForTimeout(300);
  await pub.screenshot({ path: join(OUT, "forced-colors.png") });
  const look = await dialog.evaluate((el) => {
    const s = getComputedStyle(el);
    return { color: s.color, background: s.backgroundColor };
  });
  check(
    "고대비 — 고정한 상세의 글자와 바탕 색이 다르다",
    look.color !== look.background,
    look,
  );
  await pub.keyboard.press("Escape");
  await pub.emulateMedia({ forcedColors: null, colorScheme: null });
});
await pub.close();

// ── Builder 패널에서 고치고 되돌리기 ─────────────────────────────────────
await attempt("패널", async () => {
  await select("funnel");
  await page.waitForTimeout(500);
  await page
    .getByRole("button", { name: /^(design|properties)$/i })
    .first()
    .click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: join(OUT, "panel.png") });
  // (접힌 섹션을 모두 편다.)
  for (let i = 0; i < 12; i++) {
    const folded = page
      .locator('.section-trigger[aria-expanded="false"]')
      .filter({ hasText: /Labels|Axis|Color|Behavior/i });
    if ((await folded.count()) === 0) break;
    await folded.first().click();
    await page.waitForTimeout(150);
  }
  const field = page.getByRole("textbox", { name: /^hint text$/i });
  await field.scrollIntoViewIfNeeded();
  await field.fill("Hover a stage");
  await field.press("Enter");
  await page.waitForTimeout(600);
  check(
    "패널에서 안내문을 적으면 저장된다",
    (await stored("hintText", "funnel")) === "Hover a stage",
    await stored("hintText", "funnel"),
  );
  await page.screenshot({ path: join(OUT, "panel-hint.png") });
  await page.evaluate(() => window.__COMPOSITION_CATALOG__.workspace.undo());
  await page.waitForTimeout(400);
  check(
    "Undo 가 되돌린다",
    !(await stored("hintText", "funnel")),
    await stored("hintText", "funnel"),
  );
});
check("페이지 오류 0", errors.length === 0, errors);
writeFileSync(join(OUT, "report.json"), JSON.stringify(report, null, 2));
console.log(
  `합계 ${report.checks.filter((c) => c.ok).length}/${report.checks.length}`,
);
// 한 장으로 — 쉬는 · 가리킨 · 범례를 가리킨 화면.
const sheet = await context.newPage();
for (const [n, part] of [CHARTS.slice(0, 6), CHARTS.slice(6)].entries()) {
  const cell = (file) =>
    existsSync(join(OUT, file))
      ? `<figure><figcaption>${file}</figcaption><img src="data:image/png;base64,${readFileSync(join(OUT, file)).toString("base64")}"></figure>`
      : "<i></i>";
  await sheet.setContent(
    `<style>body{margin:0;display:grid;grid-template-columns:repeat(3,430px);font:11px sans-serif}figure{margin:2px}img{width:424px}</style>${part
      .flatMap(([name]) =>
        ["rest", "hover", "legend"].map((s) => cell(`${name}-${s}.png`)),
      )
      .join("")}`,
  );
  await sheet.screenshot({
    path: join(OUT, `sheet-${n}.png`),
    fullPage: true,
    scale: "css",
  });
}
await browser.close();
