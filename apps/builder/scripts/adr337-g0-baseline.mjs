#!/usr/bin/env node
// ADR-337 G0 / G2 — the cost of a data edit that the bound navigation reads, on a 100-page document
// (pages made by the Add page command, as the Pages tab makes them — not a cloned load).
//
//   arm   control (before ADR-337): a 100-row mock collection bound to Breadcrumbs + Tree (parentId
//         tree — SideNav's stand-in) + ListBox (Nav's stand-in); edit one row's name.
//   arm   pageRename: the same document, rename one page (today: every root redrawn —
//         `compositionRoot.ts` `structureChanged`). After ADR-337 the bound nodes read Pages.
//   --pages-bound: bind the three nodes to the Pages system collection (after Phase 2).
//
// Per edit: `workspace.execute` wall time and the next two frame intervals (rAF). N edits, p50/p95.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr337-g0-baseline.mjs [out-dir] [--pages-bound]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr337-g0";
mkdirSync(OUT, { recursive: true });
const PAGES_BOUND = process.argv.includes("--pages-bound");
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const N = Number(process.env.EDITS ?? 30);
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
  locale: "en-US",
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr337 g0 baseline");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const setup = await page.evaluate(
    ({ PAGES_BOUND }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const g = ws.runtime.graph;
      const C = h.commands;
      const set = (value) => ({ kind: "set", value });
      const project = () => g.getEntry(g.projectId);
      const home = g.getEntry(project().pageIds[0]);
      const bodyDefinition = g.getEntry(home.children[0]).definitionId;
      // 99 pages by the Add page command's shape (pageTree.ts `catalogNewPageCommand`); every
      // page after the first ten sits under one of pages 2..10 (a three-level tree).
      for (let n = 2; n <= 100; n++) {
        const pageId = ws.newId("page");
        const bodyId = ws.newId("node");
        const parent =
          n > 10 ? project().pageIds[1 + ((n - 11) % 9)] : undefined;
        ws.execute(
          C.createPage({
            page: {
              kind: "page",
              id: pageId,
              route: `/page-${n}`,
              name: `Page ${n}`,
              children: [bodyId],
              ...(parent ? { parentId: parent } : {}),
            },
            entries: [
              {
                kind: "node",
                id: bodyId,
                definitionId: bodyDefinition,
                name: "Body",
                children: [],
                props: {},
                visual: {},
                sizing: {},
                descendantOverrides: [],
              },
            ],
          }),
        );
      }
      const pages = project().pageIds.map((id) => g.getEntry(id));
      const schema = [
        { id: "f-id", key: "id", type: "string" },
        { id: "f-name", key: "name", type: "string" },
        {
          id: "f-parent",
          key: "parentId",
          type: "reference",
          reference: {
            collectionId: "nav",
            keyField: "f-id",
            hierarchy: { name: "Parent", kind: "containment" },
          },
        },
      ];
      ws.execute(
        C.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:nav",
              name: "Nav",
              schema,
              keyField: "f-id",
              mockData: pages.map((p) => ({
                id: p.id,
                name: p.name,
                parentId: p.parentId ?? "",
              })),
              useMockData: true,
            },
          ],
          label: "G0 data",
        }),
      );
      const lib = g.library;
      const body = home.children[0];
      ws.session.setPage(home.id);
      const out = {};
      // (Pages: the system fields — `f-pages-<column>`.)
      const f = (column) =>
        PAGES_BOUND
          ? `f-pages-${column === "parent" ? "parentId" : column}`
          : `f-${column}`;
      for (const [key, type, fieldMap] of [
        ["crumbs", "Breadcrumbs", { label: f("name"), value: f("id") }],
        [
          "tree",
          "Tree",
          { label: f("name"), value: f("id"), parentId: f("parent") },
        ],
        ["list", "ListBox", { label: f("name"), value: f("id") }],
      ]) {
        const id = `project:node:g0-${key}`;
        ws.execute(
          C.insertNodes({
            parent: { kind: "node", id: body },
            entries: [
              {
                kind: "node",
                id,
                definitionId: h.palette.catalogPaletteDefinitionId(lib, type),
                children: [],
                props: {},
                visual: {},
                sizing: { width: set(400) },
                descendantOverrides: [],
              },
            ],
            rootIds: [id],
            newId: ws.newId,
          }),
        );
        ws.execute(
          h.binding.catalogBindingCommand(
            [{ kind: "node", id }],
            h.binding.catalogBindingRef({
              source: "dataTable",
              collectionId: PAGES_BOUND ? "pages" : "nav",
              name: PAGES_BOUND ? "Pages" : "Nav",
              fieldMap,
            }),
            ws.newId,
          ),
        );
        out[key] = !!g.getEntry(id).binding;
      }
      const records = [...ws.root.canvasInputs.values()];
      return {
        pages: project().pageIds.length,
        bound: out,
        records: records.length,
        // Items each bound node draws (its row records).
        rowRecords: records.filter((r) => r.rowIndex !== undefined).length,
        visibility: document.visibilityState,
      };
    },
    { PAGES_BOUND },
  );
  console.log("setup", JSON.stringify(setup));
  await page.waitForTimeout(2000);

  const measure = (arm) =>
    page.evaluate(
      async ({ arm, N }) => {
        const h = window.__COMPOSITION_CATALOG__;
        const ws = h.workspace;
        const g = ws.runtime.graph;
        const C = h.commands;
        const frame = () => new Promise((r) => requestAnimationFrame(r));
        const project = () => g.getEntry(g.projectId);
        const execMs = [];
        const frameMs = [];
        for (let i = 0; i < N; i++) {
          await frame();
          const t0 = performance.now();
          if (arm === "control") {
            const entry = g.getEntry("data:collection:nav");
            const rows = entry.mockData.map((row, index) =>
              index === 5 ? { ...row, name: `Page 6 · ${i}` } : row,
            );
            ws.execute(
              C.setDataEntries({
                puts: [{ ...entry, mockData: rows }],
                label: "edit row",
              }),
            );
          } else {
            const id = project().pageIds[5];
            ws.execute(C.updatePage({ id, fields: { name: `Page 6 · ${i}` } }));
          }
          const t1 = performance.now();
          await frame();
          const t2 = performance.now();
          await frame();
          const t3 = performance.now();
          execMs.push(t1 - t0);
          frameMs.push(t2 - t0, t3 - t2);
        }
        const q = (xs, p) => {
          const s = [...xs].sort((a, b) => a - b);
          return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(
            2,
          );
        };
        return {
          arm,
          n: N,
          exec: { p50: q(execMs, 0.5), p95: q(execMs, 0.95) },
          frame: { p50: q(frameMs, 0.5), p95: q(frameMs, 0.95) },
        };
      },
      { arm, N },
    );
  const results = [];
  // Alternate arms (3 pairs) so drift is shared.
  for (let pair = 0; pair < 3; pair++) {
    results.push(await measure("control"));
    results.push(await measure("pageRename"));
  }
  for (const r of results) console.log(JSON.stringify(r));
  writeFileSync(
    `${OUT}/results.json`,
    JSON.stringify(
      {
        when: new Date().toISOString(),
        pagesBound: PAGES_BOUND,
        setup,
        results,
        conditions: {
          headless: !process.argv.includes("--headed"),
          cpuThrottle: "none",
          viewport: "1600x1000",
        },
        errors,
      },
      null,
      2,
    ),
  );
  console.log("errors", errors.length, errors.slice(0, 3));
} finally {
  await browser.close();
}
