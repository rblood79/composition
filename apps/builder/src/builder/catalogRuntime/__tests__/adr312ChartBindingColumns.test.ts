import { describe, expect, it } from "vitest";
import { reconcileChartRoles } from "@composition/rendering";
import type { DataBindingRef } from "../../../../../../packages/shared/src/catalog/document/types";
import {
  chartBindingColumns,
  chartPanelSourceColumns,
} from "../chartRoleReconcile";

/**
 * ADR-312 F14 · G6 — Chart 가 읽는 행의 열 = 보기 사슬의 결과 schema. 묶고 합친 보기를 연결하면 결과 행에 원본 열
 * (`points`) 이 없고 집계 이름 (`total`) 이 있다 — 원본 schema 로 맞추면 빈 차트였다 (리뷰 round 1 h2). 결과에만
 * 있는 집계 열은 필드 색인에 등록되지 않아 key 로 저장한다 (Phase 0).
 */
const COLLECTION = "data:collection:tasks";
const entries: Record<string, unknown> = {
  [COLLECTION]: {
    kind: "collection",
    id: COLLECTION,
    name: "Tasks",
    schema: [
      { id: "f-status", key: "status", type: "string" },
      { id: "f-date", key: "date", type: "date" },
      { id: "f-points", key: "points", type: "number" },
    ],
    mockData: [],
    useMockData: true,
  },
  "project:view:by-status": {
    kind: "view",
    id: "project:view:by-status",
    name: "By status",
    source: { collectionId: COLLECTION },
    groupBy: [["f-status"]],
    aggregates: [{ fn: "sum", field: ["f-points"], as: "total" }],
  },
};
const reader = { getEntry: (id: string) => entries[id] } as never;
const binding = (extra: Partial<DataBindingRef> = {}): DataBindingRef =>
  ({ collectionId: COLLECTION, fieldMap: {}, ...extra }) as DataBindingRef;

describe("ADR-312 — Chart 연결의 원천 열 (`chartBindingColumns`)", () => {
  it("보기 없음 — 컬렉션 schema (id 있는 열)", () => {
    expect(chartBindingColumns(reader, binding())).toEqual([
      { key: "status", id: "f-status", type: "string", auto: 2 },
      { key: "date", id: "f-date", type: "date", auto: 3 },
      { key: "points", id: "f-points", type: "number", auto: 0 },
    ]);
  });

  it("묶고 합친 공유 보기 — 묶음 열 + 집계 이름 (key 로) → 값 역할이 `total`", () => {
    const columns = chartBindingColumns(
      reader,
      binding({ viewId: "project:view:by-status" as never }),
    )!;
    expect(columns).toEqual([
      { key: "status", id: "f-status", type: "string", auto: 2 },
      { key: "total", type: "number", auto: 0 },
    ]);
    expect(
      reconcileChartRoles({
        props: {
          chartType: "bar",
          dimension: "#f-status",
          metric: "#f-points",
        },
        columns,
      }),
    ).toEqual({ metric: "total" });
  });

  it("없는 컬렉션 — undefined (맞추지 않는다)", () => {
    expect(
      chartBindingColumns(reader, {
        collectionId: "data:collection:none",
        fieldMap: {},
      } as never),
    ).toBeUndefined();
  });
});

// ADR-328 Phase 5 live (2026-12-03) — 패널의 `elementId` 는 record identity 라 그것으로 노드를 찾으면 늘 없었다:
//   보기에 연결한 Chart 의 열 선택지 (역할 칸 · 레이어 값 필드) 가 컬렉션 필드 (`#id`) 였다.
describe("Design 패널의 원천 열 (`chartPanelSourceColumns`)", () => {
  const NODE = "project:node:chart";
  const IDENTITY = `project:node:body/${NODE}::${NODE}`;
  const workspace = (nodeBinding: DataBindingRef | undefined) => ({
    root: {
      domInputs: {
        get: (id: string) => (id === IDENTITY ? { sourceId: NODE } : undefined),
      },
    },
    runtime: {
      graph: {
        getEntry: (id: string) =>
          id === NODE
            ? { kind: "node", id: NODE, binding: nodeBinding }
            : entries[id],
      } as never,
    },
  });

  it("record identity → 그 노드의 연결 — 묶고 합친 보기면 결과 열 (집계 열은 key)", () => {
    expect(
      chartPanelSourceColumns(
        workspace(binding({ viewId: "project:view:by-status" as never })),
        IDENTITY,
      ),
    ).toEqual([
      { key: "status", id: "f-status", type: "string", auto: 2 },
      { key: "total", type: "number", auto: 0 },
    ]);
  });

  it("연결 없는 Chart — undefined (표본 행의 열)", () => {
    expect(
      chartPanelSourceColumns(workspace(undefined), IDENTITY),
    ).toBeUndefined();
  });
});

// ADR-355 결정 12 · 사용자 결정 9 (a) — 표의 선언이 자동 지정의 자리를 정한다.
describe("ADR-355 — 선언에서 읽은 자동 지정의 자리", () => {
  it("참조로 읽은 필드의 합은 늘 비어 있어 고르지 않는다", () => {
    const columns = chartBindingColumns(
      {
        getEntry: (id: string) =>
          id === "v"
            ? {
                kind: "view",
                id,
                name: id,
                source: { collectionId: "c" },
                groupBy: [["f-s"]],
                aggregates: [
                  { fn: "sum", field: ["f-team", "t-size"], as: "sizes" },
                  { fn: "sum", field: ["f-n"], as: "total" },
                ],
              }
            : {
                kind: "collection",
                id,
                name: id,
                mockData: [],
                schema: [
                  { id: "f-s", key: "s", type: "string" },
                  { id: "f-team", key: "team", type: "reference" },
                  { id: "f-n", key: "n", type: "number" },
                ],
              },
      } as never,
      { collectionId: "c", fieldMap: {}, viewId: "v" } as never,
    )!;
    expect(columns.map(({ key, auto }) => [key, auto])).toEqual([
      ["s", 2],
      ["sizes", "avoid"],
      ["total", 0],
    ]);
  });

  const columnsOf = (
    schema: readonly Record<string, unknown>[],
    extra: Record<string, unknown> = {},
    view?: Record<string, unknown>,
  ) =>
    chartBindingColumns(
      {
        getEntry: (id: string) =>
          id === "v"
            ? {
                kind: "view",
                id,
                name: id,
                source: { collectionId: "c" },
                ...view,
              }
            : {
                kind: "collection",
                id,
                name: id,
                schema,
                mockData: [],
                ...extra,
              },
      } as never,
      {
        collectionId: "c",
        fieldMap: {},
        ...(view ? { viewId: "v" } : {}),
      } as never,
    )!;
  const autos = (columns: ReturnType<typeof columnsOf>) =>
    Object.fromEntries(columns.map(({ key, auto }) => [key, auto]));

  it("key · 식별자 · 감사 · 숨김 · 이메일 · 주소는 고르지 않고, 나머지는 선언의 순서", () => {
    const schema = [
      { id: "a", key: "no", type: "number" },
      { id: "b", key: "badge", type: "string", role: "identifier" },
      { id: "c", key: "madeAt", type: "date", role: "audit" },
      { id: "d", key: "inner", type: "number", visibility: "hidden" },
      { id: "e", key: "mail", type: "string", format: "email" },
      {
        id: "f",
        key: "status",
        type: "string",
        options: [{ value: "x", label: "X" }],
      },
      { id: "g", key: "name", type: "string" },
      { id: "h", key: "memo", type: "string" },
      { id: "i", key: "day", type: "date" },
      { id: "j", key: "org", type: "reference" },
      { id: "k", key: "amount", type: "number" },
      { id: "l", key: "rate", type: "number", aggregate: "none" },
    ];
    expect(
      autos(columnsOf(schema, { keyField: "a", titleField: "g" })),
    ).toEqual({
      no: "avoid",
      badge: "avoid",
      madeAt: "avoid",
      inner: "avoid",
      mail: "avoid",
      status: 0,
      name: 1,
      memo: 2,
      day: 3,
      org: 4,
      amount: 0,
      rate: 1,
    });
  });

  it("key 를 선언하지 않은 표 (API) 는 `id`, 없으면 `key` 라는 열이 key 다 — `value` 는 값 열이다", () => {
    const number = (key: string) => ({ id: `f-${key}`, key, type: "number" });
    expect(
      autos(columnsOf([number("id"), number("key"), number("value")])),
    ).toEqual({
      id: "avoid",
      key: 0,
      value: 0,
    });
    expect(autos(columnsOf([number("key"), number("value")]))).toEqual({
      key: "avoid",
      value: 0,
    });
  });

  it("작성자가 key 로 묶은 보기에서는 그 열을 맨 뒤로 고를 수 있다", () => {
    const columns = columnsOf(
      [
        { id: "f-id", key: "id", type: "string" },
        { id: "f-n", key: "n", type: "number" },
      ],
      { keyField: "f-id" },
      {
        groupBy: [["f-id"]],
        aggregates: [{ fn: "sum", field: ["f-n"], as: "total" }],
      },
    );
    expect(autos(columns)).toEqual({ id: 6, total: 0 });
    expect(
      reconcileChartRoles({ props: { chartType: "bar" }, columns }),
    ).toEqual({
      dimension: "#f-id",
      metric: "total",
    });
  });
});
