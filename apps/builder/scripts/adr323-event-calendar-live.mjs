// ADR-323 G3. 새 프로젝트에 팔레트 원본을 놓고 Canvas와 실행 Preview를 확인한다.
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const out = process.argv[2];
if (!out) throw new Error("검증 결과 폴더를 지정하세요.");
mkdirSync(out, { recursive: true });
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = JSON.parse(
  readFileSync("apps/builder/scripts/.auth-session.json", "utf8"),
);
state.origins = state.origins.map((origin) => ({ ...origin, origin: url }));
const browser = await chromium.launch({ channel: "chrome", headless: false });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1500, height: 940 },
  locale: "en-US",
});
const errors = [];
const observe = (page) => {
  page.on("pageerror", (error) => {
    errors.push(error.message);
    console.error(error.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error")
      console.error(m.location().url, m.text().slice(0, 300));
  });
};
context.on("page", observe);
const page = await context.newPage();
const results = {};
try {
  await page.goto(url + "/dashboard");
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.keyboard.type("ADR-323 G3");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//);
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.evaluate(() => {
    const { workspace: ws, palette } = window.__COMPOSITION_CATALOG__;
    const { command } = palette.catalogPaletteInsertPlan(
      {
        graph: ws.runtime.graph,
        records: ws.root.domInputs,
        selection: () => [],
        itemOfRecord: (id) => ws.itemOfRecord(id),
        pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
        newId: ws.newId,
      },
      "EventCalendar",
    );
    ws.execute(command);
  });
  await page.waitForFunction(() => {
    const { workspace: ws, canvas } = window.__COMPOSITION_CATALOG__;
    const body = [...ws.root.canvasInputs.values()].find(
      (n) => ws.root.typeOf(n) === "EventCalendarView",
    );
    return body && canvas.boundsOf(body.id)?.width > 0;
  });
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  results.canvas = await page.evaluate(async () => {
    const { catalogCanvasNodeData } =
      await import("/src/builder/catalogRuntime/canvasBinding.ts");
    const { workspace: ws, canvas } = window.__COMPOSITION_CATALOG__;
    const nodes = [...ws.root.canvasInputs.values()];
    const view = nodes.find((n) => ws.root.typeOf(n) === "EventCalendarView");
    const heading = nodes.find(
      (n) => ws.root.typeOf(n) === "Heading" && n.props.slot === "title",
    );
    const shapes = catalogCanvasNodeData(ws.root, view.id).children ?? [];
    // 일정 chip = 높이 25 (글자 행 21 + 4) 의 둥근 상자 — 이어진 날을 한 상자가 덮는다.
    const bands = shapes
      .filter((n) => n.type === "box" && n.height === 25 && n.width > 20)
      .map((n) => [n.x, n.y, n.width, n.height]);
    return {
      bands,
      shapeCount: shapes.length,
      view: canvas.boundsOf(view.id),
      title: heading?.derivedProps?.children,
      source: JSON.parse(view.derivedProps._eventCalendarView),
    };
  });
  await page.screenshot({ path: out + "/canvas.png" });
  const popup = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const preview = await popup;
  await preview.locator(".schedule-grid").waitFor();
  results.month = await preview
    .locator(".react-aria-EventCalendar")
    .innerText();
  const heading = preview.locator('.react-aria-EventCalendar [slot="title"]');
  assert.match(await heading.innerText(), /November 2026|2026년 11월/);
  const bands = preview.locator(".schedule-band");
  assert.equal(await bands.count(), 1);
  assert.deepEqual(
    await bands.evaluateAll((es) =>
      es.map((e) => e.closest("[data-schedule-day]").dataset.scheduleDay),
    ),
    ["2026-11-23"],
  );
  results.previewBands = await bands.evaluateAll((es) =>
    es.map((e) => {
      const origin = e
        .closest(".react-aria-EventCalendarView")
        .getBoundingClientRect();
      const r = e.getBoundingClientRect();
      return [r.x - origin.x, r.y - origin.y, r.width, r.height];
    }),
  );
  assert.equal(
    results.canvas.bands.length,
    results.previewBands.length,
    JSON.stringify(results.canvas),
  );
  for (const [i, band] of results.canvas.bands.entries())
    for (const [j, coordinate] of band.entries())
      assert.ok(
        Math.abs(coordinate - results.previewBands[i][j]) <= 1,
        JSON.stringify({ canvas: band, dom: results.previewBands[i] }),
      );
  await preview.screenshot({ path: out + "/preview.png" });
  const day = preview.locator('[data-schedule-day="2026-11-22"]');
  await day.focus();
  await preview.keyboard.press("ArrowRight");
  assert.equal(
    await preview.locator(":focus").getAttribute("data-schedule-day"),
    "2026-11-23",
  );
  await preview.keyboard.press("Enter");
  const dialog = preview.getByRole("dialog");
  await dialog.waitFor();
  assert.match(await dialog.innerText(), /Project kickoff|프로젝트 시작/);
  await preview.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await preview.getByRole("button", { name: /next month|다음 달/i }).click();
  assert.match(await heading.innerText(), /December 2026|2026년 12월/);
  await preview
    .getByRole("button", { name: /previous month|이전 달/i })
    .click();
  await preview.getByRole("radio", { name: /agenda|일정 목록/i }).click();
  await preview.locator(".schedule-agenda").waitFor();
  assert.equal(
    await preview.locator(".schedule-agenda .react-aria-GridListItem").count(),
    2,
  );
  await preview.screenshot({ path: out + "/preview-agenda.png" });
  await preview.getByRole("radio", { name: /^(week|주)$/i }).click();
  await preview.locator(".schedule-time-grid").waitFor();
  await preview.screenshot({ path: out + "/preview-week.png" });
  // Canvas 의 주 · 목록 보기 — 머리의 보기 그룹 선택을 문서에 쓴다.
  for (const view of ["week", "agenda"]) {
    await page.evaluate((view) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const group = [...ws.root.canvasInputs.values()].find(
        (n) =>
          ws.root.typeOf(n) === "ToggleButtonGroup" && n.props.slot === "view",
      );
      const target = ws.itemOfRecord(group.id);
      try {
        ws.execute(
          commands.setFields({
            targets: [target.target],
            props: { defaultSelectedKeys: { kind: "set", value: [view] } },
          }),
        );
      } catch (error) {
        throw new Error(
          JSON.stringify({
            target,
            code: error.code,
            m: error.message,
            d: error.details ?? error.detail,
          }),
        );
      }
    }, view);
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await page.waitForTimeout(400);
    await page.screenshot({ path: out + `/canvas-${view}.png` });
  }
  assert.deepEqual(errors, []);
  results.passed = true;
} finally {
  writeFileSync(
    out + "/results.json",
    JSON.stringify({ ...results, errors }, null, 2),
  );
  await browser.close();
}
