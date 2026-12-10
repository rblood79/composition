#!/usr/bin/env node
// ADR-337 G3 live — Breadcrumbs · SideNav · Nav connected to Pages in a real Builder:
//   1. pages made by the Add page command's shape (Home · Docs · Guide under Docs · Post `/posts/:id`)
//   2. Breadcrumbs · SideNav placed from the palette (사용자 결정 3 — connected on placing) and a Nav
//      connected by the binding command, on Home and on Guide
//   3. Canvas records · Preview (Compare mode iframe) DOM: the same items, order, hrefs; `:param`
//      page left out (사용자 결정 1); Guide's Breadcrumbs = Home › Docs › Guide
//   4. page commands (rename · route · delete) → Canvas · Preview follow in the step
//   5. Publish window: SideNav current row `aria-current="page"` on the page shown, the parent page
//      row (Docs) entered directly is current and its chevron opens · closes (`aria-expanded`), URL
//      unchanged by the chevron
//   6. Data panel (Phase 4): the Pages row has a lock mark and no settings · delete, its grid's system
//      columns are read only (name · route · parent edit), Insert ▾ has no row · CSV, a selected row
//      has no Delete; a name cell typed → the page is renamed in the step (Canvas Breadcrumbs follow),
//      a depth cell cannot be edited
//   7. Page column (Phase 5): a 「Top menu」 collection with a Page column drives a Nav on Home —
//      Canvas · Preview links = the pages' name · route, a row naming a gone page left out and
//      reported in the Design panel's Data source (「대상 없음」), the grid's page cell shows the
//      page's name (gone = 「Missing page」), a page rename follows in the step
//   8. a Pages row's parent is picked from the pages Page Settings offers · 9. a reference column's
//      target list has no Pages
//  10. one Breadcrumbs in a shared layout = each page's own path, a detail page (`:id`) included
//  11. the Pages' parent read as a page reference (「Show a referenced value」) · a rule's edit of a
//      Pages row's own column refused in the Preview
//   page errors 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr337-g3-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { railButton } from "./railButton.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr337-g3-live";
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
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("builder: " + e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};

/** A placed node's Canvas rows: each item record's label · href (in order, nested by depth). */
const canvasItems = (nodeId) =>
  page.evaluate((nodeId) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const root = ws.root.recordsOfSource(nodeId)[0];
    const out = [];
    const items = new Set(["Breadcrumb", "SideNavItem", "Link"]);
    const text = (id) => {
      const r = ws.root.canvasInputs.get(id);
      if (!r) return "";
      if (r.bindingId === "text" || r.ruleId === "Text")
        return String(r.derivedProps?.children ?? r.props.children ?? "");
      return r.children.map(text).join("");
    };
    const walk = (id, depth) => {
      const r = ws.root.canvasInputs.get(id);
      if (!r) return;
      if (items.has(r.ruleId)) {
        const label =
          r.ruleId === "Link"
            ? String(r.props.children ?? "")
            : text(r.ruleId === "SideNavItem" ? (r.children[0] ?? id) : id);
        out.push(`${"  ".repeat(depth)}${label.trim()} ${r.props.href ?? ""}`);
        for (const child of r.children) walk(child, depth + 1);
        return;
      }
      for (const child of r.children) walk(child, depth);
    };
    walk(root, 0);
    return out;
  }, nodeId);

/** The same node's DOM items: each item's text · href, `[page]` when it (or its link) is current. */
const domItems = (target, nodeId) =>
  target.evaluate((nodeId) => {
    const root = document.querySelector(`[data-catalog-id$="::${nodeId}"]`);
    if (!root) return null;
    const crumbs = [...root.querySelectorAll(".react-aria-Breadcrumb")];
    const items = crumbs.length ? crumbs : [...root.querySelectorAll("a")];
    return items.map((el) => {
      const link = el.matches("a")
        ? el
        : el.querySelector("a, [role='link'], span[aria-current]");
      const current =
        (el.getAttribute("data-current") === "true" ? "page" : null) ??
        el.getAttribute("aria-current") ??
        el.querySelector("[aria-current]")?.getAttribute("aria-current") ??
        el.closest("[aria-current]")?.getAttribute("aria-current");
      return `${el.textContent.trim()} ${link?.getAttribute("href") ?? ""}${current ? ` [${current}]` : ""}`.trim();
    });
  }, nodeId);

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr337 g3 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  // 1 · 2 — pages, then the navigation on Home and on Guide.
  const setup = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const C = h.commands;
    const project = () => g.getEntry(g.projectId);
    const home = g.getEntry(project().pageIds[0]);
    const bodyDefinition = g.getEntry(home.children[0]).definitionId;
    const ids = {};
    const add = (key, route, name, parentId) => {
      const pageId = ws.newId("page");
      const bodyId = ws.newId("node");
      ws.execute(
        C.createPage({
          page: {
            kind: "page",
            id: pageId,
            route,
            name,
            children: [bodyId],
            ...(parentId ? { parentId } : {}),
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
      ids[key] = { page: pageId, body: bodyId };
    };
    ids.home = { page: home.id, body: home.children[0] };
    add("docs", "/docs", "Docs");
    add("guide", "/docs/guide", "Guide", ids.docs.page);
    add("post", "/posts/:id", "Post");
    const nodes = {};
    for (const where of ["home", "docs", "guide"]) {
      ws.session.setPage(ids[where].page);
      for (const type of ["Breadcrumbs", "SideNav", "Nav"]) {
        const ctx = {
          graph: g,
          records: ws.root.domInputs,
          selection: () => [],
          itemOfRecord: (i) => ws.itemOfRecord(i),
          pageContent: () => ({ kind: "node", id: ids[where].body }),
          newId: ws.newId,
        };
        const plan = h.palette.catalogPaletteInsertPlan(ctx, type);
        ws.execute(plan.command);
        nodes[`${where}.${type}`] = plan.id;
        if (type === "Nav")
          ws.execute(
            h.binding.catalogBindingCommand(
              [{ kind: "node", id: plan.id }],
              h.binding.catalogBindingRef({
                source: "dataTable",
                collectionId: "pages",
                name: "Pages",
                fieldMap: { label: "f-pages-name", value: "f-pages-id" },
              }),
              ws.newId,
            ),
          );
      }
    }
    // (사용자 결정 3 · slot 해결 — a SideNavPanel's SideNav is its `Content` slot's: connected too.)
    ws.session.setPage(ids.home.page);
    {
      const ctx = {
        graph: g,
        records: ws.root.domInputs,
        selection: () => [],
        itemOfRecord: (i) => ws.itemOfRecord(i),
        pageContent: () => ({ kind: "node", id: ids.home.body }),
        newId: ws.newId,
      };
      const plan = h.palette.catalogPaletteInsertPlan(ctx, "SideNavPanel");
      ws.execute(plan.command);
      nodes["home.SideNavPanel"] = plan.id;
      // (사용자 결정 2026-12-10 — an Autocomplete's list is its Content slot's: connect it to Pages.)
      const auto = h.palette.catalogPaletteInsertPlan(ctx, "Autocomplete");
      ws.execute(auto.command);
      nodes["home.Autocomplete"] = auto.id;
      const listId = g
        .getEntry(auto.id)
        .descendantOverrides.flatMap((o) =>
          o.kind === "fillSlot" ? o.childIds : [],
        )
        .find((id) => /listbox/i.test(String(g.getEntry(id)?.definitionId)));
      nodes["home.AutocompleteList"] = listId ?? null;
      if (listId)
        ws.execute(
          h.binding.catalogBindingCommand(
            [{ kind: "node", id: listId }],
            h.binding.catalogBindingRef({
              source: "dataTable",
              collectionId: "pages",
              name: "Pages",
              fieldMap: { label: "f-pages-name", value: "f-pages-id" },
            }),
            ws.newId,
          ),
        );
    }
    return {
      ids,
      nodes,
      bound: Object.fromEntries(
        Object.entries(nodes).map(([k, id]) => [
          k,
          g.getEntry(id)?.binding?.collectionId ?? null,
        ]),
      ),
    };
  });
  console.log(JSON.stringify(setup.bound));
  check(
    "placed Breadcrumbs · SideNav are connected to Pages (사용자 결정 3)",
    [
      "home.Breadcrumbs",
      "home.SideNav",
      "guide.Breadcrumbs",
      "guide.SideNav",
    ].every((k) => setup.bound[k] === "data:collection:pages"),
    setup.bound,
  );
  await page.waitForTimeout(1200);

  // 3 — Canvas
  const side = await canvasItems(setup.nodes["home.SideNav"]);
  check(
    "canvas: SideNav = page tree, :param page out, href = route",
    JSON.stringify(side) ===
      JSON.stringify(["Home /", "Docs /docs", "  Guide /docs/guide"]),
    side,
  );
  const panel = await canvasItems(setup.nodes["home.SideNavPanel"]);
  check(
    "canvas: placed SideNavPanel's SideNav = page tree (Content slot · connected)",
    JSON.stringify(panel) ===
      JSON.stringify(["Home /", "Docs /docs", "  Guide /docs/guide"]),
    panel,
  );
  const nav = await canvasItems(setup.nodes["home.Nav"]);
  check(
    "canvas: Nav = one Link per page",
    JSON.stringify(nav) ===
      JSON.stringify(["Home /", "Docs /docs", "Guide /docs/guide"]),
    nav,
  );
  const crumbsHome = await canvasItems(setup.nodes["home.Breadcrumbs"]);
  check(
    "canvas: Home Breadcrumbs = Home",
    JSON.stringify(crumbsHome) === JSON.stringify(["Home /"]),
    crumbsHome,
  );
  await page.evaluate(
    (p) => window.__COMPOSITION_CATALOG__.workspace.session.setPage(p),
    setup.ids.guide.page,
  );
  await page.waitForTimeout(600);
  const crumbsGuide = await canvasItems(setup.nodes["guide.Breadcrumbs"]);
  check(
    "canvas: Guide Breadcrumbs = Home › Docs › Guide",
    JSON.stringify(crumbsGuide) ===
      JSON.stringify(["Home /", "Docs /docs", "Guide /docs/guide"]),
    crumbsGuide,
  );
  await page.screenshot({ path: `${OUT}/1-canvas-guide.png` });

  // 3 — Preview (Compare mode)
  await page
    .getByRole("button", { name: /Compare mode/i })
    .first()
    .click();
  await page.locator("iframe#previewFrame").waitFor();
  await page.waitForTimeout(2500);
  const frame = () => page.frame({ url: /preview\.html/ });
  const pCrumbs = await domItems(frame(), setup.nodes["guide.Breadcrumbs"]);
  check(
    "preview: Guide Breadcrumbs = Home › Docs › Guide (last current)",
    pCrumbs?.length === 3 &&
      /Home/.test(pCrumbs[0]) &&
      /Docs/.test(pCrumbs[1]) &&
      /Guide.*\[page\]/.test(pCrumbs[2]),
    pCrumbs,
  );
  const pSide = await domItems(frame(), setup.nodes["guide.SideNav"]);
  check(
    "preview: SideNav links = pages · Guide current",
    pSide?.some((l) => /^Home \//.test(l)) &&
      pSide?.some((l) => /^Docs \/docs/.test(l)) &&
      !pSide?.some((l) => /Post/.test(l)),
    pSide,
  );
  await page.screenshot({ path: `${OUT}/2-preview-guide.png` });
  // (Autocomplete on Home — the Preview shows Home's root while its page is the editor's.)
  await page.evaluate(
    (p) => window.__COMPOSITION_CATALOG__.workspace.session.setPage(p),
    setup.ids.home.page,
  );
  await page.waitForTimeout(1500);
  const autoOptions = () =>
    frame().evaluate((id) => {
      const root = document.querySelector(`[data-catalog-id$="::${id}"]`);
      return root
        ? [...root.querySelectorAll('[role="option"]')].map((o) =>
            o.textContent.trim(),
          )
        : null;
    }, setup.nodes["home.AutocompleteList"]);
  const opts = await autoOptions();
  check(
    "preview: Autocomplete's list (Content slot) = pages",
    JSON.stringify(opts) === JSON.stringify(["Home", "Docs", "Guide"]),
    opts,
  );
  const input = page
    .frameLocator("iframe#previewFrame")
    .locator(
      `[data-catalog-id$="::${setup.nodes["home.Autocomplete"]}"] input, [data-catalog-id*="${setup.nodes["home.Autocomplete"]}"] input`,
    )
    .first();
  await input.fill("gu").catch(() => {});
  await page.waitForTimeout(600);
  const filtered = await autoOptions();
  check(
    "preview: Autocomplete filters the page list by the typed text",
    JSON.stringify(filtered) === JSON.stringify(["Guide"]),
    filtered,
  );
  writeFileSync(
    `${OUT}/preview-crumbs.html`,
    await frame().evaluate(
      (id) =>
        document.querySelector(`[data-catalog-id$="::${id}"]`)?.outerHTML ??
        "none",
      setup.nodes["guide.Breadcrumbs"],
    ),
  );

  // 4 — page commands follow (Canvas · Preview)
  await page.evaluate((ids) => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
      h.commands.updatePage({
        id: ids.docs.page,
        fields: { name: "Manual", route: "/manual" },
      }),
    );
  }, setup.ids);
  await page.waitForTimeout(1200);
  const crumbsRenamed = await canvasItems(setup.nodes["guide.Breadcrumbs"]);
  check(
    "canvas: rename · route of Docs → Manual /manual in the step",
    crumbsRenamed[1] === "Manual /manual",
    crumbsRenamed,
  );
  const pRenamed = await domItems(frame(), setup.nodes["home.SideNav"]);
  check(
    "preview: rename follows",
    pRenamed?.some((l) => /^Manual/.test(l)),
    pRenamed,
  );
  await page.evaluate((ids) => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.session.setPage(ids.home.page);
    h.workspace.execute(h.commands.removePage({ id: ids.guide.page }));
  }, setup.ids);
  await page.waitForTimeout(1200);
  const sideAfterDelete = await canvasItems(setup.nodes["home.SideNav"]);
  check(
    "canvas: delete Guide → SideNav loses it",
    JSON.stringify(sideAfterDelete) ===
      JSON.stringify(["Home /", "Manual /manual"]),
    sideAfterDelete,
  );
  await page.evaluate(() => window.__COMPOSITION_CATALOG__.workspace.undo());
  await page.waitForTimeout(1200);
  const sideUndo = await canvasItems(setup.nodes["home.SideNav"]);
  check(
    "canvas: undo brings Guide back under Manual",
    JSON.stringify(sideUndo) ===
      JSON.stringify(["Home /", "Manual /manual", "  Guide /docs/guide"]),
    sideUndo,
  );

  // 5 — Publish window
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  pub.on("pageerror", (e) => errors.push("publish: " + e.message));
  await pub.waitForURL(/\/publish\//, { timeout: 20000 }).catch(() => {});
  await pub.waitForTimeout(3000);
  const sideId = setup.nodes["home.SideNav"];
  const pubSide = await domItems(pub, sideId);
  check(
    "publish: Home SideNav drawn · Home current",
    pubSide?.some((l) => /^Home .*\[page\]/.test(l)),
    pubSide,
  );
  // The parent page (Manual) entered directly: click its row link.
  await pub
    .locator(`[data-catalog-id$="::${sideId}"] a`, { hasText: "Manual" })
    .first()
    .click();
  await pub.waitForTimeout(1500);
  const url1 = pub.url();
  const pubManual = await domItems(pub, setup.nodes["docs.SideNav"]);
  const navOnManual = pubManual ?? [];
  check(
    "publish: parent page row entered directly → current (aria-current=page)",
    /\/manual/.test(url1) &&
      navOnManual.some((l) => /^Manual .*\[page\]/.test(l)),
    { url: url1, items: navOnManual },
  );
  await pub.screenshot({ path: `${OUT}/3-publish.png` });
  writeFileSync(
    `${OUT}/publish-sidenav.html`,
    await pub.evaluate(
      (id) =>
        document.querySelector(`[data-catalog-id$="::${id}"]`)?.outerHTML ??
        "none",
      setup.nodes["docs.SideNav"],
    ),
  );
  // (RAC NavigationTree: `aria-expanded` is the row's — `role="row"` — its chevron button opens it.)
  const row = pub.locator(
    `[data-catalog-id$="::${setup.nodes["docs.SideNav"]}"] [role="row"][aria-label="Manual"]`,
  );
  const before = await row.getAttribute("aria-expanded");
  check("publish: parent page row has aria-expanded", before !== null, before);
  await row.locator('button[slot="chevron"]').first().click();
  await pub.waitForTimeout(600);
  const after = await row.getAttribute("aria-expanded");
  const opened2 = await domItems(pub, setup.nodes["docs.SideNav"]);
  check(
    "publish: chevron opens the parent row (child page shown) · URL unchanged",
    before === "false" &&
      after === "true" &&
      pub.url() === url1 &&
      (opened2 ?? []).some((l) => /^Guide/.test(l)),
    { before, after, url: pub.url() === url1, items: opened2 },
  );

  // 6 — Data panel (Phase 4)
  await page.bringToFront();
  const dataButton = railButton(page, "datatable");
  if ((await dataButton.getAttribute("aria-pressed")) !== "true") {
    await dataButton.click();
    await page.waitForTimeout(900);
  }
  const dataPanel = page.locator('.panel-wrapper[data-panel="datatable"]');
  const pagesRow = dataPanel
    .locator(".datatable-tree-item")
    .filter({ hasText: /^Pages$/ })
    .first();
  await pagesRow.waitFor({ timeout: 15000 });
  const rowMarks = await pagesRow.evaluate((el) => ({
    lock: !!el.querySelector(".elementItemIcon svg.lucide-lock"),
    actions: el.querySelectorAll(".elementItemActions button").length,
  }));
  check(
    "data panel: Pages row = lock mark · no settings · delete",
    rowMarks.lock && rowMarks.actions === 0,
    rowMarks,
  );
  await pagesRow.click();
  const grid = dataPanel.locator(".datagrid");
  await grid.waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
  const gridState = await grid.evaluate((root) => {
    const cell = (row, key) =>
      root.querySelector(`[data-row-index="${row}"][data-field-key="${key}"]`);
    return {
      readonly: Object.fromEntries(
        ["id", "name", "route", "parentId", "order", "depth", "isHome"].map(
          (k) => [k, cell(0, k)?.getAttribute("aria-readonly") === "true"],
        ),
      ),
      notice: !!document.querySelector(
        '.datatable-editor-status[data-tone="system"]',
      ),
      headerLock: !!document.querySelector(
        '.panel-wrapper[data-panel="datatable"] .datatable-body-header svg.lucide-lock',
      ),
    };
  });
  check(
    "data panel: system columns read only except name · route · parent · notice · header lock",
    gridState.readonly.id &&
      !gridState.readonly.name &&
      !gridState.readonly.route &&
      !gridState.readonly.parentId &&
      gridState.readonly.order &&
      gridState.readonly.depth &&
      gridState.readonly.isHome &&
      gridState.notice &&
      gridState.headerLock,
    gridState,
  );
  await grid.getByRole("button", { name: "Insert" }).click();
  await page.waitForTimeout(400);
  const insertItems = await page
    .locator('[role="menu"] [role="menuitem"]')
    .allTextContents();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check(
    "data panel: Insert ▾ = column only (no row · CSV)",
    insertItems.length === 1 && /column/i.test(insertItems[0]),
    insertItems,
  );
  // A name cell (Guide — row 2) typed: the page renames in the step.
  const rowOf = await page.evaluate(
    (ids) =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph
        .getEntry(
          window.__COMPOSITION_CATALOG__.workspace.runtime.graph.projectId,
        )
        .pageIds.indexOf(ids.guide.page),
    setup.ids,
  );
  const nameCell = grid.locator(
    `[data-row-index="${rowOf}"][data-field-key="name"]`,
  );
  await nameCell.click();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Handbook");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1200);
  const renamed = await page.evaluate(
    (ids) =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        ids.guide.page,
      ).name,
    setup.ids,
  );
  const crumbsHandbook = await canvasItems(setup.nodes["guide.Breadcrumbs"]);
  check(
    "data panel: name cell → page renamed in the step · Canvas Breadcrumbs follow",
    renamed === "Handbook" && crumbsHandbook.at(-1)?.startsWith("Handbook"),
    { renamed, crumbs: crumbsHandbook },
  );
  // A depth cell: Enter does not open an editor.
  await grid
    .locator(`[data-row-index="${rowOf}"][data-field-key="depth"]`)
    .click();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const depthEditor = await grid
    .locator("input.datagrid-cell-input, [data-grid-editor]")
    .count();
  check(
    "data panel: depth cell opens no editor",
    depthEditor === 0,
    depthEditor,
  );
  // A selected row: no Delete.
  await grid
    .locator(".datagrid-cell-select .react-aria-Checkbox")
    .nth(1)
    .click();
  await page.waitForTimeout(400);
  const deleteButtons = await grid
    .getByRole("button", { name: /^Delete/ })
    .count();
  check(
    "data panel: selected Pages row → no Delete",
    deleteButtons === 0,
    deleteButtons,
  );
  await page.screenshot({ path: `${OUT}/4-data-panel.png` });

  // 7 — Page column (Phase 5)
  const menu = await page.evaluate(async (ids) => {
    // (The app's own store module — after an edit the dev server serves it as `data.ts?t=…`, and a
    //  bare path would load a second, unbound store.)
    const url =
      performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((name) => /\/src\/builder\/stores\/data\.ts(\?|$)/.test(name))
        .pop() ?? "/src/builder/stores/data.ts";
    const { useDataStore } = await import(url);
    await useDataStore.getState().applyDataChange({
      ops: [
        {
          op: "create_collection",
          name: "Top menu",
          schema: [
            { key: "label", type: "string" },
            { key: "page", type: "page" },
            { key: "ref", type: "reference" },
          ],
          rows: [
            { label: "Start", page: ids.home.page },
            { label: "Gone", page: "project:page:gone" },
            { label: "Docs", page: ids.docs.page },
          ],
        },
      ],
      origin: "user",
    });
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const table = [...useDataStore.getState().collections.values()].find(
      (t) => t.name === "Top menu",
    );
    ws.session.setPage(ids.home.page);
    const plan = h.palette.catalogPaletteInsertPlan(
      {
        graph: g,
        records: ws.root.domInputs,
        selection: () => [],
        itemOfRecord: (i) => ws.itemOfRecord(i),
        pageContent: () => ({ kind: "node", id: ids.home.body }),
        newId: ws.newId,
      },
      "Nav",
    );
    ws.execute(plan.command);
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: plan.id }],
        h.binding.catalogBindingRef({
          source: "dataTable",
          collectionId: table.id,
          name: "Top menu",
        }),
        ws.newId,
      ),
    );
    return { nav: plan.id, table: table.id };
  }, setup.ids);
  await page.waitForTimeout(1500);
  const menuCanvas = await canvasItems(menu.nav);
  check(
    "page column: Canvas Nav = Home / · Manual /manual (gone row left out)",
    JSON.stringify(menuCanvas) === JSON.stringify(["Home /", "Manual /manual"]),
    menuCanvas,
  );
  const menuDom = await domItems(frame(), menu.nav);
  check(
    "page column: Preview Nav links = the same",
    JSON.stringify(menuDom?.map((l) => l.replace(/ \[page\]$/, ""))) ===
      JSON.stringify(["Home /", "Manual /manual"]),
    menuDom,
  );
  await page.evaluate((ids) => {
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
      h.commands.updatePage({
        id: ids.docs.page,
        fields: { name: "Docs again", route: "/docs-again" },
      }),
    );
  }, setup.ids);
  await page.waitForTimeout(1200);
  const menuRenamed = await canvasItems(menu.nav);
  check(
    "page column: page rename · route → the menu follows in the step",
    menuRenamed[1] === "Docs again /docs-again",
    menuRenamed,
  );
  // Design panel: the Data source reports the gone row.
  await page.evaluate((id) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    ws.selectRecords([ws.root.recordsOfSource(id)[0]]);
  }, menu.nav);
  const designButton = railButton(page, "properties");
  if ((await designButton.getAttribute("aria-pressed")) !== "true") {
    await designButton.click();
    await page.waitForTimeout(900);
  }
  const report = page
    .locator('.panel-wrapper[data-panel="properties"]')
    .getByText(/point at a deleted page/);
  await report.waitFor({ timeout: 10000 }).catch(() => {});
  const reportText = (await report.count())
    ? await report.first().textContent()
    : null;
  const designText = reportText
    ? null
    : await page
        .locator('.panel-wrapper[data-panel="properties"]')
        .evaluate((el) => el.innerText.replace(/\s+/g, " ").slice(0, 1200));
  check(
    "page column: Design · Data source reports the gone row (「대상 없음」)",
    /^1 rows point at a deleted page/.test(reportText ?? ""),
    reportText ?? designText,
  );
  await page.screenshot({ path: `${OUT}/5-page-column-design.png` });
  // Data panel: the page cells.
  if ((await dataButton.getAttribute("aria-pressed")) !== "true") {
    await dataButton.click();
    await page.waitForTimeout(900);
  }
  await dataPanel
    .locator(".datatable-tree-item")
    .filter({ hasText: /^Top menu$/ })
    .first()
    .click();
  await page.waitForTimeout(800);
  const pageCells = await dataPanel
    .locator('.datagrid [data-field-key="page"] .datagrid-cell-text')
    .allTextContents();
  check(
    "page column: grid page cells = page names · gone = Missing page",
    JSON.stringify(pageCells) ===
      JSON.stringify(["Home", "Missing page", "Docs again"]),
    pageCells,
  );
  await page.screenshot({ path: `${OUT}/6-page-column-grid.png` });
  // The Gone row: pick a page in the row form, save → stored id · the Nav gains it.
  await dataPanel
    .locator('.datagrid [data-row-index="1"][data-field-key="page"]')
    .dblclick();
  const rowForm = dataPanel.locator(".datatable-row-form");
  await rowForm.waitFor({ timeout: 10000 });
  await rowForm
    .locator("fieldset")
    .filter({ hasText: /^page/ })
    .getByRole("button")
    .first()
    .click();
  await page.getByRole("option", { name: "Docs again · /docs-again" }).click();
  await rowForm.getByRole("button", { name: "Save" }).click();
  await page.waitForTimeout(1200);
  const picked = await page.evaluate(
    ({ table, ids }) => {
      const g = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
      const row = g.getEntry(`data:collection:${table}`).mockData[1];
      return { stored: row.page, docs: ids.docs.page };
    },
    { table: menu.table, ids: setup.ids },
  );
  const menuPicked = await canvasItems(menu.nav);
  check(
    "page column: row form pick → stored page id · Nav gains the row",
    picked.stored === picked.docs &&
      JSON.stringify(menuPicked) ===
        JSON.stringify([
          "Home /",
          "Docs again /docs-again",
          "Docs again /docs-again",
        ]),
    { picked, menuPicked },
  );
  // 8 — Pages' parent cell: the row form offers Page Settings' choices (not itself · a page under
  // it · a page at the depth limit; Home is one), and picking Home moves the page under it.
  const deep = await page.evaluate((ids) => {
    const { workspace: ws, commands: C } = window.__COMPOSITION_CATALOG__;
    const g = ws.runtime.graph;
    const definitionId = g.getEntry(ids.home.body).definitionId;
    let parentId;
    for (let level = 1; level <= 5; level++) {
      const id = ws.newId("page");
      const bodyId = ws.newId("node");
      ws.execute(
        C.createPage({
          page: {
            kind: "page",
            id,
            route: `/level-${level}`,
            name: `Level ${level}`,
            children: [bodyId],
            ...(parentId ? { parentId } : {}),
          },
          entries: [
            {
              kind: "node",
              id: bodyId,
              definitionId,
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
      parentId = id;
    }
    return g.getEntry(g.projectId).pageIds.indexOf(ids.docs.page);
  }, setup.ids);
  await pagesRow.click();
  await page.waitForTimeout(800);
  await dataPanel
    .locator(`.datagrid [data-row-index="${deep}"][data-field-key="parentId"]`)
    .dblclick();
  await rowForm.waitFor({ timeout: 10000 });
  await rowForm
    .locator("fieldset")
    .filter({ hasText: /^parentId/ })
    .getByRole("button")
    .first()
    .click();
  await page.getByRole("option", { name: "Home · /" }).waitFor();
  const parents = await page.getByRole("option").allTextContents();
  const offers = (name) => parents.some((text) => text.startsWith(`${name} ·`));
  check(
    "pages parent: choices = Home · Level 4 offered, itself · its child · depth limit (Level 5) not",
    offers("Home") &&
      offers("Level 4") &&
      !offers("Docs again") &&
      !offers("Handbook") &&
      !offers("Level 5"),
    parents,
  );
  await page.screenshot({ path: `${OUT}/7-pages-parent.png` });
  await page.getByRole("option", { name: "Home · /" }).click();
  await rowForm.getByRole("button", { name: "Save" }).click();
  await page.waitForTimeout(1200);
  const moved = await page.evaluate((ids) => {
    const g = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
    return g.getEntry(ids.docs.page).parentId === ids.home.page;
  }, setup.ids);
  check(
    "pages parent: pick Home · Save → the page is under Home",
    moved,
    moved,
  );
  // 9 — a reference column's target: Pages is not offered (a column of pages is the 「Page」 type).
  await page.evaluate(() => {
    const { workspace: ws, commands: C } = window.__COMPOSITION_CATALOG__;
    ws.execute(
      C.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:teams",
            name: "Teams",
            keyField: "t-id",
            schema: [{ id: "t-id", key: "id", type: "string" }],
            mockData: [],
            useMockData: true,
          },
        ],
        label: "Teams",
      }),
    );
  });
  await dataPanel
    .locator(".datatable-tree-item")
    .filter({ hasText: /^Top menu$/ })
    .first()
    .click();
  await page.waitForTimeout(800);
  await dataPanel.getByRole("button", { name: "ref column actions" }).click();
  await page.getByRole("menuitem", { name: "Edit column" }).click();
  const editor = page.getByRole("dialog", { name: "ref", exact: true }).last();
  await editor.waitFor({ timeout: 10000 });
  await editor.getByRole("button", { name: /Not chosen/ }).click();
  await page.getByRole("option", { name: "Teams" }).waitFor();
  const targets = await page.getByRole("option").allTextContents();
  check(
    "reference column: the target list offers Teams, not Pages",
    JSON.stringify(targets) === JSON.stringify(["Not chosen", "Teams"]),
    targets,
  );
  await page.screenshot({ path: `${OUT}/8-reference-target.png` });
  // 10 — Breadcrumbs alone decides its path: one in a shared layout, each page its own chain — a
  // detail page (`:id`) too, the `:id` page above a page listed when the page's route has its names
  // (ADR-339 사용자 결정 3); a rule's edit of a Pages row's
  // own column is refused (Preview).
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  // (The Data panel covers the Design panel and the Preview.)
  await dataButton.click();
  await dataPanel.waitFor({ state: "hidden", timeout: 10000 });
  const trail = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const { workspace: ws, commands: C } = h;
    const g = ws.runtime.graph;
    const home = g.getEntry(g.getEntry(g.projectId).pageIds[0]);
    const bodyDefinition = g.getEntry(home.children[0]).definitionId;
    const node = (id, definitionId, children = [], extra = {}) => ({
      kind: "node",
      id,
      definitionId,
      children,
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...extra,
    });
    const L = ws.newId("node");
    const content = ws.newId("node");
    ws.execute(
      C.createLayout({
        name: "CMS",
        entries: [
          node(L, bodyDefinition, [content]),
          node(content, "lib:definition:type-frame", [], {
            slot: { name: "content", required: false },
          }),
        ],
        rootId: L,
        newId: ws.newId,
      }),
    );
    const definitionId = g
      .getEntry(g.projectId)
      .definitionIds.find((d) => g.getEntry(d)?.templateRootId === L);
    // (Placed as the palette places it — connected to Pages in the same step.)
    const plan = h.palette.catalogPaletteInsertPlan(
      {
        graph: g,
        records: ws.root.domInputs,
        selection: () => [],
        itemOfRecord: (i) => ws.itemOfRecord(i),
        pageContent: () => ({ kind: "node", id: L }),
        newId: ws.newId,
      },
      "Breadcrumbs",
    );
    ws.execute(plan.command);
    const crumbs = plan.id;
    const ids = {};
    for (const [key, route, parent] of [
      ["Blog", "/blog"],
      ["Article", "/blog/:id", "Blog"],
      ["Comments", "/blog/:id/comments", "Article"],
    ]) {
      const pageId = ws.newId("page");
      const bodyId = ws.newId("node");
      ws.execute(
        C.createPage({
          page: {
            kind: "page",
            id: pageId,
            route,
            name: key,
            children: [bodyId],
            ...(parent ? { parentId: ids[parent] } : {}),
          },
          entries: [node(bodyId, bodyDefinition)],
        }),
      );
      ws.execute(C.applyLayout({ pageId, definitionId, newId: ws.newId }));
      ids[key] = pageId;
    }
    return { crumbs, ids };
  });
  await page.waitForTimeout(1200);
  const layoutCrumbs = await page.evaluate(({ crumbs }) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const text = (id) => {
      const r = ws.root.canvasInputs.get(id);
      if (!r) return [];
      if (r.bindingId === "text") return [String(r.props.children ?? "")];
      return r.children.flatMap(text);
    };
    return ws.root
      .recordsOfSource(crumbs)
      .map((id) => text(id).join(" › "))
      .sort();
  }, trail);
  check(
    "canvas: one layout Breadcrumbs = each page's own path (detail page in, `:id` page above in)",
    [
      "Home › Blog",
      "Home › Blog › Article",
      "Home › Blog › Article › Comments",
    ].every((path) => layoutCrumbs.includes(path)),
    layoutCrumbs,
  );
  const previewCrumbs = {};
  for (const key of ["Blog", "Article", "Comments"]) {
    await page.evaluate(
      (id) => window.__COMPOSITION_CATALOG__.workspace.session.setPage(id),
      trail.ids[key],
    );
    await page.waitForTimeout(1200);
    previewCrumbs[key] = await frame().evaluate(() =>
      [...document.querySelectorAll(".react-aria-Breadcrumb")].map((el) =>
        el.textContent.trim(),
      ),
    );
    await page.screenshot({ path: `${OUT}/9-trail-${key}.png` });
  }
  check(
    "preview: the same paths, page by page",
    JSON.stringify(previewCrumbs) ===
      JSON.stringify({
        Blog: ["Home", "Blog"],
        Article: ["Home", "Blog", "Article"],
        Comments: ["Home", "Blog", "Article", "Comments"],
      }),
    previewCrumbs,
  );
  // 11 — the Pages' parent read through (`parentId.name`) and a rule's edit of a Pages row refused.
  const table = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const { workspace: ws, commands: C } = h;
    const g = ws.runtime.graph;
    const home = g.getEntry(g.getEntry(g.projectId).pageIds[0]);
    ws.session.setPage(home.id);
    const place = (type) => {
      const plan = h.palette.catalogPaletteInsertPlan(
        {
          graph: g,
          records: ws.root.domInputs,
          selection: () => [],
          itemOfRecord: (i) => ws.itemOfRecord(i),
          pageContent: () => ({ kind: "node", id: home.children[0] }),
          newId: ws.newId,
        },
        type,
      );
      ws.execute(plan.command);
      return plan.id;
    };
    const list = place("GridList");
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: list }],
        h.binding.catalogBindingRef({
          source: "dataTable",
          collectionId: "pages",
          name: "Pages",
          fieldMap: { label: "f-pages-name", value: "f-pages-id" },
        }),
        ws.newId,
      ),
    );
    const button = place("Button");
    const blog = g
      .getEntry(g.projectId)
      .pageIds.find((id) => g.getEntry(id).name === "Blog");
    const rule = ws.newId("interaction");
    ws.execute(
      C.setNodeInteractions({
        ownerId: button,
        entries: [
          {
            kind: "interaction",
            id: rule,
            ownerId: button,
            trigger: "onPress",
            actions: [
              {
                opcode: "update",
                collectionId: "data:collection:pages",
                key: blog,
                field: "data:field:f-pages-name",
                value: "Hacked",
              },
            ],
          },
        ],
      }),
    );
    ws.selectRecords([ws.root.recordsOfSource(list)[0]]);
    return { list, button };
  });
  await page.waitForTimeout(1200);
  const design = railButton(page, "properties");
  if ((await design.getAttribute("aria-pressed")) !== "true") {
    await design.click();
    await page.waitForTimeout(900);
  }
  const designPanel = page.locator('.panel-wrapper[data-panel="properties"]');
  const referenced = designPanel
    .getByRole("button", { name: "Show a referenced value" })
    .first();
  await referenced.scrollIntoViewIfNeeded();
  await referenced.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/10-parent-reference.png` });
  await designPanel
    .getByRole("button", { name: "Create", exact: true })
    .last()
    .click();
  await page.waitForTimeout(1500);
  const pageRows = () =>
    frame().evaluate(
      (id) =>
        [
          ...(document
            .querySelector(`[data-catalog-id$="::${id}"]`)
            ?.querySelectorAll('[role="row"]') ?? []),
        ].map((el) => el.textContent.replace(/\s+/g, " ").trim()),
      table.list,
    );
  const parentRows = await pageRows();
  check(
    "pages parent as a reference: Design offers it · the Preview rows show the parent page's name",
    parentRows.some((row) => /Handbook.*Docs again/.test(row)) &&
      parentRows.some((row) => /Docs again.*Home/.test(row)),
    parentRows,
  );
  const warnings = [];
  page.on("console", (m) => {
    if (/Pages 의/.test(m.text())) warnings.push(m.text().slice(0, 160));
  });
  await page
    .frameLocator("iframe#previewFrame")
    .locator(`[data-catalog-id$="::${table.button}"]`)
    .first()
    // (By key: the floating panels cover the Preview's button.)
    .press("Enter");
  await page.waitForTimeout(800);
  const afterRule = await pageRows();
  check(
    "preview: a rule's 「Update item」 on a Pages row is refused and reported, the list stays",
    JSON.stringify(afterRule) === JSON.stringify(parentRows) &&
      afterRule.length > 0 &&
      warnings.length > 0,
    { afterRule, warnings },
  );
  await page.screenshot({ path: `${OUT}/11-rule-refused.png` });
} finally {
  check("page errors 0", errors.length === 0, errors.slice(0, 5));
  writeFileSync(
    `${OUT}/results.json`,
    JSON.stringify(
      { when: new Date().toISOString(), results, errors },
      null,
      2,
    ),
  );
  await browser.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
