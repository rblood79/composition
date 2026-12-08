#!/usr/bin/env node
// ADR-336 Phase 1 live — the schedule header (one builder · one flag · one size list): a new Gantt and
// a new EventCalendar placed from the palette show the one order (today · period · unit Select · own
// controls · create — 사용자 결정 3), their toolbar carries `catalogScheduleNavigation` and its name,
// the root's Size L reaches the unit Select (and the calendar's toggles), Size removed → back to M,
// and Preview (Compare Mode) has the same order and names. Page errors 0.
//
//   BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr336-p1-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr336-p1-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({
  channel: "chrome",
  headless: !process.argv.includes("--headed"),
});
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};

const ORDER = {
  Gantt: ["today", "period", "scale", "zoomOut", "zoomIn", "addTask"],
  EventCalendar: ["today", "period", "view", "display", "resources", "create"],
};

/** A root's toolbar as the Canvas holds it: flag, name, its controls left to right, sizes. */
const toolbarOf = (root) =>
  page.evaluate((root) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const records = [...ws.root.canvasInputs.values()];
    const toolbar = records.find(
      (r) => r.props.catalogScheduleNavigation === root,
    );
    if (!toolbar) return undefined;
    const geo = (id) => ws.root.getGeometry([id]).get(id);
    const under = (id, out = []) => {
      for (const child of ws.root.canvasInputs.get(id)?.children ?? []) {
        out.push(child);
        under(child, out);
      }
      return out;
    };
    const parts = under(toolbar.id).map((id) => ws.root.canvasInputs.get(id));
    const at = (pick) => {
      const r = parts.find(pick);
      return r ? { id: r.id, x: geo(r.id)?.x, size: r.props.size } : undefined;
    };
    const slotted = (slot) => at((r) => r.props.slot === slot);
    const controls = {
      today: slotted("today"),
      period: at((r) => r.ruleId === "CalendarHeader"),
      scale: slotted("scale"),
      view: slotted("view"),
      zoomOut: slotted("zoomOut"),
      zoomIn: slotted("zoomIn"),
      addTask: at((r) => r.ruleId === "DialogTrigger") ?? slotted("addTask"),
      display: slotted("display"),
      resources: slotted("resources"),
      create: slotted("create"),
    };
    const order = Object.entries(controls)
      .filter(([, c]) => c && typeof c.x === "number")
      .sort(([, a], [, b]) => a.x - b.x)
      .map(([key]) => key);
    return {
      id: toolbar.id,
      name: toolbar.props["aria-label"],
      flag: toolbar.props.catalogScheduleNavigation,
      order,
      sizes: Object.fromEntries(
        Object.entries(controls)
          .filter(([, c]) => c)
          .map(([key, c]) => [key, c.size]),
      ),
      // (The Gantt's title is projected by the resolver, the calendar's derived at read — F5.)
      title: (() => {
        const t = parts.find((r) => r.props.slot === "title");
        return t?.derivedProps?.children ?? t?.props.children;
      })(),
    };
  }, root);

/** Write the root's Size (undefined = remove it). */
const setRootSize = (root, size) =>
  page.evaluate(
    ({ root, size }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const record = [...ws.root.canvasInputs.values()].find(
        (r) => r.ruleId === root,
      );
      const id = ws.itemOfRecord(record.id).target.id;
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id }],
          props: {
            size:
              size === undefined
                ? { kind: "remove" }
                : { kind: "set", value: size },
          },
        }),
      );
    },
    { root, size },
  );

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr336 p1 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  for (const root of ["Gantt", "EventCalendar"])
    await page.evaluate((root) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const ctx = {
        graph: ws.runtime.graph,
        records: ws.root.domInputs,
        selection: () => [],
        itemOfRecord: (i) => ws.itemOfRecord(i),
        pageContent: () => ({
          kind: "node",
          id: ws.runtime.graph.getEntry(ws.session.getSnapshot().pageId)
            .children[0],
        }),
        newId: ws.newId,
      };
      ws.execute(h.palette.catalogPaletteInsertPlan(ctx, root).command);
    }, root);
  await page.waitForTimeout(1500);

  for (const root of ["Gantt", "EventCalendar"]) {
    const bar = await toolbarOf(root);
    check(`${root}: toolbar flag`, bar?.flag === root, bar?.flag);
    check(
      `${root}: toolbar name`,
      /navigation|탐색/.test(String(bar?.name)),
      bar?.name,
    );
    check(
      `${root}: the one order (결정 3)`,
      bar?.order.join() === ORDER[root].join(),
      bar?.order,
    );
    check(
      `${root}: period title`,
      /\d{4}/.test(String(bar?.title)),
      bar?.title,
    );
    const unit = root === "Gantt" ? "scale" : "view";
    await setRootSize(root, "L");
    await page.waitForTimeout(600);
    const large = await toolbarOf(root);
    check(
      `${root}: Size L reaches today · unit Select${root === "EventCalendar" ? " · toggles" : ""}`,
      large.sizes.today === "L" &&
        large.sizes[unit] === "L" &&
        (root === "Gantt" ||
          (large.sizes.display === "L" && large.sizes.resources === "L")),
      large.sizes,
    );
    await setRootSize(root, undefined);
    await page.waitForTimeout(600);
    const back = await toolbarOf(root);
    check(
      `${root}: Size removed → M`,
      back.sizes[unit] === "M" && back.sizes.today === "M",
      back.sizes,
    );
  }
  await page.screenshot({ path: `${OUT}/1-canvas.png` });

  const compare = page
    .locator('[aria-label="Compare mode (Preview + Skia)"]')
    .first();
  await compare.click();
  const frame = page.frameLocator("#previewFrame");
  await frame
    .getByRole("toolbar", { name: /Gantt navigation|간트 탐색/ })
    .waitFor({ timeout: 30000 });
  await frame
    .getByRole("toolbar", { name: /Calendar navigation|달력 탐색/ })
    .waitFor({ timeout: 30000 });
  const dom = await frame.locator("body").evaluate((body) =>
    [...body.querySelectorAll("[role=toolbar]")].map((bar) => ({
      name: bar.getAttribute("aria-label"),
      // (Each control's left edge — buttons, the heading, the Select's trigger, the toggles.)
      controls: [
        ...bar.querySelectorAll(
          "button, .react-aria-CalendarHeading, [role=radiogroup], [role=group]",
        ),
      ]
        .filter((el) => el.getBoundingClientRect().width > 0)
        .map((el) => ({
          x: Math.round(el.getBoundingClientRect().left),
          label:
            el.getAttribute("aria-label") ||
            el.textContent?.trim().slice(0, 24) ||
            el.className,
        }))
        .sort((a, b) => a.x - b.x)
        .map((c) => c.label),
    })),
  );
  writeFileSync(`${OUT}/preview-toolbars.json`, JSON.stringify(dom, null, 2));
  const gantt = dom.find((t) => /Gantt|간트/.test(String(t.name)));
  const cal = dom.find((t) => /Calendar|달력/.test(String(t.name)));
  const index = (list, re) => list.findIndex((label) => re.test(label));
  check(
    "preview Gantt: today · period · scale · zoom · add",
    !!gantt &&
      index(gantt.controls, /Today|오늘/) <
        index(gantt.controls, /Previous|이전/) &&
      index(gantt.controls, /Next|다음/) <
        index(gantt.controls, /Week|Day|Month|Time scale|주|척도/) &&
      index(gantt.controls, /Week|Day|Month|Time scale|주|척도/) <
        index(gantt.controls, /Zoom out|축소/),
    gantt?.controls,
  );
  check(
    "preview EventCalendar: today · period · view · display · create",
    !!cal &&
      index(cal.controls, /Today|오늘/) <
        index(cal.controls, /Previous|이전/) &&
      index(cal.controls, /Next|다음/) < index(cal.controls, /^(View|보기)$/) &&
      index(cal.controls, /^(View|보기)$/) <
        index(cal.controls, /^(Display|표시)$/) &&
      index(cal.controls, /^(Display|표시)$/) <
        index(cal.controls, /Create|만들기/),
    cal?.controls,
  );
  await page.screenshot({ path: `${OUT}/2-compare.png` });
} catch (error) {
  check("run", false, String(error?.stack ?? error));
} finally {
  check("page errors 0", errors.length === 0, errors.slice(0, 5));
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`${results.length - failed}/${results.length} PASS`);
  process.exit(failed ? 1 : 0);
}
