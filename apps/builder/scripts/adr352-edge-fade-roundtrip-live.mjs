#!/usr/bin/env node
// adr352-edge-fade-roundtrip-live.mjs — ADR-352 Phase 1 의 G1 (새 저장 키 `edgeFade` · 넓힌 `shapeGradient`):
// 실제 Builder 에서 Line · Area 를 팔레트로 놓고
//   1. 새로 놓은 차트의 저장 값 (`edgeFade: both`)
//   2. Design 패널의 「Edge Fade」 칸으로 값 바꾸기 → 저장 값 · undo · redo
//   3. 다시 열기 (reload) 뒤 저장 값
//   4. Publish 창의 DOM — 끝 흐림 mask 의 stop, 면 채움 gradient 의 stop
//   5. 코드 보기에 나오는 prop
// 을 확인한다.
//
// 사용: BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr352-edge-fade-roundtrip-live.mjs --out <dir>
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
const OUT = resolve(arg("out", ".agent/runs/adr352-edge-fade-roundtrip"));
mkdirSync(OUT, { recursive: true });
const authPath =
  process.env.ADR352_AUTH_STATE ??
  resolve("apps/builder/scripts/.auth-session.json");
if (!existsSync(authPath)) {
  console.error(`인증 파일 없음: ${authPath} (ADR352_AUTH_STATE 로 지정)`);
  process.exit(2);
}
const SIZE = { width: 560, height: 300 };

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

const checks = [];
const check = (name, pass, detail) => {
  checks.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${name} ${JSON.stringify(detail)}`);
};
const ready = async () => {
  await page.waitForLoadState("load");
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForTimeout(1200);
};

await page.goto(`${url}/dashboard`);
await page
  .getByRole("button", { name: /new project/i })
  .first()
  .click();
const nameBox = page.getByRole("textbox", { name: /project name/i });
await nameBox.waitFor();
await nameBox.fill("zz-adr352-edge-fade-roundtrip");
await nameBox.press("Enter");
await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
await ready();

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
/** 저장 값 (문서 노드가 가진 것) 과 해석 값 (소비자가 읽는 것) 에서 고른 키. */
const stored = (id) =>
  page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const own = ws.runtime.graph.getEntry(id)?.props ?? {};
    const record = [...ws.root.domInputs.values()].find(
      (r) => r.sourceId === id,
    );
    // 문서 노드의 값은 `{ kind: "set", value }` 로 싸여 있다.
    const bare = (v) =>
      v && typeof v === "object" && "kind" in v ? v.value : v;
    const pick = (props) => ({
      chartType: bare(props?.chartType),
      edgeFade: bare(props?.edgeFade),
      gridFade: bare(props?.gridFade),
      tickLabelAxis: bare(props?.tickLabelAxis),
      shapeGradient: bare(props?.shapeGradient),
      hoverStyle: bare(props?.hoverStyle),
      tooltipPlacement: bare(props?.tooltipPlacement),
    });
    return { own: pick(own), resolved: pick(record?.props) };
  }, id);
const select = async (id, sectionTitle = "Color & Effects") => {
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
  // 그 섹션이 접혀 있으면 편다.
  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  const section = panel
    .locator("button[aria-expanded]")
    .filter({ hasText: new RegExp(`^${sectionTitle}$`) })
    .first();
  if (await section.count()) {
    await section.scrollIntoViewIfNeeded();
    if ((await section.getAttribute("aria-expanded")) === "false")
      await section.click();
    await page.waitForTimeout(500);
  }
  return panel
    .locator("button[aria-expanded]")
    .evaluateAll((els) =>
      els.map((el) => [
        (el.textContent ?? "").trim().slice(0, 30),
        el.getAttribute("aria-expanded"),
      ]),
    );
};
/** 패널에서 라벨이 그 글자인 칸의 상자 (라벨에서 위로 올라가며 조작 요소를 가진 첫 조상) 에 표시를 단다. */
const markField = (label) =>
  page.evaluate((label) => {
    document
      .querySelectorAll("[data-adr352-field]")
      .forEach((el) => el.removeAttribute("data-adr352-field"));
    const labels = [
      ...document.querySelectorAll("label, span, legend, div"),
    ].filter(
      (el) =>
        el.children.length === 0 && (el.textContent ?? "").trim() === label,
    );
    for (const el of labels) {
      let box = el.parentElement;
      for (let depth = 0; box && depth < 5; depth++, box = box.parentElement) {
        const control = box.querySelector(
          'button, [role="radiogroup"], select, input',
        );
        if (control) {
          box.setAttribute("data-adr352-field", "");
          return {
            found: true,
            text: (box.textContent ?? "").trim().slice(0, 80),
            control: control.outerHTML.slice(0, 240),
          };
        }
      }
    }
    return { found: false, labels: labels.length };
  }, label);
/** 라벨이 `label` 인 칸에서 그 값을 고른다 (열리는 목록의 option 또는 칸 안의 radio · 버튼). */
const chooseEdgeFade = (optionLabel) => chooseEnum("Edge Fade", optionLabel);
async function chooseEnum(label, optionLabel) {
  const field = await markField(label);
  if (!field.found) return field;
  const box = page.locator("[data-adr352-field]");
  await box.scrollIntoViewIfNeeded();
  const inline = box
    .locator('[role="radio"], button')
    .filter({ hasText: new RegExp(`^${optionLabel}$`) });
  if (await inline.count()) {
    await inline.first().click();
  } else {
    await box.locator("button").first().click();
    await page.waitForTimeout(400);
    await page
      .locator('[role="option"], [role="menuitemradio"], [role="menuitem"]')
      .filter({ hasText: new RegExp(`^${optionLabel}$`) })
      .first()
      .click();
  }
  await page.waitForTimeout(700);
  return { ...field, chose: optionLabel };
}

// 1. 새로 놓은 Line · Area 의 저장 값
const line = await place("Line Chart");
const area = await place("Area Chart");
const bar = await place("Bar Chart");
const fresh = {
  line: await stored(line),
  area: await stored(area),
  bar: await stored(bar),
};
check(
  "새 Line · Area 는 edgeFade both 로 시작하고 Bar 는 싣지 않는다",
  fresh.line.own.edgeFade === "both" &&
    fresh.area.own.edgeFade === "both" &&
    fresh.bar.own.edgeFade === undefined,
  fresh,
);
for (const id of [line, area, bar])
  await setFields(id, { isAnimationActive: false });

// 2. 패널의 「Edge Fade」 칸 → 저장 값 · undo · redo
const sections = await select(line);
console.log(`패널 섹션: ${JSON.stringify(sections)}`);
const panelBefore = await markField("Edge Fade");
await page.screenshot({ path: join(OUT, "panel-edge-fade.png") });
const chose = await chooseEdgeFade("Start");
const afterPanel = await stored(line);
check(
  "패널 「Edge Fade」 칸에서 Start 를 고르면 저장 값이 start",
  afterPanel.own.edgeFade === "start",
  { panelBefore, chose, afterPanel },
);
await select(bar);
const barField = await markField("Edge Fade");
check("Bar 의 패널에는 「Edge Fade」 칸이 없다", barField.found === false, {
  barField,
});
await page.evaluate(() => document.activeElement?.blur?.());
await page.locator("[data-canvas-container]").first().focus();
await page.keyboard.press("Meta+z");
await page.waitForTimeout(900);
const undone = await stored(line);
await page.keyboard.press("Meta+Shift+z");
await page.waitForTimeout(900);
const redone = await stored(line);
check(
  "undo 는 both 로, redo 는 start 로",
  undone.own.edgeFade === "both" && redone.own.edgeFade === "start",
  { undone: undone.own, redone: redone.own },
);

// 2-b. 가리킴 표시 · 툴팁 자리 (ADR-352 Phase 1-C) — 새 Line 의 시작 값, 패널 칸 → 저장 값 · undo
check(
  "새 Line · Area · Bar 는 hoverStyle spotlight · tooltipPlacement top 으로 시작한다",
  [fresh.line, fresh.area, fresh.bar].every(
    (chart) =>
      chart.own.hoverStyle === "spotlight" &&
      chart.own.tooltipPlacement === "top",
  ),
  { line: fresh.line.own, area: fresh.area.own, bar: fresh.bar.own },
);
await select(line, "Behavior");
const hoverField = await markField("Hover Style");
await page.screenshot({ path: join(OUT, "panel-hover-style.png") });
await chooseEnum("Hover Style", "Default");
const hoverOff = await stored(line);
await chooseEnum("Tooltip Placement", "Pointer");
const tipFollow = await stored(line);
check(
  "패널 「Hover Style」 Default · 「Tooltip Placement」 Pointer 가 저장 값이 된다",
  hoverOff.own.hoverStyle === "default" &&
    tipFollow.own.tooltipPlacement === "pointer",
  { hoverField, hoverOff: hoverOff.own, tipFollow: tipFollow.own },
);
await page.evaluate(() => document.activeElement?.blur?.());
await page.locator("[data-canvas-container]").first().focus();
await page.keyboard.press("Meta+z");
await page.waitForTimeout(700);
const tipUndone = await stored(line);
check(
  "undo 는 툴팁 자리만 top 으로 되돌린다 (가리킴 표시는 default 그대로)",
  tipUndone.own.tooltipPlacement === "top" &&
    tipUndone.own.hoverStyle === "default",
  tipUndone.own,
);

// 격자 끝 흐림 (`gridFade`) — 새 직교 차트는 켜고 시작한다. 패널 「Grid Fade」 로 끄면 false 가 저장되고 undo 로
//   돌아온다. 다시 꺼 둔 채로 다시 열기 · Publish · 코드 보기까지 본다 (Line 은 켠 채로).
check(
  "새 Line · Area · Bar 가 격자 끝 흐림 (gridFade true) 으로 시작한다",
  [fresh.line, fresh.area, fresh.bar].every(
    (chart) => chart.own.gridFade === true,
  ),
  { line: fresh.line.own, bar: fresh.bar.own },
);
// (boolean 칸은 섹션의 토글 묶음 안 버튼이다 — 이름이 그 글자인 버튼을 누른다.)
const toggleGridFade = async () => {
  const button = page
    .locator('.panel-wrapper[data-panel="properties"] button')
    .filter({ hasText: /^Grid Fade$/ })
    .first();
  if (!(await button.count())) return { found: false };
  await button.scrollIntoViewIfNeeded();
  const before = await button.getAttribute("aria-pressed");
  await button.click();
  await page.waitForTimeout(700);
  return {
    found: true,
    before,
    after: await button.getAttribute("aria-pressed"),
  };
};
await select(bar, "Axis & Grid");
await page.screenshot({ path: join(OUT, "panel-grid-fade.png") });
const gridField = await toggleGridFade();
const gridOff = await stored(bar);
check(
  "패널 「Grid Fade」 를 끄면 저장 값이 false",
  gridField.found === true && gridOff.own.gridFade === false,
  { gridField, own: gridOff.own },
);
await page.evaluate(() => document.activeElement?.blur?.());
await page.locator("[data-canvas-container]").first().focus();
await page.keyboard.press("Meta+z");
await page.waitForTimeout(700);
const gridUndone = await stored(bar);
check(
  "undo 로 격자 끝 흐림이 다시 켜진다",
  gridUndone.own.gridFade === true,
  gridUndone.own,
);
await select(bar, "Axis & Grid");
await toggleGridFade();

// 눈금 글자 축 (`tickLabelAxis`, 미지정 = 두 축) — Bar 패널에서 X 를 골라 둔 채로 다시 열기 · Publish · 코드 보기.
await select(bar, "Axis & Grid");
await chooseEnum("Tick Label Axis", "X");
const axisX = await stored(bar);
check(
  "패널 「Tick Label Axis」 X 가 저장 값이 된다 (새 차트에는 없다)",
  axisX.own.tickLabelAxis === "x" && fresh.bar.own.tickLabelAxis === undefined,
  axisX.own,
);
await page.evaluate(() => document.activeElement?.blur?.());
await page.locator("[data-canvas-container]").first().focus();
await page.keyboard.press("Meta+z");
await page.waitForTimeout(700);
const axisUndone = await stored(bar);
await page.keyboard.press("Meta+Shift+z");
await page.waitForTimeout(700);
const axisRedone = await stored(bar);
check(
  "눈금 글자 축의 undo 는 미지정, redo 는 x",
  axisUndone.own.tickLabelAxis === undefined &&
    axisRedone.own.tickLabelAxis === "x",
  { axisUndone: axisUndone.own, axisRedone: axisRedone.own },
);

// 가로 격자를 그리는 family (Histogram) 도 격자 끝 흐림으로 시작한다.
const histogram = await place("Histogram");
await setFields(histogram, { isAnimationActive: false });
const histogramFresh = await stored(histogram);
check(
  "새 Histogram 은 gridFade true 로 시작한다",
  histogramFresh.own.gridFade === true,
  histogramFresh.own,
);

// 면: 채움 명암 끔 (넓힌 `shapeGradient`) — 끝 흐림은 그대로 both
await setFields(area, { shapeGradient: false });
const areaSet = await stored(area);

// 3. 다시 열기
await page.evaluate(() =>
  window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
);
await page.waitForTimeout(2500); // autosave
await page.reload();
await ready();
const reopened = {
  line: await stored(line),
  area: await stored(area),
  bar: await stored(bar),
};
check(
  "다시 열어도 Line start (가리킴 default · 툴팁 top) · Area both + shapeGradient false · Bar 없음",
  reopened.line.own.hoverStyle === "default" &&
    reopened.line.own.tooltipPlacement === "top" &&
    reopened.area.own.hoverStyle === "spotlight" &&
    reopened.line.own.edgeFade === "start" &&
    reopened.area.own.edgeFade === "both" &&
    reopened.area.own.shapeGradient === false &&
    reopened.bar.own.edgeFade === undefined &&
    // (격자 끝 흐림 — Bar 는 패널에서 끈 값, Line · Area 는 시작 값 그대로.)
    reopened.bar.own.gridFade === false &&
    reopened.line.own.gridFade === true &&
    reopened.bar.own.tickLabelAxis === "x" &&
    reopened.area.own.gridFade === true,
  { areaSet: areaSet.own, reopened },
);
await page.screenshot({ path: join(OUT, "canvas-reopened.png") });
check(
  "해석 값 (소비자가 읽는 props) 도 같다",
  reopened.line.resolved.edgeFade === "start" &&
    reopened.area.resolved.edgeFade === "both" &&
    reopened.area.resolved.shapeGradient === false,
  {
    line: reopened.line.resolved,
    area: reopened.area.resolved,
  },
);
await page.screenshot({ path: join(OUT, "canvas-reopened.png") });

// 4. Publish 창의 DOM
const opened = context.waitForEvent("page");
await page
  .getByRole("button", { name: /^(Preview|미리보기)$/ })
  .first()
  .click();
const pub = await opened;
await pub.waitForURL(/\/publish\//, { timeout: 20000 });
pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
await pub.waitForFunction(
  () => document.querySelectorAll(".react-aria-Chart").length === 4,
  undefined,
  { timeout: 30000 },
);
await pub.waitForFunction(
  () => document.querySelectorAll(".recharts-line-curve").length > 0,
);
await pub.waitForTimeout(800);
const dom = await pub.evaluate(() => {
  const charts = [...document.querySelectorAll(".react-aria-Chart")];
  return charts.map((chart) => {
    const masks = [...chart.querySelectorAll("mask")].map((mask) => {
      const ref = /url\(#([^)]+)\)/.exec(
        mask.querySelector("rect")?.getAttribute("fill") ?? "",
      )?.[1];
      const gradient = ref ? document.getElementById(ref) : null;
      return {
        id: mask.id.replace(/^.*-fade/, "…-fade"),
        stops: gradient
          ? [...gradient.querySelectorAll("stop")].map((stop) => [
              stop.getAttribute("offset"),
              stop.style.stopOpacity,
            ])
          : null,
      };
    });
    const curve = chart.querySelector(
      ".recharts-line-curve, .recharts-area-curve",
    );
    const fillArea = chart.querySelector(".recharts-area-area");
    const fillRef = /url\(["']?#([^)"']+)["']?\)/.exec(
      fillArea?.getAttribute("fill") ?? "",
    )?.[1];
    const fillGradient = fillRef ? document.getElementById(fillRef) : null;
    return {
      masks,
      curveMask: curve ? getComputedStyle(curve).mask.slice(0, 60) : null,
      areaFillStops: fillGradient
        ? [...fillGradient.querySelectorAll("stop")].map((stop) => [
            stop.getAttribute("offset"),
            stop.style.stopOpacity,
          ])
        : null,
      bars: chart.querySelectorAll(".recharts-rectangle").length,
      texts: [...chart.querySelectorAll("svg text")].map((t) =>
        (t.textContent ?? "").trim(),
      ),
      // 격자 끝 흐림 — gradient 로 그은 가로 격자선의 수와 그 stop.
      fadedGrid: [...chart.querySelectorAll("[data-chart-line-fade]")].map(
        (line) => {
          const id = /#([^)"']+)/.exec(line.getAttribute("stroke") ?? "")?.[1];
          const gradient = id ? document.getElementById(id) : null;
          return gradient
            ? [...gradient.querySelectorAll("stop")].map((stop) => [
                Number(stop.getAttribute("offset")),
                Number(stop.style.stopOpacity),
              ])
            : null;
        },
      ),
    };
  });
});
for (const [n, name] of ["line", "area", "bar"].entries())
  await pub
    .locator(".react-aria-Chart")
    .nth(n)
    .screenshot({ path: join(OUT, `publish-${name}.png`) });
const opacities = (stops) => (stops ?? []).map(([, o]) => Number(o));
const lineStops = opacities(dom[0]?.masks[0]?.stops);
const areaStops = opacities(dom[1]?.masks[0]?.stops);
check(
  "Publish: Line 은 시작 쪽만 흐리고 (첫 stop 0 · 끝 stop 1) 곡선이 그 mask 를 쓴다",
  lineStops.length >= 2 &&
    lineStops[0] === 0 &&
    lineStops.at(-1) === 1 &&
    /url\(/.test(dom[0]?.curveMask ?? ""),
  dom[0],
);
check(
  "Publish: Area 는 양끝이 흐리고 (첫 · 끝 stop 0) 채움은 한 값",
  areaStops.length >= 4 &&
    areaStops[0] === 0 &&
    areaStops.at(-1) === 0 &&
    new Set(opacities(dom[1]?.areaFillStops)).size === 1,
  dom[1],
);
check(
  "Publish: Bar 에는 끝 흐림 mask 가 없다",
  dom[2]?.masks.length === 0 && dom[2]?.bars > 0,
  dom[2],
);
const GRID_STOPS = JSON.stringify([
  [0, 0],
  [0.1, 1],
  [0.9, 1],
  [1, 0],
]);
check(
  "Publish: Line · Area 의 가로 격자선은 좌우 10 % 가 풀리는 gradient 이고, 끈 Bar 에는 없다",
  [dom[0], dom[1]].every(
    (chart) =>
      chart.fadedGrid.length > 1 &&
      chart.fadedGrid.every((stops) => JSON.stringify(stops) === GRID_STOPS),
  ) && dom[2].fadedGrid.length === 0,
  { line: dom[0]?.fadedGrid, bar: dom[2]?.fadedGrid },
);
const numeric = (texts) =>
  (texts ?? []).filter((t) => /^[\d.,]+[kM]?$/.test(t));
check(
  "Publish: 눈금 글자 축 X 인 Bar 는 값 눈금 글자가 없고 범주 글자는 있다",
  numeric(dom[2]?.texts).length === 0 &&
    (dom[2]?.texts.length ?? 0) > 0 &&
    numeric(dom[0]?.texts).length > 0,
  { bar: dom[2]?.texts, line: dom[0]?.texts },
);
check(
  "Publish: Histogram 의 가로 격자선도 좌우 10 % 가 풀린다",
  (dom[3]?.fadedGrid.length ?? 0) > 1 &&
    dom[3].fadedGrid.every((stops) => JSON.stringify(stops) === GRID_STOPS),
  dom[3],
);
await pub.close();
await page.bringToFront();

// 5. 코드 보기
const toggle = page.getByRole("button", { name: /^(코드|Code)$/ }).first();
if (await toggle.isVisible().catch(() => false)) await toggle.click();
else {
  await page.locator("[data-canvas-container]").first().focus();
  await page.keyboard.press("Alt+Digit9");
}
await page.waitForSelector(".cm-content", { timeout: 30000 });
await page.waitForTimeout(1200);
const code = await page.evaluate(() =>
  [...document.querySelectorAll(".cm-content .cm-line")]
    .map((line) => line.textContent)
    .join("\n"),
);
writeFileSync(join(OUT, "code.tsx"), code);
const codeLines = code
  .split("\n")
  .filter((l) => /edgeFade|shapeGradient|hoverStyle/.test(l));
check(
  "코드 보기에 edgeFade · shapeGradient false · hoverStyle · tooltipPlacement 가 나온다",
  /edgeFade="start"/.test(code) &&
    /edgeFade="both"/.test(code) &&
    /shapeGradient=\{false\}/.test(code) &&
    /hoverStyle="default"/.test(code) &&
    /hoverStyle="spotlight"/.test(code) &&
    /tooltipPlacement="top"/.test(code),
  { codeLines: codeLines.map((l) => l.trim()) },
);
check(
  "코드 보기에 gridFade (켠 값 · 끈 값) 가 나온다",
  /gridFade=\{false\}/.test(code) && /gridFade(?!=\{false\})/.test(code),
  { lines: code.split("\n").filter((l) => /gridFade/.test(l)) },
);

check("코드 보기에 tickLabelAxis 가 나온다", /tickLabelAxis="x"/.test(code), {
  lines: code.split("\n").filter((l) => /tickLabelAxis/.test(l)),
});

const failed = checks.filter((c) => !c.pass).length;
writeFileSync(
  join(OUT, "edge-fade-roundtrip.json"),
  `${JSON.stringify({ at: new Date().toISOString(), url, checks, errors }, null, 1)}\n`,
);
console.log(
  `확인 ${checks.length} · 실패 ${failed} · page error ${errors.length} → ${join(OUT, "edge-fade-roundtrip.json")}`,
);
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
