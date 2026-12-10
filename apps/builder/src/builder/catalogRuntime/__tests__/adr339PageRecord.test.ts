import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import {
  PAGES_SYSTEM_COLLECTION_ID,
  pagesSystemEntry,
} from "../../../../../../packages/shared/src/catalog/document/pagesSystem";
import { catalogPageRecordOf } from "../../../../../../packages/shared/src/catalog/document/pageRecord";
import type {
  CollectionEntry,
  DataCollectionId,
  EntryId,
  NodeEntry,
  NodeId,
  PageEntry,
  ProjectEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  addCollection,
  createPage,
  duplicatePage,
  insertNodes,
  removeCollection,
  updateCollection,
  updatePage,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-339 Phase 1 (G1) — a detail page's item declaration: the stored values, the automatic answer
 * from the page's single-item bindings (breakdown §3), and what edits clear.
 */
const PAGE = "project:page:member" as EntryId<"page">;
const BODY = "project:node:member-body" as NodeId;
const TEAMS = "data:collection:teams" as DataCollectionId;
const teams = (patch: Partial<CollectionEntry> = {}): CollectionEntry => ({
  kind: "collection",
  id: TEAMS,
  name: "Teams",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-slug", key: "slug", type: "string" },
    { id: "f-owner", key: "owner", type: "string" },
    { id: "f-name", key: "name", type: "string" },
  ],
  mockData: [],
  useMockData: true,
  ...patch,
});
const field = (id: string) => `data:field:${id}` as const;

async function memberSite() {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:record" as EntryId<"project">,
        name: "p",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `record-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const graph = workspace.runtime.graph;
  const home = graph.getEntry("project:node:home-body") as NodeEntry;
  workspace.execute(addCollection({ entry: teams() }));
  workspace.execute(
    createPage({
      page: {
        kind: "page",
        id: PAGE,
        route: "/teams/:teamId/members/:memberId",
        name: "Member",
        children: [BODY],
      },
      entries: [{ ...home, id: BODY, children: [], descendantOverrides: [] }],
    }),
  );
  let count = 0;
  const keyed = (
    key: string,
    value?: string,
    collectionId: DataCollectionId = TEAMS,
  ) => {
    const id = `project:node:keyed-${count++}` as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, "frame"),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            binding: {
              collectionId,
              fieldMap: value ? { value: field(value) } : {},
              key,
            },
          },
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
  };
  const page = () => graph.getEntry(PAGE) as PageEntry;
  const answer = () => catalogPageRecordOf(graph, PAGE);
  const edit = (fields: Parameters<typeof updatePage>[0]["fields"]) =>
    workspace.execute(updatePage({ id: PAGE, fields }));
  return { workspace, graph, keyed, page, answer, edit };
}

describe("ADR-339 — the automatic answer", () => {
  it("takes the binding's param and key field together (not the route's last param)", async () => {
    const h = await memberSite();
    expect(h.answer()).toBeUndefined();
    h.keyed("{{ params.teamId }}");
    expect(h.answer()).toEqual({
      collectionId: TEAMS,
      param: "teamId",
      keyFieldId: field("f-id"),
      titleFieldId: field("f-name"),
    });
    // The same selection twice is one answer.
    h.keyed("{{params.teamId}}");
    expect(h.answer()?.param).toBe("teamId");
  });

  it("two selections of one table are ambiguous; a stored value narrows them", async () => {
    const h = await memberSite();
    h.keyed("{{ params.teamId }}");
    h.keyed("{{ params.memberId }}", "f-slug");
    expect(h.answer()).toBeUndefined();
    h.edit({ record: { param: "memberId" } });
    expect(h.answer()).toMatchObject({
      param: "memberId",
      keyFieldId: field("f-slug"),
    });
    h.edit({ record: { keyFieldId: field("f-id") } });
    expect(h.answer()).toMatchObject({ param: "teamId" });
  });

  it("two tables read by the page are ambiguous until one is named", async () => {
    const h = await memberSite();
    const OTHER = "data:collection:people" as DataCollectionId;
    h.workspace.execute(
      addCollection({ entry: { ...teams(), id: OTHER, name: "People" } }),
    );
    h.keyed("{{ params.teamId }}");
    h.keyed("{{ params.teamId }}", undefined, OTHER);
    expect(h.answer()).toBeUndefined();
    h.edit({ record: { collectionId: OTHER } });
    expect(h.answer()).toMatchObject({ collectionId: OTHER, param: "teamId" });
  });

  it("a named table with no binding takes the last param and the table's key field", async () => {
    const h = await memberSite();
    h.edit({ record: { titleFieldId: field("f-owner") } });
    expect(h.answer()).toBeUndefined();
    h.edit({ record: { collectionId: TEAMS } });
    expect(h.answer()).toEqual({
      collectionId: TEAMS,
      param: "memberId",
      keyFieldId: field("f-id"),
      titleFieldId: field("f-name"),
    });
    h.workspace.execute(
      updateCollection({
        entry: teams({
          schema: [
            { id: "f-id", key: "id", type: "string" },
            { id: "f-size", key: "size", type: "number" },
            { id: "f-owner", key: "owner", type: "string" },
          ],
        }),
      }),
    );
    expect(h.answer()?.titleFieldId).toBe(field("f-owner"));
  });
});

describe("ADR-339 — what edits clear", () => {
  it("a removed field clears its value, a removed table the declaration", async () => {
    const h = await memberSite();
    h.edit({
      record: {
        collectionId: TEAMS,
        titleFieldId: field("f-owner"),
        keyFieldId: field("f-slug"),
      },
    });
    h.workspace.execute(
      updateCollection({
        entry: teams({
          schema: teams().schema.filter((item) => item.id !== "f-owner"),
        }),
      }),
    );
    expect(h.page().record).toEqual({
      collectionId: TEAMS,
      keyFieldId: field("f-slug"),
    });
    h.workspace.execute(removeCollection({ id: TEAMS }));
    expect(h.page().record).toBeUndefined();
  });

  it("a route edit clears the lost param; a route with no param the declaration", async () => {
    const h = await memberSite();
    h.edit({ record: { collectionId: TEAMS, param: "teamId" } });
    h.edit({ route: "/members/:memberId" });
    expect(h.page().record).toEqual({ collectionId: TEAMS });
    h.edit({ route: "/members" });
    expect(h.page().record).toBeUndefined();
  });

  it("a duplicate keeps what its route still has", async () => {
    const h = await memberSite();
    h.edit({ record: { collectionId: TEAMS, param: "teamId" } });
    h.workspace.execute(
      duplicatePage({
        id: PAGE,
        route: "/copy",
        name: "Copy",
        newId: h.workspace.newId,
      }),
    );
    const copy = h.graph.getEntry(h.graph.projectId) as ProjectEntry;
    expect(
      (h.graph.getEntry(copy.pageIds.at(-1)!) as PageEntry).record,
    ).toBeUndefined();
  });

  it("refuses a declaration on a page without a param, an unknown param, table or field", async () => {
    const h = await memberSite();
    const refuses = (fields: Parameters<typeof h.edit>[0], code: string) =>
      expect(() => h.edit(fields)).toThrow(expect.objectContaining({ code }));
    refuses({ record: { param: "other" } }, "PAGE_RECORD_PARAM");
    refuses(
      { record: { collectionId: "data:collection:none" } },
      "PAGE_RECORD_COLLECTION",
    );
    refuses(
      { record: { collectionId: TEAMS, titleFieldId: field("f-none") } },
      "PAGE_RECORD_FIELD",
    );
    // The Pages system collection names pages, not the items a page shows.
    h.workspace.execute(addCollection({ entry: pagesSystemEntry() }));
    refuses(
      { record: { collectionId: PAGES_SYSTEM_COLLECTION_ID } },
      "PAGE_RECORD_COLLECTION",
    );
    refuses(
      { route: "/plain", record: { collectionId: TEAMS } },
      "PAGE_RECORD_ROUTE",
    );
    expect(h.page().record).toBeUndefined();
  });
});
