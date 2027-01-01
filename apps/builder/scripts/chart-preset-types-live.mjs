// All registered chart types: declared sample tables (ADR-355) -> QuickConnect -> Canvas scene / Preview SVG.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { loadStorageState } from "./perf-baseline.mjs";
import { connectSampleInPage } from "./sample-connect-page.mjs";
const out =
  process.env.CHART_OUT ?? ".agent/runs/20261210-chart-presets/baseline";
mkdirSync(out, { recursive: true });
const base = process.env.BUILDER_URL ?? "http://localhost:5173";
// (Of the checkout the server runs from: run this at its root.)
const rendering = `/@fs${process.cwd()}/packages/rendering/src/chart`;
const browser = await chromium.launch({
  channel: "chrome",
  headless: process.env.HEADLESS === "1",
});
const ctx = await browser.newContext({
  storageState: loadStorageState(
    // (A worktree has none: the main checkout's, by its path.)
    process.env.AUTH_SESSION ??
      `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
    base,
  ),
  viewport: { width: 1500, height: 1000 },
  locale: "en-US",
});
const page = await ctx.newPage(),
  errors = [],
  results = [];
let types = [],
  selected = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(`${base}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  // (The name field has the focus.)
  await page.waitForTimeout(300);
  await page.keyboard.type("All chart preset verification");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//);
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
  await page.waitForTimeout(1800);
  types = await page.evaluate(async (rendering) => {
    const { CHART_TYPES } = await import(`${rendering}/types.ts`);
    return CHART_TYPES;
  }, rendering);
  selected = types.filter(
    (t) =>
      !process.env.CHART_TYPES ||
      process.env.CHART_TYPES.split(",").includes(t),
  );
  if (!selected.length) throw new Error("No registered chart types selected");
  for (const type of selected) {
    let id;
    try {
      const setup = await page.evaluate(connectSampleInPage, {
        type: "Chart",
        chartType: type,
      });
      id = setup.id;
      await page.waitForTimeout(900);
      await page.bringToFront();
      const canvas = await page.evaluate(
        async ([id, rendering]) => {
          const ws = window.__COMPOSITION_CATALOG__.workspace;
          const record = ws.root.canvasInputs.get(
            ws.root.recordsOfSource(id)[0],
          );
          const p = { ...record.props, ...record.derivedProps };
          const m = await import(`${rendering}/index.ts`);
          const family = m.chartFamilyOf(p.chartType);
          if (family) await m.loadChartFamily(family);
          const scene = m.computeChartScene(p, p.data ?? [], {
            width: 640,
            height: 400,
          });
          return {
            props: p,
            empty: scene.empty,
            marks: scene.marks.length,
            diagnostics: scene.diagnostics ?? [],
            rows: (p.data ?? []).length,
            geometry: ws.root.getGeometry([record.id]).get(record.id),
          };
        },
        [id, rendering],
      );
      await page.screenshot({ path: `${out}/${type}-canvas.png` });
      await page
        .getByRole("button", { name: /Compare mode/i })
        .first()
        .click();
      await page.locator("iframe#previewFrame").waitFor();
      await page.waitForTimeout(1000);
      const frame = page.frame({ url: /preview\.html/ });
      // (A kind's drawing code is fetched when it is first shown.)
      await frame
        .waitForFunction(
          (id) =>
            document.querySelector(
              `[data-catalog-id$="::${id}"] :is(svg path[d], svg rect, svg circle)`,
            ),
          id,
          { timeout: 8000 },
        )
        .catch(() => {});
      const dom = await frame.evaluate((id) => {
        const root = document.querySelector(`[data-catalog-id$="::${id}"]`);
        return root
          ? {
              status: root.getAttribute("data-chart-status"),
              rows: root.getAttribute("data-chart-row-count"),
              diagnostics: root.getAttribute("data-chart-diagnostics"),
              text: root.textContent,
              paths: root.querySelectorAll(
                "svg path[d],svg rect,svg circle,svg text",
              ).length,
              invalidGeometry: [
                ...root.querySelectorAll("svg path,svg rect,svg circle"),
              ].some((n) =>
                [...n.attributes].some(
                  (a) =>
                    /^(d|x|y|cx|cy|r|width|height)$/.test(a.name) &&
                    /NaN|Infinity/.test(a.value),
                ),
              ),
              html: root.outerHTML.slice(0, 100000),
            }
          : null;
      }, id);
      await page.screenshot({ path: `${out}/${type}-preview.png` });
      const pass =
        setup.readBack &&
        !canvas.empty &&
        !canvas.diagnostics.some((d) => d.severity === "error") &&
        canvas.marks > 0 &&
        dom?.status === "ready" &&
        canvas.rows > 0 &&
        dom.rows === String(canvas.rows) &&
        dom.paths > 0 &&
        !dom.invalidGeometry;
      results.push({ type, setup, canvas, dom, pass });
      console.log(
        pass ? "PASS" : "FAIL",
        type,
        JSON.stringify({
          empty: canvas.empty,
          marks: canvas.marks,
          diagnostics: canvas.diagnostics,
          status: dom?.status,
          paths: dom?.paths,
        }),
      );
      await page
        .getByRole("button", { name: /Skia only mode/i })
        .first()
        .click();
    } catch (e) {
      results.push({ type, pass: false, error: String(e) });
      console.log("ERROR", type, String(e));
      if (await page.getByRole("button", { name: /Skia only mode/i }).count())
        await page
          .getByRole("button", { name: /Skia only mode/i })
          .first()
          .click();
    }
    if (id)
      await page.evaluate((id) => {
        const h = window.__COMPOSITION_CATALOG__;
        h.workspace.execute(
          h.commands.removeTargets({ targets: [{ kind: "node", id }] }),
        );
      }, id);
    writeFileSync(
      `${out}/results.json`,
      JSON.stringify({ types, results, errors }, null, 2),
    );
  }
} catch (e) {
  console.error(e);
  writeFileSync(`${out}/failure.txt`, String(e.stack));
  process.exitCode = 1;
} finally {
  writeFileSync(
    `${out}/results.json`,
    JSON.stringify({ types, selected, results, errors }, null, 2),
  );
  await browser.close();
  if (
    !selected.length ||
    results.length !== selected.length ||
    new Set(results.map((r) => r.type)).size !== selected.length ||
    results.some((r) => !r.pass) ||
    errors.length
  )
    process.exitCode = 1;
}
