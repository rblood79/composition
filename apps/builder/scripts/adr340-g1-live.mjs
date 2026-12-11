#!/usr/bin/env node
// ADR-340 G1 live — the three App frame presets in a real Builder: for each, a layout with the preset
// is given to Home (long content in `main`), then Canvas records and the Preview window are measured
// at 1920 · 768 · 390: header 56, where `main` starts, its card, the side nav and its collapse button
// while scrolled, and one set of page links.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr340-g1-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/tmp/adr340-g1-live";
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
  for (const preset of process.env.PRESETS?.split(",") ?? [
    "app-header",
    "app-shell",
    "app-shell-end",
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
          presetKey: preset,
          mode: "replace",
          newId: ws.newId,
        }),
      );
      const slots = Object.fromEntries(
        P.catalogLayoutSlots(g, rootId).map((s) => [s.slotName, s.nodeId]),
      );
      const homeId = project().pageIds[0];
      const body = g.getEntry(homeId).children[0];
      const tall = {
        kind: "node",
        id: ws.newId("node"),
        name: "Tall",
        definitionId: "lib:definition:type-frame",
        children: [],
        props: {},
        visual: {},
        sizing: {
          height: S.catalogStyleWritesOf({ height: "3000px" }).sizing.height,
        },
        descendantOverrides: [],
      };
      ws.execute(
        h.commands.insertNodes({
          parent: { kind: "node", id: body },
          entries: [tall],
          rootIds: [tall.id],
          newId: ws.newId,
        }),
      );
      const { catalogPageCommands } =
        await import("/src/builder/catalogRuntime/pageSettings.ts");
      ws.execute(catalogPageCommands.layout(homeId, definition.id, ws.newId));
      return { root: rootId, ...slots, tall: tall.id };
    }, preset);
    await page.waitForTimeout(800);

    await page.screenshot({ path: `${OUT}/${preset}-builder.png` });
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
      const measure = () =>
        win.evaluate((ids) => {
          const out = {};
          const el = (id) =>
            document.querySelector(`[data-catalog-id$="::${id}"]`);
          for (const [k, id] of Object.entries(ids)) {
            const e = el(id);
            if (!e) continue;
            (out.records ??= {})[k] = e.getAttribute("data-catalog-id");
            const b = e.getBoundingClientRect();
            out[k] =
              getComputedStyle(e).display === "none"
                ? null
                : [b.x, b.y, b.width, b.height].map(Math.round);
          }
          const main = el(ids.main);
          const cs = main && getComputedStyle(main);
          out.card = cs && [
            cs.borderTopLeftRadius,
            cs.backgroundColor,
            main.tagName,
          ];
          out.frame = getComputedStyle(
            el(ids.root) ?? document.querySelector(".react-aria-Body"),
          ).backgroundColor;
          const header = el(ids.header);
          out.headerTag = header?.tagName;
          const collapse =
            ids.nav &&
            [...(el(ids.nav)?.querySelectorAll("button") ?? [])].at(-1);
          out.collapse =
            collapse && Math.round(collapse.getBoundingClientRect().bottom);
          out.linkGroups = [
            ...document.querySelectorAll(
              ".react-aria-Nav, nav, [role='treegrid']",
            ),
          ].filter(
            (n) =>
              n.offsetParent !== null ||
              getComputedStyle(n).position === "sticky",
          ).length;
          out.vh = innerHeight;
          return out;
        }, ids);
      const top = await measure();
      await win.screenshot({ path: `${OUT}/${preset}-${bp}.png` });
      await win.evaluate(() => (document.scrollingElement.scrollTop = 1000));
      await win.waitForTimeout(300);
      const scrolled = await measure();
      await win.evaluate(() => (document.scrollingElement.scrollTop = 0));
      console.log(
        `info ${preset} ${bp} tall ${JSON.stringify(top.tall)} scrollTall ${JSON.stringify(scrolled.tall)}`,
      );
      const c = await canvasAt(bp, top.records);
      const radius = await page.evaluate((id) => {
        const record =
          window.__COMPOSITION_CATALOG__.workspace.root.canvasInputs.get(id);
        return record?.visual;
      }, top.records.main);
      check(
        `${preset} ${bp} Canvas card radius 16`,
        radius?.radius === 16 || radius?.borderRadius === 16,
        radius,
      );
      await win.bringToFront();
      for (const key of ["header", "nav", "main"]) {
        if (!ids[key]) continue;
        const a = c[key];
        const b = top[key];
        // (Canvas keeps a hidden node's record with an empty box; the DOM says `display: none`.)
        const same = !b
          ? !a || a[2] === 0 || a[3] === 0
          : a &&
            [0, 1, 2].every((i) => Math.abs(a[i] - b[i]) <= 1) &&
            (key !== "header" || Math.abs(a[3] - b[3]) <= 1);
        check(`${preset} ${bp} ${key} Canvas = Preview`, same, {
          canvas: a,
          preview: b,
        });
      }
      check(
        `${preset} ${bp} header 56 <header>`,
        top.header?.[3] === 56 && top.headerTag === "HEADER",
        [top.header, top.headerTag],
      );
      // (No gap around the card: it starts where the side ends — 200, collapsed 42 on a tablet.)
      // (App Shell + Sub nav: the 220 card sits between the side and main; hidden on a phone.)
      const sub = preset === "app-shell-sub" && bp !== "mobile" ? 220 : 0;
      const x =
        (bp === "mobile" || preset === "app-header"
          ? 0
          : bp === "tablet"
            ? 42
            : 200) + sub;
      check(`${preset} ${bp} main x ${x}`, top.main?.[0] === x, top.main);
      if (preset === "app-shell-sub")
        check(
          `${preset} ${bp} sub card ${sub ? "220 wide between side and main" : "hidden"}`,
          sub
            ? top.sub?.[2] === 220 && top.sub[0] === x - 220
            : top.sub === null || top.sub === undefined,
          top.sub,
        );
      check(`${preset} ${bp} card radius 16`, top.card?.[0] === "16px", [
        top.card,
        top.frame,
      ]);
      check(
        `${preset} ${bp} header stays while scrolled`,
        scrolled.header?.[1] === 0,
        scrolled.header,
      );
      if (ids.nav && bp !== "mobile")
        check(
          `${preset} ${bp} collapse button on screen while scrolled`,
          scrolled.collapse <= scrolled.vh && scrolled.nav?.[1] === 0,
          { bottom: scrolled.collapse, vh: scrolled.vh, nav: scrolled.nav },
        );
      console.log(`info ${preset} ${bp} linkGroups ${top.linkGroups}`);
    }
    await win.close();
    await page.close();
  }
} finally {
  check("no page errors", errors.length === 0, errors.slice(0, 5));
  await browser.close();
  process.exitCode = failed ? 1 : 0;
}
