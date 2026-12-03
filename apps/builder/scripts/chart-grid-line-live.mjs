#!/usr/bin/env node
// Chart 격자선 한 칸 `gridLine` live (사용자 결정 2026-12-03 — None · Dashed · Solid, headed Chrome).
//   1. Components 패널에서 Bar · Waterfall · Radar 를 넣는다
//   2. Design 패널 — bar 에 「Grid lines」 칸이 있고 옛 「Show grid」 스위치는 없다. 칸에서 Solid 를 고르면 문서에
//      `gridLine: solid` 가 쓰이고, None 이면 「Grid Direction」 칸이 사라진다
//   3. 세 값 (dashed · solid · none) 마다 세 차트에 같은 값을 쓰고 Canvas 를 찍은 뒤 (3-canvas-<값>.png) Publish 를 연다
//      a. dashed — 세 차트 모두 격자선에 `stroke-dasharray="2 5"`
//      b. solid — 점선 0, 격자선 수는 dashed 때와 같다
//      c. none — 격자선 0
//   4. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-grid-line-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-grid-line-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1800)}\n`,
  );
};

const state = loadStorageState(
  `${REPO}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 900 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const INSERTS = [
  ["bar chart", /^Bar Chart$/i],
  ["waterfall chart", /^Waterfall Chart$/i],
  ["radar chart", /^Radar Chart$/i],
];
const TYPES = ["bar", "waterfall", "radar"];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart grid line live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const search = page.getByRole("searchbox", { name: "Search components" });
  if (!(await search.isVisible().catch(() => false))) {
    await page.keyboard.press("Alt+Digit2");
    await page.waitForTimeout(500);
  }
  const charts = () =>
    page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()]
        .filter((r) => ws.root.typeOf(r) === "Chart")
        .map((r) => ({
          type: r.props.chartType,
          gridLine: r.props.gridLine,
          showGrid: r.props.showGrid,
        }));
    });
  for (const [query, name] of INSERTS) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill(query);
    await page.waitForTimeout(400);
    await page
      .locator("button.list-item")
      .filter({ hasText: name })
      .first()
      .click();
    await page.waitForFunction(
      (n) => {
        const ws = window.__COMPOSITION_CATALOG__.workspace;
        return (
          [...ws.root.domInputs.values()].filter(
            (r) => ws.root.typeOf(r) === "Chart",
          ).length > n
        );
      },
      before,
      { timeout: 20000 },
    );
  }
  const placed = await charts();
  record(
    "1. Components panel → bar · waterfall · radar, each placed with its grid dashed (no showGrid prop)",
    TYPES.every((t) =>
      placed.some(
        (c) =>
          c.type === t && c.gridLine === "dashed" && c.showGrid === undefined,
      ),
    ),
    { placed, errors },
  );

  const select = (type) =>
    page.evaluate((t) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const r = [...ws.root.domInputs.values()].find(
        (x) => ws.root.typeOf(x) === "Chart" && x.props.chartType === t,
      );
      ws.selectRecords([r.id]);
    }, type);
  const setAll = (gridLine) =>
    page.evaluate((value) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      for (const r of [...ws.root.domInputs.values()].filter(
        (x) => ws.root.typeOf(x) === "Chart",
      ))
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: r.sourceId }],
            props: { gridLine: { kind: "set", value } },
          }),
        );
    }, gridLine);

  // 2. Design 패널.
  await select("bar");
  const chartTypeShown = () =>
    page
      .getByText(/^Chart type$/i)
      .first()
      .isVisible()
      .catch(() => false);
  if (!(await chartTypeShown())) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Alt+Digit5");
    await page.waitForTimeout(1200);
  }
  const panelHas = (re) =>
    page
      .getByText(re)
      .first()
      .isVisible()
      .catch(() => false);
  const before = {
    gridLines: await panelHas(/^Grid lines$/i),
    showGrid: await panelHas(/^Show grid$/i),
    direction: await panelHas(/^Grid Direction$/i),
  };
  await page.screenshot({ path: `${OUT}/2a-bar-panel-dashed.png` });
  // 칸의 컨트롤 — 이름이 「Grid lines」 인 컨트롤 (셀렉트 · 세그먼트) 에서 값을 고른다.
  const control = await page.evaluate(() => {
    const named = [...document.querySelectorAll("[aria-label]")].filter((e) =>
      /^grid lines$/i.test(e.getAttribute("aria-label") ?? ""),
    );
    return named.map((e) => ({
      tag: e.tagName,
      role: e.getAttribute("role"),
      cls: e.className,
      html: e.outerHTML.slice(0, 600),
    }));
  });
  const pick = async (label) => {
    // 세그먼트 (radio · 버튼) 면 바로, 셀렉트면 열고 옵션을.
    const group = page.locator('[aria-label="Grid lines" i]').first();
    const direct = group.getByText(new RegExp(`^${label}$`, "i")).first();
    if (await direct.isVisible().catch(() => false)) {
      await direct.click();
      return "segment";
    }
    await group.click();
    await page.waitForTimeout(300);
    await page
      .getByRole("option", { name: new RegExp(`^${label}$`, "i") })
      .first()
      .click();
    return "select";
  };
  const how = await pick("Solid");
  await page.waitForTimeout(600);
  const afterSolid = (await charts()).find((c) => c.type === "bar");
  await page.screenshot({ path: `${OUT}/2b-bar-panel-solid.png` });
  await pick("None");
  await page.waitForTimeout(600);
  const afterNone = (await charts()).find((c) => c.type === "bar");
  const directionWhenNone = await panelHas(/^Grid Direction$/i);
  await page.screenshot({ path: `${OUT}/2c-bar-panel-none.png` });
  record(
    "2. Design panel — 「Grid lines」 field (no 「Show grid」), picking Solid · None writes the document, None hides Grid Direction",
    before.gridLines &&
      !before.showGrid &&
      before.direction &&
      afterSolid?.gridLine === "solid" &&
      afterNone?.gridLine === "none" &&
      !directionWhenNone,
    { before, how, afterSolid, afterNone, directionWhenNone, control },
  );

  // 3. 값마다 Canvas · Publish.
  const publishGrid = async () => {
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
      () => document.querySelectorAll(".react-aria-Chart svg").length >= 3,
      null,
      { timeout: 60000 },
    );
    await pub.waitForTimeout(2500);
    const read = await pub.evaluate(() =>
      [...document.querySelectorAll(".react-aria-Chart")].map((chart) => {
        const strokes = [...chart.querySelectorAll("line, path")].filter((e) =>
          (e.getAttribute("stroke") ?? "").includes("--chart-grid"),
        );
        return {
          // 격자 색으로 그은 선 · 경로 (격자선 + 그 색을 빌린 연결선 · 스포크).
          gridStroked: strokes.length,
          dashed: strokes.filter(
            (e) => e.getAttribute("stroke-dasharray") === "2 5",
          ).length,
        };
      }),
    );
    return { pub, read };
  };
  const byValue = {};
  for (const value of ["dashed", "solid", "none"]) {
    await setAll(value);
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${OUT}/3-canvas-${value}.png` });
    const { pub, read } = await publishGrid();
    await pub.screenshot({ path: `${OUT}/3-publish-${value}.png` });
    byValue[value] = read;
    await pub.close();
    await page.bringToFront();
  }
  const each = (value, test) =>
    byValue[value].length === 3 && byValue[value].every(test);
  record(
    "3a. Publish dashed — every chart draws its grid dashed (2 5)",
    each("dashed", (c) => c.dashed > 0),
    byValue.dashed,
  );
  record(
    "3b. Publish solid — no dashed grid, the same lines as dashed",
    each(
      "solid",
      (c, i) =>
        c.dashed === 0 && c.gridStroked === byValue.dashed[i].gridStroked,
    ),
    byValue.solid,
  );
  record(
    "3c. Publish none — the grid lines are gone",
    each(
      "none",
      (c, i) =>
        c.dashed === 0 &&
        c.gridStroked ===
          byValue.dashed[i].gridStroked - byValue.dashed[i].dashed,
    ),
    byValue.none,
  );
  record("4. no page error", errors.length === 0, { errors });
} catch (error) {
  record("live run", false, { error: String(error), errors });
  await page.screenshot({ path: `${OUT}/error.png` }).catch(() => {});
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.pass).length;
  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
}
