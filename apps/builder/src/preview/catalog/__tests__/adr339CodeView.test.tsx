import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addCollection,
  createPage,
  updatePage,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  EntryId,
  NodeId,
  PageEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogCodeViewFileBaseline,
  catalogCodeViewProjectApply,
  catalogCodeViewProjectSession,
} from "../../../builder/catalogRuntime/codeViewApply";
import { codeViewFileTree } from "../../../../../../packages/shared/src/codeView/files/tree";
import { editorChanges, openAdr296 } from "./support/adr296Harness";

/**
 * ADR-339 Decision 8 — a detail page's item in the code: the route's `handle` and the page's
 * `<title>`. Both are derived: an Apply with them unchanged keeps the page as it is, a rewritten
 * `handle` is refused, and the route stays editable.
 */
afterEach(() => vi.restoreAllMocks());

const APP = "src/App.tsx";
const POST = "src/pages/Post.tsx";
const PAGE = "project:page:post" as EntryId<"page">;

async function open(titleKey = "title") {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const h = await openAdr296();
  h.run(
    addCollection({
      entry: {
        kind: "collection",
        id: "data:collection:posts",
        name: "Posts",
        schema: [
          { id: "f-id", key: "id", type: "string" },
          { id: "f-title", key: titleKey, type: "string" },
        ],
        mockData: [],
        useMockData: true,
      },
    }),
  );
  h.run(
    createPage({
      page: {
        kind: "page",
        id: PAGE,
        route: "/posts/:id",
        name: "Post",
        children: ["project:node:post-body" as NodeId],
      },
      entries: [
        {
          kind: "node",
          id: "project:node:post-body" as NodeId,
          definitionId: "lib:definition:type-body",
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
    }),
  );
  h.run(
    updatePage({
      id: PAGE,
      fields: {
        record: {
          collectionId: "data:collection:posts",
          titleFieldId: "data:field:f-title",
        },
      },
    }),
  );
  const session = () => {
    const s = catalogCodeViewProjectSession(h.graph());
    for (const file of codeViewFileTree(h.graph()))
      catalogCodeViewFileBaseline(s, h.graph(), file.path);
    return s;
  };
  const apply = (path: string, edit: (code: string) => string) => {
    const s = session();
    const before = s.baselines.get(path)!.result.code;
    const edited = edit(before);
    return catalogCodeViewProjectApply(h.workspace, s, [
      { path, edited, changes: editorChanges(before, edited) },
    ]);
  };
  const code = (path: string) => session().baselines.get(path)!.result.code;
  const page = () => h.graph().getEntry(PAGE) as PageEntry;
  return { apply, code, page };
}

describe("ADR-339 — the code view", () => {
  it("writes the handle and the item's title", async () => {
    const h = await open();
    expect(h.code(APP)).toContain(
      "{path: '/posts/:id', element: <Post />, handle: {item: {data: 'Posts', title: 'title', param: 'id'}}}",
    );
    expect(h.code(POST)).toMatch(
      /<title>\{\w+\.find\(row => row\.id === params\.id\)\?\.title\}<\/title>/,
    );
    expect(h.code(POST)).toContain("let params = useParams();");
  });

  it("an unchanged derived title is not the page's Title; a rewritten handle is refused", async () => {
    const h = await open();
    const kept = h.apply(POST, (text) => `${text}\n`);
    expect(kept.rejected).toEqual([]);
    expect(h.page().meta).toBeUndefined();
    const refused = h.apply(APP, (text) =>
      text.replace("title: 'title'", "title: 'id'"),
    );
    expect(refused.rejected.length).toBeGreaterThan(0);
    expect(h.page().record).toMatchObject({
      collectionId: "data:collection:posts",
    });
  });

  it("the detail route is still edited — its param renamed or removed", async () => {
    const h = await open();
    const renamed = h.apply(APP, (text) =>
      text.replace("'/posts/:id'", "'/articles/:id'"),
    );
    expect(renamed.rejected).toEqual([]);
    expect(h.page().route).toBe("/articles/:id");
    const plain = h.apply(APP, (text) =>
      text.replace("'/articles/:id'", "'/articles'"),
    );
    expect(plain.rejected).toEqual([]);
    expect(h.page().route).toBe("/articles");
    expect(h.page().record).toBeUndefined();
  });

  it.each(["post-title", "제목"])(
    "a title field %s: bracket form when needed, and never stored as the page's Title",
    async (key) => {
      const h = await open(key);
      expect(h.code(POST)).toContain(
        key === "제목" ? "?.['제목']}</title>" : "?.['post-title']}</title>",
      );
      expect(h.apply(POST, (text) => `${text}\n`).rejected).toEqual([]);
      expect(h.page().meta).toBeUndefined();
      // A rewritten expression is refused, not stored as text.
      const rewritten = h.apply(POST, (text) =>
        text.replace("row.id === params.id", "row.id === 'p1'"),
      );
      expect(rewritten.rejected.length).toBeGreaterThan(0);
      expect(h.page().meta).toBeUndefined();
    },
  );
});
