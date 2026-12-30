/**
 * ADR-152 Phase 1c — `DataChange` 적용기.
 *
 * - reduceDataOps: op 별 결과 + 역연산 (inverse 를 적용하면 원상 — 왕복 불변식)
 * - applyDataChange: DB → 메모리 → History (`type:"data"`, inverse 동봉) → Canvas
 * - record:false (undo/redo 재적용) 는 History 를 만들지 않는다
 * - 검증 실패 (없는 collection · 범위 밖 row · 미배선 op) 는 아무것도 바꾸지 않는다
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataOpSchema, type DataOp } from "@composition/shared";
import type { DataTable } from "../../../types/builder/data.types";

const addEntry = vi.fn();

import {
  DataChangeError,
  createApplyDataChangeAction,
  reduceDataOps,
  setDataDefinitionSink,
  type DataDefinitionWrite,
} from "./dataChange";
import {
  attachTestDataStore,
  installTestDataChangeRecorder,
  testDataCommits,
  testElementBindings,
} from "./__tests__/support/dataChangeRecorder";

installTestDataChangeRecorder((entry) => addEntry(entry));

const users = (): DataTable => ({
  id: "c1",
  name: "Users",
  project_id: "p",
  schema: [
    { id: "f_name", key: "name", type: "string", label: "Name" },
    { id: "f_email", key: "email", type: "string", format: "email" },
  ],
  mockData: [
    { name: "a", email: "a@x" },
    { name: "b", email: "b@x" },
    { name: "c", email: "c@x" },
  ],
  runtimeData: [{ name: "rt", email: "rt@x" }],
  useMockData: true,
});

const seed = () => new Map<string, DataTable>([["c1", users()]]);

/** 왕복 불변식: ops 적용 후 inverse 적용 = 원상 (runtimeData 는 메모리 전용이라 제외). */
function roundTrip(ops: DataOp[]) {
  const before = seed();
  const forward = reduceDataOps(before, ops, { projectId: "p" });
  const back = reduceDataOps(forward.collections, forward.inverse, {
    projectId: "p",
  });
  const strip = (m: Map<string, DataTable>) =>
    [...m.values()].map(
      ({ runtimeData: _r, updated_at: _u, created_at: _c, ...rest }) => rest,
    );
  expect(strip(back.collections)).toEqual(strip(before));
  // inverse 의 inverse 는 forward 와 같은 효과
  const again = reduceDataOps(back.collections, back.inverse, {
    projectId: "p",
  });
  expect(strip(again.collections)).toEqual(strip(forward.collections));
  return forward;
}

describe("reduceDataOps — op 별 결과 + 역연산 왕복", () => {
  it("set_cell", () => {
    const r = roundTrip([
      {
        op: "set_cell",
        collectionId: "c1",
        rowIndex: 1,
        fieldId: "f_name",
        value: "B",
      },
    ]);
    expect(r.collections.get("c1")!.mockData[1]).toEqual({
      name: "B",
      email: "b@x",
    });
    expect(r.inverse).toEqual([
      {
        op: "set_cell",
        collectionId: "c1",
        rowIndex: 1,
        fieldId: "f_name",
        value: "b",
      },
    ]);
  });

  it("remove_rows (비연속) → inverse 는 오름차순 insert_rows", () => {
    const r = roundTrip([
      { op: "remove_rows", collectionId: "c1", rowIndexes: [2, 0] },
    ]);
    expect(r.collections.get("c1")!.mockData).toEqual([
      { name: "b", email: "b@x" },
    ]);
    expect(r.inverse.map((o) => o.op)).toEqual(["insert_rows", "insert_rows"]);
    expect((r.inverse[0] as { at: number }).at).toBe(0);
    expect((r.inverse[1] as { at: number }).at).toBe(2);
  });

  it("insert_rows (at 생략 = 끝) / replace_rows (CSV)", () => {
    const ins = roundTrip([
      { op: "insert_rows", collectionId: "c1", rows: [{ name: "d" }] },
    ]);
    expect(ins.collections.get("c1")!.mockData).toHaveLength(4);
    expect(ins.inverse).toEqual([
      { op: "remove_rows", collectionId: "c1", rowIndexes: [3] },
    ]);
    const rep = roundTrip([
      { op: "replace_rows", collectionId: "c1", rows: [{ name: "z" }] },
    ]);
    expect(rep.collections.get("c1")!.mockData).toEqual([{ name: "z" }]);
    expect((rep.inverse[0] as { rows: unknown[] }).rows).toHaveLength(3);
  });

  it("update_field key 변경 = rename — 행 (mockData · runtimeData) 도 옮기고 id 는 고정", () => {
    const r = roundTrip([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_name",
        patch: { key: "fullName", label: null },
      },
    ]);
    const c = r.collections.get("c1")!;
    expect(c.schema[0]).toEqual({
      id: "f_name",
      key: "fullName",
      type: "string",
    });
    expect(c.mockData[0]).toEqual({ fullName: "a", email: "a@x" });
    expect(c.runtimeData?.[0]).toEqual({ fullName: "rt", email: "rt@x" });
    expect(r.inverse).toEqual([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_name",
        patch: { key: "name", label: "Name" },
      },
    ]);
  });

  it("ADR-284 — update_field to a reference: the target is stored, the inverse removes it", () => {
    const op: DataOp = {
      op: "update_field",
      collectionId: "c1",
      fieldId: "f_name",
      patch: {
        type: "reference",
        reference: { collectionId: "teams", keyField: "f_id" },
      },
    };
    expect(DataOpSchema.safeParse(op).success).toBe(true);
    const r = roundTrip([op]);
    expect(r.collections.get("c1")!.schema[0]).toMatchObject({
      type: "reference",
      reference: { collectionId: "teams", keyField: "f_id" },
    });
    expect(r.inverse).toEqual([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_name",
        patch: { type: "string", reference: null },
      },
    ]);
  });

  it("add_field (id 없음 → 부여, applied 에 id 실림) / remove_field (schema 만, 행 값 유지)", () => {
    const add = roundTrip([
      {
        op: "add_field",
        collectionId: "c1",
        field: { key: "age", type: "number" },
        index: 1,
      },
    ]);
    const added = add.collections.get("c1")!.schema[1];
    expect(added.key).toBe("age");
    expect(added.id).toMatch(/\S+/);
    expect((add.applied[0] as { field: { id?: string } }).field.id).toBe(
      added.id,
    );
    expect(add.inverse).toEqual([
      { op: "remove_field", collectionId: "c1", fieldId: added.id },
    ]);

    const rm = roundTrip([
      { op: "remove_field", collectionId: "c1", fieldId: "f_email" },
    ]);
    expect(rm.collections.get("c1")!.schema.map((f) => f.key)).toEqual([
      "name",
    ]);
    expect(rm.collections.get("c1")!.mockData[0]).toEqual({
      name: "a",
      email: "a@x",
    });
    expect(rm.inverse).toEqual([
      {
        op: "add_field",
        collectionId: "c1",
        field: { id: "f_email", key: "email", type: "string", format: "email" },
        index: 1,
      },
    ]);
  });

  it("create_collection / delete_collection — 같은 id 로 되살아난다 (바인딩 참조 보존)", () => {
    const del = roundTrip([{ op: "delete_collection", collectionId: "c1" }]);
    expect(del.collections.size).toBe(0);
    expect(del.inverse[0]).toMatchObject({
      op: "create_collection",
      id: "c1",
      name: "Users",
      projectId: "p",
    });

    const cr = reduceDataOps(
      new Map(),
      [
        {
          op: "create_collection",
          name: "Roles",
          schema: [{ key: "role", type: "string" }],
        },
      ],
      { projectId: "p" },
    );
    const created = [...cr.collections.values()][0];
    expect(created.project_id).toBe("p");
    expect(created.schema[0].id).toMatch(/\S+/);
    expect((cr.applied[0] as { id?: string }).id).toBe(created.id);
    expect(cr.inverse).toEqual([
      { op: "delete_collection", collectionId: created.id },
    ]);
  });

  it("update_collection / set_source", () => {
    const r = roundTrip([
      {
        op: "update_collection",
        collectionId: "c1",
        patch: { name: "People" },
      },
      { op: "set_source", collectionId: "c1", source: "api" },
    ]);
    const c = r.collections.get("c1")!;
    expect(c.name).toBe("People");
    expect(c.useMockData).toBe(false);
    // inverse 는 역순
    expect(r.inverse.map((o) => o.op)).toEqual([
      "set_source",
      "update_collection",
    ]);
  });

  it("ADR-313 — update_collection keyField (설정 · 해제) · update_field encoding 왕복", () => {
    const r = roundTrip([
      { op: "update_collection", collectionId: "c1", patch: { keyField: "f_name" } },
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f_email",
        patch: { type: "boolean", encoding: { kind: "flag", true: "Y", false: "N" } },
      },
    ]);
    const table = r.collections.get("c1")!;
    expect(table.keyField).toBe("f_name");
    expect(table.schema[1].encoding).toEqual({ kind: "flag", true: "Y", false: "N" });
    roundTrip([
      { op: "update_collection", collectionId: "c1", patch: { keyField: "f_name" } },
      { op: "update_collection", collectionId: "c1", patch: { keyField: null } },
    ]);
  });

  it("ADR-313 — 타입을 바꾸면 맞지 않는 값 표현은 빠지고 inverse 가 되살린다", () => {
    const before = new Map([
      [
        "c1",
        {
          ...users(),
          schema: [
            { id: "f_flag", key: "flag", type: "boolean" as const, encoding: { kind: "flag" as const, true: "Y", false: "N" } },
          ],
        },
      ],
    ]);
    const forward = reduceDataOps(
      before,
      [{ op: "update_field", collectionId: "c1", fieldId: "f_flag", patch: { type: "string" } }],
      { projectId: "p" },
    );
    expect(forward.collections.get("c1")!.schema[0]).toEqual({ id: "f_flag", key: "flag", type: "string" });
    const back = reduceDataOps(forward.collections, forward.inverse, { projectId: "p" });
    expect(back.collections.get("c1")!.schema[0].encoding).toEqual({ kind: "flag", true: "Y", false: "N" });
    expect(back.collections.get("c1")!.schema[0].type).toBe("boolean");
  });

  it("ADR-313 — key 필드를 지우면 keyField 도 빠지고 inverse 가 필드 · key 순으로 되살린다", () => {
    const before = new Map([["c1", { ...users(), keyField: "f_name" }]]);
    const forward = reduceDataOps(
      before,
      [{ op: "remove_field", collectionId: "c1", fieldId: "f_name" }],
      { projectId: "p" },
    );
    expect(forward.collections.get("c1")!.keyField).toBeUndefined();
    expect(forward.inverse.map((op) => op.op)).toEqual(["add_field", "update_collection"]);
    const back = reduceDataOps(forward.collections, forward.inverse, { projectId: "p" });
    expect(back.collections.get("c1")!.keyField).toBe("f_name");
    expect(back.collections.get("c1")!.schema.map((f) => f.id)).toEqual(["f_name", "f_email"]);
  });

  it("ADR-313 — create_collection 의 keyField 와 delete 의 inverse", () => {
    const r = roundTrip([{ op: "delete_collection", collectionId: "c1" }]);
    expect(r.collections.has("c1")).toBe(false);
    const created = reduceDataOps(
      new Map(),
      [
        DataOpSchema.parse({
          op: "create_collection",
          id: "c2",
          name: "U",
          schema: [{ id: "f_id", key: "ID", type: "string", encoding: { kind: "bigInt" } }],
          keyField: "f_id",
        }),
      ],
      { projectId: "p" },
    );
    const table = created.collections.get("c2")!;
    expect(table.keyField).toBe("f_id");
    // (zod 스키마가 encoding 을 버리지 않는다.)
    expect(table.schema[0].encoding).toEqual({ kind: "bigInt" });
    const removed = reduceDataOps(created.collections, [{ op: "delete_collection", collectionId: "c2" }], { projectId: "p" });
    expect(removed.inverse[0]).toMatchObject({ op: "create_collection", keyField: "f_id" });
  });

  it("set_execution_policy (ADR-218) — 정책 설정 + inverse 는 이전 정책(없었으면 null)", () => {
    const r = roundTrip([
      {
        op: "set_execution_policy",
        collectionId: "c1",
        policy: { mode: "interval", intervalSec: 30 },
      },
    ]);
    const c = r.collections.get("c1")!;
    expect(c.executionPolicy).toEqual({ mode: "interval", intervalSec: 30 });
    // 이전에 정책이 없었으므로 inverse = null (필드 제거)
    expect(r.inverse).toEqual([
      { op: "set_execution_policy", collectionId: "c1", policy: null },
    ]);
  });

  it("set_execution_policy — policy:null 은 필드 제거, inverse 는 이전 정책 복원", () => {
    const before = new Map<string, DataTable>([
      ["c1", { ...users(), executionPolicy: { mode: "auto" } }],
    ]);
    const forward = reduceDataOps(
      before,
      [{ op: "set_execution_policy", collectionId: "c1", policy: null }],
      { projectId: "p" },
    );
    expect(forward.collections.get("c1")!.executionPolicy).toBeUndefined();
    expect(forward.inverse).toEqual([
      {
        op: "set_execution_policy",
        collectionId: "c1",
        policy: { mode: "auto" },
      },
    ]);
    // 역연산 적용 → 원상 복원
    const back = reduceDataOps(forward.collections, forward.inverse, {
      projectId: "p",
    });
    expect(back.collections.get("c1")!.executionPolicy).toEqual({
      mode: "auto",
    });
  });

  it("검증 실패는 throw — 없는 collection · 범위 밖 row · 미배선 op (bind_element · endpointId)", () => {
    const m = seed();
    expect(() =>
      reduceDataOps(
        m,
        [
          {
            op: "set_cell",
            collectionId: "nope",
            rowIndex: 0,
            fieldId: "f_name",
            value: 1,
          },
        ],
        {},
      ),
    ).toThrow(DataChangeError);
    expect(() =>
      reduceDataOps(
        m,
        [
          {
            op: "set_cell",
            collectionId: "c1",
            rowIndex: 9,
            fieldId: "f_name",
            value: 1,
          },
        ],
        {},
      ),
    ).toThrow(DataChangeError);
    // bind_element 는 canonical 축 — 순수 reducer 에 오면 계약 위반 (적용기가 먼저 나눈다)
    expect(() =>
      reduceDataOps(
        m,
        [{ op: "bind_element", elementId: "e", collectionId: "c1" }],
        {},
      ),
    ).toThrow(DataChangeError);
    expect(() =>
      reduceDataOps(
        m,
        [
          {
            op: "set_source",
            collectionId: "c1",
            source: "api",
            endpointId: "api_1",
          },
        ],
        {},
      ),
    ).toThrow(DataChangeError);
    expect(() =>
      reduceDataOps(
        m,
        [
          {
            op: "update_field",
            collectionId: "c1",
            fieldId: "f_name",
            patch: { key: "email" },
          },
        ],
        {},
      ),
    ).toThrow(/email/);
  });
});

describe("applyDataChange — ADR-286: one document write per change", () => {
  function makeStore() {
    const state: Record<string, unknown> = {
      collections: seed(),
      variables: new Map(),
      apiEndpoints: new Map(),
      errors: new Map(),
    };
    const set = (patch: unknown) =>
      Object.assign(state, typeof patch === "function" ? patch(state) : patch);
    const get = () => state;
    attachTestDataStore(set as never, get as never);
    return {
      state,
      apply: createApplyDataChangeAction(set as never, get as never),
      collections: () => state.collections as Map<string, DataTable>,
    };
  }
  beforeEach(() => {
    vi.clearAllMocks();
    testDataCommits.length = 0;
    testElementBindings.clear();
    installTestDataChangeRecorder((entry) => addEntry(entry));
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("동시에 보낸 셀 편집 둘은 둘 다 남는다", async () => {
    const { apply, collections } = makeStore();
    const cell = (rowIndex: number, value: string) =>
      apply({
        ops: [
          {
            op: "set_cell",
            collectionId: "c1",
            rowIndex,
            fieldId: "f_name",
            value,
          },
        ],
        origin: "user",
      });
    await Promise.all([cell(0, "A"), cell(1, "B")]);
    expect(
      collections()
        .get("c1")!
        .mockData.map((row) => row.name),
    ).toEqual(["A", "B", "c"]);
    const last = testDataCommits.at(-1)!.collections![0]!;
    expect(last.mockData.map((row) => row.name)).toEqual(["A", "B", "c"]);
  });

  it("셀 편집 → 문서 쓰기 1 (정의 + payload · inverse) · store 갱신", async () => {
    const { apply, collections } = makeStore();
    const result = await apply({
      ops: [
        {
          op: "set_cell",
          collectionId: "c1",
          rowIndex: 0,
          fieldId: "f_name",
          value: "A",
        },
      ],
      origin: "user",
      label: "Edit cell",
    });
    expect(collections().get("c1")!.mockData[0].name).toBe("A");
    expect(testDataCommits).toHaveLength(1);
    expect(testDataCommits[0]!.collections!.map((t) => t.id)).toEqual(["c1"]);
    expect(testDataCommits[0]!.payload).toMatchObject({
      change: { origin: "user", label: "Edit cell" },
      inverse: result.inverse,
    });
    expect(result.inverse[0]).toMatchObject({ op: "set_cell", value: "a" });
  });

  it("create · delete · inverse 재적용 → 같은 id 로 되살린다", async () => {
    const { apply, collections } = makeStore();
    const created = await apply({
      ops: [
        {
          op: "create_collection",
          name: "Roles",
          schema: [{ key: "r", type: "string" }],
        },
      ],
      origin: "user",
    });
    const id = (created.applied[0] as { id: string }).id;
    expect(collections().has(id)).toBe(true);
    const deleted = await apply({
      ops: [{ op: "delete_collection", collectionId: id }],
      origin: "user",
    });
    expect(testDataCommits.at(-1)!.collectionsDeleted).toEqual([id]);
    expect(collections().has(id)).toBe(false);
    await apply({ ops: deleted.inverse, origin: "user" });
    expect(collections().get(id)?.name).toBe("Roles");
  });

  it("검증 실패 → 쓰기 0 · store 0 · throw", async () => {
    const { apply, collections } = makeStore();
    await expect(
      apply({
        ops: [
          {
            op: "set_cell",
            collectionId: "c1",
            rowIndex: 0,
            fieldId: "f_name",
            value: "A",
          },
          { op: "delete_collection", collectionId: "nope" },
        ],
        origin: "user",
      }),
    ).rejects.toThrow(DataChangeError);
    expect(collections().get("c1")!.mockData[0].name).toBe("a");
    expect(testDataCommits).toHaveLength(0);
  });

  it("문서가 거부하면 (명령 실패) throw · store 무변경", async () => {
    const { apply, collections } = makeStore();
    setDataDefinitionSink({
      hasElement: () => false,
      readBinding: () => null,
      documentVariableNames: () => new Set(),
      target: () => ({ projectId: "test", revision: 0 }),
      commit: (_write: DataDefinitionWrite) => {
        throw new Error("COLLECTION_ROW_LIMIT");
      },
    });
    await expect(
      apply({
        ops: [
          {
            op: "set_cell",
            collectionId: "c1",
            rowIndex: 0,
            fieldId: "f_name",
            value: "A",
          },
        ],
        origin: "user",
      }),
    ).rejects.toThrow("COLLECTION_ROW_LIMIT");
    expect(collections().get("c1")!.mockData[0].name).toBe("a");
  });

  it("열린 문서가 없으면 (sink 없음) throw — 조용한 no-op 금지", async () => {
    const { apply } = makeStore();
    setDataDefinitionSink(null);
    await expect(
      apply({
        ops: [{ op: "remove_rows", collectionId: "c1", rowIndexes: [0] }],
        origin: "user",
      }),
    ).rejects.toThrow(DataChangeError);
  });
});

describe("applyDataChange — bind_element (ADR-286: the bindings go in the same document write)", () => {
  function makeStore() {
    const state: Record<string, unknown> = {
      collections: seed(),
      variables: new Map(),
      apiEndpoints: new Map(),
      errors: new Map(),
    };
    const set = (patch: unknown) =>
      Object.assign(state, typeof patch === "function" ? patch(state) : patch);
    const get = () => state;
    attachTestDataStore(set as never, get as never);
    return {
      apply: createApplyDataChangeAction(set as never, get as never),
      collections: () => state.collections as Map<string, DataTable>,
    };
  }
  beforeEach(() => {
    testDataCommits.length = 0;
    testElementBindings.clear();
    testElementBindings.set("el1", undefined);
    installTestDataChangeRecorder((entry) => addEntry(entry));
  });

  it("bind → 사람 UI 형상 {source:dataTable, collectionId, name} 으로 같은 쓰기에 실린다", async () => {
    const { apply } = makeStore();
    await apply({
      ops: [{ op: "bind_element", elementId: "el1", collectionId: "c1" }],
      origin: "ai",
    });
    expect(testDataCommits).toHaveLength(1);
    expect(testDataCommits[0]!.bindings).toEqual([
      {
        elementId: "el1",
        binding: { source: "dataTable", collectionId: "c1", name: "Users" },
      },
    ]);
    expect(testElementBindings.get("el1")).toMatchObject({ collectionId: "c1" });
  });

  it("collectionId:null 은 해제", async () => {
    const { apply } = makeStore();
    await apply({
      ops: [{ op: "bind_element", elementId: "el1", collectionId: null }],
      origin: "user",
    });
    expect(testDataCommits[0]!.bindings).toEqual([
      { elementId: "el1", binding: null },
    ]);
  });

  it("preflight — 없는 요소 · 없는 collection 은 쓰지 않고 throw (같은 change 안에서 만든 collection 은 허용)", async () => {
    const { apply, collections } = makeStore();
    await expect(
      apply({
        ops: [{ op: "bind_element", elementId: "nope", collectionId: "c1" }],
        origin: "ai",
      }),
    ).rejects.toThrow(DataChangeError);
    await expect(
      apply({
        ops: [{ op: "bind_element", elementId: "el1", collectionId: "zz" }],
        origin: "ai",
      }),
    ).rejects.toThrow(DataChangeError);
    expect(testDataCommits).toHaveLength(0);
    await apply({
      ops: [
        {
          op: "create_collection",
          id: "c_qc",
          name: "Quick",
          schema: [{ key: "q", type: "string" }],
        },
        { op: "bind_element", elementId: "el1", collectionId: "c_qc" },
      ],
      origin: "ai",
    });
    expect(collections().has("c_qc")).toBe(true);
    expect(testDataCommits).toHaveLength(1);
    expect(testElementBindings.get("el1")).toMatchObject({
      collectionId: "c_qc",
      name: "Quick",
    });
  });

  it("restore op 는 거부한다 (문서 기록이 되돌린다)", async () => {
    const { apply } = makeStore();
    await expect(
      apply({
        ops: [
          {
            op: "bind_element",
            elementId: "el1",
            collectionId: null,
            restore: { props: undefined },
          },
        ],
        origin: "user",
      }),
    ).rejects.toThrow(DataChangeError);
  });

  it("expectBindings: 캡처 스냅샷과 현재 바인딩이 다르면 DataChangeError · collection 생성도 쓰지 않는다", async () => {
    const { apply, collections } = makeStore();
    testElementBindings.set("el1", { collectionId: "other" });
    await expect(
      apply(
        {
          ops: [
            {
              op: "create_collection",
              id: "c_qc",
              name: "Quick",
              schema: [{ key: "q", type: "string" }],
            },
            { op: "bind_element", elementId: "el1", collectionId: "c_qc" },
          ],
          origin: "ai",
        },
        { expectBindings: { el1: {} } },
      ),
    ).rejects.toThrow(DataChangeError);
    expect(collections().has("c_qc")).toBe(false);
    expect(testDataCommits).toHaveLength(0);
  });

  it("expectBindings: 스냅샷이 같으면 정상 적용 (undefined ↔ 없음 동치)", async () => {
    const { apply } = makeStore();
    await apply(
      {
        ops: [{ op: "bind_element", elementId: "el1", collectionId: "c1" }],
        origin: "ai",
      },
      { expectBindings: { el1: { props: undefined } } },
    );
    expect(testDataCommits).toHaveLength(1);
  });
});
