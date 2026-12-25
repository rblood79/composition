#!/usr/bin/env node
// adr352-bar-radius-theme-live.mjs — ADR-352 Phase 1 (사용자 결정 2026-12-25 「막대 모서리 = theme 의 round 값 연동」) 의
// live 확인: 실제 Builder 에 Bar Chart 를 놓고 테마의 모서리 단계 (none · sm · md · lg · xl) 를 바꿔 가며
//   · Canvas (Skia) — 첫 막대의 위쪽 모서리를 4 배로 찍는다
//   · Publish (DOM) — 막대 path 의 모서리 반지름 (호 명령의 r) 을 읽는다
//   · Design 패널 — 「Bar Radius」 칸의 기준값 (활성 rule 의 토큰을 푼 px)
// 을 단계마다 남긴다. prop `barRadius` 를 준 막대는 테마를 따르지 않아야 한다 (둘째 차트 = 0).
//
// 사용: BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr352-bar-radius-theme-live.mjs --out <dir>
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
const OUT = resolve(arg("out", ".agent/runs/adr352-bar-radius-theme"));
mkdirSync(OUT, { recursive: true });
const authPath =
  process.env.ADR352_AUTH_STATE ??
  resolve("apps/builder/scripts/.auth-session.json");
if (!existsSync(authPath)) {
  console.error(`인증 파일 없음: ${authPath} (ADR352_AUTH_STATE 로 지정)`);
  process.exit(2);
}
const SCALES = ["md", "none", "sm", "lg", "xl"];
const SIZE = { width: 480, height: 280 };
const ZOOM = 4;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  storageState: loadStorageState(authPath, new URL(url).origin),
  viewport: { width: 1680, height: 1050 },
  deviceScaleFactor: 1,
  locale: "en-US",
  timezoneId: "UTC",
  reducedMotion: "reduce",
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
await nameBox.fill("zz-adr352-bar-radius-theme");
await nameBox.press("Enter");
await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
await page.waitForLoadState("load");
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
await page.waitForTimeout(800);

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
async function place() {
  const before = new Set(await chartIds());
  await search.fill("Bar Chart");
  await page.waitForTimeout(400);
  await page
    .locator("button.list-item")
    .filter({ hasText: /^Bar Chart$/i })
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
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  return id;
}
const setFields = (id, props) =>
  page.evaluate(
    ([id, props, size]) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const set = (value) => ({ kind: "set", value });
      ws.execute(
        commands.setFields({
          targets: [{ kind: "node", id }],
          sizing: { width: set(size.width), height: set(size.height) },
          props: Object.fromEntries(
            Object.entries(props).map(([k, v]) => [k, set(v)]),
          ),
        }),
      );
    },
    [id, props, SIZE],
  );

const themed = await place();
const authored = await place();
await setFields(themed, { isAnimationActive: false });
await setFields(authored, { isAnimationActive: false, barRadius: 0 });

/** 테마의 모서리 단계를 바꾼다 (Theme 패널의 Radius 와 같은 명령). */
const setRadiusScale = (radius) =>
  page.evaluate((radius) => {
    const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
    const project = ws.runtime.graph.getEntry(ws.projectId);
    ws.execute(
      commands.updateTheme({ id: project.activeThemeId, preset: { radius } }),
    );
    return ws.runtime.graph.getEntry(project.activeThemeId).preset.radius;
  }, radius);

/** Canvas 에서 그 차트의 왼쪽 위 (첫 막대가 있는 쪽) 를 ZOOM 배로 찍는다. */
async function canvasShot(id, file) {
  const clip = await page.evaluate(
    ([id, zoom]) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      ws.selectRecords([]);
      const record = [...ws.root.domInputs.values()].find(
        (r) => r.sourceId === id,
      );
      const domId = record.id;
      let box = h.canvas.boundsOf(domId);
      const origin = { x: 420, y: 160 };
      h.canvas.setCamera({
        scale: zoom,
        x: origin.x - box.x * zoom,
        y: origin.y - box.y * zoom,
      });
      const surface = document.querySelector("canvas").getBoundingClientRect();
      return {
        x: surface.x + origin.x,
        y: surface.y + origin.y,
        width: 520,
        height: 420,
      };
    },
    [id, ZOOM],
  );
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(OUT, file), clip });
}

/** 패널의 「Bar Radius」 기준값 — 편집 계약 (`catalogEditContract`) 이 내는 값을 화면의 칸에서 읽는다. */
async function panelBarRadius(id) {
  await page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const record = [...ws.root.domInputs.values()].find(
      (r) => r.sourceId === id,
    );
    ws.selectRecords([record.id]);
  }, id);
  await page.waitForTimeout(400);
  // Design 패널이 닫혀 있으면 연다 (rail 의 「Design」).
  if (!(await page.getByRole("tab", { name: /^Property$/ }).count()))
    await page
      .getByRole("button", { name: /^Design$/ })
      .first()
      .click();
  await page.waitForTimeout(700);
  return readBarRadiusField();
}
/** 지금 열려 있는 패널의 「Bar Radius」 칸 값 — 선택을 건드리지 않는다. */
function readBarRadiusField() {
  // 라벨 글자가 「Bar Radius」 인 요소에서 가장 가까운 입력 칸 (패널 칸의 DOM 구조에 기대지 않는다).
  return page.evaluate(() => {
    const labels = [
      ...document.querySelectorAll("label, span, legend, div"),
    ].filter(
      (el) =>
        el.children.length === 0 &&
        /^(Bar Radius|막대 모서리)$/.test((el.textContent ?? "").trim()),
    );
    for (const label of labels) {
      let box = label.parentElement;
      for (let depth = 0; box && depth < 4; depth++, box = box.parentElement) {
        const input = box.querySelector("input");
        if (input)
          return { value: input.value, placeholder: input.placeholder || null };
      }
    }
    return labels.length ? { value: null, labels: labels.length } : null;
  });
}

// Publish 창 (실제 DOM) — 여는 순간의 문서 사본 (`?project=blob:`) 을 읽으므로 테마를 바꿀 때마다 새로 연다.
async function openPublish() {
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  await pub.waitForURL(/\/publish\//, { timeout: 20000 });
  pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
  await pub.waitForFunction(
    () => document.querySelectorAll(".react-aria-Chart").length === 2,
    undefined,
    { timeout: 30000 },
  );
  await pub.waitForFunction(
    () => document.querySelectorAll(".recharts-rectangle").length > 0,
  );
  await pub.waitForTimeout(600);
  return pub;
}

/** 그 차트 (n 번째) 막대 path 의 모서리 반지름들 — 호 명령 `A r r …` 의 r (없으면 직각 = 0). */
const domRadii = (pub, n) =>
  pub.evaluate((n) => {
    const chart = document.querySelectorAll(".react-aria-Chart")[n];
    if (!chart) return null;
    const bars = [...chart.querySelectorAll(".recharts-rectangle")];
    const radii = bars.map((bar) => {
      const d = bar.getAttribute("d") ?? "";
      const arc = /[Aa]\s*([\d.]+)[\s,]+([\d.]+)/.exec(d);
      return arc ? Number(arc[1]) : 0;
    });
    return { bars: bars.length, radii: [...new Set(radii)] };
  }, n);

const rows = [];
for (const scale of SCALES) {
  const applied = await setRadiusScale(scale);
  await page.waitForTimeout(900);
  await canvasShot(themed, `canvas-${scale}.png`);
  const panel = await panelBarRadius(themed);
  const panelAuthored = await panelBarRadius(authored);
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  const pub = await openPublish();
  const dom = await domRadii(pub, 0);
  const domAuthored = await domRadii(pub, 1);
  // 테마 변수 (생성 CSS 가 읽는 이름) — 막대가 따르는 값의 DOM 쪽 정본.
  const themeVar = await pub.evaluate(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue("--catalog-token-radius-sm")
      .trim(),
  );
  await pub
    .locator(".react-aria-Chart")
    .first()
    .screenshot({ path: join(OUT, `publish-${scale}.png`) });
  await pub.close();
  await page.bringToFront();
  const row = {
    scale,
    applied,
    themeVar,
    panel,
    panelAuthored,
    dom,
    domAuthored,
  };
  rows.push(row);
  console.log(JSON.stringify(row));
}
// 선택을 유지한 채 테마를 바꾼다 — 칸이 다시 mount 되지 않아도 기준값이 따라와야 한다 (판독 M1, 2026-12-25:
// 편집 계약 cache 가 root 교체를 따라가지 않아 막대는 8px 인데 칸이 4 에 머물렀다).
const kept = [];
await panelBarRadius(themed);
for (const scale of ["xl", "none", "md"]) {
  await setRadiusScale(scale);
  await page.waitForTimeout(900);
  const row = { scale, panel: await readBarRadiusField() };
  kept.push(row);
  console.log(`선택 유지 ${JSON.stringify(row)}`);
}
const expected = { xl: "8", none: "0", md: "4" };
const keptFailed = kept.filter(
  (row) => row.panel?.value !== expected[row.scale],
);
writeFileSync(
  join(OUT, "bar-radius-theme.json"),
  `${JSON.stringify({ at: new Date().toISOString(), url, rows, kept, errors }, null, 1)}\n`,
);
console.log(
  `page error ${errors.length} → ${join(OUT, "bar-radius-theme.json")}`,
);
if (keptFailed.length)
  console.log(`선택 유지 실패 ${JSON.stringify(keptFailed)}`);
await browser.close();
process.exit(errors.length || keptFailed.length ? 1 : 0);
