import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import {
  PAGES_SYSTEM_COLLECTION_ID,
  pagesSystemRows,
  pagesSystemTrail,
} from "../../../../../../packages/shared/src/catalog/document/pagesSystem";
import type {
  CollectionEntry,
  DataCollectionId,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  addCollection,
  createPage,
  insertNodes,
  removeCollection,
  removeTargets,
  updateCollection,
  updatePage,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogCollectionTables } from "../catalogDataStore";
import { catalogBoundRows } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-339 Phase 2 (G2) on the Canvas: the detail page's crumb shows the first row's title (no path
 * here), follows the document edits that change the answer or the value, and the Pages rows stay
 * as they are (HC1).
 */
const PAGE = "project:page:post" as EntryId<"page">;
const BODY = "project:node:post-body" as NodeId;
const CRUMBS = "project:node:crumbs" as NodeId;
const FRAME = "project:node:keyed" as NodeId;
const POSTS = "data:collection:posts" as DataCollectionId;
const posts = (title: string): CollectionEntry => ({
  kind: "collection",
  id: POSTS,
  name: "Posts",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-title", key: "title", type: "string" },
    { id: "f-slug", key: "slug", type: "string" },
  ],
  mockData: [
    { id: "p1", title, slug: "first" },
    { id: "p2", title: "Second post", slug: "second" },
  ],
  useMockData: true,
});

async function site() {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:crumbs" as EntryId<"project">,
      name: "p",
    }),
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `crumbs-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: {
        rows: (b, k) => catalogBoundRows(b, catalogCollectionTables(graph), k),
      },
    },
  );
  const home = graph.getEntry("project:node:home-body") as NodeEntry;
  workspace.execute(addCollection({ entry: posts("First post") }));
  workspace.execute(
    createPage({
      page: {
        kind: "page",
        id: PAGE,
        route: "/posts/:id",
        name: "Post",
        children: [BODY],
      },
      entries: [{ ...home, id: BODY, children: [], descendantOverrides: [] }],
    }),
  );
  const insert = (entry: Partial<NodeEntry> & { id: NodeId }) =>
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            ...entry,
          } as NodeEntry,
        ],
        rootIds: [entry.id],
        newId: workspace.newId,
      }),
    );
  insert({
    id: CRUMBS,
    definitionId: "lib:definition:origin-component-breadcrumbs",
  });
  workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: CRUMBS }],
      {
        collectionId: PAGES_SYSTEM_COLLECTION_ID,
        fieldMap: {
          label: "data:field:f-pages-name",
          value: "data:field:f-pages-id",
        },
      } as never,
      workspace.newId,
    ),
  );
  const keyed = () =>
    insert({
      id: FRAME,
      definitionId: catalogPaletteDefinitionId(library, "frame"),
      binding: {
        collectionId: POSTS,
        fieldMap: {},
        key: "{{ params.id }}",
      },
    });
  const crumbs = () => {
    const out: string[] = [];
    const walk = (recordId: string) => {
      const record = workspace.root.canvasInputs.get(recordId);
      if (!record) return;
      if (record.bindingId === "text" || record.ruleId === "Text")
        out.push(
          String(record.derivedProps?.children ?? record.props.children ?? ""),
        );
      record.children.forEach(walk);
    };
    walk(workspace.root.recordsOfSource(CRUMBS)[0]!);
    return out;
  };
  return { workspace, graph, keyed, crumbs };
}

describe("ADR-339 — the Canvas crumb", () => {
  it("follows the binding that gives the answer, the value and the declaration", async () => {
    const h = await site();
    expect(h.crumbs()).toEqual(["Home", "Post"]);
    // The single-item binding appears: the first row is the sample.
    h.keyed();
    expect(h.crumbs()).toEqual(["Home", "First post"]);
    // The value is edited in the data.
    h.workspace.execute(updateCollection({ entry: posts("Renamed") }));
    expect(h.crumbs()).toEqual(["Home", "Renamed"]);
    // The declaration names another field.
    h.workspace.execute(
      updatePage({
        id: PAGE,
        fields: {
          record: { collectionId: POSTS, titleFieldId: "data:field:f-slug" },
        },
      }),
    );
    expect(h.crumbs()).toEqual(["Home", "first"]);
    h.workspace.execute(
      updatePage({ id: PAGE, fields: { record: undefined } }),
    );
    // The binding goes: the page's name again.
    h.workspace.execute(
      removeTargets({ targets: [{ kind: "node", id: FRAME }] }),
    );
    expect(h.crumbs()).toEqual(["Home", "Post"]);
    // Undo brings the binding — and the title — back.
    h.workspace.undo();
    expect(h.crumbs()).toEqual(["Home", "Renamed"]);
  });

  it("a re-keyed binding and a removed table give the page's name; Undo the title", async () => {
    const h = await site();
    h.keyed();
    // The binding's key stops reading the path (`setNodeBinding`).
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: FRAME }],
        { collectionId: POSTS, fieldMap: {}, key: "p2" },
        h.workspace.newId,
      ),
    );
    expect(h.crumbs()).toEqual(["Home", "Post"]);
    h.workspace.undo();
    expect(h.crumbs()).toEqual(["Home", "First post"]);
    h.workspace.execute(removeCollection({ id: POSTS }));
    expect(h.crumbs()).toEqual(["Home", "Post"]);
    h.workspace.undo();
    expect(h.crumbs()).toEqual(["Home", "First post"]);
  });

  it("a page under the detail page lists the item between, by param names", async () => {
    const h = await site();
    h.keyed();
    const body = "project:node:comments-body" as NodeId;
    const home = h.graph.getEntry("project:node:home-body") as NodeEntry;
    h.workspace.execute(
      createPage({
        page: {
          kind: "page",
          id: "project:page:comments" as EntryId<"page">,
          route: "/posts/:id/comments",
          name: "Comments",
          parentId: PAGE,
          children: [body],
        },
        entries: [{ ...home, id: body, children: [], descendantOverrides: [] }],
      }),
    );
    const trail = () => pagesSystemTrail(h.graph, "project:page:comments");
    expect(trail()).toHaveLength(3);
    // A name the shown route does not have: no address can be made, so it is left out.
    h.workspace.execute(
      updatePage({
        id: "project:page:comments" as EntryId<"page">,
        fields: { route: "/comments" },
      }),
    );
    expect(trail()).toHaveLength(2);
  });

  it("writes the title on copies only — the Pages rows keep the page's name", async () => {
    const h = await site();
    h.keyed();
    expect(h.crumbs().at(-1)).toBe("First post");
    const entry = h.graph.getEntry(PAGES_SYSTEM_COLLECTION_ID) as never;
    expect(pagesSystemRows(h.graph, entry).map((row) => row.name)).toEqual([
      "Home",
      "Post",
    ]);
  });
});
