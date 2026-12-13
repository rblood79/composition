/**
 * ADR-341 Phase 6 — AI 도구 전달. `get_collection` 은 필드가 정의한 뜻 (선택지 · 형식 · 단위 · 집계 · 역할 ·
 * 표시 범위) 과 표의 제목 필드를 싣고 (선언 없는 표는 지금과 같다 — HC6), 표 생성 spec 은 선택지 · 형식 · 역할을
 * 받아 샘플 행이 선택지 안의 값만 쓴다.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fieldMeaningProblem } from "../../../../../../packages/shared/src/catalog/document/fieldMeaningValues";
import { useDataStore } from "../../../builder/stores/data";
import type { DataTable } from "../../../types/builder/data.types";
import type { ToolTranslate } from "../../../types/integrations/ai.types";
import {
  TableSpecSchema,
  generateSampleRows,
  tableSpecToSchema,
  validateSampleRows,
  type TableSpec,
} from "../data/tableSpec";
import { getCollectionTool } from "./getCollection";

vi.mock("./aiToolReadModel", () => ({
  getAiToolReadModel: () => ({
    elements: [],
    elementsById: new Map(),
    childrenByParent: new Map(),
    state: {},
  }),
}));

const t: ToolTranslate = (key) => key;

const table = (extra: Partial<DataTable> = {}): DataTable => ({
  id: "orders",
  name: "Orders",
  project_id: "p1",
  schema: [
    { id: "f_no", key: "no", type: "string", role: "identifier" },
    { id: "f_title", key: "title", type: "string" },
    {
      id: "f_status",
      key: "status",
      type: "string",
      options: [
        { value: "OPEN", label: "접수", tone: "informative" },
        { value: "DONE", tone: "positive", inactive: true },
      ],
    },
    {
      id: "f_amount",
      key: "amount",
      type: "number",
      numberFormat: { style: "currency", currency: "KRW" },
      aggregate: "sum",
      visibility: "list",
      filterable: true,
    },
    { id: "f_plain", key: "plain", type: "string" },
  ],
  mockData: [{ no: "A-1", title: "t", status: "OPEN", amount: 1, plain: "x" }],
  useMockData: true,
  ...extra,
});

beforeEach(() => {
  useDataStore.setState({ collections: new Map(), apiEndpoints: new Map() });
});

describe("get_collection — 필드의 뜻", () => {
  it("선택지 · 형식 · 집계 · 역할 · 표시 범위와 표의 제목 필드를 싣는다", async () => {
    useDataStore.setState({ collections: new Map([["orders", table()]]) });
    const result = await getCollectionTool.execute(
      { collectionId: "orders" },
      t,
    );
    expect(result.success).toBe(true);
    const data = result.data as {
      schema: Record<string, unknown>[];
      titleField?: string;
    };
    const byKey = Object.fromEntries(data.schema.map((f) => [f.key, f]));
    expect(byKey.status.options).toEqual([
      { value: "OPEN", label: "접수", tone: "informative" },
      { value: "DONE", tone: "positive", inactive: true },
    ]);
    expect(byKey.amount).toMatchObject({
      numberFormat: { style: "currency", currency: "KRW" },
      aggregate: "sum",
      visibility: "list",
      filterable: true,
    });
    expect(byKey.no.role).toBe("identifier");
    expect(data.titleField).toBe("title");
  });

  it("선언이 없는 필드는 키가 늘지 않는다 (HC6)", async () => {
    useDataStore.setState({ collections: new Map([["orders", table()]]) });
    const result = await getCollectionTool.execute(
      { collectionId: "orders" },
      t,
    );
    const plain = (
      result.data as { schema: Record<string, unknown>[] }
    ).schema.find((f) => f.key === "plain")!;
    expect(Object.keys(plain).sort()).toEqual(["id", "key", "type"]);
  });

  it("선택지는 상한 100 이 그대로 응답 상한이다", async () => {
    const many = Array.from({ length: 100 }, (_, i) => ({ value: `V${i}` }));
    useDataStore.setState({
      collections: new Map([
        [
          "orders",
          table({
            schema: [{ id: "f_s", key: "s", type: "string", options: many }],
          }),
        ],
      ]),
    });
    const result = await getCollectionTool.execute(
      { collectionId: "orders" },
      t,
    );
    const field = (result.data as { schema: { options: unknown[] }[] })
      .schema[0];
    expect(field.options).toHaveLength(100);
  });
});

describe("표 생성 spec — 선택지 · 형식 · 역할", () => {
  const spec: TableSpec = {
    name: "Orders",
    sampleCount: 8,
    fields: [
      { key: "no", type: "string", role: "identifier" },
      {
        key: "status",
        type: "string",
        options: [
          { value: "OPEN", label: "접수", tone: "informative" },
          { value: "WORKING" },
          { value: "DONE", tone: "positive" },
        ],
      },
      { key: "level", type: "number", options: [{ value: 3 }, { value: 1 }] },
      {
        key: "amount",
        type: "number",
        numberFormat: {
          style: "currency",
          currency: "KRW",
          maximumFractionDigits: 0,
        },
      },
    ],
  };

  it("선택지가 있는 필드의 샘플 행은 선택지 값만 쓰고 (숫자는 숫자로) 검증기가 통과시킨다", () => {
    const parsed = TableSpecSchema.parse(spec);
    const rows = generateSampleRows(parsed, { collections: [] });
    expect(
      rows.every((r) =>
        ["OPEN", "WORKING", "DONE"].includes(r.status as string),
      ),
    ).toBe(true);
    expect(rows.every((r) => r.level === 3 || r.level === 1)).toBe(true);
    expect(validateSampleRows(parsed, rows, { collections: [] })).toEqual([]);
  });

  it("스키마로 옮길 때 선택지 · 형식 · 역할이 문서 검증을 통과하는 모양으로 간다", () => {
    const schema = tableSpecToSchema(TableSpecSchema.parse(spec));
    const status = schema.find((f) => f.key === "status")!;
    expect(status.options?.[0]).toEqual({
      value: "OPEN",
      label: "접수",
      tone: "informative",
    });
    expect(schema.find((f) => f.key === "no")?.role).toBe("identifier");
    for (const field of schema)
      expect(
        fieldMeaningProblem(field as never, schema as never),
      ).toBeUndefined();
  });

  it.each([
    ["타입과 다른 값", { key: "a", type: "string", options: [{ value: 1 }] }],
    [
      "값 중복",
      { key: "a", type: "string", options: [{ value: "x" }, { value: "x" }] },
    ],
    [
      "값과 겹치는 라벨",
      {
        key: "a",
        type: "string",
        options: [{ value: "x" }, { value: "y", label: "x" }],
      },
    ],
    [
      "101 개",
      {
        key: "a",
        type: "string",
        options: Array.from({ length: 101 }, (_, i) => ({ value: `v${i}` })),
      },
    ],
    [
      "currency 없는 통화 형식",
      { key: "a", type: "number", numberFormat: { style: "currency" } },
    ],
    [
      "통화 코드만 있는 형식",
      { key: "a", type: "number", numberFormat: { currency: "USD" } },
    ],
    [
      "최소 자릿수가 최대보다 큼",
      {
        key: "a",
        type: "number",
        numberFormat: { minimumFractionDigits: 3, maximumFractionDigits: 1 },
      },
    ],
    ["빈 형식", { key: "a", type: "number", numberFormat: {} }],
    [
      "숫자 아닌 필드의 형식",
      { key: "a", type: "string", numberFormat: { style: "percent" } },
    ],
    [
      "선택지가 있는 일련번호",
      {
        key: "a",
        type: "string",
        role: "identifier",
        options: [{ value: "x" }],
      },
    ],
  ])("거절 — %s", (_name, field) => {
    expect(
      TableSpecSchema.safeParse({ name: "X", fields: [field] }).success,
    ).toBe(false);
  });
});
