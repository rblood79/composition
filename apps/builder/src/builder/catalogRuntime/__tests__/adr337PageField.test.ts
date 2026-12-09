import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CollectionEntry,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createPage,
  insertNodes,
  removePage,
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
 * ADR-337 Phase 5 (Decision 5 · 사용자 결정 4) — a menu collection with a 「Page」 column drives a top
 * menu: its first page column makes the Pages entry in the same step, the Nav connected to it gets
 * the page's route · name per row (`{#<field>.route}`), a page rename · delete is followed in that
 * page step (Canvas rows · the sessions' rows), and a row naming a deleted page leaves the list,
 * counted (「대상 없음」).
 */
const BODY = "project:node:home-body" as NodeId;
const NAV = "project:node:top-nav" as NodeId;
const ABOUT = "project:page:about" as EntryId<"page">;
const TEAM = "project:page:team" as EntryId<"page">;

describe("ADR-337 Phase 5 — a menu collection with a Page column", () => {
  it("상단 메뉴: 첫 Page 열이 Pages entry 를 만들고, Nav 는 페이지 경로 · 이름, 이름 변경 · 삭제를 같은 step 에서 따른다", async () => {
    const library = await buildCodeCatalogLibrary();
    const document = newCatalogProjectDocument({
      projectId: "project:project:menu" as EntryId<"project">,
      name: "menu",
    });
    const storage = new CatalogStorage(new IDBFactory(), CATALOG_DB_NAME);
    await storage.create(document, library);
    const graph = new CatalogGraph(document, library);
    const delivered: { rows?: CatalogBoundRows } = {};
    const ws = new CatalogWorkspace(graph, storage, {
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
          if (binding.collectionId !== PAGES_SYSTEM_COLLECTION_ID)
            delivered.rows = rows;
          return rows;
        },
        state: { projectVariables: () => catalogProjectVariableDefs(graph) },
      },
    });
    useDataStore.getState().reset();
    bindCatalogDataStore(ws);
    for (const [id, route, name] of [
      [ABOUT, "/about", "About"],
      [TEAM, "/team", "Team"],
    ] as const)
      ws.execute(
        createPage({
          page: { kind: "page", id, route, name, children: [] },
        }),
      );
    const homeId = (
      graph.getEntry(graph.projectId) as { pageIds: readonly string[] }
    ).pageIds[0]!;

    // The first Page column: the Pages entry comes in the same step (one undo takes both).
    expect(graph.getEntry(PAGES_SYSTEM_COLLECTION_ID)).toBeUndefined();
    await useDataStore.getState().applyDataChange({
      ops: [
        {
          op: "create_collection",
          name: "Top menu",
          schema: [
            { key: "label", type: "string" },
            { key: "page", type: "page" },
          ],
          rows: [
            { label: "Start", page: homeId },
            { label: "Team", page: TEAM },
            { label: "About us", page: ABOUT },
          ],
        },
      ],
      origin: "user",
    });
    expect(graph.getEntry(PAGES_SYSTEM_COLLECTION_ID)).toBeDefined();
    const menu = Object.values(graph.exportDocument().entries).find(
      (entry) =>
        (entry as CollectionEntry).kind === "collection" &&
        (entry as CollectionEntry).name === "Top menu",
    ) as CollectionEntry;
    const pageField = menu.schema.find((field) => field.key === "page")!;
    expect(pageField.type).toBe("page");

    ws.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: NAV,
            definitionId: "lib:definition:origin-component-nav",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [NAV],
        newId: ws.newId,
      }),
    );
    ws.execute(
      catalogBindingCommand(
        [{ kind: "node", id: NAV }],
        { collectionId: menu.id, fieldMap: {} } as never,
        ws.newId,
      ),
    );
    const links = () => {
      const nav = ws.root.recordsOfSource(NAV)[0]!;
      return ws.root.canvasInputs
        .get(nav)!
        .children.map((id) => ws.root.canvasInputs.get(id)!)
        .filter((record) => record.ruleId === "Link")
        .map((record) => {
          const props = record.props as Record<string, unknown>;
          return `${String(props.children)} ${String(props.href)}`;
        });
    };
    expect(links()).toEqual(["Home /", "Team /team", "About /about"]);
    // (The session's rows — Preview · Publish read the same reader.)
    const session = () =>
      catalogBoundRows(
        { collectionId: menu.id, fieldMap: {} } as never,
        catalogRuntimeData(graph).collections,
      )!.map((row) => String(row.values["page.route"] ?? ""));
    expect(session()).toEqual(["/", "/team", "/about"]);

    // A page rename · route edit: the menu follows in the page step (no data step).
    ws.execute(
      updatePage({ id: TEAM, fields: { name: "People", route: "/people" } }),
    );
    expect(links()).toEqual(["Home /", "People /people", "About /about"]);
    expect(session()).toEqual(["/", "/people", "/about"]);

    // A deleted page: its row leaves the list and is counted (「대상 없음」 — never silent).
    ws.execute(removePage({ id: ABOUT }));
    expect(links()).toEqual(["Home /", "People /people"]);
    expect(delivered.rows?.missingPages).toBe(1);
    ws.undo();
    await ws.runtime.settled();
    expect(links()).toEqual(["Home /", "People /people", "About /about"]);
    expect(delivered.rows?.missingPages).toBeUndefined();
  });
});
