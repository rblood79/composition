import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  PageEntry,
  ProjectEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createPage,
  insertNodes,
  removePage,
  reorderPages,
  updatePage,
} from "../../../../../../packages/shared/src/catalog/commands";
import { PAGES_SYSTEM_COLLECTION_ID } from "../../../../../../packages/shared/src/catalog/document/pagesSystem";
import type { CatalogBoundRows } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { CATALOG_DB_NAME } from "../../../../../../packages/shared/src/catalog/runtime/storage";
import { catalogRuntimeData } from "../../../../../../packages/shared/src/catalog/runtime/catalogData";
import { useDataStore } from "../../stores/data";
import {
  bindCatalogDataStore,
  catalogCollectionTables,
  catalogProjectVariableDefs,
} from "../catalogDataStore";
import { catalogBoundRows } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-337 G2 (단위) — a page command is the step that redraws what reads Pages: after each of add ·
 * rename · route · parent · reorder · delete · undo/redo the bound list's rows (the Canvas) and the
 * sessions' collection (`catalogRuntimeData`) are the pages', in that same step (no data step, no
 * store subscription). The first connection to Pages makes its entry in the connecting step.
 */
const BODY = "project:node:home-body" as NodeId;
const LIST = "project:node:list" as NodeId;
const ABOUT = "project:page:about" as EntryId<"page">;
const TEAM = "project:page:team" as EntryId<"page">;

async function open() {
  const library = await buildCodeCatalogLibrary();
  const document = newCatalogProjectDocument({
    projectId: "project:project:p337" as EntryId<"project">,
    name: "337",
  });
  const storage = new CatalogStorage(new IDBFactory(), CATALOG_DB_NAME);
  await storage.create(document, library);
  const graph = new CatalogGraph(document, library);
  const delivered: { rows?: CatalogBoundRows } = {};
  const workspace = new CatalogWorkspace(graph, storage, {
    engine: await nodeLayoutEngine(),
    viewport: { width: 1200, height: 800 },
    autosaveSchedule: () => {},
    root: {
      rows: (binding, kind) => {
        const rows = catalogBoundRows(
          binding,
          catalogCollectionTables(graph),
          kind,
        );
        if (binding.collectionId === PAGES_SYSTEM_COLLECTION_ID)
          delivered.rows = rows;
        return rows;
      },
      state: { projectVariables: () => catalogProjectVariableDefs(graph) },
    },
  });
  useDataStore.getState().reset();
  bindCatalogDataStore(workspace);
  return { workspace, delivered };
}
const page = (id: EntryId<"page">, route: string): PageEntry => ({
  kind: "page",
  id,
  route,
  name: route.slice(1),
  children: [],
});

describe("ADR-337 G2 — page commands redraw what reads Pages", () => {
  it("연결 · 페이지 명령 7 종 · Undo/Redo 뒤 같은 step 에서 Canvas 행 · 세션 collection 이 페이지를 따른다", async () => {
    const { workspace, delivered } = await open();
    const graph = workspace.runtime.graph;
    const project = () => graph.getEntry(graph.projectId) as ProjectEntry;
    const list: NodeEntry = {
      kind: "node",
      id: LIST,
      definitionId:
        "lib:definition:origin-component-listbox" as NodeEntry["definitionId"],
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    };
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [list],
        rootIds: [LIST],
        newId: workspace.newId,
      }),
    );
    // Decision 1 — no entry yet: the connecting step makes it (one undo takes both).
    expect(graph.getEntry(PAGES_SYSTEM_COLLECTION_ID)).toBeUndefined();
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: LIST }],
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
    expect(graph.getEntry(PAGES_SYSTEM_COLLECTION_ID)).toBeDefined();
    const names = () =>
      (delivered.rows ?? []).map((row) => String(row.values.name));
    const keys = () => (delivered.rows ?? []).map((row) => row.key);
    const session = () =>
      catalogRuntimeData(graph).collections.find((c) => c.id === "pages")!
        .mockData as Record<string, unknown>[];
    const home = project().pageIds[0]!;
    const homeName = (graph.getEntry(home) as PageEntry).name;
    expect(keys()).toEqual([home]);

    // 1 add
    workspace.execute(createPage({ page: page(ABOUT, "/about") }));
    workspace.execute(createPage({ page: page(TEAM, "/team") }));
    expect(keys()).toEqual([home, ABOUT, TEAM]);
    expect(session().map((row) => row.id)).toEqual([home, ABOUT, TEAM]);
    // 2 rename
    workspace.execute(updatePage({ id: ABOUT, fields: { name: "About us" } }));
    expect(names()).toEqual([homeName, "About us", "team"]);
    expect(session()[1]!.name).toBe("About us");
    // (판독 Round 3 h1 — the data store's Pages table follows a page edit; a user column edit
    //  after it is not refused as a page value change.)
    const storePages = () =>
      useDataStore.getState().collections.get("pages")!.mockData as Record<
        string,
        unknown
      >[];
    expect(storePages()[1]!.name).toBe("About us");
    await useDataStore.getState().applyDataChange({
      ops: [
        {
          op: "add_field",
          collectionId: "pages",
          field: { key: "menuLabel", type: "string" },
        },
      ],
      origin: "user",
    } as never);
    await useDataStore.getState().applyDataChange({
      ops: [
        {
          op: "set_cell",
          collectionId: "pages",
          rowIndex: 1,
          fieldId: "menuLabel",
          value: "Company",
        },
      ],
      origin: "user",
    } as never);
    expect(
      (
        graph.getEntry(PAGES_SYSTEM_COLLECTION_ID) as unknown as {
          mockData: unknown[];
        }
      ).mockData,
    ).toEqual([{ id: ABOUT, menuLabel: "Company" }]);
    // 3 route
    workspace.execute(updatePage({ id: ABOUT, fields: { route: "/company" } }));
    expect(delivered.rows![1]!.values.route).toBe("/company");
    expect(session()[1]!.route).toBe("/company");
    // 4 parent
    workspace.execute(updatePage({ id: TEAM, fields: { parentId: ABOUT } }));
    expect(delivered.rows![2]!.values.parentId).toBe(ABOUT);
    expect(session()[2]).toMatchObject({ parentId: ABOUT, depth: 1 });
    // 5 order
    workspace.execute(reorderPages({ ids: [home, TEAM, ABOUT] }));
    expect(keys()).toEqual([home, TEAM, ABOUT]);
    // 6 delete
    workspace.execute(removePage({ id: ABOUT }));
    expect(keys()).toEqual([home, TEAM]);
    expect(session().map((row) => row.id)).toEqual([home, TEAM]);
    // 7 undo · redo
    workspace.undo();
    expect(keys()).toEqual([home, TEAM, ABOUT]);
    expect(session()[2]!.name).toBe("About us");
    workspace.redo();
    expect(keys()).toEqual([home, TEAM]);
  });

  it("Phase 4 — Data 패널의 이름 · 경로 · 부모 칸 편집은 같은 step 의 페이지 명령 · 다른 시스템 칸은 거절", async () => {
    const { workspace, delivered } = await open();
    const graph = workspace.runtime.graph;
    workspace.execute(createPage({ page: page(ABOUT, "/about") }));
    workspace.execute(createPage({ page: page(TEAM, "/team") }));
    const pageOf = (id: EntryId<"page">) => graph.getEntry(id) as PageEntry;
    const setCell = (rowIndex: number, fieldId: string, value: unknown) =>
      useDataStore.getState().applyDataChange({
        ops: [
          { op: "set_cell", collectionId: "pages", rowIndex, fieldId, value },
        ],
        origin: "user",
      } as never);
    // (No entry yet — the edit's step makes it, as a first connection does.)
    await setCell(1, "f-pages-name", "About us");
    expect(pageOf(ABOUT).name).toBe("About us");
    expect(graph.getEntry(PAGES_SYSTEM_COLLECTION_ID)).toBeDefined();
    await setCell(1, "f-pages-route", "/company");
    expect(pageOf(ABOUT).route).toBe("/company");
    await setCell(2, "f-pages-parentId", ABOUT);
    expect(pageOf(TEAM).parentId).toBe(ABOUT);
    const store = () =>
      useDataStore.getState().collections.get("pages")!.mockData as Record<
        string,
        unknown
      >[];
    expect(store()[2]).toMatchObject({ parentId: ABOUT, depth: 1 });
    // One undo takes the parent edit back (one step).
    workspace.undo();
    expect(pageOf(TEAM).parentId).toBeUndefined();
    expect(store()[1]!.name).toBe("About us");
    // An emptied parent = a top page.
    workspace.redo();
    await setCell(2, "f-pages-parentId", "");
    expect(pageOf(TEAM).parentId).toBeUndefined();
    // The page command's own check: a taken route.
    await expect(setCell(2, "f-pages-route", "/company")).rejects.toThrow();
    expect(pageOf(TEAM).route).toBe("/team");
    // A cleared name · route cell (Delete) is not an empty page name · route.
    await expect(setCell(1, "f-pages-name", null)).rejects.toThrow();
    expect(pageOf(ABOUT).name).toBe("About us");
    await expect(setCell(1, "f-pages-route", null)).rejects.toThrow();
    expect(pageOf(ABOUT).route).toBe("/company");
    // (판독 Phase 4 HIGH-1 · MEDIUM — the page editors' rules, one judge.) The route Page
    // Settings': a bare segment gets its `/`, spaces · double slashes are refused.
    await setCell(1, "f-pages-route", "about");
    expect(pageOf(ABOUT).route).toBe("/about");
    await expect(setCell(1, "f-pages-route", "about us")).rejects.toMatchObject(
      {
        code: "ROUTE_CHARACTERS",
      },
    );
    await expect(setCell(1, "f-pages-route", "/a//b")).rejects.toMatchObject({
      code: "ROUTE_SLASHES",
    });
    await expect(setCell(1, "f-pages-route", "")).rejects.toMatchObject({
      code: "ROUTE_EMPTY",
    });
    expect(pageOf(ABOUT).route).toBe("/about");
    // The name the Navigator's rename: trimmed, not blank.
    await setCell(1, "f-pages-name", "  About  ");
    expect(pageOf(ABOUT).name).toBe("About");
    await expect(setCell(1, "f-pages-name", "   ")).rejects.toMatchObject({
      code: "PAGE_FIELD_REQUIRED",
    });
    // The parent Page Settings offers: not itself, not a sub page, not an unknown id.
    await expect(setCell(1, "f-pages-parentId", ABOUT)).rejects.toMatchObject({
      code: "PAGE_PARENT_NOT_ALLOWED",
    });
    await expect(
      setCell(1, "f-pages-parentId", "project:page:nope"),
    ).rejects.toMatchObject({ code: "PAGE_PARENT_NOT_ALLOWED" });
    // The other system columns are read only.
    await expect(setCell(1, "f-pages-depth", 3)).rejects.toMatchObject({
      code: "PAGES_SYSTEM_CELL",
    });
    void delivered;
  });
});
