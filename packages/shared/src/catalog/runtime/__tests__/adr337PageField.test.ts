import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import { withReferenceCells } from "../../../collections/referenceCells";
import {
  compileFieldTemplate,
  interpolateFieldTemplate,
} from "../../../collections/fieldTemplate";
import { registerFieldIds } from "@composition/rendering";
import {
  runViewQueries,
  viewRunSchema,
} from "../../../collections/view/evaluate";
import { viewRunReferences } from "../../../collections/view/evaluate";

/**
 * ADR-337 Decision 5 (사용자 결정 4) — a 「Page」 column: the row reader writes the page's `name` ·
 * `route` beside it (`menu.name` · `menu.route`), a row whose page is gone leaves the list and is
 * counted (「대상 없음」), an empty cell stays (a group row).
 */
const PAGES = {
  id: "pages",
  name: "Pages",
  schema: [
    { id: "f-pages-id", key: "id", type: "string" },
    { id: "f-pages-name", key: "name", type: "string" },
    { id: "f-pages-route", key: "route", type: "string" },
  ],
  mockData: [
    { id: "project:page:home", name: "Home", route: "/" },
    { id: "project:page:about", name: "About", route: "/about" },
  ],
  useMockData: true,
};
const MENU_SCHEMA = [
  { id: "f-label", key: "label", type: "string" },
  { id: "f-menu", key: "menu", type: "page" },
];
const MENU_ROWS = [
  { label: "Start", menu: "project:page:home" },
  { label: "Group", menu: "" },
  { label: "Gone", menu: "project:page:deleted" },
  { label: "Us", menu: "project:page:about" },
];
const MENU = {
  id: "menu",
  name: "Top menu",
  schema: MENU_SCHEMA,
  mockData: MENU_ROWS,
  useMockData: true,
};
const BINDING = { collectionId: "data:collection:menu", fieldMap: {} };

/** (ADR-338 — the page cells are the reference cells of a page field.) */
const withPageCells = (
  rows: readonly unknown[],
  schema: typeof MENU_SCHEMA,
  pages: readonly unknown[],
) => {
  const cells = withReferenceCells(
    rows,
    schema,
    viewRunReferences([{ ...PAGES, mockData: pages } as never]),
  );
  return cells && { rows: cells.rows, missing: cells.missingPages };
};

describe("ADR-337 Phase 5 — the Page field", () => {
  it("writes name · route beside a page cell, drops and counts a gone page, keeps an empty cell", () => {
    const cells = withPageCells(MENU_ROWS, MENU_SCHEMA, PAGES.mockData)!;
    expect(cells.missing).toBe(1);
    expect(cells.rows).toEqual([
      {
        label: "Start",
        menu: "project:page:home",
        "menu.name": "Home",
        "menu.route": "/",
      },
      { label: "Group", menu: "" },
      {
        label: "Us",
        menu: "project:page:about",
        "menu.name": "About",
        "menu.route": "/about",
      },
    ]);
    // (The same rows and pages give the same array — a view's memo keys on it.)
    expect(withPageCells(MENU_ROWS, MENU_SCHEMA, PAGES.mockData)!.rows).toBe(
      cells.rows,
    );
    // (No page field: the rows as they are.)
    expect(withPageCells(MENU_ROWS, [MENU_SCHEMA[0]!], [])).toBeUndefined();
  });

  it("a bound list reads the page values and reports the rows whose page is gone", () => {
    const rows = catalogBoundRows(BINDING as never, [
      PAGES as never,
      MENU as never,
    ])!;
    expect(rows.map((row) => row.values.label)).toEqual([
      "Start",
      "Group",
      "Us",
    ]);
    expect(rows[2]!.values["menu.route"]).toBe("/about");
    expect(rows.missingPages).toBe(1);
    // (A project with no Pages entry: every named page is gone — loud, never silent.)
    const none = catalogBoundRows(BINDING as never, [MENU as never])!;
    expect(none.map((row) => row.values.label)).toEqual(["Group"]);
    expect(none.missingPages).toBe(3);
  });

  it("a template reads the page's route by the stored and the name form", () => {
    registerFieldIds(MENU_SCHEMA);
    const row = {
      label: "Us",
      menu: "project:page:about",
      "menu.route": "/about",
    };
    for (const text of ["{menu.route}", "{#f-menu.route}"])
      expect(interpolateFieldTemplate(compileFieldTemplate(text)!, row)).toBe(
        "/about",
      );
  });

  it("a view reads the page's name through the field (`[menu, name]`)", () => {
    const result = runViewQueries(MENU_ROWS, {
      queries: [
        {
          where: {
            id: "g",
            op: "and",
            items: [
              {
                id: "c",
                fields: [["f-menu", "f-pages-name"]],
                op: "equals",
                value: "About",
              },
            ],
          },
        } as never,
      ],
      schema: viewRunSchema(MENU_SCHEMA),
      resolve: (value) => ({ value }),
      references: viewRunReferences([PAGES as never]),
    });
    expect(result.rows.map((row) => (row as { label: string }).label)).toEqual([
      "Us",
    ]);
  });

  it("판독 Round 5: API 행의 Page 열은 보기의 「전체 아님」 을 지키고, Pages 자신의 Page 열은 자기 행을 읽는다", () => {
    // (MEDIUM 1 — an API collection's first page is part of the data: a grouped count says so.)
    const api = {
      ...MENU,
      useMockData: false,
      mockData: [],
      runtimeData: MENU_ROWS,
      status: "success",
    };
    const grouped = catalogBoundRows(
      {
        ...BINDING,
        query: {
          queries: [
            {
              where: { id: "w", op: "and", items: [] },
              groupBy: [["f-label"]],
              aggregates: [{ fn: "count", as: "n" }],
            },
          ],
          values: {},
          loaded: { complete: false },
        },
      } as never,
      [PAGES as never, api as never],
    )!;
    expect(grouped.view?.complete).not.toBe(true);
    // (MEDIUM 2 — a Pages user column of type Page reads the Pages rows themselves.)
    const pages = {
      ...PAGES,
      schema: [
        ...PAGES.schema,
        { id: "f-related", key: "related", type: "page" },
      ],
      mockData: [
        { ...PAGES.mockData[0], related: "project:page:about" },
        PAGES.mockData[1],
      ],
    };
    const own = catalogBoundRows(
      { collectionId: "data:collection:pages", fieldMap: {} } as never,
      [pages as never],
    )!;
    expect(own.map((row) => row.values.name)).toEqual(["Home", "About"]);
    expect(own.missingPages).toBeUndefined();
    expect(own[0]!.values["related.route"]).toBe("/about");
  });

  it("연결의 보기가 Page 열 너머 페이지 이름으로 거른다 (`[page, name]` — 실행 경로)", () => {
    const rows = catalogBoundRows(
      {
        ...BINDING,
        query: {
          queries: [
            {
              where: {
                id: "w",
                op: "and",
                items: [
                  {
                    id: "c",
                    fields: [["f-menu", "f-pages-name"]],
                    op: "equals",
                    value: "About",
                  },
                ],
              },
            },
          ],
          values: {},
        },
      } as never,
      [PAGES as never, MENU as never],
    )!;
    expect(rows.map((row) => row.values.label)).toEqual(["Us"]);
    expect(rows.view?.broken).toEqual([]);
  });
});
