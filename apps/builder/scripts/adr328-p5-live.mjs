#!/usr/bin/env node
// ADR-328 Phase 5 live (G5) — Design 패널의 레이어 컨트롤 · 프리셋 · Library 카드가 실제 Builder 에서 돈다.
//   1. 패널 「Add layer」 — 문서에 `layers` 한 항목 (값 필드 = Chart 의 값 필드) · Canvas record 가 받는다.
//   2. 패널 「Value field」 → plan · 「Calculation」 → 추세 — 문서 값이 따라온다.
//   3. Undo 세 번 = 레이어 없음, Redo 세 번 = 2 의 값.
//   4. 다시 열기 — `layers` 그대로 · 패널에 그 행.
//   5. 프리셋 「Bar + line」 = 선 레이어 하나 (값 필드 = Chart 의 값 필드), 「Default」 = 레이어 없음.
//   6. 원천 변경 — 레이어의 값 열이 사라져도 레이어는 남고 (패널에 그 이름), 다른 열로 다시 지정한다.
//   7. Publish — scene host 가 그리고 범례에 레이어 이름.
//   8. Library — Chart 카드의 레이어 프리셋 표본 둘 (Bar + Line · Radial HUD) 이 그려진다.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr328-p5-live.mjs <out-dir> [--headless]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr328-p5-live";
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
const browser = await chromium.launch({
  headless: process.argv.includes("--headless"),
  channel: "chrome",
});
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1500, height: 1100 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const ROWS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((month, k) => ({
  id: `r${k}`,
  month,
  sales: 20 + k * 8,
  plan: [40, 22, 51, 30, 62, 45][k],
  high: 34 + k * 9,
}));
const CHART = "project:node:p5-chart";

const ready = () =>
  page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, {
    timeout: 30000,
  });
/** 문서의 `layers` (자기 값). */
const layers = () =>
  page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return ws.runtime.graph.getEntry(id).props?.layers?.value ?? null;
  }, CHART);
const selectChart = () =>
  page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const rec = [...ws.root.domInputs.values()].find((r) => r.sourceId === id);
    ws.selectRecords(rec ? [rec.id] : []);
    return rec?.props?.layers?.length ?? 0;
  }, CHART);
/** Design 패널을 열고 닫힌 구획을 편다 (닫힌 구획은 내용을 그리지 않는다). */
const openPanel = async () => {
  const rail = await page.evaluate(() =>
    [...document.querySelectorAll(".panel-toggle-rail button")].map((b) => [
      b.getAttribute("aria-label"),
      b.getAttribute("aria-pressed"),
    ]),
  );
  const design = rail.find(([label]) =>
    /^(design|properties|디자인|속성)$/i.test(label ?? ""),
  );
  if (design && design[1] === "false")
    await page
      .locator(`.panel-toggle-rail button[aria-label="${design[0]}"]`)
      .first()
      .click();
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    for (const b of document.querySelectorAll('button[aria-expanded="false"]'))
      if (/^(Series|시리즈|Content|콘텐츠|내용)$/.test(b.textContent.trim()))
        b.click();
  });
  await page.waitForTimeout(800);
};
/** legend 가 `name` 인 칸의 Select 를 열어 `option` 을 고른다. 선택지 글자를 돌려준다. */
const pick = async (scope, name, option) => {
  const field = scope
    .locator("fieldset")
    .filter({ has: page.locator("legend", { hasText: name }) })
    .first();
  await field.locator("button").first().click();
  await page.waitForTimeout(400);
  const options = await page.evaluate(() =>
    [...document.querySelectorAll('[role="option"]')].map((o) =>
      o.textContent.trim(),
    ),
  );
  await page.getByRole("option", { name: option }).first().click();
  await page.waitForTimeout(700);
  return options;
};

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr328 p5 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await ready();
  await page.waitForTimeout(1500);

  await page.evaluate(
    ({ ROWS, CHART }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const set = (value) => ({ kind: "set", value });
      const before = new Set(
        [...ws.root.domInputs.values()]
          .filter((r) => ws.root.typeOf(r) === "Chart")
          .map((r) => r.id),
      );
      ws.selectRecords([]);
      ws.execute(
        h.palette.catalogPaletteInsertPlan(
          {
            graph: ws.runtime.graph,
            records: ws.root.domInputs,
            selection: () => ws.session.getSnapshot().selection,
            itemOfRecord: (i) => ws.itemOfRecord(i),
            pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
            newId: () => CHART,
          },
          "Chart",
        ).command,
      );
      const rec = [...ws.root.domInputs.values()].find(
        (r) => ws.root.typeOf(r) === "Chart" && !before.has(r.id),
      );
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: rec.sourceId }],
          props: {
            chartType: set("bar"),
            data: set(ROWS),
            color: set(""),
            dimension: set("month"),
            metric: set("sales"),
            showLegend: set(true),
          },
        }),
      );
      return rec.sourceId;
    },
    { ROWS, CHART },
  );
  await page.waitForTimeout(1500);
  await selectChart();
  await openPanel();
  await page.screenshot({ path: `${OUT}/0-panel.png` });

  // 1. Add layer.
  const add = page.locator("[data-chart-add-layer]");
  const addFound = await add.count();
  if (addFound) await add.first().click();
  await page.waitForTimeout(900);
  const added = await layers();
  const drawn = await selectChart();
  // (판독 M1 — 레이어가 정하지 않은 칸은 레이어 종류의 기준값: 막대 base 의 선 레이어 「Line width」 = 3.)
  const lineWidth = await page
    .locator('[data-chart-layer="L1"]')
    .getByRole("textbox", { name: /Line width|선 두께/i })
    .inputValue()
    .catch((error) => `missing: ${error.message.slice(0, 80)}`);
  record(
    "1. panel 「Add layer」 — the document takes one layer (value = the chart's value field), the Canvas record follows, the Line width cell shows the layer type's default",
    addFound === 1 &&
      added?.length === 1 &&
      added[0].id === "L1" &&
      added[0].type === "line" &&
      added[0].value === "sales" &&
      drawn === 1 &&
      Number.parseFloat(lineWidth) === 3,
    { addFound, added, drawn, lineWidth },
  );

  // 2. 값 필드 · 계산.
  const row = page.locator('[data-chart-layer="L1"]');
  const valueOptions = await pick(row, /Value field|값 필드/, "plan");
  const deriveOptions = await pick(row, /Calculation|계산/, /Trend|추세/);
  const edited = await layers();
  await page.screenshot({ path: `${OUT}/2-panel-layer.png` });
  record(
    "2. panel — Value field → plan · Calculation → trend write the layer",
    edited?.[0]?.value === "plan" &&
      edited[0].derive?.kind === "trend" &&
      ["sales", "plan", "high"].every((key) => valueOptions.includes(key)),
    { edited, valueOptions, deriveOptions },
  );

  // 3. Undo · Redo.
  const history = await page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const read = () =>
      ws.runtime.graph.getEntry(id).props?.layers?.value ?? null;
    for (let i = 0; i < 3; i++) ws.undo();
    const undone = read();
    for (let i = 0; i < 3; i++) ws.redo();
    return { undone, redone: read() };
  }, CHART);
  record(
    "3. undo ×3 = no layers · redo ×3 = the edited layer",
    history.undone === null &&
      JSON.stringify(history.redone) === JSON.stringify(edited),
    history,
  );

  // 4. 다시 열기.
  await page.waitForTimeout(2500);
  await page.reload();
  await ready();
  await page.waitForTimeout(3500);
  const reopened = await layers();
  await selectChart();
  await openPanel();
  const rowAfter = await page.locator('[data-chart-layer="L1"]').count();
  await page.screenshot({ path: `${OUT}/4-reopened.png` });
  record(
    "4. reopened — `layers` kept, the panel lists the row",
    JSON.stringify(reopened) === JSON.stringify(edited) && rowAfter >= 1,
    { reopened, rowAfter },
  );

  // 5. 프리셋.
  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  const presetOptions = await pick(
    panel,
    /^(Preset|프리셋)$/,
    /Bar \+ line|막대 \+ 선/i,
  );
  const preset = await layers();
  await page.screenshot({ path: `${OUT}/5-preset.png` });
  await pick(panel, /^(Preset|프리셋)$/, /^(Default|기본)$/);
  const cleared = await layers();
  record(
    "5. preset 「Bar + line」 = one line layer on the chart's value field · 「Default」 clears the layers",
    preset?.length === 1 &&
      preset[0].type === "line" &&
      preset[0].value === "sales" &&
      preset[0].derive === undefined &&
      cleared === null,
    { presetOptions, preset, cleared },
  );

  // 6. 원천 변경 뒤 다시 지정.
  await pick(panel, /^(Preset|프리셋)$/, /Bar \+ line|막대 \+ 선/i);
  const row2 = page.locator('[data-chart-layer="L1"]');
  await pick(row2, /Value field|값 필드/, "plan");
  await page.evaluate(
    ({ ROWS, CHART }) => {
      const h = window.__COMPOSITION_CATALOG__;
      h.workspace.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: CHART }],
          props: {
            data: {
              kind: "set",
              value: ROWS.map(({ plan: _plan, ...rest }) => rest),
            },
          },
        }),
      );
    },
    { ROWS, CHART },
  );
  await page.waitForTimeout(1200);
  const kept = await layers();
  const shown = await row2
    .locator("fieldset")
    .filter({ has: page.locator("legend", { hasText: /Value field|값 필드/ }) })
    .first()
    .locator("button")
    .first()
    .textContent();
  const reassignOptions = await pick(row2, /Value field|값 필드/, "high");
  const reassigned = await layers();
  await page.screenshot({ path: `${OUT}/6-reassigned.png` });
  record(
    "6. source change — the layer stays with its (missing) field named in the panel, then takes another column",
    kept?.[0]?.value === "plan" &&
      /plan/.test(shown ?? "") &&
      reassigned?.[0]?.value === "high" &&
      !reassignOptions.includes("plan") === false,
    { kept, shown, reassignOptions, reassigned },
  );

  // 6b. 보기 재연결 (breakdown §3.1 — G5): 보기의 결과 열 `actual` · `floor` 에서 하나씩 빼고 다시 연결한다.
  const CHART2 = "project:node:p5-chart2";
  const viewIdOf = (keys) => `project:view:p5-${keys.join("-")}`;
  const rebind = (keys) =>
    page.evaluate(
      ({ CHART2, viewId }) => {
        const { workspace: ws, binding } = window.__COMPOSITION_CATALOG__;
        const ref = binding.catalogBindingRef({
          source: "dataTable",
          collectionId: "sales",
          name: "Sales",
        });
        ws.execute(
          binding.catalogBindingCommand([{ kind: "node", id: CHART2 }], {
            ...ref,
            viewId,
          }),
        );
        return ws.runtime.graph.getEntry(CHART2).props?.layers?.value ?? null;
      },
      { CHART2, viewId: viewIdOf(keys) },
    );
  const layers2 = () =>
    page.evaluate(
      (id) =>
        window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(id)
          .props?.layers?.value ?? null,
      CHART2,
    );
  const select2 = () =>
    page.evaluate((id) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const rec = [...ws.root.domInputs.values()].find(
        (r) => ws.root.typeOf(r) === "Chart" && r.sourceId === id,
      );
      ws.selectRecords(rec ? [rec.id] : []);
      return rec?.props?.layers?.length ?? 0;
    }, CHART2);
  const cellText = (scope, name) =>
    scope
      .locator("fieldset")
      .filter({ has: page.locator("legend", { hasText: name }) })
      .first()
      .locator("button")
      .first()
      .textContent();
  await page.evaluate(
    ({ CHART2 }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const set = (value) => ({ kind: "set", value });
      ws.execute(
        h.commands.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:sales",
              name: "Sales",
              schema: [
                { id: "f-month", key: "month", type: "string" },
                { id: "f-actual", key: "actual", type: "number" },
                { id: "f-floor", key: "floor", type: "number" },
              ],
              mockData: ["Jan", "Feb", "Mar", "Apr"].map((month, i) => ({
                id: `s${i}`,
                month,
                actual: 40 + i * 10,
                floor: 10 + i * 5,
              })),
              useMockData: true,
            },
          ],
        }),
      );
      // 공유 보기 셋 — 결과 열이 (actual · floor) · (actual) · (floor). 집계 열은 id 없이 key 로 읽힌다.
      for (const keys of [["actual", "floor"], ["actual"], ["floor"]])
        ws.execute(
          h.commands.addView({
            entry: {
              kind: "view",
              id: `project:view:p5-${keys.join("-")}`,
              name: keys.join(" + "),
              source: { collectionId: "data:collection:sales" },
              where: { id: "where", op: "and", items: [] },
              groupBy: [["data:field:f-month"]],
              aggregates: keys.map((key) => ({
                fn: "sum",
                field: [`data:field:f-${key}`],
                as: key,
              })),
            },
          }),
        );
      ws.selectRecords([]);
      ws.execute(
        h.palette.catalogPaletteInsertPlan(
          {
            graph: ws.runtime.graph,
            records: ws.root.domInputs,
            selection: () => ws.session.getSnapshot().selection,
            itemOfRecord: (i) => ws.itemOfRecord(i),
            pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
            newId: () => CHART2,
          },
          "Chart",
        ).command,
      );
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: CHART2 }],
          props: { chartType: set("bar"), color: set("") },
        }),
      );
    },
    { CHART2 },
  );
  await rebind(["actual", "floor"]);
  await page.evaluate(
    ({ CHART2 }) => {
      const h = window.__COMPOSITION_CATALOG__;
      h.workspace.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: CHART2 }],
          props: {
            metric: { kind: "set", value: "actual" },
            layers: {
              kind: "set",
              value: [
                { id: "L1", type: "area", value: "actual", valueLow: "floor" },
              ],
            },
          },
        }),
      );
    },
    { CHART2 },
  );
  await page.waitForTimeout(800);
  const bandDrawn = await select2();
  // floor 만 없는 보기 → 아래 값 슬롯만 비고, 두 열이 돌아와도 자동 지정은 없다 → 패널에서 다시 고른다.
  const noFloor = await rebind(["actual"]);
  const stillEmpty = await rebind(["actual", "floor"]);
  await page.waitForTimeout(800);
  await select2();
  await openPanel();
  const band = page.locator('[data-chart-layer="L1"]');
  const lowPrompt = await cellText(band, /Lower value field|아래 값 필드/);
  await pick(band, /Lower value field|아래 값 필드/, "floor");
  const lowBack = await layers2();
  // actual 만 없는 보기 → 값 슬롯만 빈다.
  const noActual = await rebind(["floor"]);
  await rebind(["actual", "floor"]);
  await page.waitForTimeout(800);
  await select2();
  await openPanel();
  const valuePrompt = await cellText(band, /^(Value field|값 필드)$/);
  await pick(band, /^(Value field|값 필드)$/, "actual");
  const valueBack = await layers2();
  await page.waitForTimeout(600);
  const bandBack = await select2();
  await page.screenshot({ path: `${OUT}/6b-rebind.png` });
  const BAND = { id: "L1", type: "area", value: "actual", valueLow: "floor" };
  // (키 순서와 무관하게 — 다시 쓴 키는 뒤에 온다.)
  const sorted = (layer) =>
    JSON.stringify(
      Object.entries(layer ?? {}).sort(([a], [b]) => a.localeCompare(b)),
    );
  const same = (a, b) =>
    Array.isArray(a) &&
    a.length === b.length &&
    a.every((layer, i) => sorted(layer) === sorted(b[i]));
  record(
    "6b. view rebind (§3.1) — only the missing slot is emptied (no auto pick), the panel asks for it, re-picking restores the band",
    bandDrawn === 1 &&
      same(noFloor, [{ ...BAND, valueLow: "" }]) &&
      same(stillEmpty, [{ ...BAND, valueLow: "" }]) &&
      /Choose|고르/.test(lowPrompt ?? "") &&
      same(lowBack, [BAND]) &&
      same(noActual, [{ ...BAND, value: "" }]) &&
      /Choose|고르/.test(valuePrompt ?? "") &&
      same(valueBack, [BAND]) &&
      bandBack === 1,
    {
      bandDrawn,
      noFloor,
      stillEmpty,
      lowPrompt,
      lowBack,
      noActual,
      valuePrompt,
      valueBack,
      bandBack,
    },
  );

  // 7. Publish.
  await page.waitForTimeout(2500);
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
      document.querySelectorAll(".react-aria-Chart [data-chart-family]")
        .length >= 1,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const host = await pub.evaluate(() => {
    const el = document.querySelector(".react-aria-Chart");
    const family = el.querySelector("[data-chart-family]");
    return {
      family: family?.dataset.chartFamily,
      marks: Number(family?.dataset.chartMarkCount ?? 0),
      recharts: el.querySelectorAll(".recharts-bar-rectangle").length,
      texts: [...el.querySelectorAll("[data-chart-family] text")].map(
        (t) => t.textContent,
      ),
    };
  });
  await pub.screenshot({ path: `${OUT}/7-publish.png` });
  await pub.close();
  await page.bringToFront();
  record(
    "7. publish — the scene host draws the layered chart, the legend names the layer",
    host.family === "bar" &&
      host.marks > 0 &&
      host.recharts === 0 &&
      host.texts.includes("high"),
    host,
  );

  // 8. Library 카드.
  const library = await page.evaluate(async () => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    try {
      ws.showDefinition("view:components");
    } catch (e) {
      return { error: String(e?.code ?? e?.message ?? e).slice(0, 200) };
    }
    await new Promise((resolve) => setTimeout(resolve, 6000));
    const presets = [...ws.root.domInputs.values()].filter(
      (r) =>
        ws.root.typeOf(r) === "Chart" &&
        Array.isArray(r.props?.layers) &&
        r.props.layers.length > 0,
    );
    const geometry = ws.root.getGeometry(presets.map((r) => r.id));
    return {
      presets: presets.map((r) => ({
        chartType: r.props.chartType,
        layers: r.props.layers.map((l) => [l.type, l.value]),
        rows: Array.isArray(r.props.data) ? r.props.data.length : null,
        width: geometry.get(r.id)?.width ?? 0,
        height: geometry.get(r.id)?.height ?? 0,
      })),
    };
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/8-library.png` });
  const byType = (type) => library.presets?.find((p) => p.chartType === type);
  record(
    "8. library — the Chart card draws the two layer presets (Bar + Line · Radial HUD)",
    !library.error &&
      library.presets?.length === 2 &&
      JSON.stringify(byType("bar")?.layers) ===
        JSON.stringify([["line", "value"]]) &&
      JSON.stringify(byType("radialColumn")?.layers) ===
        JSON.stringify([
          ["radialArea", "value"],
          ["radialScatter", "value"],
        ]) &&
      library.presets.every((p) => p.width > 0 && p.height > 0),
    library,
  );
  // (Library 를 열면 Table 카드의 Gantt 종류가 `schedulePreset` 을 받지 못해 오류를 낸다 — HEAD 의 ADR-323 쪽 결함이고
  //   이 스크립트의 변경과 무관하다: `libraryPageSync.test.ts` 가 같은 오류로 실패한다. 따로 적는다.)
  const foreign = errors.filter((e) => /schedulePreset/.test(e));
  const own = errors.filter((e) => !/schedulePreset/.test(e));
  record(
    "E. no page errors (Library 의 schedulePreset 오류는 따로)",
    own.length === 0,
    {
      own,
      foreign,
    },
  );
} catch (error) {
  record("X. script error", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  writeFileSync(`${OUT}/result.json`, JSON.stringify(results, null, 2));
  await browser.close();
  process.exit(results.every((r) => r.pass) ? 0 : 1);
}
