#!/usr/bin/env node
// ADR-339 live in a real Builder. Phase 1: a detail page (`/posts/:id`) → Design panel's Page
// settings show 「Page item」 with the automatic table · title field, a chosen title field is stored
// and survives a reload; a page without a `:name` has no section.
// Phase 2: the page's Breadcrumbs shows the first row's title on the Canvas, and the shown row's
// title in the Preview (a link to `/posts/p2`).
// Phase 3: a page under it (`/posts/:id/comments`) lists the item between, and pressing that crumb
// opens the same item — a key with reserved characters (`a/b`) included.
// Phase 4: the Preview's tab title is the item's, and the empty Page title says so.
// Phase 5 (G4): one Breadcrumbs in a shared layout over `/blog/:id` (a Form whose Item key is
// picked, not typed) and its comments page, a two-param route, and the Publish window: texts,
// addresses, moving between items, the tab title, an id that is not there. page errors 0.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr339-live.mjs [out-dir] [--headed]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { railButton } from "./railButton.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/adr339-live";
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
/** Open a page and select its root (the Design panel shows the page's settings). */
const openPage = (pageId) =>
  page.evaluate((pageId) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const body = ws.runtime.graph.getEntry(pageId).children[0];
    ws.session.setPage(pageId);
    ws.session.select(ws.itemsOfNode(body, 1));
  }, pageId);
/** The 「Page item」 section's control texts, or null when it is not there. */
const section = () =>
  page.evaluate(() => {
    const title = [...document.querySelectorAll(".section-title")].find(
      (el) => el.textContent === "Page item",
    );
    if (!title) return null;
    return [...title.closest(".section").querySelectorAll("fieldset")].map(
      (field) =>
        `${field.querySelector("legend")?.textContent}=${field.querySelector("button")?.textContent}`,
    );
  });

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr339 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await ready();
  await page.waitForTimeout(1500);

  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const C = h.commands;
    const home = g.getEntry(g.getEntry(g.projectId).pageIds[0]);
    const body = g.getEntry(home.children[0]);
    ws.execute(
      C.addCollection({
        entry: {
          kind: "collection",
          id: "data:collection:posts",
          name: "Posts",
          schema: [
            { id: "f-id", key: "id", type: "string" },
            { id: "f-title", key: "title", type: "string" },
            { id: "f-short", key: "short", type: "string" },
          ],
          mockData: [
            { id: "p1", title: "First post", short: "First" },
            { id: "p2", title: "Second post", short: "Second" },
            { id: "a/b", title: "Slash post", short: "Slash" },
          ],
          useMockData: true,
        },
      }),
    );
    ws.execute(
      C.createPage({
        page: {
          kind: "page",
          id: "project:page:post",
          route: "/posts/:id",
          name: "Post",
          children: ["project:node:post-body"],
        },
        entries: [
          {
            ...body,
            id: "project:node:post-body",
            children: [],
            descendantOverrides: [],
          },
        ],
      }),
    );
    const frame = "project:node:post-frame";
    ws.execute(
      C.insertNodes({
        parent: { kind: "node", id: "project:node:post-body" },
        entries: [
          {
            kind: "node",
            id: frame,
            definitionId: h.palette.catalogPaletteDefinitionId(
              g.library,
              "frame",
            ),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            binding: {
              collectionId: "data:collection:posts",
              fieldMap: {},
              key: "{{ params.id }}",
            },
          },
        ],
        rootIds: [frame],
        newId: ws.newId,
      }),
    );
  });
  await openPage("project:page:post");
  await railButton(page, "properties").click();
  await page.waitForTimeout(1500);
  const auto = await section();
  check(
    "p1.auto",
    JSON.stringify(auto) ===
      JSON.stringify(["Data source=Auto: Posts", "Title field=Auto: title"]),
    auto,
  );
  await page.screenshot({ path: `${OUT}/page-item.png` });

  await page.getByRole("button", { name: /Auto: title/ }).click();
  await page.getByRole("option", { name: "short" }).click();
  await page.waitForTimeout(1500);
  const stored = () =>
    page.evaluate(
      () =>
        window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
          "project:page:post",
        )?.record ?? null,
    );
  const chosen = { record: await stored(), shown: await section() };
  check(
    "p1.chosen",
    chosen.record?.titleFieldId === "data:field:f-short",
    chosen,
  );

  await page.reload();
  await ready();
  await page.waitForTimeout(2500);
  await openPage("project:page:post");
  await page.waitForTimeout(500);
  if ((await section()) === null) await railButton(page, "properties").click();
  await page.waitForTimeout(1500);
  const reloaded = { record: await stored(), shown: await section() };
  check(
    "p1.reload",
    reloaded.record?.titleFieldId === "data:field:f-short" &&
      reloaded.shown?.[1] === "Title field=short",
    reloaded,
  );

  const homeId = await page.evaluate(() => {
    const g = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
    return g.getEntry(g.projectId).pageIds[0];
  });
  await openPage(homeId);
  await page.waitForTimeout(800);
  check("p1.no-param", (await section()) === null, await section());

  // Phase 2 — a Pages Breadcrumbs on the detail page, and a link to the second post on Home.
  const nodes = await page.evaluate((homeId) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const C = h.commands;
    const place = (body, id, definitionId, props = {}) =>
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id,
              definitionId,
              children: [],
              props,
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
    const definition = (type) =>
      h.palette.catalogPaletteDefinitionId(g.library, type);
    const crumbs = "project:node:post-crumbs";
    place("project:node:post-body", crumbs, definition("Breadcrumbs"));
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: crumbs }],
        h.binding.catalogBindingRef({
          source: "dataTable",
          collectionId: "pages",
          name: "Pages",
          fieldMap: { label: "f-pages-name", value: "f-pages-id" },
        }),
        ws.newId,
      ),
    );
    const link = "project:node:home-link";
    place(g.getEntry(homeId).children[0], link, definition("Link"), {
      href: { kind: "set", value: "/posts/p2" },
      children: { kind: "set", value: "Open second" },
    });
    return { crumbs, link };
  }, homeId);
  await openPage("project:page:post");
  await page.waitForTimeout(1000);
  const canvas = () =>
    page.evaluate((nodeId) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const out = [];
      const walk = (id) => {
        const r = ws.root.canvasInputs.get(id);
        if (!r) return;
        if (r.bindingId === "text" || r.ruleId === "Text")
          out.push(String(r.derivedProps?.children ?? r.props.children ?? ""));
        r.children.forEach(walk);
      };
      walk(ws.root.recordsOfSource(nodeId)[0]);
      return out;
    }, nodes.crumbs);
  const drawn = await canvas();
  check(
    "p2.canvas",
    JSON.stringify(drawn) === JSON.stringify(["Home", "First"]),
    drawn,
  );

  await openPage(homeId);
  await page
    .getByRole("button", { name: /Compare mode/i })
    .first()
    .click();
  await page.locator("iframe#previewFrame").waitFor();
  await page.waitForTimeout(2500);
  const preview = page.frameLocator("iframe#previewFrame");
  await preview.getByRole("link", { name: "Open second" }).click();
  await page.waitForTimeout(1500);
  const shown = await preview
    .locator(`[data-catalog-id$="::${nodes.crumbs}"] li`)
    .allTextContents();
  check(
    "p2.preview",
    JSON.stringify(shown) === JSON.stringify(["Home", "Second"]),
    shown,
  );
  await page.screenshot({ path: `${OUT}/crumbs-compare.png` });

  // Phase 3 — a page under the detail page, reached by a link from Home.
  const under = await page.evaluate((homeId) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const C = h.commands;
    const home = g.getEntry(g.getEntry(homeId).children[0]);
    ws.execute(
      C.createPage({
        page: {
          kind: "page",
          id: "project:page:comments",
          route: "/posts/:id/comments",
          name: "Comments",
          parentId: "project:page:post",
          children: ["project:node:comments-body"],
        },
        entries: [
          {
            ...home,
            id: "project:node:comments-body",
            children: [],
            descendantOverrides: [],
          },
        ],
      }),
    );
    const crumbs = "project:node:comments-crumbs";
    const link = "project:node:comments-link";
    const place = (body, id, type, props) =>
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id,
              definitionId: h.palette.catalogPaletteDefinitionId(
                g.library,
                type,
              ),
              children: [],
              props,
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
    place("project:node:comments-body", crumbs, "Breadcrumbs", {});
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: crumbs }],
        h.binding.catalogBindingRef({
          source: "dataTable",
          collectionId: "pages",
          name: "Pages",
          fieldMap: { label: "f-pages-name", value: "f-pages-id" },
        }),
        ws.newId,
      ),
    );
    place(g.getEntry(homeId).children[0], link, "Link", {
      href: { kind: "set", value: "/posts/a%2Fb/comments" },
      children: { kind: "set", value: "Open comments" },
    });
    return { crumbs };
  }, homeId);
  await openPage("project:page:comments");
  await page.waitForTimeout(800);
  await openPage(homeId);
  await page.waitForTimeout(1500);
  await preview.getByRole("link", { name: "Open comments" }).click();
  await page.waitForTimeout(1500);
  const trail = await preview
    .locator(`[data-catalog-id$="::${under.crumbs}"] li`)
    .allTextContents();
  const middle = preview
    .locator(`[data-catalog-id$="::${under.crumbs}"] li a`)
    .nth(1);
  const href = await middle.getAttribute("href");
  check(
    "p3.trail",
    JSON.stringify(trail) === JSON.stringify(["Home", "Slash", "Comments"]) &&
      /\/posts\/a%2Fb$/.test(href ?? ""),
    { trail, href },
  );
  await middle.click();
  await page.waitForTimeout(1500);
  const opened = await preview
    .locator(`[data-catalog-id$="::${nodes.crumbs}"] li`)
    .allTextContents();
  check(
    "p3.open",
    JSON.stringify(opened) === JSON.stringify(["Home", "Slash"]),
    opened,
  );
  await page.screenshot({ path: `${OUT}/crumbs-under.png` });
  const tab = () =>
    page.frame({ url: /preview\.html/ }).evaluate(() => document.title);
  const title = await tab();
  check("p4.tab-title", title === "Slash", title);
  await openPage("project:page:post");
  await page.waitForTimeout(1000);
  const placeholder = await page.getByPlaceholder("Item title (auto)").count();
  check("p4.placeholder", placeholder === 1, placeholder);

  // R7 — a Breadcrumbs keeping the old condition says so in its Data source.
  await openPage("project:page:post");
  await page.evaluate((crumbs) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const binding = ws.runtime.graph.getEntry(crumbs).binding;
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: crumbs }],
        {
          ...binding,
          view: {
            where: {
              id: "pages-default",
              op: "and",
              items: [
                {
                  id: "pages-not-dynamic",
                  fields: [["data:field:f-pages-isDynamic"]],
                  op: "equals",
                  value: false,
                },
              ],
            },
          },
        },
        ws.newId,
      ),
    );
    ws.session.select(ws.itemsOfNode(crumbs, 1));
  }, nodes.crumbs);
  await page.waitForTimeout(1500);
  const notice = await page
    .getByText(/leaves detail pages out/)
    .allTextContents();
  check("p2.old-view-notice", notice.length === 1, notice);

  // G4 — a shared layout's Breadcrumbs, a Form picked by 「this page's item」, a two-param route.
  const g4 = await page.evaluate((homeId) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const g = ws.runtime.graph;
    const C = h.commands;
    const bodyDefinition = g.getEntry(
      g.getEntry(homeId).children[0],
    ).definitionId;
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
    const place = (type, parent) => {
      const plan = h.palette.catalogPaletteInsertPlan(
        {
          graph: g,
          records: ws.root.domInputs,
          selection: () => [],
          itemOfRecord: (i) => ws.itemOfRecord(i),
          pageContent: () => ({ kind: "node", id: parent }),
          newId: ws.newId,
        },
        type,
      );
      ws.execute(plan.command);
      return plan.id;
    };
    const crumbs = place("Breadcrumbs", L);
    const ids = {};
    const bodies = {};
    for (const [key, route, name, parent] of [
      ["blog", "/blog", "Blog"],
      ["article", "/blog/:id", "Article", "blog"],
      ["replies", "/blog/:id/replies", "Replies", "article"],
      ["member", "/teams/:teamId/members/:memberId", "Member"],
      ["bare", "/bare/:id", "Bare"],
      ["bareReplies", "/bare/:id/replies", "Bare replies", "bare"],
    ]) {
      const pageId = `project:page:${key}`;
      const bodyId = `project:node:${key}-body`;
      ws.execute(
        C.createPage({
          page: {
            kind: "page",
            id: pageId,
            route,
            name,
            children: [bodyId],
            ...(parent ? { parentId: ids[parent] } : {}),
          },
          entries: [node(bodyId, bodyDefinition)],
        }),
      );
      ws.execute(C.applyLayout({ pageId, definitionId, newId: ws.newId }));
      ids[key] = pageId;
      bodies[key] = bodyId;
    }
    // The two-param page reads the item by its first param, in a frame with a text.
    const frame = "project:node:team-frame";
    const text = "project:node:team-text";
    ws.execute(
      C.insertNodes({
        parent: { kind: "node", id: bodies.member },
        entries: [
          node(
            frame,
            h.palette.catalogPaletteDefinitionId(g.library, "frame"),
            [text],
            {
              binding: {
                collectionId: "data:collection:posts",
                fieldMap: {},
                key: "{{ params.teamId }}",
              },
            },
          ),
          node(text, "lib:definition:text", [], {
            props: { children: { kind: "set", value: "{title}" } },
          }),
        ],
        rootIds: [frame],
        newId: ws.newId,
      }),
    );
    // A Form on the article page, connected with no key yet.
    ws.session.setPage(ids.article);
    const form = place("Form", bodies.article);
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: form }],
        { collectionId: "data:collection:posts", fieldMap: {} },
        ws.newId,
      ),
    );
    // Links from Home.
    const homeBody = g.getEntry(homeId).children[0];
    for (const [id, href, label, parent = homeBody] of [
      ["l1", "/blog/p1/replies", "G4 replies"],
      ["l2", "/blog/p2", "G4 second"],
      ["l3", "/blog/none", "G4 none"],
      ["l4", "/teams/p1/members/p2", "G4 member"],
      ["l5", "/bare/p1/replies", "G4 bare"],
      ["l6", "/bare/p2/replies", "Bare second", bodies.bareReplies],
      ["l7", "/bare/a%2Fb/replies", "Bare slash", bodies.bareReplies],
    ])
      ws.execute(
        C.insertNodes({
          parent: { kind: "node", id: parent },
          entries: [
            node(
              `project:node:${id}`,
              h.palette.catalogPaletteDefinitionId(g.library, "Link"),
              [],
              {
                props: {
                  href: { kind: "set", value: href },
                  children: { kind: "set", value: label },
                },
              },
            ),
          ],
          rootIds: [`project:node:${id}`],
          newId: ws.newId,
        }),
      );
    ws.session.setPage(ids.article);
    ws.session.select(ws.itemsOfNode(form, 1));
    return { crumbs, form, ids, text };
  }, homeId);
  await page.waitForTimeout(1500);
  const formKey = () =>
    page.evaluate(
      (id) =>
        window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(id)
          ?.binding?.key ?? null,
      g4.form,
    );
  await page.getByRole("button", { name: /Typed key/ }).click();
  await page.getByRole("option", { name: "This page's item (:id)" }).click();
  await page.waitForTimeout(800);
  const picked = await formKey();
  check("g4.item-key", picked === "{{ params.id }}", picked);
  await page.screenshot({ path: `${OUT}/g4-item-key.png` });
  await openPage(g4.ids.article);
  await page.waitForTimeout(800);
  const layoutAuto = await section();
  check(
    "g4.auto-in-layout",
    JSON.stringify(layoutAuto) ===
      JSON.stringify(["Data source=Auto: Posts", "Title field=Auto: title"]),
    layoutAuto,
  );

  await openPage(homeId);
  await page.waitForTimeout(1200);
  const popup = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await popup;
  pub.on("pageerror", (e) => errors.push("publish: " + e.message));
  await pub.waitForURL(/\/publish\//, { timeout: 20000 }).catch(() => {});
  await pub.waitForTimeout(3000);
  const home = pub.url();
  const read = async () => ({
    path: new URL(pub.url()).pathname,
    crumbs: await pub.locator(".react-aria-Breadcrumb").allTextContents(),
    hrefs: await pub
      .locator(".react-aria-Breadcrumb a")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href"))),
    title: await pub.title(),
  });
  const follow = async (name) => {
    await pub.goto(home);
    await pub.waitForTimeout(2500);
    await pub.getByRole("link", { name }).click();
    await pub.waitForTimeout(1500);
  };
  await follow("G4 replies");
  const replies = await read();
  check(
    "g4.publish.replies",
    JSON.stringify(replies.crumbs) ===
      JSON.stringify(["Home", "Blog", "First post", "Replies"]) &&
      replies.hrefs.some((href) => /\/blog\/p1$/.test(href ?? "")),
    replies,
  );
  await pub
    .locator(".react-aria-Breadcrumb a", { hasText: "First post" })
    .click();
  await pub.waitForTimeout(1500);
  const article = await read();
  check(
    "g4.publish.article",
    article.crumbs.at(-1) === "First post" && article.title === "First post",
    article,
  );
  await follow("G4 second");
  const second = await read();
  check(
    "g4.publish.other-item",
    second.crumbs.at(-1) === "Second post" && second.title === "Second post",
    second,
  );
  await follow("G4 none");
  const none = await read();
  check("g4.publish.no-item", none.crumbs.at(-1) === "Article", none);
  await follow("G4 member");
  const member = await read();
  const body = await pub
    .locator(`[data-catalog-id$="::${g4.text}"]`)
    .textContent();
  check(
    "g4.publish.two-params",
    body === "First post" &&
      member.crumbs.at(-1) === "First post" &&
      member.title === "First post",
    { ...member, body },
  );
  await pub.screenshot({ path: `${OUT}/g4-publish.png` });

  // Round 4: a dynamic ancestor has no record or keyed binding; its address still reads params.
  await follow("G4 bare");
  for (const [key, label] of [
    ["p1", null],
    ["p2", "Bare second"],
    ["a/b", "Bare slash"],
  ]) {
    if (label) {
      await pub.getByRole("link", { name: label, exact: true }).click();
      await pub.waitForTimeout(800);
    }
    const state = await read();
    const href = await pub
      .getByRole("link", { name: "Bare", exact: true })
      .getAttribute("href");
    check(
      `g4.bare.${key}`,
      href === `#/bare/${encodeURIComponent(key)}` &&
        JSON.stringify(state.crumbs) ===
          JSON.stringify(["Home", "Bare", "Bare replies"]),
      { ...state, href },
    );
  }
  await pub.getByRole("link", { name: "Bare", exact: true }).click();
  await pub.waitForTimeout(800);
  const bareParent = await read();
  check(
    "g4.bare.parent-click",
    new URL(pub.url()).hash === "#/bare/a%2Fb" &&
      JSON.stringify(bareParent.crumbs) === JSON.stringify(["Home", "Bare"]),
    { ...bareParent, url: pub.url() },
  );
  await pub.screenshot({ path: `${OUT}/g4-bare-parent.png` });
} catch (error) {
  check("run", false, String(error));
} finally {
  check("page-errors", errors.length === 0, errors.slice(0, 5));
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}
