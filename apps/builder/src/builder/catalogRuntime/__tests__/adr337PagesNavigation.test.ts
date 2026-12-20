import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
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
import { PAGES_SYSTEM_COLLECTION_ID } from "../../../../../../packages/shared/src/catalog/document/pagesSystem";
import { CATALOG_DB_NAME } from "../../../../../../packages/shared/src/catalog/runtime/storage";
import { useDataStore } from "../../stores/data";
import {
  bindCatalogDataStore,
  catalogCollectionTables,
  catalogProjectVariableDefs,
} from "../catalogDataStore";
import { catalogBoundRows } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteInsertPlan } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-337 Phase 3 (Decision 6) — navigation lists connected to Pages: Breadcrumbs = the chain from
 * Home to the page it stands on, SideNav = the page tree (child pages under their parent, every page
 * row keeps its `href` = route), Nav = one Link per page (name · route). The row template items get
 * `{route}` · `{name}` in the connecting step.
 */
describe("ADR-337 Pages navigation", () => {
  it("Breadcrumbs · SideNav · Nav 를 Pages 에 연결하면 페이지 이름 · 경로 · 트리 · 조상 행", async () => {
    const library = await buildCodeCatalogLibrary();
    const document = newCatalogProjectDocument({
      projectId: "project:project:probe" as EntryId<"project">,
      name: "p",
    });
    const storage = new CatalogStorage(new IDBFactory(), CATALOG_DB_NAME);
    await storage.create(document, library);
    const graph = new CatalogGraph(document, library);
    const ws = new CatalogWorkspace(graph, storage, {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: {
        rows: (b, k) => catalogBoundRows(b, catalogCollectionTables(graph), k),
        state: { projectVariables: () => catalogProjectVariableDefs(graph) },
      },
    });
    useDataStore.getState().reset();
    bindCatalogDataStore(ws);
    ws.execute(
      createPage({
        page: {
          kind: "page",
          id: "project:page:about" as EntryId<"page">,
          route: "/about",
          name: "About",
          children: [],
        },
      }),
    );
    const homeBody = graph.getEntry("project:node:home-body") as NodeEntry;
    ws.execute(
      createPage({
        page: {
          kind: "page",
          id: "project:page:team" as EntryId<"page">,
          route: "/about/team",
          name: "Team",
          children: ["project:node:team-body" as NodeId],
          parentId: "project:page:about" as EntryId<"page">,
        },
        entries: [
          {
            ...homeBody,
            id: "project:node:team-body" as NodeId,
            children: [],
            descendantOverrides: [],
          },
        ],
      }),
    );
    ws.execute(
      insertNodes({
        parent: { kind: "node", id: "project:node:team-body" as NodeId },
        entries: [
          {
            kind: "node",
            id: "project:node:crumbs2" as NodeId,
            definitionId: "lib:definition:origin-component-breadcrumbs",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: ["project:node:crumbs2" as NodeId],
        newId: ws.newId,
      }),
    );
    ws.execute(
      catalogBindingCommand(
        [{ kind: "node", id: "project:node:crumbs2" as NodeId }],
        {
          collectionId: PAGES_SYSTEM_COLLECTION_ID,
          fieldMap: {
            label: "data:field:f-pages-name",
            value: "data:field:f-pages-id",
          },
        } as never,
        ws.newId,
      ),
    );
    // (사용자 결정 1 — a `:param` route page is in Pages but the default view of a connected list
    //  leaves it out.)
    ws.execute(
      createPage({
        page: {
          kind: "page",
          id: "project:page:post" as EntryId<"page">,
          route: "/posts/:id",
          name: "Post",
          children: [],
        },
      }),
    );
    const BODY = "project:node:home-body" as NodeId;
    for (const [key, def] of [
      ["crumbs", "breadcrumbs"],
      ["side", "sidenav"],
      ["nav", "nav"],
    ] as const) {
      const id = `project:node:${key}` as NodeId;
      ws.execute(
        insertNodes({
          parent: { kind: "node", id: BODY },
          entries: [
            {
              kind: "node",
              id,
              definitionId: `lib:definition:origin-component-${def}`,
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            } as unknown as NodeEntry,
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
      ws.execute(
        catalogBindingCommand(
          [{ kind: "node", id }],
          {
            collectionId: PAGES_SYSTEM_COLLECTION_ID,
            fieldMap: {
              label: "data:field:f-pages-name",
              value: "data:field:f-pages-id",
              parentId: "data:field:f-pages-parentId",
            },
          } as never,
          ws.newId,
        ),
      );
    }
    const dump = (id: string, depth = 0): string[] => {
      const r = ws.root.canvasInputs.get(id);
      if (!r) return [];
      const p = r.props as Record<string, unknown>;
      const line = `${"  ".repeat(depth)}${r.ruleId ?? r.bindingId} key=${(r as { rowKey?: string }).rowKey ?? ""} href=${p.href ?? ""} text=${p.children ?? p.textValue ?? p.label ?? ""}`;
      return [line, ...r.children.flatMap((c) => dump(c, depth + 1))];
    };
    const tree = (key: string) =>
      dump(ws.root.recordsOfSource(`project:node:${key}`)[0]!)
        .filter(
          (line) =>
            !/icon|[Bb]utton |SideNavItemContent|SideNavItemLink/.test(line),
        )
        .map((line) => line.replace(/ key=\S*/, "").trimEnd());
    expect(tree("crumbs")).toEqual([
      "Breadcrumbs href= text=",
      "  Breadcrumb href=/ text=",
      "    text href= text=Home",
    ]);
    expect(tree("crumbs2")).toEqual([
      "Breadcrumbs href= text=",
      "  Breadcrumb href=/ text=",
      "    text href= text=Home",
      "  Breadcrumb href=/about text=",
      "    text href= text=About",
      "  Breadcrumb href=/about/team text=",
      "    text href= text=Team",
    ]);
    expect(tree("side")).toEqual([
      "SideNav href= text=",
      "  SideNavItem href=/ text=Home",
      "        text href= text=Home",
      "  SideNavItem href=/about text=About",
      "        text href= text=About",
      "    SideNavItem href=/about/team text=Team",
      "          text href= text=Team",
    ]);
    // (The probe binds Nav with the parent role too — its top pages only.)
    expect(tree("nav")).toEqual([
      "Nav href= text=",
      "  Link href=/ text=Home",
      "  Link href=/about text=About",
    ]);
  });

  it("Breadcrumbs 자동 처리: 상세 페이지 (`:id`) 도 자기 자리까지 · 위의 `:id` 페이지는 이름이 맞으면 넣음 (ADR-339) · 100 페이지 뒤에서도 조상 행만 만든다", async () => {
    const library = await buildCodeCatalogLibrary();
    const document = newCatalogProjectDocument({
      projectId: "project:project:trail" as EntryId<"project">,
      name: "p",
    });
    const storage = new CatalogStorage(new IDBFactory(), CATALOG_DB_NAME);
    await storage.create(document, library);
    const graph = new CatalogGraph(document, library);
    const made: number[] = [];
    const ws = new CatalogWorkspace(graph, storage, {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: {
        rows: (b, k) => {
          const rows = catalogBoundRows(b, catalogCollectionTables(graph), k);
          made.push(rows?.length ?? -1);
          return rows;
        },
        state: { projectVariables: () => catalogProjectVariableDefs(graph) },
      },
    });
    useDataStore.getState().reset();
    bindCatalogDataStore(ws);
    const homeBody = graph.getEntry("project:node:home-body") as NodeEntry;
    const addPage = (key: string, route: string, parent?: string) =>
      ws.execute(
        createPage({
          page: {
            kind: "page",
            id: `project:page:${key}` as EntryId<"page">,
            route,
            name: key,
            children: [`project:node:${key}-body` as NodeId],
            ...(parent
              ? { parentId: `project:page:${parent}` as EntryId<"page"> }
              : {}),
          },
          entries: [
            {
              ...homeBody,
              id: `project:node:${key}-body` as NodeId,
              children: [],
              descendantOverrides: [],
            },
          ],
        }),
      );
    for (let n = 1; n <= 100; n++) addPage(`p${n}`, `/p${n}`);
    addPage("Blog", "/blog");
    addPage("Post", "/blog/:id", "Blog");
    addPage("Comments", "/blog/:id/comments", "Post");
    addPage("About", "/about", "Blog");
    for (const key of ["Post", "Comments", "About"]) {
      const id = `project:node:${key}-crumbs` as NodeId;
      ws.execute(
        insertNodes({
          parent: { kind: "node", id: `project:node:${key}-body` as NodeId },
          entries: [
            {
              kind: "node",
              id,
              definitionId: "lib:definition:origin-component-breadcrumbs",
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            } as unknown as NodeEntry,
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
      ws.execute(
        catalogBindingCommand(
          [{ kind: "node", id }],
          {
            collectionId: PAGES_SYSTEM_COLLECTION_ID,
            fieldMap: {
              label: "data:field:f-pages-name",
              value: "data:field:f-pages-id",
            },
          } as never,
          ws.newId,
        ),
      );
      expect((graph.getEntry(id) as NodeEntry).binding?.view).toBeUndefined();
    }
    const crumbs = (key: string) => {
      const texts: string[] = [];
      const walk = (id: string) => {
        const r = ws.root.canvasInputs.get(id);
        if (!r) return;
        if (r.bindingId === "text") texts.push(String(r.props.children ?? ""));
        r.children.forEach(walk);
      };
      walk(ws.root.recordsOfSource(`project:node:${key}-crumbs`)[0]!);
      return texts;
    };
    expect(crumbs("Post")).toEqual(["Home", "Blog", "Post"]);
    // (ADR-339 사용자 결정 3 — the `:id` page above is there: the shown route has its names.)
    expect(crumbs("Comments")).toEqual(["Home", "Blog", "Post", "Comments"]);
    expect(crumbs("About")).toEqual(["Home", "Blog", "About"]);

    // A page edit reads each Breadcrumbs again: its own chain, not a row per page.
    made.length = 0;
    ws.execute(
      updatePage({
        id: "project:page:Blog" as EntryId<"page">,
        fields: { name: "News" },
      }),
    );
    expect(crumbs("Post")).toEqual(["Home", "News", "Post"]);
    expect(made.length).toBeGreaterThanOrEqual(3);
    // (The longest chain: Home › News › Post › Comments.)
    expect(Math.max(...made)).toBe(4);
  });

  it("사용자 결정 3: 팔레트로 놓은 Breadcrumbs · SideNav 는 Pages 에 연결된 채 (한 step) · SideNavPanel 의 SideNav 도 (Content slot)", async () => {
    const library = await buildCodeCatalogLibrary();
    const document = newCatalogProjectDocument({
      projectId: "project:project:place" as EntryId<"project">,
      name: "p",
    });
    const storage = new CatalogStorage(new IDBFactory(), CATALOG_DB_NAME);
    await storage.create(document, library);
    const graph = new CatalogGraph(document, library);
    const ws = new CatalogWorkspace(graph, storage, {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    });
    const bound: string[] = [];
    for (const type of ["Breadcrumbs", "SideNav", "SideNavPanel"]) {
      const plan = catalogPaletteInsertPlan(
        {
          graph,
          records: ws.root.domInputs,
          selection: () => [],
          itemOfRecord: (id: string) => ws.itemOfRecord(id),
          pageContent: () => ({
            kind: "node",
            id: "project:node:home-body" as NodeId,
          }),
          newId: ws.newId,
        } as never,
        type,
      );
      const depth = ws.runtime.historyDepth.undo;
      ws.execute(plan.command!);
      expect(ws.runtime.historyDepth.undo).toBe(depth + 1);
    }
    for (const id of Object.keys(graph.exportDocument().entries)) {
      const entry = graph.getEntry(id);
      if (entry?.kind === "node" && entry.binding)
        bound.push(
          `${(graph.library.definitions.get(entry.definitionId as never) as { name?: string } | undefined)?.name ?? entry.definitionId}:${entry.binding.collectionId}`,
        );
    }
    expect(bound.sort()).toEqual(
      [
        "Breadcrumbs:data:collection:pages",
        "SideNav:data:collection:pages",
        // (The SideNavPanel's SideNav — its `Content` slot's, owned once placed.)
        "SideNav:data:collection:pages",
      ].sort(),
    );
  });

  it("원본 안 목록: 놓은 Autocomplete 의 ListBox 는 소유 노드 (Content slot) — Pages 에 연결된다", async () => {
    const library = await buildCodeCatalogLibrary();
    const document = newCatalogProjectDocument({
      projectId: "project:project:auto" as EntryId<"project">,
      name: "p",
    });
    const storage = new CatalogStorage(new IDBFactory(), CATALOG_DB_NAME);
    await storage.create(document, library);
    const graph = new CatalogGraph(document, library);
    const ws = new CatalogWorkspace(graph, storage, {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: {
        rows: (b, k) => catalogBoundRows(b, catalogCollectionTables(graph), k),
        state: { projectVariables: () => catalogProjectVariableDefs(graph) },
      },
    });
    useDataStore.getState().reset();
    bindCatalogDataStore(ws);
    ws.execute(
      createPage({
        page: {
          kind: "page",
          id: "project:page:about" as EntryId<"page">,
          route: "/about",
          name: "About",
          children: [],
        },
      }),
    );
    const plan = catalogPaletteInsertPlan(
      {
        graph,
        records: ws.root.domInputs,
        selection: () => [],
        itemOfRecord: (id: string) => ws.itemOfRecord(id),
        pageContent: () => ({
          kind: "node",
          id: "project:node:home-body" as NodeId,
        }),
        newId: ws.newId,
      } as never,
      "Autocomplete",
    );
    ws.execute(plan.command!);
    const auto = graph.getEntry((plan as { id: NodeId }).id) as NodeEntry;
    const owned = auto.descendantOverrides.flatMap((o) =>
      o.kind === "fillSlot" ? o.childIds : [],
    );
    const listId = owned.find((id) => {
      const entry = graph.getEntry(id);
      return (
        entry?.kind === "node" &&
        /listbox/.test(String(entry.definitionId).toLowerCase())
      );
    }) as NodeId | undefined;
    expect(listId).toBeDefined();
    ws.execute(
      catalogBindingCommand(
        [{ kind: "node", id: listId! }],
        {
          collectionId: PAGES_SYSTEM_COLLECTION_ID,
          fieldMap: {
            label: "data:field:f-pages-name",
            value: "data:field:f-pages-id",
          },
        } as never,
        ws.newId,
      ),
    );
    const labels = [...ws.root.canvasInputs.values()]
      .filter((r) => r.ruleId === "ListBoxItem")
      .map((r) => {
        const texts: string[] = [];
        const walk = (id: string) => {
          const x = ws.root.canvasInputs.get(id);
          if (!x) return;
          if (x.bindingId === "text")
            texts.push(String(x.props.children ?? ""));
          x.children.forEach(walk);
        };
        walk(r.id);
        return texts.join("");
      });
    expect(labels).toEqual(["Home", "About"]);
  });
});
