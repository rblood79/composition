import { withApiServers } from "./apiServerFixture";
import { describe, expect, it } from "vitest";
import type {
  CollectionEntry,
  EndpointEntry,
  EntryId,
  PageEntry,
} from "../../document/types";
import {
  PAGES_SYSTEM_COLLECTION_ID,
  pagesSystemEntry,
  pagesSystemRows,
  pagesSystemStoredRows,
} from "../../document/pagesSystem";
import { setDataEntries } from "../data";
import { createPage, removePage, reorderPages, updatePage } from "../project";
import { catalogRuntimeData } from "../../runtime/catalogData";
import { catalogBoundRows } from "../../runtime/dataBinding";
import { graphOf, PAGE, run, snapshot, text, undo } from "./fixture";

/**
 * ADR-337 Phase 1 (G1 b) — the Pages system collection: rows made from the pages, the user's
 * column values the only thing stored, each single-source rule refused with its code.
 */
const page = (id: string, route: string, parentId?: string): PageEntry => ({
  kind: "page",
  id: id as EntryId<"page">,
  route,
  name: route,
  children: [],
  ...(parentId ? { parentId: parentId as EntryId<"page"> } : {}),
});
const DOCS = "project:page:docs";
const GUIDE = "project:page:guide";
const POST = "project:page:post";
const MENU_LABEL = { id: "f-menu", key: "menuLabel", type: "string" };

/** The error code a command or a transaction refuses with. */
const refusal = (go: () => unknown): string => {
  try {
    go();
  } catch (error) {
    return String((error as { code?: string }).code ?? error);
  }
  return "ACCEPTED";
};

function site() {
  const graph = graphOf([text("a", "A")], ["a"]);
  run(graph, createPage({ page: page(DOCS, "/docs") }));
  run(graph, createPage({ page: page(GUIDE, "/docs/guide", DOCS) }));
  run(graph, createPage({ page: page(POST, "/posts/:id") }));
  run(
    graph,
    setDataEntries({
      puts: [pagesSystemEntry([MENU_LABEL], [{ id: DOCS, menuLabel: "Docs" }])],
    }),
  );
  return graph;
}
const system = (graph: ReturnType<typeof site>) =>
  graph.getEntry(PAGES_SYSTEM_COLLECTION_ID) as CollectionEntry;

describe("ADR-337 Pages system collection", () => {
  it("부모 열은 읽을 때 페이지 참조: 목록 행에 `parentId.name` · `parentId.route`, 맨 위 페이지는 남고 비어 있음 · 보기가 부모 이름으로 거름 · 저장된 열 타입은 그대로", () => {
    const graph = site();
    const { collections } = catalogRuntimeData(graph);
    const binding = {
      collectionId: PAGES_SYSTEM_COLLECTION_ID,
      fieldMap: {
        label: "data:field:f-pages-name",
        value: "data:field:f-pages-id",
      },
    } as never as Parameters<typeof catalogBoundRows>[0];
    const read = (ref = binding) =>
      catalogBoundRows(ref, collections as never)!;
    const rows = read();
    expect(
      rows.map((row) => [
        row.key,
        row.values.parentId,
        row.values["parentId.name"],
        row.values["parentId.route"],
      ]),
    ).toEqual([
      [PAGE, "", undefined, undefined],
      [DOCS, "", undefined, undefined],
      [GUIDE, DOCS, "/docs", "/docs"],
      [POST, "", undefined, undefined],
    ]);
    expect(rows.missingPages).toBeUndefined();
    const byParent = read({
      ...binding,
      query: {
        values: {},
        queries: [
          {
            where: {
              id: "w",
              op: "and",
              items: [
                {
                  id: "c",
                  fields: [
                    ["data:field:f-pages-parentId", "data:field:f-pages-name"],
                  ],
                  op: "equals",
                  value: "/docs",
                },
              ],
            },
          },
        ],
      },
    } as never);
    expect(byParent.map((row) => row.key)).toEqual([GUIDE]);
    expect(
      system(graph).schema.find((field) => field.key === "parentId")?.type,
    ).toBe("string");
  });

  it("행 = 라우트 페이지 (pageIds 순서) · 시스템 열은 페이지에서 · 사용자 열은 페이지 id 로 합침", () => {
    const graph = site();
    const rows = pagesSystemRows(graph, system(graph));
    expect(rows.map((row) => row.id)).toEqual([PAGE, DOCS, GUIDE, POST]);
    expect(rows[2]).toMatchObject({
      name: "/docs/guide",
      route: "/docs/guide",
      parentId: DOCS,
      order: 2,
      depth: 1,
      isHome: false,
      isDynamic: false,
      ancestors: [PAGE, DOCS, GUIDE],
    });
    expect(rows[0]).toMatchObject({
      isHome: true,
      depth: 0,
      ancestors: [PAGE],
    });
    expect(rows[1]).toMatchObject({ menuLabel: "Docs", depth: 0 });
    expect(rows[3]).toMatchObject({ isDynamic: true });
    // The document stores only the user's value — no page value copied.
    expect(system(graph).mockData).toEqual([{ id: DOCS, menuLabel: "Docs" }]);
  });

  it("같은 페이지 값이면 같은 배열 · 이름 · 경로 · 부모 · 순서가 바뀌면 새 행", () => {
    const graph = site();
    const first = pagesSystemRows(graph, system(graph));
    // A page's node edit (children) changes the page entry, not what it projects.
    run(graph, updatePage({ id: DOCS, fields: { meta: { title: "x" } } }));
    expect(pagesSystemRows(graph, system(graph))).toBe(first);
    run(graph, updatePage({ id: DOCS, fields: { name: "Docs!" } }));
    const renamed = pagesSystemRows(graph, system(graph));
    expect(renamed).not.toBe(first);
    expect(renamed[1]!.name).toBe("Docs!");
    run(graph, reorderPages({ ids: [PAGE, POST, DOCS, GUIDE] }));
    expect(pagesSystemRows(graph, system(graph)).map((row) => row.id)).toEqual([
      PAGE,
      POST,
      DOCS,
      GUIDE,
    ]);
  });

  it("depth = 부모 사슬 깊이 — Home 아래에 둔 페이지는 1 (판독 Round 3 m2)", () => {
    const graph = site();
    run(graph, updatePage({ id: DOCS, fields: { parentId: PAGE } }));
    const rows = pagesSystemRows(graph, system(graph));
    expect(rows[1]).toMatchObject({
      parentId: PAGE,
      depth: 1,
      ancestors: [PAGE, DOCS],
    });
    expect(rows[2]).toMatchObject({ depth: 2, ancestors: [PAGE, DOCS, GUIDE] });
    // A page first in the order with a parent (a reorder) lists Home once.
    run(graph, reorderPages({ ids: [GUIDE, PAGE, DOCS, POST] }));
    const after = pagesSystemRows(graph, system(graph));
    expect(after[0]!.ancestors).toEqual([PAGE, DOCS, GUIDE]);
  });

  it("규칙 5: 페이지 삭제가 같은 명령에서 그 행의 사용자 값을 지운다 · Undo 로 원상", () => {
    const graph = site();
    const before = snapshot(graph);
    const step = run(graph, removePage({ id: DOCS }));
    expect(system(graph).mockData).toEqual([]);
    // Its child page moved up to Home's level.
    expect(pagesSystemRows(graph, system(graph))[1]).toMatchObject({
      id: GUIDE,
      parentId: "",
    });
    undo(graph, step.result.inverse);
    expect(snapshot(graph)).toBe(before);
  });

  it("규칙 1 · 3: 저장 행이 페이지가 아니면 PAGES_ROW_ADD · 시스템 값을 저장하면 PAGES_SYSTEM_CELL", () => {
    const graph = site();
    const write = (mockData: CollectionEntry["mockData"]) =>
      refusal(() =>
        run(graph, setDataEntries({ puts: [{ ...system(graph), mockData }] })),
      );
    expect(write([{ id: "project:page:nope", menuLabel: "x" }])).toBe(
      "PAGES_ROW_ADD",
    );
    expect(write([{ menuLabel: "x" }])).toBe("PAGES_ROW_ADD");
    expect(write([{ id: DOCS, name: "Other" }])).toBe("PAGES_SYSTEM_CELL");
    expect(write([{ id: DOCS, route: "/x" }])).toBe("PAGES_SYSTEM_CELL");
    expect(write([{ id: DOCS, menuLabel: "ok" }])).toBe("ACCEPTED");
  });

  it("규칙 2: 사용자 열 이름 · id 가 시스템 열과 겹치거나 시스템 열을 바꾸면 PAGES_COLUMN_RESERVED", () => {
    const graph = site();
    const schema = (fields: CollectionEntry["schema"]) =>
      refusal(() =>
        run(
          graph,
          setDataEntries({ puts: [{ ...system(graph), schema: fields }] }),
        ),
      );
    const systemFields = system(graph).schema.slice(0, 9);
    expect(
      schema([...systemFields, { id: "f-x", key: "route", type: "string" }]),
    ).toBe("PAGES_COLUMN_RESERVED");
    expect(
      schema([...systemFields, { id: "isDynamic", key: "x", type: "string" }]),
    ).toBe("PAGES_COLUMN_RESERVED");
    expect(
      schema([
        { ...systemFields[0]!, type: "number" },
        ...systemFields.slice(1),
      ]),
    ).toBe("PAGES_COLUMN_RESERVED");
    expect(schema(systemFields.slice(1))).toBe("PAGES_COLUMN_RESERVED");
    expect(schema([...systemFields, MENU_LABEL])).toBe("ACCEPTED");
  });

  it("Decision 1: 하나뿐 · 지울 수 없음 · 행을 다른 원본으로 바꾸는 설정 (useMockData · keyField · save · endpoint) 은 PAGES_SYSTEM_COLLECTION", () => {
    const graph = site();
    const put = (entry: unknown) =>
      refusal(() =>
        run(graph, setDataEntries({ puts: withApiServers([entry]) })),
      );
    expect(
      refusal(() =>
        run(graph, setDataEntries({ removeIds: [PAGES_SYSTEM_COLLECTION_ID] })),
      ),
    ).toBe("PAGES_SYSTEM_COLLECTION");
    expect(
      put({ ...system(graph), id: "data:collection:pages2" as never }),
    ).toBe("PAGES_SYSTEM_COLLECTION");
    expect(put({ ...system(graph), useMockData: false })).toBe(
      "PAGES_SYSTEM_COLLECTION",
    );
    expect(put({ ...system(graph), keyField: "f-pages-name" })).toBe(
      "PAGES_SYSTEM_COLLECTION",
    );
    expect(put({ ...system(graph), name: "Menu" })).toBe(
      "PAGES_SYSTEM_COLLECTION",
    );
    expect(
      put({
        kind: "endpoint",
        id: "data:endpoint:fill",
        name: "fill",
        method: "GET",
        baseUrl: "https://api.example.com",
        path: "/pages",
        headers: [],
        queryParams: [],
        bodyType: "none",
        responseMapping: { dataPath: "data" },
        targetCollectionId: PAGES_SYSTEM_COLLECTION_ID,
        executionMode: "client",
      }),
    ).toBe("PAGES_SYSTEM_COLLECTION");
  });

  it("store 왕복: 투영 행을 되쓰면 사용자 값만 · 행 추가 · 삭제 · 시스템 값 변경은 거절", () => {
    const graph = site();
    const entry = system(graph);
    const rows = pagesSystemRows(graph, entry);
    const edited = rows.map((row) =>
      row.id === GUIDE ? { ...row, menuLabel: "Guide" } : row,
    );
    expect(pagesSystemStoredRows(graph, entry, edited)).toEqual({
      rows: [
        { id: DOCS, menuLabel: "Docs" },
        { id: GUIDE, menuLabel: "Guide" },
      ],
      pageEdits: [],
    });
    expect(
      pagesSystemStoredRows(graph, entry, [...rows, { id: "x", name: "x" }]),
    ).toMatchObject({ refused: { code: "PAGES_ROW_ADD" } });
    expect(pagesSystemStoredRows(graph, entry, rows.slice(1))).toMatchObject({
      refused: { code: "PAGES_ROW_REMOVE" },
    });
    // (Phase 4 — the page's own values come back as its edits: name · route · parent, an emptied
    //  parent = a top page. The other system columns stay refused.)
    expect(
      pagesSystemStoredRows(
        graph,
        entry,
        rows.map((row) =>
          row.id === DOCS
            ? { ...row, route: "/d", name: "Manual" }
            : row.id === GUIDE
              ? { ...row, parentId: "" }
              : row,
        ),
      ),
    ).toMatchObject({
      pageEdits: [
        { pageId: DOCS, fields: { route: "/d", name: "Manual" } },
        { pageId: GUIDE, fields: { parentId: undefined } },
      ],
    });
    expect(
      pagesSystemStoredRows(
        graph,
        entry,
        rows.map((row) => (row.id === DOCS ? { ...row, depth: 4 } : row)),
      ),
    ).toMatchObject({ refused: { code: "PAGES_SYSTEM_CELL" } });
    expect(
      pagesSystemStoredRows(graph, entry, [
        rows[1]!,
        rows[0]!,
        ...rows.slice(2),
      ]),
    ).toMatchObject({ refused: { code: "PAGES_ROW_ORDER" } });
  });
});
