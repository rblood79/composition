#!/usr/bin/env node
// Gantt body layer follow-up live (2026-12-06, commit 22e4e8a3b): the body box's one `::after` layer
// (today line · grid) checked where the first live round did not reach —
//   A. a fixed-height Gantt with virtual scroll: the layer spans the whole body, the line shows at
//      the top, the middle and the bottom of the scroll;
//   B. 「더 보기」 (the `tbody` body) — the same;
//   C. the pinned Task column over the layer (horizontal scroll when the columns overflow);
//   D. scroll cost of the lifted row boxes (`z-index: auto · contain: size style` — `Table.css`)
//      against RAC's own (`z-index: 0 · contain: size layout style`), same page, A/B by a style tag;
//   E. Canvas: after a row is deleted (the body gets shorter) the today line's slice is what a fresh
//      paint draws (no stale fade).
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/gantt-body-layer-live.mjs [out-dir]
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const require = createRequire(import.meta.url);
const { PNG } = require("pngjs");
const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/gantt-body-layer-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const PUBLISH = `${BASE}/publish/`;
const ROWS = Number(process.env.ROWS ?? 400);
// (`ONLY=C` — the sections to run; a Vite reload from another session's save can cut a long run.)
const ONLY = process.env.ONLY ?? "ABCDE";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  storageState: state,
  locale: "en-US",
  viewport: { width: 1400, height: 900 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};
const pad = (n) => String(n).padStart(2, "0");
const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const dayOf = (offset) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const TASKS = Array.from({ length: ROWS }, (_, i) => ({
  id: "t" + i,
  name: "Task " + i,
  begin: dayOf((i % 9) - 4),
  end: dayOf((i % 9) - 1),
}));

/** The pixels of `clip` in a page screenshot. */
async function pixels(target, clip) {
  const png = PNG.sync.read(await target.screenshot({ clip }));
  return png;
}
/** Whether a column of pixels holds the accent line (blue dominant). */
function accentRun(png, x) {
  let hits = 0;
  for (let y = 0; y < png.height; y += 1) {
    const i = (png.width * y + x) << 2;
    const [r, g, b] = [png.data[i], png.data[i + 1], png.data[i + 2]];
    // (Faint at the list's end by design — 15 % accent: any blue tint over the white · hatch.)
    if (b > r + 8 && b > g + 4) hits += 1;
  }
  return hits / png.height;
}

try {
  // 1. Builder: a project with the palette's Gantt, connected to a table of ROWS tasks.
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("zz gantt body layer live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
  await page.waitForTimeout(1500);
  const placed = await page.evaluate(
    async ({ tasks }) => {
      const {
        workspace: ws,
        commands: c,
        palette,
      } = window.__COMPOSITION_CATALOG__;
      const host = {
        graph: ws.runtime.graph,
        get records() {
          return ws.root.domInputs;
        },
        selection: () => [],
        itemOfRecord: (id) => ws.itemOfRecord(id),
        pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
        newId: ws.newId,
      };
      const plan = palette.catalogPaletteInsertPlan(host, "Gantt");
      ws.execute(plan.command);
      ws.execute(
        c.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:tasks",
              name: "Tasks",
              keyField: "f-id",
              schema: [
                ["id", "string"],
                ["name", "string"],
                ["begin", "date"],
                ["end", "date"],
              ].map(([key, type]) => ({ id: "f-" + key, key, type })),
              useMockData: true,
              mockData: tasks,
            },
          ],
        }),
      );
      // A fixed height: the body scrolls inside the Gantt.
      ws.execute(
        c.setFields({
          targets: [{ kind: "node", id: plan.id }],
          visual: { height: { kind: "set", value: "460px" } },
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 800));
      const record = [...ws.root.canvasInputs.values()].find(
        (r) => r.ruleId === "Gantt",
      );
      ws.session.select([ws.itemOfRecord(record.id)]);
      return { gantt: plan.id };
    },
    { tasks: TASKS },
  );
  await page.waitForTimeout(500);

  // E. Canvas first (before binding): the sample rows; delete one, compare with a fresh paint.
  if (ONLY.includes("E")) {
    const canvasClip = await page.evaluate(() => {
      const canvas = [...document.querySelectorAll("canvas")].sort(
        (a, b) =>
          b.getBoundingClientRect().width * b.getBoundingClientRect().height -
          a.getBoundingClientRect().width * a.getBoundingClientRect().height,
      )[0];
      const r = canvas.getBoundingClientRect();
      return {
        x: Math.round(r.x),
        y: Math.round(r.y),
        width: Math.round(r.width),
        height: Math.round(r.height),
      };
    });
    const removed = await page.evaluate(async () => {
      const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
      const rows = [...ws.root.canvasInputs.values()].filter(
        (r) => ws.root.typeOf?.(r) === "Row" || r.ruleId === "Row",
      );
      const review = rows.find((r) =>
        [...ws.root.canvasInputs.values()].some(
          (child) =>
            child.parentId === r.id && child.props?.children === "Review",
        ),
      );
      const item = review && ws.itemOfRecord(review.id);
      if (!item) return { ok: false, rows: rows.length };
      ws.execute(c.removeTargets({ targets: [item.target] }));
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return { ok: true };
    });
    // (No selection overlay in either paint — the fresh load selects nothing.)
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.session.select([]),
    );
    await page.mouse.move(5, 5);
    await page.waitForTimeout(800);
    const incremental = await pixels(page, canvasClip);
    writeFileSync(`${OUT}/E-incremental.png`, PNG.sync.write(incremental));
    await page.reload();
    await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
    await page.waitForTimeout(3000);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(800);
    const fresh = await pixels(page, canvasClip);
    writeFileSync(`${OUT}/E-fresh.png`, PNG.sync.write(fresh));
    // (The Gantt's body only — the chrome's storage icon differs after a reload.)
    const body = { x0: 200, x1: 1330, y0: 158, y1: 330 };
    let differing = 0;
    for (let i = 0; i < fresh.data.length; i += 4) {
      const px = (i >> 2) % fresh.width;
      const py = Math.floor((i >> 2) / fresh.width);
      if (px < body.x0 || px > body.x1 || py < body.y0 || py > body.y1)
        continue;
      if (
        Math.abs(fresh.data[i] - incremental.data[i]) > 2 ||
        Math.abs(fresh.data[i + 1] - incremental.data[i + 1]) > 2 ||
        Math.abs(fresh.data[i + 2] - incremental.data[i + 2]) > 2
      )
        differing += 1;
    }
    check(
      "E. Canvas: a row deleted (shorter body) paints as a fresh load does",
      removed.ok && differing < 50,
      { removed, differingPixels: differing },
    );
  }

  // Bind the Gantt (Property panel — Data source · roles), as the publish harness does.
  await page.evaluate(() => {
    const { workspace: ws } = window.__COMPOSITION_CATALOG__;
    const record = [...ws.root.canvasInputs.values()].find(
      (r) => r.ruleId === "Gantt",
    );
    ws.session.select([ws.itemOfRecord(record.id)]);
  });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Alt+Digit5");
  await page.waitForTimeout(1200);
  const picker = page
    .getByRole("button", { name: /Data source|데이터 소스/ })
    .first();
  await picker.scrollIntoViewIfNeeded();
  await picker.click();
  await page
    .getByRole("option", { name: /^Tasks/ })
    .first()
    .click();
  await page.waitForTimeout(1200);
  for (const [label, field] of [
    ["Value field", "id"],
    ["Title", "name"],
    ["Date", "begin"],
    ["End \\(exclusive\\)", "end"],
  ]) {
    const select = page
      .getByRole("button", { name: new RegExp("^" + label + ":?") })
      .first();
    await select.scrollIntoViewIfNeeded();
    await select.click();
    await page
      .getByRole("option", { name: new RegExp("^" + field + "\\b") })
      .first()
      .click();
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(800);

  /** The project file with the inner Table's row display set to `display`. */
  const fileWith = (display) =>
    page.evaluate(
      async ({ repo, display }) => {
        const { workspace: ws, rowDisplay } = window.__COMPOSITION_CATALOG__;
        const tableRecord = [...ws.root.canvasInputs.values()].find(
          (r) => typeof r.props.catalogTimelineSource === "string",
        );
        const tableId = ws.itemOfRecord(tableRecord.id)?.target?.id;
        ws.execute(rowDisplay.setRowDisplay(tableId, display));
        await new Promise((resolve) => setTimeout(resolve, 800));
        const { buildCatalogProjectJson, catalogProjectContent } = await import(
          repo + "/packages/shared/src/catalog/runtime/exchange.ts"
        );
        return buildCatalogProjectJson(
          catalogProjectContent(ws.runtime.graph),
          async () => null,
        );
      },
      { repo: "/@fs" + process.cwd(), display },
    );
  const virtualFile = await fileWith({ mode: "virtual" });
  const moreFile = await fileWith(undefined);

  /** Opens a project file in Publish; returns the page. */
  const open = async (file, width = 1400, reuse) => {
    const pub = reuse ?? (await context.newPage());
    await pub.setViewportSize({ width, height: 900 });
    if (!reuse)
      pub.on("pageerror", (e) => errors.push("publish: " + e.message));
    await pub.goto(PUBLISH);
    await pub.locator("input[type=file]").setInputFiles({
      name: "gantt.json",
      mimeType: "application/json",
      buffer: Buffer.from(file),
    });
    await pub
      .locator(".react-aria-Table[data-gantt-body]")
      .first()
      .waitFor({ state: "attached", timeout: 20000 });
    await pub.waitForTimeout(1200);
    return pub;
  };
  /** The body box, its layer and the scroller. */
  const layerState = (pub) =>
    pub.evaluate(() => {
      const table = document.querySelector(
        ".react-aria-Table[data-gantt-body]",
      );
      const tbody = table.querySelector(".react-aria-TableBody");
      const virtualBox = tbody.parentElement?.matches('[role="presentation"]')
        ? tbody.parentElement
        : null;
      const box =
        virtualBox && getComputedStyle(virtualBox, "::after").content !== "none"
          ? virtualBox
          : tbody;
      const after = getComputedStyle(box, "::after");
      const scroller = (() => {
        for (let at = tbody; at; at = at.parentElement)
          if (at.scrollHeight > at.clientHeight + 1) {
            const overflow = getComputedStyle(at).overflowY;
            if (overflow === "auto" || overflow === "scroll") return at;
          }
        return null;
      })();
      const dot = document.querySelector("[data-gantt-today-dot]");
      const rows = table.querySelectorAll(".react-aria-Row").length;
      return {
        mode: box === tbody ? "tbody" : "virtual",
        boxHeight: box.getBoundingClientRect().height,
        afterHeight: parseFloat(after.height),
        afterContent: after.content,
        scrollHeight: scroller?.scrollHeight ?? null,
        clientHeight: scroller?.clientHeight ?? null,
        dotX: dot ? dot.getBoundingClientRect().x + 3 : null,
        pinnedColumns: table.hasAttribute("data-pinned-columns"),
        rows,
        showMore: !!document.querySelector(
          ".react-aria-TableLoadMoreItem, [data-load-more]",
        ),
      };
    });
  /** Scrolls the body's scroller to `fraction` and samples the line under the header. */
  const lineAt = async (pub, fraction, label) => {
    const clip = await pub.evaluate((fraction) => {
      const table = document.querySelector(
        ".react-aria-Table[data-gantt-body]",
      );
      const tbody = table.querySelector(".react-aria-TableBody");
      let scroller = null;
      for (let at = tbody; at; at = at.parentElement)
        if (
          at.scrollHeight > at.clientHeight + 1 &&
          ["auto", "scroll"].includes(getComputedStyle(at).overflowY)
        ) {
          scroller = at;
          break;
        }
      if (scroller)
        scroller.scrollTop =
          (scroller.scrollHeight - scroller.clientHeight) * fraction;
      const dot = document.querySelector("[data-gantt-today-dot]");
      const head = table.querySelector('[role="row"]').getBoundingClientRect();
      const view = (scroller ?? table).getBoundingClientRect();
      const x = Math.round(dot.getBoundingClientRect().x + 3);
      return {
        x: x - 3,
        y: Math.round(head.bottom + 2),
        width: 7,
        height: Math.max(
          20,
          Math.round(Math.min(view.bottom, innerHeight) - head.bottom - 6),
        ),
      };
    }, fraction);
    await pub.waitForTimeout(500);
    const png = await pixels(pub, clip);
    await pub.screenshot({ path: `${OUT}/${label}.png` });
    let best = 0;
    for (let x = 0; x < png.width; x += 1)
      best = Math.max(best, accentRun(png, x));
    return Number(best.toFixed(2));
  };

  // A. Virtual scroll, fixed height.
  if (ONLY.includes("A") || ONLY.includes("D")) {
    const v = await open(virtualFile);
    const vState = await layerState(v);
    const vLines = [
      await lineAt(v, 0, "A-top"),
      await lineAt(v, 0.5, "A-middle"),
      await lineAt(v, 1, "A-bottom"),
    ];
    check(
      "A. virtual: the layer spans the whole body and the line shows at top · middle · bottom",
      vState.mode === "virtual" &&
        Math.abs(vState.afterHeight - vState.boxHeight) < 2 &&
        vState.scrollHeight > vState.clientHeight * 3 &&
        // (A bar over the line hides it — cells draw over the layer, as designed.)
        vLines.every((share) => share > 0.8),
      { ...vState, lineShare: vLines },
    );

    // D. Scroll cost — the lifted row boxes vs RAC's own, the same page.
    const scrollCost = (pub) =>
      pub.evaluate(async () => {
        const table = document.querySelector(
          ".react-aria-Table[data-gantt-body]",
        );
        const tbody = table.querySelector(".react-aria-TableBody");
        let scroller = null;
        for (let at = tbody; at; at = at.parentElement)
          if (
            at.scrollHeight > at.clientHeight + 1 &&
            ["auto", "scroll"].includes(getComputedStyle(at).overflowY)
          ) {
            scroller = at;
            break;
          }
        const frames = [];
        scroller.scrollTop = 0;
        await new Promise((r) => requestAnimationFrame(r));
        let last = performance.now();
        const max = scroller.scrollHeight - scroller.clientHeight;
        for (let i = 0; i < 240; i += 1) {
          scroller.scrollTop = (((i * 37) % 120) / 120) * max;
          await new Promise((r) => requestAnimationFrame(r));
          const t = performance.now();
          frames.push(t - last);
          last = t;
        }
        frames.sort((a, b) => a - b);
        const at = (p) => frames[Math.floor(frames.length * p)];
        return {
          p50: +at(0.5).toFixed(2),
          p95: +at(0.95).toFixed(2),
          p99: +at(0.99).toFixed(2),
        };
      });
    // The variants: 「lifted」 = the sheet as committed; 「own」 = RAC's row boxes — the sheet's
    // Gantt rules that lift them (the row box's `z-index: auto` · `contain`, the Row's
    // `transform: none`) deleted from the CSSOM (a style tag cannot win: they are `!important`
    // in `@layer components`, which beats an unlayered `!important`).
    const toOwn = (pub) =>
      pub.evaluate(() => {
        let removed = 0;
        const walk = (list) => {
          for (let k = list.cssRules.length - 1; k >= 0; k -= 1) {
            const rule = list.cssRules[k];
            if (rule.cssRules && !(rule instanceof CSSStyleRule)) walk(rule);
            if (
              rule instanceof CSSStyleRule &&
              rule.selectorText.includes("[data-gantt-body]") &&
              (rule.style.getPropertyValue("contain") ||
                rule.style.getPropertyValue("transform") === "none")
            ) {
              list.deleteRule(k);
              removed += 1;
            }
          }
        };
        for (const sheet of document.styleSheets)
          try {
            walk(sheet);
          } catch {}
        return removed;
      });
    /** A scrolled row box's computed stacking (the variant in force). */
    const rowBox = (pub) =>
      pub.evaluate(() => {
        const box = [
          ...document.querySelectorAll(
            '.react-aria-Table[data-gantt-body] .react-aria-TableBody > [role="presentation"]',
          ),
        ].find((el) => !el.querySelector("[data-pinned-row]"));
        const style = box && getComputedStyle(box);
        return style ? { zIndex: style.zIndex, contain: style.contain } : null;
      });
    const isLifted = (box) =>
      box?.zIndex === "auto" && !/layout/.test(box.contain);
    const isOwn = (box) =>
      box?.zIndex === "0" && /layout|strict|content/.test(box.contain);
    // (A Vite reload of the page — another session saving a file — opens the file again and
    //  puts the variant back; every sample is taken only with the variant verified.)
    const sample = async (variant) => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          if (variant === "own") await toOwn(v);
          const box = await rowBox(v);
          if (variant === "own" ? !isOwn(box) : !isLifted(box))
            throw new Error(
              `variant ${variant} not in force: ${JSON.stringify(box)}`,
            );
          const cost = await scrollCost(v);
          const after = await rowBox(v);
          if (variant === "own" ? !isOwn(after) : !isLifted(after))
            throw new Error(
              `variant ${variant} lost: ${JSON.stringify(after)}`,
            );
          return { ...cost, box };
        } catch (error) {
          if (attempt === 2) throw error;
          await open(virtualFile, 1400, v);
        }
      }
    };
    const lifted = [await sample("lifted"), await sample("lifted")];
    const own = [await sample("own"), await sample("own")];
    check(
      "D. scroll cost: lifted row boxes vs RAC's own, each variant verified (frame ms — p50 · p95 · p99)",
      lifted.every((s) => isLifted(s.box)) && own.every((s) => isOwn(s.box)),
      { lifted, racOwn: own, rows: ROWS },
    );
    await v.close();
  }

  // B. 「더 보기」 — the tbody body.
  if (ONLY.includes("B")) {
    const m = await open(moreFile);
    const mState = await layerState(m);
    const mLines = [
      await lineAt(m, 0, "B-top"),
      await lineAt(m, 1, "B-bottom"),
    ];
    check(
      "B. 더 보기 (tbody): the layer spans the body and the line shows at top · bottom",
      mState.mode === "tbody" &&
        Math.abs(mState.afterHeight - mState.boxHeight) < 2 &&
        mLines.every((share) => share > 0.8),
      { ...mState, lineShare: mLines },
    );
    await m.close();
  }

  // C. The Task column (pinned) beside the layer: the time column takes the width left, so the
  //    table never overflows sideways — the today line reaches the Task column only by a pan. Pan
  //    the axis forward until today's line would lie under the Task column: no line there.
  if (ONLY.includes("C")) {
    const c = await open(virtualFile, 760);
    const before = await c.evaluate(() => {
      const table = document.querySelector(
        ".react-aria-Table[data-gantt-body]",
      );
      const scroller = (() => {
        for (let at = table; at; at = at.parentElement)
          if (at.scrollWidth > at.clientWidth + 1) return at;
        return null;
      })();
      const task = table.querySelector('[role="rowheader"], .react-aria-Cell');
      const dot = document.querySelector("[data-gantt-today-dot]");
      const bar = document.querySelector('[aria-label^="Task 5,"]');
      return {
        pinnedColumns: table.hasAttribute("data-pinned-columns"),
        overflowX: scroller ? scroller.scrollWidth - scroller.clientWidth : 0,
        taskRight: task.getBoundingClientRect().right,
        dotX: dot.getBoundingClientRect().x + 3,
        barX: bar?.getBoundingClientRect().x ?? null,
        rowsTop: table.querySelector('[role="row"]').getBoundingClientRect()
          .bottom,
      };
    });
    // Pan: a sideways wheel over the axis (the Gantt's 「Horizontal scroll」).
    await c.mouse.move(before.taskRight + 300, before.rowsTop + 120);
    for (let i = 0; i < 8; i += 1) {
      await c.mouse.wheel(25, 0);
      await c.waitForTimeout(60);
    }
    await c.waitForTimeout(600);
    const after = await c.evaluate(() => {
      const bar = document.querySelector('[aria-label^="Task 5,"]');
      return { barX: bar?.getBoundingClientRect().x ?? null };
    });
    const shift = before.barX - after.barX;
    const lineX = Math.round(before.dotX - shift);
    await c.screenshot({ path: `${OUT}/C-panned.png` });
    // (A bar's left edge clips at the axis, so `shift` is a lower bound — scan the whole Task
    //  column for the line rather than one x.)
    let share = null;
    if (lineX < before.taskRight - 4) {
      const png = await pixels(c, {
        x: 2,
        y: Math.round(before.rowsTop + 4),
        width: Math.round(before.taskRight - 6),
        height: 300,
      });
      share = 0;
      for (let x = 0; x < png.width; x += 1)
        share = Math.max(share, accentRun(png, x));
    }
    check(
      "C. a pan that puts today under the Task column draws no line over it",
      before.pinnedColumns && share !== null && share < 0.05,
      { ...before, shift, lineX, lineShareOverTask: share },
    );
    await c.close();
  }
  check("no page errors", errors.length === 0, errors.slice(0, 5));
} catch (error) {
  check("run", false, String(error?.stack ?? error).slice(0, 800));
  await page.screenshot({ path: `${OUT}/error.png` }).catch(() => {});
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  process.exitCode = results.every((r) => r.ok) ? 0 : 1;
}
