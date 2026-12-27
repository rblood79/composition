#!/usr/bin/env node
// adr352-active-points-live.mjs — ADR-352 Phase 0R (G-Active) 의 live: 실제 Builder 에 Line Chart 를 놓고
// Preview (비교 모드 iframe) 와 Publish 창에서 포인터 · 키보드를 섞어 활성점 · 안내선 · 툴팁이 같은 범주에 있는지,
// 선을 나눠 칠하는 설정에서도 활성점 안쪽이 계열색인지 본다.
//
//   A1  포인터 (Oct 17) → ArrowRight → End → Escape → 포인터 다시 → 그림 밖 + Home · ArrowRight
//   A2  lineGradient 켬 · showZeroStroke 끔 · area + lineGradient 에서 포인터 · End
//
// 기대 자리는 그려진 선 path 의 꼭짓점 (curve = linear) 에서 읽는다 — 활성점 계산과 다른 출처. 기대 색은 나눠 칠하기
// 전 선의 계산된 stroke 다. 판정은 1 CSS px 안 · 같은 칠 · 같은 날짜와 값의 툴팁.
//
// 사용: BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr352-active-points-live.mjs [--out <dir>]
//        (기본 http://localhost:5173 · 결과 <out>/active-points-live.json, 기본 out = .agent/runs/adr352-active-points)
//        인증: apps/builder/scripts/.auth-session.json (없으면 ADR352_AUTH_STATE 로 경로를 준다)
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const outAt = process.argv.indexOf("--out");
const OUT = resolve(
  outAt >= 0 ? process.argv[outAt + 1] : ".agent/runs/adr352-active-points",
);
mkdirSync(OUT, { recursive: true });
const authPath =
  process.env.ADR352_AUTH_STATE ??
  resolve("apps/builder/scripts/.auth-session.json");
if (!existsSync(authPath)) {
  console.error(`인증 파일 없음: ${authPath} (ADR352_AUTH_STATE 로 지정)`);
  process.exit(2);
}

const SIZE = { width: 688, height: 344 };
const DAYS = Array.from({ length: 30 }, (_, i) => `Oct ${i + 2}`);
const USERS = DAYS.map((_, i) => 100 + ((i * 37) % 90));
const VIEWS = DAYS.map((_, i) => 400 + ((i * 53) % 300));
const ROWS = [
  ...DAYS.map((category, i) => ({
    category,
    value: USERS[i],
    series: "Users",
  })),
  ...DAYS.map((category, i) => ({
    category,
    value: VIEWS[i],
    series: "Views",
  })),
];

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  storageState: loadStorageState(authPath, new URL(url).origin),
  viewport: { width: 1680, height: 1050 },
  locale: "en-US",
  timezoneId: "UTC",
});
const errors = [];
context.on("page", (p) =>
  p.on("pageerror", (e) => errors.push(`${p.url()}: ${String(e)}`)),
);

/** 그림 상자 기준 — 선 (면의 위 경계) path 꼭짓점과 그 선의 계산된 stroke. */
const CURVES = () => {
  const surface = document.querySelector("[data-chart-targets]");
  if (!surface) return null;
  const o = surface.getBoundingClientRect();
  return [
    ...document.querySelectorAll(".recharts-line-curve, .recharts-area-curve"),
  ].map((path) => {
    const svg = path.ownerSVGElement.getBoundingClientRect();
    return {
      stroke: getComputedStyle(path).stroke,
      points: [
        ...(path.getAttribute("d") ?? "").matchAll(
          /[ML]\s*(-?[\d.]+)[ ,](-?[\d.]+)/g,
        ),
      ].map((m) => ({
        x: Number(m[1]) + svg.x - o.x,
        y: Number(m[2]) + svg.y - o.y,
      })),
    };
  });
};
/** 지금 화면의 활성점 · 안내선 · 툴팁. */
const READ = () => {
  const surface = document.querySelector("[data-chart-targets]");
  if (!surface) return null;
  const o = surface.getBoundingClientRect();
  const center = (el) => {
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2 - o.x, y: b.y + b.height / 2 - o.y };
  };
  // (새로 넣은 선 · 면은 위아래로 옅어지는 안내선이다 — Phase 1-C.)
  const line = document.querySelector(
    "[data-chart-interaction] line, [data-chart-spotlight-guide] rect",
  );
  return {
    dots: [
      ...document.querySelectorAll(
        "[data-chart-active-point], .recharts-active-dot circle",
      ),
    ].map((el) => ({ ...center(el), fill: getComputedStyle(el).fill })),
    guide: line ? center(line) : null,
    tip:
      document.querySelector(".react-aria-Chart-tooltip")?.textContent ?? null,
    visible: document.visibilityState,
  };
};

/**
 * 그림 상자 기준 자리로 포인터를 옮긴다. Preview iframe 은 Canvas 카메라 배율로 축소 · 확대돼 있어 (CSS transform)
 * frame 안 좌표를 그대로 쓰면 어긋난다 — iframe 의 화면 상자와 배율로 page 좌표를 직접 계산한다. Publish 창은 그대로.
 */
async function pointTo(target, mouse, position) {
  const surface = await target.evaluate(() => {
    const r = document
      .querySelector("[data-chart-targets]")
      .getBoundingClientRect();
    return { x: r.x, y: r.y };
  });
  const host = target.page ? target.page() : target;
  const place =
    target.page && target !== host.mainFrame()
      ? await host.evaluate(() => {
          const f = document.querySelector("iframe#previewFrame");
          const r = f.getBoundingClientRect();
          return { x: r.x, y: r.y, scale: r.width / f.offsetWidth };
        })
      : { x: 0, y: 0, scale: 1 };
  const x = place.x + (surface.x + position.x) * place.scale;
  const y = place.y + (surface.y + position.y) * place.scale;
  // (같은 자리로의 이동은 이벤트가 없다 — 한 칸 옆을 거쳐 온다.)
  await mouse.move(x - 2, y - 1);
  await mouse.move(x, y);
}

const checks = [];
/** `ci` 가 활성인가 — 계열마다 점 하나가 값 자리에 계열색으로, 안내선 같은 x, 툴팁 같은 날짜 · 값. */
function judge(where, step, state, ci, expected) {
  const problems = [];
  if (!state) problems.push("그림 없음");
  else if (ci === null) {
    if (state.dots.length) problems.push(`점 ${state.dots.length}개 남음`);
    if (state.guide) problems.push("안내선 남음");
    if (state.tip !== null) problems.push("툴팁 남음");
  } else {
    if (state.dots.length !== expected.length)
      problems.push(`점 ${state.dots.length}개 (기대 ${expected.length})`);
    state.dots.forEach((dot, si) => {
      const at = expected[si]?.points[ci];
      if (!at) return;
      const d = Math.hypot(dot.x - at.x, dot.y - at.y);
      if (d > 1) problems.push(`계열 ${si} 점이 ${d.toFixed(2)}px 벗어남`);
      if (dot.fill !== expected[si].stroke)
        problems.push(
          `계열 ${si} 칠 ${dot.fill} (기대 ${expected[si].stroke})`,
        );
    });
    const x = expected[0]?.points[ci]?.x;
    if (!state.guide) problems.push("안내선 없음");
    else if (Math.abs(state.guide.x - x) > 1)
      problems.push(`안내선 ${(state.guide.x - x).toFixed(2)}px 벗어남`);
    if (!state.tip?.includes(DAYS[ci]))
      problems.push(`툴팁에 ${DAYS[ci]} 없음`);
    for (const values of [USERS, VIEWS])
      if (!state.tip?.includes(String(values[ci])))
        problems.push(`툴팁에 값 ${values[ci]} 없음`);
    if (state.visible !== "visible") problems.push(`탭 ${state.visible}`);
  }
  checks.push({ where, step, ci, ok: problems.length === 0, problems });
  console.log(
    `${problems.length ? "FAIL" : "PASS"}  ${where} · ${step}${problems.length ? ` — ${problems.join(" · ")}` : ""}`,
  );
}

/** 한 화면 (Preview iframe · Publish 창) 에서 A1 순서를 돈다. `target` = frame 또는 page, `keyboard` = 그 화면의 키보드. */
async function runA1(where, target, keyboard, mouse, expected) {
  const surface = target.locator("[data-chart-targets]").first();
  const read = () => target.evaluate(READ);
  const settle = () => new Promise((r) => setTimeout(r, 250));
  const at = (ci, dy = 20) => ({
    x: Math.round(expected[0].points[ci].x),
    y: Math.round(expected[0].points[ci].y + dy),
  });
  await surface.focus();
  await pointTo(target, mouse, at(15));
  await settle();
  judge(where, "포인터 Oct 17", await read(), 15, expected);
  await keyboard.press("ArrowRight");
  await settle();
  judge(where, "포인터를 둔 채 ArrowRight", await read(), 16, expected);
  await keyboard.press("End");
  await settle();
  judge(where, "End", await read(), 29, expected);
  await keyboard.press("Escape");
  await settle();
  judge(where, "Escape", await read(), null, expected);
  await pointTo(target, mouse, at(15, 26));
  await settle();
  judge(where, "포인터 다시 움직임", await read(), 15, expected);
  // 포인터를 그림 밖으로 — 키보드만.
  await mouse.move(2, 2);
  await settle();
  judge(where, "포인터 이탈", await read(), null, expected);
  await keyboard.press("Home");
  await settle();
  judge(where, "그림 밖 포인터 + Home", await read(), 0, expected);
  await keyboard.press("ArrowRight");
  await settle();
  judge(where, "그림 밖 포인터 + ArrowRight", await read(), 1, expected);
  await keyboard.press("Escape");
  await settle();
}
/** 나눠 칠한 상태에서 포인터 · End — 점의 칠이 계열색인가. */
async function runA2(where, name, target, keyboard, mouse, expected) {
  const surface = target.locator("[data-chart-targets]").first();
  const settle = () => new Promise((r) => setTimeout(r, 250));
  await surface.focus();
  await pointTo(target, mouse, {
    x: Math.round(expected[0].points[15].x),
    y: Math.round(expected[0].points[15].y + 20),
  });
  await settle();
  judge(where, `${name} · 포인터`, await target.evaluate(READ), 15, expected);
  await keyboard.press("End");
  await settle();
  judge(where, `${name} · End`, await target.evaluate(READ), 29, expected);
  await keyboard.press("Escape");
  await settle();
}

const page = await context.newPage();
page.setDefaultTimeout(30000);
await page.goto(`${url}/dashboard`);
await page
  .getByRole("button", { name: /new project/i })
  .first()
  .click();
const nameBox = page.getByRole("textbox", { name: /project name/i });
await nameBox.waitFor();
await nameBox.fill("zz-adr352-active-points");
await nameBox.press("Enter");
await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
await page.waitForLoadState("load");
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
await page.waitForTimeout(800);

// ── 실제 팔레트에서 Line Chart 를 놓는다 ──
const search = page.getByRole("searchbox", { name: "Search components" });
if (!(await search.isVisible().catch(() => false))) {
  await page.keyboard.press("Alt+Digit2");
  await page.waitForTimeout(500);
}
await search.fill("line chart");
await page.waitForTimeout(500);
await page
  .locator("button.list-item")
  .filter({ hasText: /^Line Chart$/i })
  .first()
  .click();
await page.waitForFunction(() => {
  const ws = window.__COMPOSITION_CATALOG__.workspace;
  return [...ws.root.domInputs.values()].some(
    (r) => ws.root.typeOf(r) === "Chart",
  );
});
const id = await page.evaluate(() => {
  const ws = window.__COMPOSITION_CATALOG__.workspace;
  const chart = [...ws.root.domInputs.values()].find(
    (r) => ws.root.typeOf(r) === "Chart",
  );
  ws.selectRecords([]);
  return chart.sourceId;
});
const setFields = (props, sizing) =>
  page.evaluate(
    ([id, props, sizing]) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const set = (value) => ({ kind: "set", value });
      ws.execute(
        commands.setFields({
          targets: [{ kind: "node", id }],
          ...(sizing
            ? {
                sizing: {
                  width: set(sizing.width),
                  height: set(sizing.height),
                },
              }
            : {}),
          props: Object.fromEntries(
            Object.entries(props).map(([k, v]) => [k, set(v)]),
          ),
        }),
      );
      const record = [...ws.root.domInputs.values()].find(
        (r) => r.sourceId === id,
      );
      return {
        chartType: record.props.chartType,
        rows: record.props.data?.length,
        lineGradient: record.props.lineGradient ?? null,
        showZeroStroke: record.props.showZeroStroke ?? null,
        showTooltip: record.props.showTooltip ?? null,
        selectionMode: record.props.selectionMode ?? null,
      };
    },
    [id, props, sizing ?? null],
  );
const result = {
  at: new Date().toISOString(),
  url,
  node: id,
  placed: await setFields(
    { data: ROWS, curve: "linear", isAnimationActive: false },
    SIZE,
  ),
};
console.log("놓은 차트", JSON.stringify(result.placed));

// ── Preview (비교 모드 iframe) ──
await page
  .getByRole("button", { name: /Compare mode/i })
  .first()
  .click();
await page.locator("iframe#previewFrame").waitFor();
// 비교 모드는 Preview (DOM) 위에 Canvas 를 겹친다 — 손잡이를 끝 (End) 으로 보내 DOM 쪽을 전부 드러내야 포인터가
//   iframe 에 닿는다.
const splitter = page.locator(".workspace-compare-splitter");
await splitter.waitFor();
await splitter.press("End");
await page.waitForTimeout(450);
const frame = () => page.frame({ url: /preview\.html/ });
/** 그 종류의 선 path 둘이 30 점씩 · 제 색 (stroke 가 none 이 아님) 으로 그려질 때까지 — 문서 변경이 화면에 닿은 뒤의 값. */
const waitCurves = async (target, chartType = "line") => {
  for (let i = 0; i < 80; i++) {
    const ready = await target
      .evaluate(
        (selector) => document.querySelectorAll(selector).length,
        `.recharts-${chartType}-curve`,
      )
      .catch(() => 0);
    const curves = ready === 2 ? await target.evaluate(CURVES) : null;
    if (
      curves?.length === 2 &&
      curves.every((c) => c.points.length === 30 && c.stroke !== "none")
    )
      return curves;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`${chartType} 선 path 가 준비되지 않음`);
};
let expected = await waitCurves(frame());
result.previewExpected = expected.map((c) => ({
  stroke: c.stroke,
  first: c.points[0],
  last: c.points[29],
}));
await runA1("Preview", frame(), page.keyboard, page.mouse, expected);

// ── Publish (헤더 Preview 버튼 — `publish/` 창) ──
const openPublish = async () => {
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  await pub.waitForURL(/\/publish\//, { timeout: 20000 });
  await pub.bringToFront();
  return pub;
};
let pub = await openPublish();
const pubExpected = await waitCurves(pub);
await runA1("Publish", pub, pub.keyboard, pub.mouse, pubExpected);
await pub.close();
await page.bringToFront();

// ── A2: 선을 나눠 칠하는 설정 (기대 자리 · 색은 위의 기본 선) ──
for (const [name, props, base] of [
  ["line · lineGradient", { lineGradient: true }, null],
  [
    "line · showZeroStroke 끔",
    { lineGradient: false, showZeroStroke: false },
    null,
  ],
  [
    "area · lineGradient",
    { chartType: "area", showZeroStroke: true, lineGradient: true },
    { chartType: "area", showZeroStroke: true, lineGradient: false },
  ],
]) {
  if (base) {
    // (종류가 바뀌면 기대 자리 · 색을 나눠 칠하기 전 화면에서 다시 읽는다.)
    await setFields(base);
    expected = await waitCurves(frame(), base.chartType);
  }
  result[name] = await setFields(props);
  await page.waitForTimeout(900);
  await runA2("Preview", name, frame(), page.keyboard, page.mouse, expected);
  pub = await openPublish();
  await pub.locator("[data-chart-targets]").first().waitFor();
  await pub.waitForTimeout(900);
  await runA2("Publish", name, pub, pub.keyboard, pub.mouse, expected);
  await pub.close();
  await page.bringToFront();
}

// ── Canvas 는 가리킴 표시를 그리지 않는다 — 그림 상자만 확인 ──
result.canvas = await page.evaluate((id) => {
  const { workspace: ws, canvas } = window.__COMPOSITION_CATALOG__;
  const identity = [...ws.root.canvasInputs.keys()].find(
    (k) => k === id || k.endsWith(`::${id}`),
  );
  const b = identity ? canvas.boundsOf(identity) : null;
  return b ? { w: Math.round(b.width), h: Math.round(b.height) } : null;
}, id);

result.checks = checks;
result.errors = errors;
const failed = checks.filter((c) => !c.ok);
result.summary = {
  total: checks.length,
  failed: failed.length,
  pageErrors: errors.length,
};
writeFileSync(
  join(OUT, "active-points-live.json"),
  `${JSON.stringify(result, null, 1)}\n`,
);
console.log(
  `\n확인 ${checks.length} · 실패 ${failed.length} · page error ${errors.length} · Canvas ${JSON.stringify(result.canvas)} → ${join(OUT, "active-points-live.json")}`,
);
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
