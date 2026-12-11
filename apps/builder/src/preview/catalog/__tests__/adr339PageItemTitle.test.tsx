import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createPage,
  insertNodes,
  updatePage,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  PAGES_SYSTEM_COLLECTION_ID,
  pagesSystemRows,
} from "../../../../../../packages/shared/src/catalog/document/pagesSystem";
import { useCatalogDocumentHead } from "../../../../../../packages/shared/src/catalog/runtime/documentHead";
import { catalogPaletteDefinitionId } from "../../../builder/catalogRuntime/paletteInsert";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-339 — a detail page's item title. Phase 0: the facts the design rests on, and the three
 * results the later Phases deliver (`it.fails` until they do). Measurement: jsdom, the whole
 * Preview path (Builder workspace → channel → session → DOM) and a `fetch` stub.
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const DETAIL = "project:page:detail" as EntryId<"page">;
const id = (name: string) => `project:node:${name}` as NodeId;
const settle = () =>
  act(async () => {
    for (let i = 0; i < 8; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const node = (
  nodeId: NodeId,
  definitionId: string,
  extra: Partial<NodeEntry> = {},
): NodeEntry => ({
  kind: "node",
  id: nodeId,
  definitionId: definitionId as NodeEntry["definitionId"],
  children: [],
  props: {},
  visual: {},
  sizing: {},
  descendantOverrides: [],
  ...extra,
});

/**
 * `/detail/:id` (name 「Detail」) with a Pages Breadcrumbs, `/detail/:id/comments` under it with
 * another one. `keyed` = the detail body also shows the row (`{{ params.id }}`).
 */
async function detailSite(options: {
  keyed: boolean;
  api?: boolean;
  posts?: Record<string, string>[];
  record?: boolean;
}) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(["Button"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        {
          id: "posts",
          name: "Posts",
          schema: [
            { id: "f-id", key: "id", type: "string" },
            { id: "f-title", key: "title", type: "string" },
            { id: "f-slug", key: "slug", type: "string" },
          ],
          mockData: options.api
            ? []
            : (options.posts ?? [{ id: "p1", title: "First post" }]),
          useMockData: !options.api,
        },
      ],
      variables: [],
      apiEndpoints: options.api
        ? [
            {
              id: "get",
              name: "getPost",
              baseUrl: "https://api.example.test",
              path: "/posts/{{ params.id }}",
              method: "GET",
              targetCollection: "Posts",
            },
          ]
        : [],
    });
  });
  const crumbs = (nodeId: NodeId) =>
    node(nodeId, "lib:definition:origin-component-breadcrumbs");
  const page = (
    pageId: EntryId<"page">,
    route: string,
    name: string,
    body: NodeId,
    entries: NodeEntry[],
    parentId?: EntryId<"page">,
  ) => {
    h.workspace.execute(
      createPage({
        page: {
          kind: "page",
          id: pageId,
          route,
          name,
          children: [body],
          ...(parentId ? { parentId } : {}),
        },
        entries: [node(body, "lib:definition:type-body")],
      }),
    );
    h.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: body },
        entries,
        rootIds: entries.map((entry) => entry.id),
        newId: h.workspace.newId,
      }),
    );
  };
  const keyedFrame = () =>
    h.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: id("detail-body") },
        entries: [
          node(
            id("detail-frame"),
            catalogPaletteDefinitionId(
              h.workspace.runtime.graph.library,
              "frame",
            ),
            {
              binding: {
                collectionId: "data:collection:posts",
                fieldMap: {},
                key: "{{ params.id }}",
              } as NodeEntry["binding"],
            },
          ),
        ],
        rootIds: [id("detail-frame")],
        newId: h.workspace.newId,
      }),
    );
  page(DETAIL, "/detail/:id", "Detail", id("detail-body"), [
    crumbs(id("detail-crumbs")),
  ]);
  if (options.keyed) keyedFrame();
  if (options.record)
    h.workspace.execute(
      updatePage({
        id: DETAIL,
        fields: { record: { collectionId: "data:collection:posts" } },
      }),
    );
  page(
    "project:page:comments" as EntryId<"page">,
    "/detail/:id/comments",
    "Comments",
    id("comments-body"),
    [crumbs(id("comments-crumbs"))],
    DETAIL,
  );
  h.workspace.execute(
    catalogBindingCommand(
      [
        { kind: "node", id: id("detail-crumbs") },
        { kind: "node", id: id("comments-crumbs") },
      ],
      {
        collectionId: PAGES_SYSTEM_COLLECTION_ID,
        fieldMap: {
          label: "data:field:f-pages-name",
          value: "data:field:f-pages-id",
        },
      } as never,
      h.workspace.newId,
    ),
  );
  h.flush();
  const go = async (path: string) => {
    act(() => {
      h.session.navigateTo(path);
    });
    await settle();
  };
  const items = (crumbsId: NodeId) =>
    [...(h.element(crumbsId)?.querySelectorAll("li") ?? [])].map((item) => ({
      text: item.textContent,
      href: item.querySelector("a")?.getAttribute("href") ?? null,
      current: item.getAttribute("data-current"),
    }));
  return { ...h, go, items, keyedFrame };
}

describe("ADR-339 Phase 0 — facts", () => {
  it("the current crumb of a detail page has no link (F5)", async () => {
    const h = await detailSite({ keyed: true });
    await h.go("/detail/p1");
    const last = h.items(id("detail-crumbs")).at(-1)!;
    expect(last).toMatchObject({
      current: "true",
      href: null,
    });
    h.view.unmount();
  });

  it("a template endpoint loads the item with no element reading the table (F8)", async () => {
    const urls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      urls.push(new URL(String(input)).pathname);
      return new Response(JSON.stringify({ id: "p1", title: "First post" }), {
        headers: { "content-type": "application/json" },
      });
    });
    const h = await detailSite({ keyed: false, api: true });
    await h.go("/detail/p1");
    expect(urls).toEqual(["/posts/p1"]);
    h.view.unmount();
  });
});

describe("ADR-339 — what the Phases deliver", () => {
  // Phase 2.
  it("the last crumb shows the row's title", async () => {
    const h = await detailSite({ keyed: true });
    await h.go("/detail/p1");
    expect(h.items(id("detail-crumbs")).at(-1)?.text).toBe("First post");
    h.view.unmount();
  });

  it("another path shows its own title; a row not there keeps the page name", async () => {
    const h = await detailSite({
      keyed: false,
      posts: [
        { id: "p1", title: "First post" },
        { id: "p2", title: "Second post" },
        { id: "p3", title: "" },
      ],
      record: true,
    });
    const last = () => h.items(id("detail-crumbs")).at(-1)?.text;
    await h.go("/detail/p1");
    expect(last()).toBe("First post");
    await h.go("/detail/p2");
    expect(last()).toBe("Second post");
    await h.go("/detail/p3");
    expect(last()).toBe("Detail");
    await h.go("/detail/none");
    expect(last()).toBe("Detail");
    h.view.unmount();
  });

  it("a table's item arriving, a title edited and a declaration changed are read again", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 30));
      return new Response(JSON.stringify({ id: "p1", title: "From server" }), {
        headers: { "content-type": "application/json" },
      });
    });
    const h = await detailSite({ keyed: false, api: true });
    const last = () => h.items(id("detail-crumbs")).at(-1)?.text;
    // No table named yet and nothing reads one.
    await h.go("/detail/p1");
    expect(last()).toBe("Detail");
    // A single-item binding added to the page (the Builder's step, delivered as a delta): the
    // Breadcrumbs reads its answer.
    h.keyedFrame();
    h.flush();
    await act(() => new Promise((r) => setTimeout(r, 80)));
    await settle();
    expect(last()).toBe("From server");
    h.workspace.execute(
      updatePage({
        id: DETAIL,
        fields: {
          record: {
            collectionId: "data:collection:posts",
            titleFieldId: "data:field:f-id",
          },
        },
      }),
    );
    h.flush();
    await settle();
    expect(last()).toBe("p1");
    h.view.unmount();
  });

  it("a rule's edit of the row is read again, and nothing else carries the title", async () => {
    const h = await detailSite({ keyed: true });
    await h.go("/detail/p1");
    act(() => {
      h.session.update("posts", "p1", { title: "Edited" });
    });
    await settle();
    expect(h.items(id("detail-crumbs")).at(-1)?.text).toBe("Edited");
    // HC6 — the title stays on the crumbs' copies: the Pages rows are the pages'.
    const graph = h.session.graph!;
    expect(
      pagesSystemRows(
        graph,
        graph.getEntry(PAGES_SYSTEM_COLLECTION_ID) as never,
      ).map((row) => row.name),
    ).toEqual(["Home", "Detail", "Comments"]);
    h.view.unmount();
  });

  it("finds the row by the declared key field, not the table's key", async () => {
    const h = await detailSite({
      keyed: false,
      posts: [
        { id: "p1", title: "First post", slug: "first" },
        { id: "p2", title: "Second post", slug: "second" },
      ],
    });
    h.workspace.execute(
      updatePage({
        id: DETAIL,
        fields: {
          record: {
            collectionId: "data:collection:posts",
            keyFieldId: "data:field:f-slug",
          },
        },
      }),
    );
    h.flush();
    await h.go("/detail/second");
    expect(h.items(id("detail-crumbs")).at(-1)?.text).toBe("Second post");
    h.view.unmount();
  });

  // Phase 3 (사용자 결정 3).
  it("a page under a detail page lists the item between", async () => {
    const h = await detailSite({ keyed: true });
    await h.go("/detail/p1/comments");
    expect(h.items(id("comments-crumbs")).map((item) => item.text)).toEqual([
      "Home",
      "First post",
      "Comments",
    ]);
    h.view.unmount();
  });

  it("the crumb above opens the same item, reserved characters included (G2 g)", async () => {
    const values = ["a/b", "a#b", "a?b", "a%b"];
    const h = await detailSite({
      keyed: true,
      posts: values.map((value) => ({ id: value, title: `T ${value}` })),
    });
    for (const value of values) {
      const detail = `/detail/${encodeURIComponent(value)}`;
      await h.go(`${detail}/comments`);
      const middle = h.items(id("comments-crumbs"))[1]!;
      expect(middle).toMatchObject({ text: `T ${value}`, href: detail });
      // The made link, opened by the router, shows the same item.
      await h.go(middle.href!);
      expect(h.items(id("detail-crumbs")).at(-1)?.text).toBe(`T ${value}`);
    }
    h.view.unmount();
  });

  it("parent addresses follow params without an item title binding", async () => {
    const h = await detailSite({ keyed: false });
    try {
      for (const key of ["p1", "p2", "a/b", "a#b", "a?b", "a%b"]) {
        const path = `/detail/${encodeURIComponent(key)}`;
        await h.go(`${path}/comments`);
        const parent = h.items(id("comments-crumbs"))[1];
        expect(parent?.text).toBe("Detail");
        expect(parent?.href).toBe(path);
      }
    } finally {
      h.view.unmount();
    }
  });

  // Phase 4.
  it("the tab title is the row's title", async () => {
    const h = await detailSite({ keyed: true });
    const head = renderHook(() => useCatalogDocumentHead(h.session));
    await h.go("/detail/p1");
    expect(document.title).toBe("First post");
    head.unmount();
    h.view.unmount();
  });

  it("the page's own Title wins; leaving the page gives the site's again", async () => {
    const h = await detailSite({
      keyed: true,
      posts: [
        { id: "p1", title: "First post" },
        { id: "p2", title: "Second post" },
      ],
    });
    const head = renderHook(() => useCatalogDocumentHead(h.session));
    await h.go("/detail/p1");
    expect(document.title).toBe("First post");
    await h.go("/detail/p2");
    expect(document.title).toBe("Second post");
    act(() => {
      h.session.update("posts", "p2", { title: "Edited" });
    });
    await settle();
    expect(document.title).toBe("Edited");
    act(() => {
      h.session.navigate("project:page:home" as EntryId<"page">);
    });
    await settle();
    expect(document.title).not.toBe("Edited");
    h.workspace.execute(
      updatePage({ id: DETAIL, fields: { meta: { title: "Written" } } }),
    );
    h.flush();
    await h.go("/detail/p1");
    expect(document.title).toBe("Written");
    head.unmount();
    h.view.unmount();
  });
});
