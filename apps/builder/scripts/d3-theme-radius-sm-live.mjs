// 테마 Radius 의 sm 모서리 live (2026-12-06, 사용자 결정): real Builder (headed Chrome), Compare Mode.
// EventCalendar 일정 칩 · ResizableHandle 손잡이 · Gantt 작업 막대가 4px 고정 대신 테마 Radius 의 sm 단.
// - 기본 테마 (Radius md): Preview DOM 4px · Canvas 4.
// - 테마 Radius lg (× 1.5): Preview DOM 6px · Canvas 6 (실제 record 로 Canvas shape 함수를 돌린다).
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/d3-theme-radius-sm-live.mjs <out>
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
// (The saved auth session goes only to a local dev server — never to another origin.)
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(BASE))
  throw new Error(`BUILDER_URL must be a local dev server (http://localhost:<port>), got ${BASE}`);
const state = JSON.parse(readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"));
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({ storageState: state, viewport: { width: 1600, height: 1000 } });
const page = await context.newPage();
const errors = [];
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(`${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1200)}\n`);
};
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });
const FS = (path) => `/@fs${REPO}/${path}`;
const MODULES = {
  radius: FS("packages/shared/src/catalog/rule/themeRadius.ts"),
  ruleShapes: FS("apps/builder/src/builder/catalogRuntime/ruleShapes.ts"),
  calendar: FS("apps/builder/src/builder/catalogRuntime/eventCalendarShapes.ts"),
  timeline: FS("apps/builder/src/builder/catalogRuntime/tableTimelineShapes.ts"),
  barColors: FS("packages/shared/src/catalog/rule/ganttBarColors.ts"),
};

await page.goto(`${BASE}/dashboard`);
await page.getByRole("button", { name: /new project/i }).first().click();
await page.waitForTimeout(300);
await page.keyboard.type("D3 theme radius sm");
await page.keyboard.press("Enter");
await page.waitForURL(/\/builder\//, { timeout: 30000 });
await page.waitForSelector(".app:not(.builder-booting)", { timeout: 30000 });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const compare = page.getByRole("button", { name: "Compare mode (Preview + Skia)", exact: true }).first();
if (await compare.isVisible().catch(() => false)) await compare.click();
await page.waitForTimeout(1500);

const inserted = await page.evaluate(() => {
  const h = window.__COMPOSITION_CATALOG__;
  const ws = h.workspace;
  const ctx = () => ({
    graph: ws.runtime.graph,
    records: ws.root.domInputs,
    selection: () => ws.session.getSnapshot().selection,
    itemOfRecord: (i) => ws.itemOfRecord(i),
    pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
    newId: ws.newId,
  });
  const out = [];
  for (const type of ["EventCalendar", "Gantt", "ResizablePanelGroup"]) {
    try {
      ws.selectRecords([]);
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx(), type).command);
      out.push(type);
    } catch (e) {
      out.push(`${type}: ${String(e).slice(0, 160)}`);
    }
  }
  // The first Handle shows its grip.
  const root = ws.root;
  const handle = [...root.canvasInputs.values()].find((r) => root.typeOf(r) === "ResizableHandle");
  if (handle)
    ws.execute(
      h.commands.setFields({
        targets: [ws.itemOfRecord(handle.id).target],
        props: { withHandle: { kind: "set", value: true } },
      }),
    );
  else out.push("ResizableHandle: none");
  return out;
});
record("palette insert EventCalendar · Gantt · ResizablePanelGroup (+ grip)", inserted.every((x) => !x.includes(":")), inserted);
await page.waitForTimeout(2000);

const measure = (label) =>
  page.evaluate(
    async ({ MODULES, label }) => {
      const { catalogRadiusPx } = await import(MODULES.radius);
      const { catalogResizableHandleShapes } = await import(MODULES.ruleShapes);
      const { eventCalendarShapes } = await import(MODULES.calendar);
      const { tableTimelineShapes } = await import(MODULES.timeline);
      const { GANTT_BAR_OPACITY } = await import(MODULES.barColors);
      const root = window.__COMPOSITION_CATALOG__.workspace.root;
      const recs = [...root.canvasInputs.values()];
      const handle = recs.find((r) => root.typeOf(r) === "ResizableHandle" && r.props.withHandle === true);
      const calendarView = recs.find((r) => typeof r.derivedProps?._eventCalendarView === "string");
      const geo = root.getGeometry([handle.id, calendarView.id]);
      const grip = catalogResizableHandleShapes({ type: "ResizableHandle", node: handle, rect: geo.get(handle.id) })
        .find((s) => s.type === "roundRect");
      const chips = eventCalendarShapes(
        { type: root.typeOf(calendarView), node: calendarView, rect: geo.get(calendarView.id), authoredVisual: {} },
        "sans-serif",
        (ref) => ref,
      ).filter((s) => s.type === "roundRect" && s.fillAlpha === 0.2);
      // Gantt: the time axis cells' task bars (the base fill, taller than a summary line — 6) — their corner.
      const timelineTable = recs.find((r) => typeof r.props.catalogTimelineSource === "string");
      const axisCells = recs.filter((r) => r.ruleId === "Cell" && r.props.catalogTimelinePart !== undefined);
      const cellGeo = root.getGeometry(axisCells.map((r) => r.id));
      const ganttCorners = [
        ...new Set(
          axisCells.flatMap((cell) =>
            tableTimelineShapes(
              {
                node: cell,
                type: "Cell",
                rule: window.__COMPOSITION_CATALOG__.workspace.runtime.graph.library.rules.get(cell.ruleId),
                rect: cellGeo.get(cell.id),
                authoredVisual: {},
                paintProps: { table: timelineTable.props },
              },
              "sans-serif",
              (ref) => ref,
            )
              .filter((s) => s.type === "roundRect" && s.fillAlpha === GANTT_BAR_OPACITY.base && s.height > 6)
              .map((s) => s.radius),
          ),
        ),
      ];
      const chipCorners = [...new Set(chips.flatMap((s) => (Array.isArray(s.radius) ? s.radius : [s.radius])).filter((r) => r > 0))];
      const doc = document.querySelector("#previewFrame")?.contentDocument;
      const css = (selector) => {
        const el = doc?.querySelector(selector);
        return el ? doc.defaultView.getComputedStyle(el).borderTopLeftRadius : null;
      };
      return {
        label,
        canvas: { sm: catalogRadiusPx("sm"), grip: grip?.radius, chipCorners, ganttCorners, ganttCells: axisCells.length },
        dom: {
          chip: css(".schedule-band") ?? css(".schedule-time-event"),
          grip: css(".resizable-grip"),
          ganttTask: css('[data-gantt-bar="task"]'),
        },
      };
    },
    { MODULES, label },
  );

const ok = (m, px) =>
  m.canvas.sm === px &&
  m.canvas.grip === px &&
  m.canvas.chipCorners.length > 0 &&
  m.canvas.chipCorners.every((r) => r === px) &&
  m.canvas.ganttCorners.length > 0 &&
  m.canvas.ganttCorners.every((r) => r === px) &&
  m.dom.chip === `${px}px` &&
  m.dom.grip === `${px}px` &&
  m.dom.ganttTask === `${px}px`;

await page.waitForFunction(() => document.querySelector("#previewFrame")?.contentDocument?.querySelector(".resizable-grip"), null, { timeout: 20000 });
const before = await measure("theme Radius md");
record("기본 테마 Radius (md): 칩 · 손잡이 · Gantt 막대 = 4 (Canvas = Preview)", ok(before, 4), before);
await page.screenshot({ path: `${OUT}/1-md.png` });

await page.evaluate(() => {
  const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
  ws.execute(
    c.createTheme({
      theme: {
        kind: "theme",
        id: "project:theme:radius-lg",
        name: "Radius lg",
        tokenIds: [],
        preset: { tint: "blue", neutral: "neutral", radius: "lg", darkMode: "light" },
      },
      activate: true,
    }),
  );
});
await page.waitForTimeout(2500);
const after = await measure("theme Radius lg");
record("테마 Radius lg (× 1.5): 칩 · 손잡이 · Gantt 막대 = 6 (Canvas = Preview)", ok(after, 6), after);
await page.screenshot({ path: `${OUT}/2-lg.png` });

record("page errors 0", errors.length === 0, errors.slice(0, 10));
writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exitCode = results.every((x) => x.pass) ? 0 : 1;
