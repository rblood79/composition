#!/usr/bin/env node
// ADR-343 live in a real Builder — one section per Phase.
// Phase 1 (G1): a view's condition value reads the shown route (`!params.id`) and the item around the
// list (`!row.<fieldId>`):
//   p1.canvas  — the detail page `/engines/:id`, no route here: the parts list follows the sample engine (e1)
//   p1.preview — in the Preview the same list follows the route: /engines/e2 → p3, /engines/e1 → p1 p2
//   p1.row     — an engines list whose row holds a parts list reading `!row`: each engine row shows its own
//                parts (Canvas and Preview)
//   page errors 0.
// Phase 2 (G2): the related list.
//   p2.panel   — the Data source select of an unbound list on the detail page offers 「Related items」
//                (the Mounts table that points at Engines, named by its `inverseLabel`); picking it connects
//                the list with `engine = !row.id` in one step — the Canvas shows the sample engine's mounts;
//                Undo takes the whole connection back
//   p2.row     — in the Preview an engines list's row holds a related list of its own mounts (the part
//                column is a reference cell — one step through the relation row)
//
// Phase 3 (G3): periods.
//   p3.settings — the Data panel's table settings (⚙) offer 「Valid periods」: adding one writes
//                 `periods` on the collection (one data change)
//   p3.valid    — a list on the engine page: 「Valid now only」 (the Design panel) keeps the rows valid at
//                 the session's instant — Canvas and Preview — and one Undo takes it back
//
// Phase 4 (G4): a related-rows aggregate.
//   p4.cells    — Engines gets a column that counts its Mounts (a rollup): the engines list reads
//                 2 · 1 (Canvas and Preview) — computed, never stored
//   p4.editor   — the Data panel's column editor shows the 「Related rows」 section for it, the grid
//                 marks the column derived (read-only)
//
// Phase 5 (G5): limits.
//   p5.editor   — the column editor of a number column shows 「Limit」; turning it on writes `limit`
//   p5.parts    — 「Create grade field」 adds the grade field (five choices) + a usage field in one go
//   p5.meter    — a Meter whose value is the field: its maximum (120, the limit) and colour (notice · negative)
//                 come from the limit (Preview)
//   p5.mark     — the grid marks the columns worked out here (aggregates · grade fields) with 「Ref.」
//   p5.cells    — the engines list reads the grade (warn at 70 · action at 90): 75 → Caution, 95 → Action
//                 needed (Preview)
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr343-live.mjs [out-dir] [--headed]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr343-live";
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
  locale: "en-US",
  viewport: { width: 1600, height: 1100 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("builder: " + e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};
const ready = () =>
  page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace, null, {
    timeout: 30000,
  });

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr343 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await ready();
  await page.waitForTimeout(1500);

  const ids = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const C = h.commands;
    const homeId = g.getEntry(g.projectId).pageIds[0];
    const home = g.getEntry(homeId);
    const body = g.getEntry(home.children[0]);
    const view = (field, value) => ({
      where: {
        id: "where",
        op: "and",
        items: [{ id: "c", fields: [[field]], op: "equals", value }],
      },
    });
    const node = (id, definitionId, extra = {}) => ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...extra,
    });
    const insert = (parent, entry) =>
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: parent },
          entries: [entry],
          rootIds: [entry.id],
          newId: ws.newId,
        }),
      );
    const def = (type) => h.palette.catalogPaletteDefinitionId(g.library, type);
    ws.execute(
      C.addCollection({
        entry: {
          kind: "collection",
          id: "data:collection:engines",
          name: "Engines",
          schema: [
            { id: "f-eid", key: "id", type: "string" },
            { id: "f-ename", key: "name", type: "string" },
          ],
          mockData: [
            { id: "e1", name: "Alpha" },
            { id: "e2", name: "Beta" },
          ],
          useMockData: true,
        },
      }),
    );
    ws.execute(
      C.addCollection({
        entry: {
          kind: "collection",
          id: "data:collection:parts",
          name: "Parts",
          schema: [
            { id: "f-pid", key: "id", type: "string" },
            { id: "f-pengine", key: "engine", type: "string" },
          ],
          mockData: [
            { id: "p1", engine: "e1" },
            { id: "p2", engine: "e1" },
            { id: "p3", engine: "e2" },
          ],
          useMockData: true,
        },
      }),
    );
    // Detail page /engines/:id — a one-item binding (the page shows an engine) + the parts list.
    ws.execute(
      C.createPage({
        page: {
          kind: "page",
          id: "project:page:engine",
          route: "/engines/:id",
          name: "Engine",
          children: ["project:node:engine-body"],
        },
        entries: [
          {
            ...body,
            id: "project:node:engine-body",
            children: [],
            descendantOverrides: [],
          },
        ],
      }),
    );
    insert(
      "project:node:engine-body",
      node("project:node:engine-frame", def("frame"), {
        binding: {
          collectionId: "data:collection:engines",
          fieldMap: {},
          key: "{{ params.id }}",
        },
      }),
    );
    insert(
      "project:node:engine-body",
      node("project:node:parts-list", def("GridList"), {
        binding: {
          collectionId: "data:collection:parts",
          fieldMap: {
            label: "data:field:f-pid",
            value: "data:field:f-pid",
          },
          view: view("data:field:f-pengine", "!params.id"),
        },
      }),
    );
    // (A link on the detail page itself: the route changes while the parts list is mounted.)
    insert(
      "project:node:engine-body",
      node("project:node:link-self-e1", def("Link"), {
        props: {
          href: { kind: "set", value: "/engines/e1" },
          children: { kind: "set", value: "Switch to e1" },
        },
      }),
    );
    // Home: two links to the detail page + an engines list whose row holds a parts list (`!row`).
    for (const [id, to, text] of [
      ["project:node:link-e1", "/engines/e1", "Open e1"],
      ["project:node:link-e2", "/engines/e2", "Open e2"],
    ])
      insert(
        body.id,
        node(id, def("Link"), {
          props: {
            href: { kind: "set", value: to },
            children: { kind: "set", value: text },
          },
        }),
      );
    insert(
      body.id,
      node("project:node:engines-list", def("GridList"), {
        binding: {
          collectionId: "data:collection:engines",
          fieldMap: { label: "data:field:f-ename", value: "data:field:f-eid" },
        },
      }),
    );
    const item = g
      .getEntry("project:node:engines-list")
      .descendantOverrides.find((o) => o.kind === "fillSlot")
      .childIds.find((id) => g.getEntry(id).repeat === true);
    insert(
      item,
      node("project:node:inner-parts", def("GridList"), {
        binding: {
          collectionId: "data:collection:parts",
          fieldMap: { label: "data:field:f-pid", value: "data:field:f-pid" },
          view: view("data:field:f-pengine", "!row.f-eid"),
        },
      }),
    );
    return { homeId, home: body.id };
  });

  // --- p1.canvas: the sample engine's parts (no route on the Canvas) ---
  const canvasRows = (nodeId) =>
    page.evaluate((nodeId) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const out = [];
      for (const record of ws.root.canvasInputs.values())
        if (record.sourceId === nodeId || record.instancePath?.includes(nodeId))
          if (record.rowIndex !== undefined)
            out.push(
              String(
                record.props?.id ?? record.props?.children ?? record.rowIndex,
              ),
            );
      return out;
    }, nodeId);
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    ws.session.setPage("project:page:engine");
  });
  await page.waitForTimeout(1200);
  const sample = await canvasRows("project:node:parts-list");
  check("p1.canvas", sample.length === 2, { rows: sample });
  await page.screenshot({ path: `${OUT}/p1-canvas.png` });

  // --- Phase 2: the related list through the real panel ---
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const C = h.commands;
    const def = (type) => h.palette.catalogPaletteDefinitionId(g.library, type);
    const node = (id, definitionId, extra = {}) => ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...extra,
    });
    const insert = (parent, entry) =>
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: parent },
          entries: [entry],
          rootIds: [entry.id],
          newId: ws.newId,
        }),
      );
    ws.execute(
      C.addCollection({
        entry: {
          kind: "collection",
          id: "data:collection:mounts",
          name: "Mounts",
          schema: [
            { id: "f-mid", key: "id", type: "string" },
            {
              id: "f-mengine",
              key: "engine",
              type: "reference",
              reference: {
                collectionId: "engines",
                keyField: "f-eid",
                inverseLabel: "Mounted parts",
              },
            },
            {
              id: "f-mpart",
              key: "part",
              type: "reference",
              reference: { collectionId: "parts", keyField: "f-pid" },
            },
          ],
          mockData: [
            { id: "m1", engine: "e1", part: "p1" },
            { id: "m2", engine: "e1", part: "p2" },
            { id: "m3", engine: "e2", part: "p3" },
          ],
          useMockData: true,
        },
      }),
    );
    insert(
      "project:node:engine-body",
      node("project:node:mounts-list", def("GridList")),
    );
    const item = g
      .getEntry("project:node:engines-list")
      .descendantOverrides.find((o) => o.kind === "fillSlot")
      .childIds.find((id) => g.getEntry(id).repeat === true);
    insert(
      item,
      node("project:node:inner-mounts", def("GridList"), {
        binding: {
          collectionId: "data:collection:mounts",
          fieldMap: { label: "data:field:f-mpart", value: "data:field:f-mid" },
          view: {
            where: {
              id: "where",
              op: "and",
              items: [
                {
                  id: "c",
                  fields: [["data:field:f-mengine"]],
                  op: "equals",
                  value: "!row.f-eid",
                },
              ],
            },
          },
        },
      }),
    );
  });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const record = [...ws.root.canvasInputs.values()].find(
      (r) => r.sourceId === "project:node:mounts-list",
    );
    ws.selectRecords([record.id]);
  });
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Design", exact: true }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/p2-selected.png` });
  const source = page.getByRole("button", { name: /Data source/i }).first();
  await source.click({ timeout: 8000 });
  const related = page.getByRole("option", { name: /Mounted parts/ });
  const relatedCount = await related.count();
  const groupHeader = await page
    .getByText("Related items", { exact: true })
    .count();
  check("p2.panel.offers", relatedCount === 1 && groupHeader >= 1, {
    relatedCount,
    groupHeader,
  });
  await page.screenshot({ path: `${OUT}/p2-source-select.png` });
  await related.first().click();
  await page.waitForTimeout(1200);
  const connected = await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const entry = ws.runtime.graph.getEntry("project:node:mounts-list");
    return {
      collectionId: entry.binding?.collectionId,
      where: entry.binding?.view?.where.items,
    };
  });
  const mountRows = await canvasRows("project:node:mounts-list");
  check(
    "p2.panel.connect",
    connected.collectionId === "data:collection:mounts" &&
      connected.where?.[0]?.fields?.[0]?.[0] === "data:field:f-mengine" &&
      connected.where?.[0]?.value === "!row.f-eid" &&
      mountRows.length === 2,
    { connected, mountRows },
  );
  await page.screenshot({ path: `${OUT}/p2-connected-canvas.png` });
  // One Undo takes the connection and its condition back.
  await page.evaluate(() => window.__COMPOSITION_CATALOG__.workspace.undo());
  await page.waitForTimeout(500);
  const undone = await page.evaluate(
    () =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "project:node:mounts-list",
      ).binding ?? null,
  );
  check("p2.panel.undo", undone === null, undone);

  // --- Phase 3: periods — the table settings, then 「Valid now only」 on a list ---
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const C = h.commands;
    ws.execute(
      C.addCollection({
        entry: {
          kind: "collection",
          id: "data:collection:fitments",
          name: "Fitments",
          schema: [
            { id: "f-fid", key: "id", type: "string" },
            { id: "f-ffrom", key: "from", type: "string" },
            { id: "f-fto", key: "to", type: "string" },
          ],
          mockData: [
            { id: "f-now", from: "2000-01-01", to: "" },
            { id: "f-ended", from: "2000-01-01", to: "2001-01-01" },
            { id: "f-future", from: "2099-01-01", to: "" },
          ],
          useMockData: true,
        },
      }),
    );
    const def = h.palette.catalogPaletteDefinitionId(g.library, "GridList");
    ws.execute(
      C.insertNodes({
        parent: { kind: "node", id: "project:node:engine-body" },
        entries: [
          {
            kind: "node",
            id: "project:node:fit-list",
            definitionId: def,
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            binding: {
              collectionId: "data:collection:fitments",
              fieldMap: {
                label: "data:field:f-fid",
                value: "data:field:f-fid",
              },
            },
          },
        ],
        rootIds: ["project:node:fit-list"],
        newId: ws.newId,
      }),
    );
  });
  await page.waitForTimeout(600);
  const fitRows = () => canvasRows("project:node:fit-list");
  const before = await fitRows();
  check("p3.canvas.all", before.length === 3, before);
  await page
    .getByRole("toolbar", { name: "Left panel controls" })
    .getByRole("button", { name: "Data", exact: true })
    .click();
  await page.waitForTimeout(600);
  await page
    .getByRole("button", { name: "Table settings Fitments" })
    .click({ timeout: 8000 });
  await page.waitForTimeout(500);
  await page
    .getByRole("button", { name: "Add period" })
    .click({ timeout: 8000 });
  await page.waitForTimeout(800);
  const periods = await page.evaluate(
    () =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "data:collection:fitments",
      ).periods ?? null,
  );
  check(
    "p3.settings",
    Array.isArray(periods) &&
      periods.length === 1 &&
      periods[0].start === "f-fid" &&
      periods[0].end === "f-ffrom",
    periods,
  );
  await page.screenshot({ path: `${OUT}/p3-settings.png` });
  // (The editor starts from the first two fields — point them at the real ones, through the UI.)
  await page.getByRole("button", { name: /Start field/ }).click();
  await page.getByRole("option", { name: "from", exact: true }).click();
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: /End field/ }).click();
  await page.getByRole("option", { name: "to", exact: true }).click();
  await page.waitForTimeout(800);
  const pointed = await page.evaluate(
    () =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "data:collection:fitments",
      ).periods ?? null,
  );
  check(
    "p3.settings.pointed",
    pointed?.length === 1 &&
      pointed[0].start === "f-ffrom" &&
      pointed[0].end === "f-fto",
    pointed,
  );
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);

  // The list: 「Valid now only」 in the Design panel keeps the rows valid at the session's instant.
  await page
    .getByRole("toolbar", { name: "Left panel controls" })
    .getByRole("button", { name: "Data", exact: true })
    .click();
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const record = [...ws.root.canvasInputs.values()].find(
      (r) => r.sourceId === "project:node:fit-list",
    );
    ws.selectRecords([record.id]);
  });
  await page.waitForTimeout(600);
  if (!(await page.getByRole("tab", { name: "Property" }).count())) {
    await page.getByRole("button", { name: "Design", exact: true }).click();
    await page.waitForTimeout(600);
  }
  await page.screenshot({ path: `${OUT}/p3-design.png` });
  await page
    .getByRole("button", { name: "Valid now only" })
    .click({ timeout: 8000 });
  await page.waitForTimeout(1000);
  const validRows = await fitRows();
  const cond = await page.evaluate(() => {
    const entry =
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "project:node:fit-list",
      );
    return entry.binding?.view?.where.items ?? null;
  });
  check(
    "p3.valid.canvas",
    validRows.length === 1 &&
      cond?.length === 1 &&
      cond[0].period === pointed[0].id &&
      cond[0].op === "validAt",
    { validRows, cond },
  );
  await page.screenshot({ path: `${OUT}/p3-valid-now.png` });
  // Changing the editor mode is local. Only committing the date adds one undo step.
  const asOf = page.getByRole("button", { name: /Now As of/ });
  await asOf.click({ timeout: 5000 });
  await page
    .getByRole("option", { name: "Typed value" })
    .click({ timeout: 5000 });
  const date = page.locator(".data-view-periods input");
  await date.fill("2000-07-01", { timeout: 4000 });
  await date.press("Enter");
  await page.waitForTimeout(600);
  const datedRows = await fitRows();
  check("p3.valid.typed", datedRows.join() === "f-now,f-ended", datedRows);
  await page.screenshot({ path: `${OUT}/p3-valid-typed.png` });
  await page.evaluate(() => window.__COMPOSITION_CATALOG__.workspace.undo());
  await asOf.waitFor({ timeout: 5000 });
  const restoredRows = await fitRows();
  check("p3.valid.typed.undo", restoredRows.join() === "f-now", restoredRows);
  await page.evaluate(() => window.__COMPOSITION_CATALOG__.workspace.undo());
  await page.waitForTimeout(600);
  check("p3.valid.undo", (await fitRows()).length === 3, await fitRows());
  // Applied again for the Preview check below.
  await page
    .getByRole("button", { name: "Valid now only" })
    .click({ timeout: 8000 });
  await page.waitForTimeout(800);

  // --- Phase 4: a related-rows aggregate (rollup) on Engines, counted from Mounts ---
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const C = h.commands;
    const engines = g.getEntry("data:collection:engines");
    ws.execute(
      C.setDataEntries({
        puts: [
          {
            ...engines,
            schema: [
              ...engines.schema,
              {
                id: "f-emounts",
                key: "mountCount",
                type: "number",
                rollup: {
                  from: { collectionId: "mounts", field: "f-mengine" },
                  fn: "count",
                },
              },
              {
                id: "f-efirst",
                key: "firstMount",
                type: "string",
                rollup: {
                  from: { collectionId: "mounts", field: "f-mengine" },
                  fn: "first",
                  field: "f-mid",
                  orderBy: { field: "f-mid", direction: "ascending" },
                },
              },
            ],
          },
        ],
      }),
    );
    // (A separate list shows each engine's mount count + first mount through row-template tokens —
    //  a list's label role reads the item's own fields, and a count is a number.)
    ws.execute(
      C.insertNodes({
        parent: { kind: "node", id: "project:node:home-body" },
        entries: [
          {
            kind: "node",
            id: "project:node:count-list",
            definitionId: h.palette.catalogPaletteDefinitionId(
              g.library,
              "GridList",
            ),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            binding: {
              collectionId: "data:collection:engines",
              fieldMap: {
                label: "data:field:f-ename",
                value: "data:field:f-eid",
              },
            },
          },
        ],
        rootIds: ["project:node:count-list"],
        newId: ws.newId,
      }),
    );
    const countItem = g
      .getEntry("project:node:count-list")
      .descendantOverrides.find((o) => o.kind === "fillSlot")
      .childIds.find((id) => g.getEntry(id).repeat === true);
    ws.execute(
      C.insertNodes({
        parent: { kind: "node", id: countItem },
        entries: [
          {
            kind: "node",
            id: "project:node:count-text",
            definitionId: h.palette.catalogPaletteDefinitionId(
              g.library,
              "Text",
            ),
            children: [],
            props: {
              children: {
                kind: "set",
                value: "n={#f-emounts} first={#f-efirst}",
              },
            },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: ["project:node:count-text"],
        newId: ws.newId,
      }),
    );
  });
  await page.waitForTimeout(800);
  await page
    .getByRole("toolbar", { name: "Left panel controls" })
    .getByRole("button", { name: "Data", exact: true })
    .click();
  await page.waitForTimeout(500);
  await page.getByText("Engines", { exact: true }).first().click();
  await page.waitForTimeout(800);
  const head = page.locator('.datagrid-column-head[data-computed="true"]');
  check("p4.editor.derived", (await head.count()) >= 1, await head.count());
  await head.first().click();
  await page.waitForTimeout(600);
  const section = await page.getByText("Related rows", { exact: true }).count();
  const switchOn = await page
    .getByRole("switch", { name: /Aggregate the related rows/ })
    .isChecked()
    .catch(() => false);
  check("p4.editor.section", section >= 1 && switchOn, { section, switchOn });
  await page.screenshot({ path: `${OUT}/p4-editor.png` });
  await page.keyboard.press("Escape");
  await page
    .getByRole("toolbar", { name: "Left panel controls" })
    .getByRole("button", { name: "Data", exact: true })
    .click();
  await page.waitForTimeout(400);

  // --- Phase 5: a limit on a number field, read through the Data panel ---
  // (A `used` column with two rows; the limit is turned on in the column editor, the grade field is
  //  created by its button — the steps are then written through a command.)
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const engines = g.getEntry("data:collection:engines");
    ws.execute(
      h.commands.setDataEntries({
        puts: [
          {
            ...engines,
            schema: [
              ...engines.schema,
              { id: "f-eused", key: "used", type: "number" },
            ],
            mockData: engines.mockData.map((row) => ({
              ...row,
              used: row.id === "e1" ? 75 : 95,
            })),
          },
        ],
      }),
    );
  });
  await page.waitForTimeout(600);
  await page
    .getByRole("toolbar", { name: "Left panel controls" })
    .getByRole("button", { name: "Data", exact: true })
    .click();
  await page.waitForTimeout(500);
  await page.getByText("Engines", { exact: true }).first().click();
  await page.waitForTimeout(800);
  await page
    .locator(".datagrid-column-head", { hasText: "used" })
    .locator(".datagrid-column-label")
    .click();
  await page.waitForTimeout(600);
  const limitSection = await page
    .getByRole("switch", { name: /Read the value against a limit/ })
    .count();
  check("p5.editor.section", limitSection >= 1, limitSection);
  await page
    .locator("fieldset", { hasText: "Read the value against a limit" })
    .locator(".indicator")
    .first()
    .click();
  await page.waitForTimeout(500);
  const limitOn = await page
    .getByRole("switch", { name: /Read the value against a limit/ })
    .isChecked()
    .catch(() => false);
  const limitDoc = await page.evaluate(
    () =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph
        .getEntry("data:collection:engines")
        .schema.find((f) => f.id === "f-eused")?.limit,
  );
  check("p5.limit.on", limitOn && limitDoc?.max === 100, { limitOn, limitDoc });
  await page.screenshot({ path: `${OUT}/p5-limit-editor.png` });
  await page
    .locator("fieldset", { hasText: "Also create a usage field" })
    .locator(".indicator")
    .first()
    .click();
  await page.getByRole("button", { name: /Create grade field/ }).click();
  await page.waitForTimeout(800);
  const created = await page.evaluate(() => {
    const schema =
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "data:collection:engines",
      ).schema;
    return schema
      .filter((f) => f.limitPart)
      .map((f) => ({
        id: f.id,
        key: f.key,
        part: f.limitPart.part,
        of: f.limitPart.of,
        options: f.options?.map((o) => o.value ?? o),
      }));
  });
  const level = created.find((f) => f.part === "level");
  const ratio = created.find((f) => f.part === "ratio");
  check(
    "p5.parts.created",
    !!level &&
      !!ratio &&
      level.of === "f-eused" &&
      JSON.stringify(level.options) ===
        JSON.stringify(["normal", "warn", "action", "unknown", "over"]),
    created,
  );
  // (Decision 8 — the columns worked out here carry the 「Ref.」 mark in the grid: 2 aggregates + 2 grade fields.)
  const marks = await page.locator(".datagrid-column-mark").allTextContents();
  check(
    "p5.mark.grid",
    marks.length === 4 && marks.every((m) => m === "Ref."),
    marks,
  );
  // (The button that was focused is gone — a click on the empty grid area dismisses the popover.)
  await page.mouse.click(500, 450);
  await page.waitForTimeout(500);
  await page
    .getByRole("toolbar", { name: "Left panel controls" })
    .getByRole("button", { name: "Data", exact: true })
    .click();
  await page.waitForTimeout(400);
  // The steps (warn at 70 · action at 90) + a Text token row that shows the grade and the usage.
  await page.evaluate(
    ({ levelId, ratioId }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const g = ws.runtime.graph;
      const C = h.commands;
      const engines = g.getEntry("data:collection:engines");
      ws.execute(
        C.setDataEntries({
          puts: [
            {
              ...engines,
              schema: engines.schema.map((f) =>
                f.id === "f-eused"
                  ? {
                      ...f,
                      limit: {
                        ...f.limit,
                        max: 120,
                        warn: { at: 70 },
                        action: { at: 90 },
                      },
                    }
                  : f,
              ),
            },
          ],
        }),
      );
      const countItem = g
        .getEntry("project:node:count-list")
        .descendantOverrides.find((o) => o.kind === "fillSlot")
        .childIds.find((id) => g.getEntry(id).repeat === true);
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: countItem },
          entries: [
            {
              kind: "node",
              id: "project:node:limit-meter",
              definitionId: h.palette.catalogPaletteDefinitionId(
                g.library,
                "Meter",
              ),
              children: [],
              props: { value: { kind: "set", value: "{#f-eused}" } },
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: ["project:node:limit-meter"],
          newId: ws.newId,
        }),
      );
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: countItem },
          entries: [
            {
              kind: "node",
              id: "project:node:limit-text",
              definitionId: h.palette.catalogPaletteDefinitionId(
                g.library,
                "Text",
              ),
              children: [],
              props: {
                children: {
                  kind: "set",
                  value: `level={#${levelId}} ratio={#${ratioId}}`,
                },
              },
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: ["project:node:limit-text"],
          newId: ws.newId,
        }),
      );
    },
    { levelId: level?.id, ratioId: ratio?.id },
  );
  await page.waitForTimeout(800);

  // --- p1.preview: the route drives the list ---
  await page.evaluate((homeId) => {
    window.__COMPOSITION_CATALOG__.workspace.session.setPage(homeId);
  }, ids.homeId);
  await page.waitForTimeout(800);
  await page
    .getByRole("button", { name: /Compare mode/i })
    .first()
    .click();
  await page.locator("iframe#previewFrame").waitFor();
  await page.waitForTimeout(2500);
  const preview = page.frameLocator("iframe#previewFrame");
  const rowsOf = async (selector) =>
    (await preview.locator(selector).allTextContents()).map((t) => t.trim());
  // Home: the engines list's rows each hold their own parts (one inner list per engine row).
  const perRow = await page.frame({ url: /preview\.html/ }).evaluate(() => {
    const outer = document.querySelector(
      '[data-catalog-id$="::project:node:engines-list"]',
    );
    const inner = [
      ...document.querySelectorAll(
        '[data-catalog-id*="project:node:inner-parts"]',
      ),
    ].filter((el) => el.matches('[role="grid"], [role="listbox"]'));
    return {
      outerRole: outer?.getAttribute("role"),
      lists: inner.map((list) =>
        [...list.querySelectorAll('[role="row"], [role="option"]')].map((r) =>
          r.textContent.trim(),
        ),
      ),
    };
  });
  check(
    "p1.row.preview",
    JSON.stringify(perRow.lists) === JSON.stringify([["p1", "p2"], ["p3"]]),
    perRow,
  );
  const mountLists = await page
    .frame({ url: /preview\.html/ })
    .evaluate(() =>
      [
        ...document.querySelectorAll(
          '[data-catalog-id*="project:node:inner-mounts"]',
        ),
      ]
        .filter((el) => el.matches('[role="grid"], [role="listbox"]'))
        .map((list) =>
          [...list.querySelectorAll('[role="row"], [role="option"]')].map((r) =>
            r.textContent.trim(),
          ),
        ),
    );
  check(
    "p2.row.preview",
    JSON.stringify(mountLists) === JSON.stringify([["m1", "m2"], ["m3"]]),
    mountLists,
  );
  const countLists = await page
    .frame({ url: /preview\.html/ })
    .evaluate(() =>
      [
        ...document.querySelectorAll(
          '[data-catalog-id*="project:node:count-text"]',
        ),
      ].map((r) => r.textContent.trim()),
    );
  check(
    "p4.cells.preview",
    JSON.stringify(countLists) ===
      JSON.stringify(["n=2 first=m1", "n=1 first=m3"]),
    countLists,
  );
  const limitTexts = await page
    .frame({ url: /preview\.html/ })
    .evaluate(() =>
      [
        ...document.querySelectorAll(
          '[data-catalog-id*="project:node:limit-text"]',
        ),
      ].map((r) => r.textContent.trim()),
    );
  const meters = await page.frame({ url: /preview\.html/ }).evaluate(() =>
    [
      ...document.querySelectorAll(
        '[data-catalog-id*="project:node:limit-meter"]',
      ),
    ].map((el) => {
      const m = el.matches('[role="meter"]')
        ? el
        : el.querySelector('[role="meter"]');
      return m
        ? {
            now: m.getAttribute("aria-valuenow"),
            min: m.getAttribute("aria-valuemin"),
            max: m.getAttribute("aria-valuemax"),
            html: m.outerHTML.slice(0, 400),
          }
        : { none: el.outerHTML.slice(0, 200) };
    }),
  );
  const gauges = meters.filter((m) => m.now);
  check(
    "p5.meter.preview",
    gauges.length === 2 &&
      gauges.every((m) => m.max === "120" && m.min === "0") &&
      /data-variant="notice"/.test(gauges[0].html) &&
      /data-variant="negative"/.test(gauges[1].html),
    gauges.map((m) => ({ now: m.now, min: m.min, max: m.max })),
  );
  check(
    "p5.cells.preview",
    limitTexts.length === 2 &&
      /level=Caution/.test(limitTexts[0]) &&
      /level=Action needed/.test(limitTexts[1]),
    limitTexts,
  );
  await preview.getByRole("link", { name: "Open e2" }).click();
  await page.waitForTimeout(1500);
  const e2 = await preview.locator("body").innerText();
  check("p1.preview.e2", /p3/.test(e2) && !/p1|p2/.test(e2), e2.slice(0, 200));
  check(
    "p3.valid.preview",
    /f-now/.test(e2) && !/f-ended|f-future/.test(e2),
    e2.slice(0, 240),
  );
  await page.screenshot({ path: `${OUT}/p1-preview-e2.png` });
  // The route changes while the list is mounted: `refreshState({"params"})` reads it again.
  await preview.getByRole("link", { name: "Switch to e1" }).click();
  await page.waitForTimeout(1500);
  const e1 = await preview.locator("body").innerText();
  check(
    "p1.preview.route-change",
    /p1/.test(e1) && /p2/.test(e1) && !/p3/.test(e1),
    e1.slice(0, 200),
  );
  check("p1.errors", errors.length === 0, errors);
} finally {
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  await browser.close();
  process.exitCode = failed.length ? 1 : 0;
}
