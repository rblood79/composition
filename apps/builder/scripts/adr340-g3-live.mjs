#!/usr/bin/env node
// ADR-340 G3 live — the four Content area presets inside the app shell's `main`: 16 between the cards
// and around the corners, the side card 240, the grid 2 + 4 / 3 + 3 / 6 and one column on a phone,
// Canvas = Preview within 1 px, no `main` inside `main`.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr340-g3-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/tmp/adr340-g3-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  locale: "en-US",
  viewport: { width: 1600, height: 1000 },
});
const errors = [];
let failed = 0;
const check = (id, ok, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};
const WIDTHS = [
  ["desktop", 1920, 1080],
  ["tablet", 768, 1024],
  ["mobile", 390, 844],
];

try {
  for (const preset of [
    "content-single",
    "content-index",
    "content-dashboard",
    "content-supporting",
    "content-list-detail",
    "content-feed",
    "content-settings",
    "content-centered",
  ]) {
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push("builder: " + e.message));
    await page.goto(`${BASE}/dashboard`);
    await page
      .getByRole("button", { name: /new project/i })
      .first()
      .click();
    await page.waitForTimeout(300);
    await page.keyboard.type(`adr340 ${preset}`);
    await page.keyboard.press("Enter");
    await page.waitForURL(/\/builder\//, { timeout: 30000 });
    await page.waitForFunction(
      () => window.__COMPOSITION_CATALOG__?.workspace,
      null,
      { timeout: 30000 },
    );
    await page.waitForTimeout(1500);
    const ids = await page.evaluate(async (preset) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const g = ws.runtime.graph;
      const L = await import("/src/builder/catalogRuntime/layouts.ts");
      const P = await import("/src/builder/catalogRuntime/layoutPreset.ts");
      const S = await import("/src/builder/catalogRuntime/styleFields.ts");
      ws.execute(L.catalogNewLayoutCommand("Frame", ws.newId));
      const project = () => g.getEntry(g.projectId);
      const definition = g.getEntry(project().definitionIds.at(-1));
      const rootId = definition.templateRootId;
      ws.execute(
        P.catalogLayoutPresetCommand(g, {
          rootId,
          presetKey: "app-shell",
          mode: "replace",
          newId: ws.newId,
        }),
      );
      const slots = Object.fromEntries(
        P.catalogLayoutSlots(g, rootId).map((s) => [s.slotName, s.nodeId]),
      );
      ws.execute(
        P.catalogLayoutPresetCommand(g, {
          rootId: slots.main,
          presetKey: preset,
          mode: "replace",
          newId: ws.newId,
        }),
      );
      const inner = Object.fromEntries(
        P.catalogLayoutSlots(g, slots.main).map((s, i) => [
          `card${i}`,
          s.nodeId,
        ]),
      );
      const homeId = project().pageIds[0];
      const body = g.getEntry(homeId).children[0];
      const { catalogPageCommands } =
        await import("/src/builder/catalogRuntime/pageSettings.ts");
      ws.execute(catalogPageCommands.layout(homeId, definition.id, ws.newId));
      return { main: slots.main, ...inner };
    }, preset);
    await page.waitForTimeout(800);

    const canvasAt = (bp, records) =>
      page.evaluate(
        async ({ bp, records }) => {
          const ws = window.__COMPOSITION_CATALOG__.workspace;
          ws.session.setPage(
            ws.runtime.graph.getEntry(ws.runtime.graph.projectId).pageIds[0],
          );
          ws.setBreakpoint(bp);
          await new Promise((r) => setTimeout(r, 800));
          return Object.fromEntries(
            Object.entries(records).map(([k, id]) => {
              const rect = ws.root.getGeometry([id]).get(id);
              return [
                k,
                rect
                  ? [rect.x, rect.y, rect.width, rect.height].map(Math.round)
                  : null,
              ];
            }),
          );
        },
        { bp, records },
      );
    const opened = context.waitForEvent("page");
    await page
      .getByRole("button", { name: /^(Preview|미리보기)$/ })
      .first()
      .click();
    const win = await opened;
    win.on("pageerror", (e) => errors.push("preview: " + e.message));
    await win.waitForTimeout(3000);
    for (const [bp, width, height] of WIDTHS) {
      await win.setViewportSize({ width, height });
      await win.waitForTimeout(900);
      const top = await win.evaluate((ids) => {
        const out = { records: {}, boxes: {}, radius: {} };
        for (const [k, id] of Object.entries(ids)) {
          const e = document.querySelector(`[data-catalog-id$="::${id}"]`);
          if (!e) continue;
          const b = e.getBoundingClientRect();
          out.records[k] = e.getAttribute("data-catalog-id");
          out.boxes[k] = [b.x, b.y, b.width, b.height].map(Math.round);
          out.radius[k] = getComputedStyle(e).borderTopLeftRadius;
        }
        out.mains = document.querySelectorAll("main").length;
        return out;
      }, ids);
      await win.screenshot({ path: `${OUT}/${preset}-${bp}.png` });
      const relative = await canvasAt(bp, top.records);
      // (A Canvas rect is its parent's: the cards sit in `main`.)
      const canvas = Object.fromEntries(
        Object.entries(relative).map(([k, v]) => [
          k,
          k === "main" || !v
            ? v
            : [v[0] + relative.main[0], v[1] + relative.main[1], v[2], v[3]],
        ]),
      );
      await win.bringToFront();
      const cards = Object.keys(ids).filter((k) => k !== "main");
      const differs = cards.filter(
        (k) =>
          !canvas[k] ||
          canvas[k].some((v, i) => Math.abs(v - top.boxes[k][i]) > 1),
      );
      check(`${preset} ${bp} Canvas = Preview`, differs.length === 0, {
        canvas,
        preview: top.boxes,
      });
      check(
        `${preset} ${bp} one main, cards radius 16`,
        top.mains === 1 &&
          // (Feed's one slot is the grid the author's cards sit in — no surface of its own.)
          cards.every(
            (k) =>
              top.radius[k] === (preset === "content-feed" ? "0px" : "16px"),
          ),
        [top.mains, top.radius],
      );
      const b = (k) => top.boxes[k];
      const main = b("main");
      const right = (k) => b(k)[0] + b(k)[2];
      const bottom = (k) => b(k)[1] + b(k)[3];
      const near = (x, y) => Math.abs(x - y) <= 1;
      if (preset === "content-single")
        check(
          `${preset} ${bp} the card fills main`,
          near(b("card0")[2], main[2]),
          [main, b("card0")],
        );
      // (No gap · no margin: neighbouring areas touch.)
      const touchesBelow = (upper, lower) =>
        near(b(lower)[1], bottom(upper)) || b(lower)[1] >= bottom(upper);
      if (preset === "content-index")
        check(
          `${preset} ${bp} toolbar above content, touching`,
          near(b("card1")[1], bottom("card0")) && near(b("card1")[2], main[2]),
          top.boxes,
        );
      if (preset === "content-supporting")
        check(
          `${preset} ${bp} 2/3 + 1/3 touching (phone: stacked)`,
          bp === "mobile"
            ? near(b("card1")[1], bottom("card0")) &&
                near(b("card1")[2], main[2])
            : near(b("card1")[0], right("card0")) &&
                near(b("card1")[2], Math.round(main[2] * 0.33)),
          top.boxes,
        );
      if (preset === "content-list-detail")
        check(
          `${preset} ${bp} list 280 + detail (phone: stacked)`,
          bp === "mobile"
            ? near(b("card0")[2], main[2]) &&
                near(b("card1")[1], bottom("card0"))
            : near(b("card0")[2], 280) && near(b("card1")[0], right("card0")),
          top.boxes,
        );
      if (preset === "content-settings")
        check(
          `${preset} ${bp} label 220 + input (phone: stacked)`,
          bp === "mobile"
            ? near(b("card0")[2], main[2])
            : near(b("card0")[2], 220) && near(b("card1")[0], right("card0")),
          top.boxes,
        );
      if (preset === "content-centered")
        check(
          `${preset} ${bp} a 360 column in the middle`,
          near(b("card0")[2], Math.min(360, main[2])) &&
            near(b("card0")[0] - main[0], main[0] + main[2] - right("card0")),
          top.boxes,
        );
      if (preset === "content-dashboard" && bp !== "mobile")
        check(
          `${preset} ${bp} four stats in a row, chart 2/3 + side 1/3`,
          [1, 2, 3].every((i) => near(b(`card${i}`)[1], b("card0")[1])) &&
            near(b("card4")[2], Math.round((main[2] * 2) / 3)) &&
            touchesBelow("card0", "card4"),
          top.boxes,
        );
      if (preset === "content-feed")
        check(`${preset} ${bp} one grid card`, cards.length === 1, top.boxes);
    }
    await win.close();
    await page.close();
  }
} finally {
  check("no page errors", errors.length === 0, errors.slice(0, 5));
  await browser.close();
  process.exitCode = failed ? 1 : 0;
}
