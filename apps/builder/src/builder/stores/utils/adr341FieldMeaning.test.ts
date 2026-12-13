/**
 * ADR-341 Phase 1 (G1) — 필드 의미 정의가 편집 경로를 잃지 않고 지난다.
 *
 * - 적용기: 새 속성의 patch · inverse 왕복, 표의 `titleField` 설정 · 해제
 * - 딸린 값: 제목 필드 · 단위 필드 삭제, 객체 필드의 하위 필드 삭제, 타입 변경이 맞지 않는 속성을
 *   지움, 선택지 값 변경이 mock 행을 고침 (API 행은 그대로) — 모두 inverse 가 되살린다
 * - zod: AI 경로 (`DataOpSchema.parse`) 가 새 속성을 지우지 않는다
 * - diff: `collectionUpdateToOps` 가 새 속성 · `titleField` 를 op 로 낸다
 */
import { describe, expect, it } from "vitest";
import { DataOpSchema, type DataOp } from "@composition/shared";
import type { DataTable } from "../../../types/builder/data.types";
import { reduceDataOps } from "./dataChange";
import { collectionUpdateToOps } from "./dataChangeDiff";

const parts = (): DataTable => ({
  id: "c1",
  name: "Parts",
  project_id: "p",
  schema: [
    { id: "f_name", key: "name", type: "string" },
    {
      id: "f_status",
      key: "status",
      type: "string",
      options: [
        { value: "A", label: "사용 가능", tone: "positive" },
        { value: "F", label: "사용 불가", tone: "negative" },
      ],
    },
    {
      id: "f_qty",
      key: "qty",
      type: "number",
      unit: { fieldId: "f_uom" },
      aggregate: "sum",
      numberFormat: { maximumFractionDigits: 1 },
    },
    { id: "f_uom", key: "uom", type: "string" },
    {
      id: "f_site",
      key: "site",
      type: "object",
      titleField: "f_site_name",
      children: [
        { id: "f_site_code", key: "code", type: "string" },
        { id: "f_site_name", key: "name", type: "string" },
      ],
    },
    {
      id: "f_tags",
      key: "tags",
      type: "array",
      options: [{ value: "A" }, { value: "B" }],
    },
  ],
  mockData: [
    { name: "a", status: "A", qty: 1, uom: "kg", tags: ["A", "B"] },
    { name: "b", status: "F", qty: 2, uom: "EA", tags: ["B"] },
  ],
  runtimeData: [{ name: "rt", status: "A" }],
  useMockData: true,
  titleField: "f_name",
});

const seed = () => new Map<string, DataTable>([["c1", parts()]]);
const strip = (m: Map<string, DataTable>) =>
  [...m.values()].map(
    ({ runtimeData: _r, updated_at: _u, created_at: _c, ...rest }) => rest,
  );
/** ops → inverse = 원상, inverse 의 inverse = forward (runtimeData 는 메모리 전용이라 제외). */
function roundTrip(ops: DataOp[], before = seed()) {
  const forward = reduceDataOps(before, ops, { projectId: "p" });
  const back = reduceDataOps(forward.collections, forward.inverse, {
    projectId: "p",
  });
  expect(strip(back.collections)).toEqual(strip(before));
  const again = reduceDataOps(back.collections, back.inverse, {
    projectId: "p",
  });
  expect(strip(again.collections)).toEqual(strip(forward.collections));
  return forward.collections.get("c1")!;
}
const field = (table: DataTable, id: string) =>
  table.schema.find((item) => item.id === id)!;

describe("ADR-341 Phase 1 — 필드 의미 정의의 편집 경로", () => {
  it("새 속성 patch · inverse 왕복 (설정 · 바꿈 · 지움)", () => {
    const table = roundTrip([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_name",
        patch: { role: "identifier", visibility: "detail", filterable: false },
      },
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_qty",
        patch: { aggregate: "none", numberFormat: null, unit: { text: "kg" } },
      },
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_status",
        patch: {
          options: [
            { value: "A", label: "사용 가능", color: "yellow" },
            { value: "F", label: "사용 불가", tone: "negative" },
            { value: "H", label: "폐기", inactive: true },
          ],
        },
      },
    ]);
    expect(field(table, "f_name")).toMatchObject({
      role: "identifier",
      visibility: "detail",
      filterable: false,
    });
    expect(field(table, "f_qty")).toEqual({
      id: "f_qty",
      key: "qty",
      type: "number",
      unit: { text: "kg" },
      aggregate: "none",
    });
    expect(field(table, "f_status").options).toHaveLength(3);
  });

  it("표의 titleField 설정 · 해제 왕복", () => {
    expect(
      roundTrip([
        {
          op: "update_collection",
          collectionId: "c1",
          patch: { titleField: "f_status" },
        },
      ]).titleField,
    ).toBe("f_status");
    expect(
      roundTrip([
        {
          op: "update_collection",
          collectionId: "c1",
          patch: { titleField: null },
        },
      ]).titleField,
    ).toBeUndefined();
  });

  it("제목 필드를 지우면 titleField 가 빠지고 inverse 가 필드 · 제목 순으로 되살린다", () => {
    const table = roundTrip([
      { op: "remove_field", collectionId: "c1", fieldId: "f_name" },
    ]);
    expect(table.titleField).toBeUndefined();
    const forward = reduceDataOps(
      seed(),
      [{ op: "remove_field", collectionId: "c1", fieldId: "f_name" }],
      { projectId: "p" },
    );
    expect(forward.inverse.map((op) => op.op)).toEqual([
      "add_field",
      "update_collection",
    ]);
  });

  it("단위 필드를 지우거나 글자가 아니게 바꾸면 읽는 필드의 unit 이 빠진다 (inverse 가 되살림)", () => {
    expect(
      field(
        roundTrip([
          { op: "remove_field", collectionId: "c1", fieldId: "f_uom" },
        ]),
        "f_qty",
      ).unit,
    ).toBeUndefined();
    expect(
      field(
        roundTrip([
          {
            op: "update_field",
            collectionId: "c1",
            fieldId: "f_uom",
            patch: { type: "number" },
          },
        ]),
        "f_qty",
      ).unit,
    ).toBeUndefined();
  });

  it("객체 필드의 하위 필드를 지우면 그 필드의 titleField 가 빠진다", () => {
    const table = roundTrip([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_site",
        patch: {
          children: [{ id: "f_site_code", key: "code", type: "string" }],
        },
      },
    ]);
    expect(field(table, "f_site").titleField).toBeUndefined();
  });

  it("타입 변경이 새 타입이 받지 않는 속성을 지운다 — 제목 필드도 이름이 될 수 없으면 빠진다", () => {
    const toNumber = roundTrip([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_status",
        patch: { type: "number" },
      },
    ]);
    expect(field(toNumber, "f_status").options).toBeUndefined();
    const toBoolean = roundTrip([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_qty",
        patch: { type: "boolean" },
      },
    ]);
    expect(field(toBoolean, "f_qty")).toEqual({
      id: "f_qty",
      key: "qty",
      type: "boolean",
    });
    const nameToArray = roundTrip([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_name",
        patch: { type: "array" },
      },
    ]);
    expect(nameToArray.titleField).toBeUndefined();
    // 글자 → 여러 값 (array) 은 같은 글자 선택지를 그대로 받는다
    const statusToArray = roundTrip([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_status",
        patch: { type: "array" },
      },
    ]);
    expect(field(statusToArray, "f_status").options).toHaveLength(2);
  });

  it("선택지 값 변경이 같은 명령에서 mock 행을 고친다 — API 행 · 여러 값 원소도", () => {
    const op: DataOp = {
      op: "update_field",
      collectionId: "c1",
      fieldId: "f_status",
      patch: {
        options: [
          { value: "AVL", label: "사용 가능", tone: "positive" },
          { value: "F", label: "사용 불가", tone: "negative" },
        ],
      },
      renameOptionValues: [{ from: "A", to: "AVL" }],
    };
    const table = roundTrip([op]);
    expect(table.mockData.map((row) => row.status)).toEqual(["AVL", "F"]);
    expect(table.runtimeData).toEqual([{ name: "rt", status: "A" }]);
    const tags = roundTrip([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_tags",
        patch: { options: [{ value: "X" }, { value: "B" }] },
        renameOptionValues: [{ from: "A", to: "X" }],
      },
    ]);
    expect(tags.mockData.map((row) => row.tags)).toEqual([["X", "B"], ["B"]]);
  });

  it("선택지 값 변경의 undo 는 바뀐 행만 되돌린다 — 이미 새 값이던 행은 그대로 (판독 HIGH)", () => {
    // (A row held `C` while `C` was no choice — removed earlier, or typed in the grid.)
    const before = new Map([
      [
        "c1",
        {
          ...parts(),
          mockData: [
            { name: "a", status: "A" },
            { name: "c", status: "C" },
          ],
        },
      ],
    ]);
    const table = roundTrip(
      [
        {
          op: "update_field",
          collectionId: "c1",
          fieldId: "f_status",
          patch: {
            options: [
              { value: "C", label: "사용 가능", tone: "positive" },
              { value: "F", label: "사용 불가", tone: "negative" },
            ],
          },
          renameOptionValues: [{ from: "A", to: "C" }],
        },
      ],
      before,
    );
    expect(table.mockData.map((row) => row.status)).toEqual(["C", "C"]);
  });

  it("AI 경로의 zod 가 새 속성을 지우지 않는다", () => {
    const parsed = DataOpSchema.parse({
      op: "add_field",
      collectionId: "c1",
      field: {
        key: "grade",
        type: "string",
        options: [
          {
            value: "A",
            label: "좋음",
            tone: "positive",
            color: "celery",
            inactive: false,
          },
        ],
        aggregate: "count",
        role: "identifier",
        visibility: "hidden",
        filterable: false,
      },
    });
    expect(parsed).toMatchObject({
      field: {
        options: [
          {
            value: "A",
            label: "좋음",
            tone: "positive",
            color: "celery",
            inactive: false,
          },
        ],
        aggregate: "count",
        role: "identifier",
        visibility: "hidden",
        filterable: false,
      },
    });
    expect(
      DataOpSchema.parse({
        op: "update_collection",
        collectionId: "c1",
        patch: { titleField: "f_name" },
      }),
    ).toMatchObject({ patch: { titleField: "f_name" } });
    expect(
      DataOpSchema.parse({
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_qty",
        patch: {
          unit: { fieldId: "f_uom" },
          numberFormat: { style: "percent" },
          titleField: null,
        },
        renameOptionValues: [{ from: 1, to: 2 }],
      }),
    ).toMatchObject({
      patch: {
        unit: { fieldId: "f_uom" },
        numberFormat: { style: "percent" },
        titleField: null,
      },
      renameOptionValues: [{ from: 1, to: 2 }],
    });
    // (Every meaning key of a patch survives — a key missing from the patch schema drops silently.)
    const everyKey = {
      options: [{ value: "A", label: "가" }],
      numberFormat: { style: "decimal" },
      unit: { text: "kg" },
      aggregate: "max",
      role: "audit",
      visibility: "detail",
      filterable: true,
      titleField: "f_x",
    };
    expect(
      DataOpSchema.parse({
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_x",
        patch: everyKey,
      }),
    ).toMatchObject({ patch: everyKey });
    expect(
      DataOpSchema.parse({
        op: "add_field",
        collectionId: "c1",
        field: { key: "x", type: "string", ...everyKey },
      }),
    ).toMatchObject({ field: everyKey });
    expect(() =>
      DataOpSchema.parse({
        op: "add_field",
        collectionId: "c1",
        field: {
          key: "x",
          type: "string",
          options: [{ value: "A", color: "#fff" }],
        },
      }),
    ).toThrow();
  });

  it("diff — collectionUpdateToOps 가 새 속성 · titleField 를 op 로 낸다", () => {
    const existing = parts();
    const schema = existing.schema.map((item) =>
      item.id === "f_status"
        ? {
            ...item,
            options: [...item.options!, { value: "H", label: "폐기" }],
          }
        : item.id === "f_qty"
          ? { ...item, aggregate: "mean" as const }
          : item,
    );
    const { ops } = collectionUpdateToOps(existing, {
      schema,
      titleField: null,
    });
    expect(ops).toEqual([
      {
        op: "update_collection",
        collectionId: "c1",
        patch: { titleField: null },
      },
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_status",
        patch: { options: schema[1].options },
      },
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_qty",
        patch: { aggregate: "mean" },
      },
    ]);
  });
});

describe("ADR-341 Phase 1 — 「참조 표로 만들기」 의 op 가 적용 · 되돌리기 · 문서 검증을 지난다", () => {
  it("collection 생성 + 참조 필드 — 왕복, 두 entry 가 문서 검증을 통과", async () => {
    const { referenceTableOps } =
      await import("../../panels/datatable/grid/FieldMeaningSections");
    const { toCollectionEntry } =
      await import("../../catalogRuntime/catalogDataStore");
    const { setDataEntries } =
      await import("../../../../../../packages/shared/src/catalog/commands/data");
    const { code, graphOf, run, text } =
      await import("../../../../../../packages/shared/src/catalog/commands/__tests__/fixture");
    const table = parts();
    const ops = referenceTableOps({
      collectionId: "c1",
      tableName: table.name,
      field: table.schema[1]!,
      dt: (key, params) => `${key}:${params?.field ?? ""}`,
    });
    const before = seed();
    const forward = reduceDataOps(before, ops, { projectId: "p" });
    const back = reduceDataOps(forward.collections, forward.inverse, {
      projectId: "p",
    });
    expect(strip(back.collections)).toEqual(strip(before));
    const created = [...forward.collections.values()].find(
      (item) => item.id !== "c1",
    )!;
    expect(created.mockData).toEqual([
      { value: "A", label: "사용 가능", tone: "positive" },
      { value: "F", label: "사용 불가", tone: "negative" },
    ]);
    const status = forward.collections
      .get("c1")!
      .schema.find((item) => item.id === "f_status")!;
    expect(status.type).toBe("reference");
    expect(status.options).toBeUndefined();
    // (The document check — the reference target and the new table's key · title fields.)
    const graph = graphOf([text("a", "A")], ["a"]);
    expect(
      code(() =>
        run(
          graph,
          setDataEntries({
            puts: [
              toCollectionEntry(created),
              toCollectionEntry(forward.collections.get("c1")!),
            ],
          }),
        ),
      ),
    ).toBe("ACCEPTED");
  });
});
