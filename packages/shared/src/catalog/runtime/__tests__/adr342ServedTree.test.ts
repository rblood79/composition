import { describe, expect, it } from "vitest";
import type { CatalogBoundRow } from "../../resolution/resolver";
import { catalogBoundRows } from "../dataBinding";

/**
 * ADR-342 §4.3 · §4.4 — 서버가 부모별 자식을 답하는 계층의 행. 기대값은 손으로 적었다.
 * 맨 위 E (자식 있음) · X (잎) — E 아래 M1 (자식 있음) · M2 (잎).
 */
const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  {
    id: "f-parent",
    key: "parent",
    type: "string",
    reference: {
      collectionId: "parts",
      keyField: "f-id",
      hierarchy: {
        name: "assembly",
        kind: "containment",
        hasChildren: "f-kids",
      },
    },
  },
  { id: "f-kids", key: "hasKids", type: "boolean" },
];
const top = [
  { id: "E", name: "E", parent: null, hasKids: true },
  { id: "X", name: "X", parent: null, hasKids: false },
];
const underE = [
  { id: "M1", name: "M1", parent: "E", hasKids: true },
  { id: "M2", name: "M2", parent: "E", hasKids: false },
];
const BINDING = {
  collectionId: "parts",
  fieldMap: {
    parentId: "data:field:f-parent",
    value: "data:field:f-id",
  },
} as never;
const read = (
  children: Map<string, readonly unknown[]>,
  expanded: "all" | string[],
  extra: Record<string, unknown> = {},
) =>
  catalogBoundRows(
    BINDING,
    [
      {
        id: "parts",
        name: "Parts",
        schema: SCHEMA,
        mockData: top,
        useMockData: true,
      },
    ] as never,
    "items",
    100,
    0,
    { tree: { expanded, served: { children } }, ...extra } as never,
  ) as unknown as CatalogBoundRow[] & { total?: number };

const shape = (rows: readonly CatalogBoundRow[]): unknown[] =>
  rows.map((row) => [
    row.key,
    row.tree?.depth,
    row.tree?.parent,
    row.tree?.expanded,
    row.children?.map((child) => child.key),
  ]);

describe("ADR-342 — 서버가 자식을 답하는 계층의 행", () => {
  it("펼치지 않은 부모는 자리표시 자식 하나로 화살표를 낸다 · 잎은 낸 것이 없다", () => {
    const rows = read(new Map(), []);
    expect(shape(rows)).toEqual([
      ["E", 0, true, false, ["E/collapsed"]],
      ["X", 0, false, false, undefined],
    ]);
  });

  it("펼치고 답이 왔으면 자식 행 (깊이 1) — 그 자식의 자식은 아직 자리표시", () => {
    const rows = read(new Map([["E", underE]]), ["E"]);
    expect(shape(rows)).toEqual([
      ["E", 0, true, true, ["M1", "M2"]],
      ["X", 0, false, false, undefined],
    ]);
    expect(shape(rows[0]!.children!)).toEqual([
      ["M1", 1, true, false, ["M1/collapsed"]],
      ["M2", 1, false, false, undefined],
    ]);
  });

  it("펼쳤지만 답이 아직 없으면 자리표시 그대로 (행을 만들어 내지 않는다)", () => {
    const rows = read(new Map(), ["E"]);
    expect(shape(rows)[0]).toEqual(["E", 0, true, false, ["E/collapsed"]]);
  });

  it("서버가 빈 답을 주면 그 행은 잎이다 (자식 유무 표시와 달라도 답이 이긴다)", () => {
    const rows = read(new Map([["E", []]]), ["E"]);
    expect(shape(rows)[0]).toEqual(["E", 0, false, false, undefined]);
  });

  it("행 값은 그대로 (이 층은 거르거나 줄 세우지 않는다 — 서버의 답이 그대로)", () => {
    const rows = read(new Map([["E", underE]]), "all", {
      sorts: [{ key: "name", direction: "descending" }],
      search: { text: "zzz", keys: ["name"] },
    });
    expect(rows.map((row) => row.key)).toEqual(["E", "X"]);
    expect(rows[0]!.children!.map((row) => row.key)).toEqual(["M1", "M2"]);
  });

  it("`expanded: all` 은 답 있는 부모를 모두 펼친다", () => {
    const rows = read(new Map([["E", underE]]), "all");
    expect(rows[0]!.tree?.expanded).toBe(true);
    expect(rows[0]!.children!.map((row) => row.key)).toEqual(["M1", "M2"]);
  });

  it("`served` 가 없으면 지금 계층 (로컬 색인) 그대로", () => {
    const rows = catalogBoundRows(
      BINDING,
      [
        {
          id: "parts",
          name: "Parts",
          schema: SCHEMA,
          mockData: [...top, ...underE],
          useMockData: true,
        },
      ] as never,
      "items",
      100,
      0,
      { tree: { expanded: "all" } } as never,
    ) as unknown as CatalogBoundRow[];
    // parent field names E for M1 · M2 — they stand under E.
    expect(rows.map((row) => row.key)).toEqual(["E", "X"]);
    expect(rows[0]!.children!.map((row) => row.key)).toEqual(["M1", "M2"]);
  });
});
