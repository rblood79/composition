import { describe, expect, it } from "vitest";
import type { CatalogBoundRow } from "../../resolution/resolver";
import { catalogBoundRows } from "../dataBinding";
import type { CatalogRowSlices } from "../tableRowSlices";
import {
  catalogTreeAggregateRows,
  catalogTreeScopeHolds,
} from "../treeAggregateScope";

/**
 * ADR-342 Decision 1 · 2 · 3 (breakdown §3) — the hierarchy E ─ M1 ─ P1 · P2, E ─ M2. Expected
 * numbers are written by hand from the breakdown's two tables, not read off the code.
 */
const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-parent", key: "parent", type: "string" },
  { id: "f-kind", key: "kind", type: "string" },
  { id: "f-weight", key: "weight", type: "number" },
];
const rows = (weights: (number | null)[]) =>
  [
    ["E", null, "assembly"],
    ["M1", "E", "assembly"],
    ["P1", "M1", "part"],
    ["P2", "M1", "part"],
    ["M2", "E", "part"],
  ].map(([id, parent, kind], at) => ({
    id,
    name: id,
    parent,
    kind,
    weight: weights[at],
  }));
// 데이터 가 — the parent holds the sum of its children. 데이터 나 — a parent's cell is empty.
const A = rows([100, 60, 40, 20, 40]);
const B = rows([null, null, 40, 20, 40]);
const collection = (mockData: unknown[]) =>
  [
    {
      id: "parts",
      name: "Parts",
      schema: SCHEMA,
      mockData,
      useMockData: true,
    },
  ] as never;
const BINDING = {
  collectionId: "parts",
  fieldMap: { parentId: "data:field:f-parent" },
} as never;
const weight = (
  tree: "leaves" | "top" | "all",
): NonNullable<CatalogRowSlices["totals"]> => [
  { key: "weight", fn: "sum", tree },
];
const totalOf = (
  data: unknown[],
  tree: "leaves" | "top" | "all",
  search?: string,
) => {
  const out = catalogBoundRows(BINDING, collection(data), "items", 100, 0, {
    tree: { expanded: "all" },
    totals: weight(tree),
    ...(search ? { search: { text: search, keys: ["name"] } } : {}),
  }) as unknown as { totals: Record<string, unknown> };
  return out.totals.weight;
};

describe("ADR-342 Decision 1 — 합계 범위 (§3 표)", () => {
  it("데이터 가 · 조건 없음: all 260 · top 100 · leaves 100", () => {
    expect(totalOf(A, "all")).toBe(260);
    expect(totalOf(A, "top")).toBe(100);
    expect(totalOf(A, "leaves")).toBe(100);
  });
  it("데이터 나 · 조건 없음: all 100 · top 0 · leaves 100", () => {
    expect(totalOf(B, "all")).toBe(100);
    expect(totalOf(B, "top")).toBe(0);
    expect(totalOf(B, "leaves")).toBe(100);
  });
  it("데이터 가 · 조건이 P1 만 맞음: 길로 남은 E · M1 은 더하지 않는다 (사용자 결정 2)", () => {
    expect(totalOf(A, "all", "P1")).toBe(40);
    expect(totalOf(A, "top", "P1")).toBe(0);
    expect(totalOf(A, "leaves", "P1")).toBe(40);
  });
  it("데이터 가 · 조건이 M1 만 맞음: M1 은 맨 아래가 아니라 leaves 0", () => {
    expect(totalOf(A, "all", "M1")).toBe(60);
    expect(totalOf(A, "top", "M1")).toBe(0);
    expect(totalOf(A, "leaves", "M1")).toBe(0);
  });
});

describe("ADR-342 Decision 2 — 부모 행의 하위 집계", () => {
  const read = (
    data: unknown[],
    tree: "leaves" | "top" | "all",
    show = true,
  ) => {
    const out = catalogBoundRows(BINDING, collection(data), "items", 100, 0, {
      tree: {
        expanded: "all",
        ...(show
          ? {
              parentAggregates: [{ key: "weight", fn: "sum" as const, tree }],
            }
          : {}),
      },
    })!;
    const flat: CatalogBoundRow[] = [];
    const visit = (row: CatalogBoundRow) => {
      flat.push(row);
      row.children?.forEach(visit);
    };
    out.forEach(visit);
    return Object.fromEntries(
      flat.map((row) => [
        row.key,
        [row.values.weight ?? null, row.tree?.reference ?? null] as const,
      ]),
    );
  };
  it("leaves: M1 = 60 · E = 100 참고, 값이 있는 자식 칸은 그대로", () => {
    const got = read(B, "leaves");
    expect(got.E).toEqual([100, ["weight"]]);
    expect(got.M1).toEqual([60, ["weight"]]);
    expect(got.P1).toEqual([40, null]);
    expect(got.M2).toEqual([40, null]);
  });
  it("top: E = 직계 자식 (M1 은 비어 있다 · M2 40) 40", () => {
    expect(read(B, "top").E).toEqual([40, ["weight"]]);
  });
  it("all: E = 모든 후손 100", () => {
    expect(read(B, "all").E).toEqual([100, ["weight"]]);
  });
  it("값이 있는 부모 칸 (데이터 가) 은 덮지 않는다 (HC7)", () => {
    const got = read(A, "leaves");
    expect(got.E).toEqual([100, null]);
    expect(got.M1).toEqual([60, null]);
  });
  it("스위치를 끄면 빈 칸 그대로", () => {
    const got = read(B, "leaves", false);
    expect(got.E).toEqual([null, null]);
  });
  it("조건이 걸리면 맞은 후손만 읽는다 — P1 만 맞은 가지의 M1 = 40", () => {
    const out = catalogBoundRows(BINDING, collection(B), "items", 100, 0, {
      tree: {
        expanded: "all",
        parentAggregates: [{ key: "weight", fn: "sum", tree: "leaves" }],
      },
      search: { text: "P1", keys: ["name"] },
    })!;
    const m1 = out[0]!.children![0]!;
    expect(m1.key).toBe("M1");
    expect(m1.values.weight).toBe(40);
  });
});

describe("ADR-342 Decision 3 — 묶음 집계의 범위", () => {
  const grouped = (data: unknown[], tree: "leaves" | "top" | "all") => {
    const out = catalogBoundRows(BINDING, collection(data), "items", 100, 0, {
      groups: {
        keys: ["kind"],
        aggregates: [{ key: "weight", fn: "sum", tree }],
        expanded: [],
      },
    })!;
    return Object.fromEntries(
      out.map((row) => [
        row.values.kind as string,
        [row.values.weight, row.group?.count] as const,
      ]),
    );
  };
  it("묶음 행 수는 모든 단계의 행 (assembly E · M1 = 2 · part P1 · P2 · M2 = 3)", () => {
    expect(grouped(A, "all")).toEqual({
      assembly: [160, 2],
      part: [100, 3],
    });
  });
  it("leaves: 묶음 안에서도 원본 계층의 맨 아래만 — assembly 0 · part 100", () => {
    expect(grouped(A, "leaves")).toEqual({
      assembly: [0, 2],
      part: [100, 3],
    });
  });
  it("top: 부모가 없는 행만 — assembly 100 (E) · part 0", () => {
    expect(grouped(A, "top")).toEqual({
      assembly: [100, 2],
      part: [0, 3],
    });
  });
});

describe("ADR-342 Decision 1 · 3 — 묶은 계층의 합계 행", () => {
  const totalOfGrouped = (tree: "leaves" | "top" | "all", search?: string) =>
    (
      catalogBoundRows(BINDING, collection(A), "items", 100, 0, {
        groups: { keys: ["kind"], aggregates: [], expanded: [] },
        totals: weight(tree),
        ...(search ? { search: { text: search, keys: ["name"] } } : {}),
      }) as unknown as { totals: Record<string, unknown> }
    ).totals.weight;
  it("묶는 동안에도 합계 행은 범위를 읽는다 — leaves 100 · top 100 · all 260", () => {
    expect(totalOfGrouped("leaves")).toBe(100);
    expect(totalOfGrouped("top")).toBe(100);
    expect(totalOfGrouped("all")).toBe(260);
  });
  it("조건이 걸리면 맞은 행만 — P1 만 맞으면 leaves 40 · top 0", () => {
    expect(totalOfGrouped("leaves", "P1")).toBe(40);
    expect(totalOfGrouped("top", "P1")).toBe(0);
  });
});

describe("ADR-342 — 범위 함수 하나", () => {
  const shape = {
    roots: [0],
    children: [
      [1, 4],
      [2, 3],
    ] as number[][],
  };
  const sparse = [shape.children[0], shape.children[1]] as never;
  void sparse;
  it("catalogTreeScopeHolds: leaves · top · all", () => {
    expect(catalogTreeScopeHolds("leaves", { top: false, leaf: true })).toBe(
      true,
    );
    expect(catalogTreeScopeHolds("leaves", { top: true, leaf: false })).toBe(
      false,
    );
    expect(catalogTreeScopeHolds("top", { top: true, leaf: false })).toBe(true);
    expect(catalogTreeScopeHolds("all", { top: false, leaf: false })).toBe(
      true,
    );
  });
  it("catalogTreeAggregateRows: 통과 행 · 가지", () => {
    const children: (number[] | undefined)[] = [];
    children[0] = [1, 4];
    children[1] = [2, 3];
    const tree = { roots: [0], children };
    expect(catalogTreeAggregateRows(tree, 5, undefined, "leaves")).toEqual([
      2, 3, 4,
    ]);
    expect(catalogTreeAggregateRows(tree, 5, undefined, "top")).toEqual([0]);
    expect(
      catalogTreeAggregateRows(tree, 5, (index) => index !== 3, "leaves"),
    ).toEqual([2, 4]);
    expect(catalogTreeAggregateRows(tree, 5, undefined, "leaves", 1)).toEqual([
      2, 3,
    ]);
    expect(catalogTreeAggregateRows(tree, 5, undefined, "top", 0)).toEqual([
      1, 4,
    ]);
    expect(catalogTreeAggregateRows(tree, 5, undefined, "all", 0)).toEqual([
      1, 2, 3, 4,
    ]);
  });
});
