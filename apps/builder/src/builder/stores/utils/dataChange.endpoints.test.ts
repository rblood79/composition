/**
 * ADR-213 Phase 4 — `define_endpoint` · `delete_endpoint` (API endpoint 축을 ADR-152 적용기에 통합).
 *
 * - reduce: create (id 발급 · 기본값 채움 · applied 에 id) / update (draft 필드만 덮고 나머지 보존 ·
 *   rename 은 name 키 재발급) / delete · 역연산 왕복 · 없는 id 거부 · 이름 고유
 * - apply: IndexedDB `api_endpoints` insert/update/delete · 메모리 Map (name 키) · History 1 ·
 *   collections/variables 무변경 · 바인딩 실패 시 endpoint 까지 rollback (cross-store)
 */
import { onServer, testApiServer } from "./__tests__/support/testApiServer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DataOp } from "@composition/shared";
import type { ApiEndpoint, DataTable } from "../../../types/builder/data.types";

const addEntry = vi.fn();

import {
  DataChangeError,
  createApplyDataChangeAction,
  reduceDataOps,
} from "./dataChange";
import {
  attachTestDataStore,
  installTestDataChangeRecorder,
  testDataCommits,
  testElementBindings,
} from "./__tests__/support/dataChangeRecorder";

installTestDataChangeRecorder((entry) => addEntry(entry));

const endpoint = (patch: Partial<ApiEndpoint>): ApiEndpoint => ({
  id: "ep_users",
  name: "getUsers",
  project_id: "p",
  method: "GET",
  ...onServer("https://api.example.com"),
  path: "/users",
  headers: [{ key: "X-API-Key", value: "{{secret.X_API_KEY}}", enabled: true }],
  queryParams: [],
  bodyType: "none",
  responseMapping: { dataPath: "data" },
  executionMode: "client",
  timeout: 30000,
  retryCount: 0,
  targetCollectionId: "users",
  ...patch,
});

const seedEndpoints = () =>
  new Map<string, ApiEndpoint>([["getUsers", endpoint({})]]);

const seedServers = () =>
  new Map(
    ["https://api.example.com", "https://httpbin.org", "https://x"].map(
      (baseUrl) => {
        const server = testApiServer(baseUrl);
        return [server.key, server];
      },
    ),
  );

const ctx = () => ({
  projectId: "p",
  apiEndpoints: seedEndpoints(),
  apiServers: seedServers(),
});

describe("reduceDataOps — define_endpoint / delete_endpoint", () => {
  it("create: id 발급 · 기본값 (headers [] · bodyType none · client · dataPath) · applied 에 id · inverse 는 delete_endpoint", () => {
    const ops: DataOp[] = [
      {
        op: "define_endpoint",
        endpoint: {
          name: "bearerCheck",
          method: "GET",
          server: "https-httpbin-org",
          path: "/bearer",
          dataPath: "",
        },
      },
    ];
    const out = reduceDataOps(new Map(), ops, ctx());
    expect(out.collections.size).toBe(0);
    expect(out.apiEndpoints.size).toBe(2);
    const created = out.apiEndpoints.get("bearerCheck")!;
    expect(created).toMatchObject({
      name: "bearerCheck",
      project_id: "p",
      method: "GET",
      server: { baseUrl: "https://httpbin.org" },
      path: "/bearer",
      headers: [],
      queryParams: [],
      bodyType: "none",
      responseMapping: { dataPath: "" },
      executionMode: "client",
    });
    expect(created.id).toMatch(/\S/);
    expect(out.endpointsUpserted).toEqual(new Set([created.id]));
    expect(out.applied[0]).toMatchObject({
      op: "define_endpoint",
      endpoint: { id: created.id, name: "bearerCheck" },
    });
    expect(out.inverse).toEqual([
      { op: "delete_endpoint", endpointId: created.id },
    ]);
  });

  it("update: draft 가 준 필드만 덮고 (headers 교체) 나머지 보존 · rename 은 name 키 재발급 · inverse 는 이전 정의 전체", () => {
    const ops: DataOp[] = [
      {
        op: "define_endpoint",
        endpoint: {
          id: "ep_users",
          name: "listUsers",
          method: "GET",
          server: "https-api-example-com",
          path: "/users",
          headers: [
            { key: "X-API-Key", value: "{{secret.X_API_KEY}}", enabled: true },
            {
              key: "Authorization",
              value: "Bearer {{secret.TOKEN}}",
              enabled: true,
            },
          ],
        },
      },
    ];
    const out = reduceDataOps(new Map(), ops, ctx());
    expect(out.apiEndpoints.has("getUsers")).toBe(false);
    const next = out.apiEndpoints.get("listUsers")!;
    expect(next.id).toBe("ep_users");
    expect(next.headers).toHaveLength(2);
    expect(next.targetCollectionId).toBe("users"); // 보존
    expect(next.responseMapping).toEqual({ dataPath: "data" }); // 보존
    expect(next.timeout).toBe(30000);
    expect(out.endpointsUpserted).toEqual(new Set(["ep_users"]));
    expect(out.inverse[0]).toMatchObject({
      op: "define_endpoint",
      endpoint: {
        id: "ep_users",
        name: "getUsers",
        headers: [
          { key: "X-API-Key", value: "{{secret.X_API_KEY}}", enabled: true },
        ],
        dataPath: "data",
        targetCollectionId: "users",
      },
    });
    // 왕복
    const back = reduceDataOps(new Map(), out.inverse, {
      projectId: "p",
      apiServers: seedServers(),
      apiEndpoints: out.apiEndpoints,
    });
    const { updated_at: _ignored, ...restored } =
      back.apiEndpoints.get("getUsers")!;
    expect(restored).toEqual(endpoint({}));
  });

  // 2026-12-23 — 인증 탭이 정한 프리셋은 정의의 `auth` 에 저장된다 (값 = 설정 · `null` = 지움 · 없음 = 유지).
  it("auth: draft 의 프리셋을 저장하고 · 없으면 유지하고 · null 이면 지운다 · inverse 는 이전 프리셋을 되돌린다", () => {
    const apiKey = {
      type: "apiKey",
      in: "header",
      name: "X-API-Key",
      secretName: "X_API_KEY",
    } as const;
    const base = {
      id: "ep_users",
      name: "getUsers",
      method: "GET",
      server: "https-api-example-com",
      path: "/users",
    } as const;
    const define = (
      endpoints: Map<string, ApiEndpoint>,
      patch: Record<string, unknown>,
    ) =>
      reduceDataOps(
        new Map(),
        [{ op: "define_endpoint", endpoint: { ...base, ...patch } } as DataOp],
        { projectId: "p", apiEndpoints: endpoints, apiServers: seedServers() },
      );
    const stored = define(seedEndpoints(), { auth: apiKey });
    expect(stored.apiEndpoints.get("getUsers")!.auth).toEqual(apiKey);
    // (The definition before had none: the undo takes it away again.)
    expect(stored.inverse[0]).toMatchObject({ endpoint: { auth: null } });
    const undone = reduceDataOps(new Map(), stored.inverse, {
      projectId: "p",
      apiServers: seedServers(),
      apiEndpoints: stored.apiEndpoints,
    });
    expect("auth" in undone.apiEndpoints.get("getUsers")!).toBe(false);
    // Another edit that says nothing of it (the Params tab · an AI patch) keeps it.
    const kept = define(stored.apiEndpoints, { path: "/people" });
    expect(kept.apiEndpoints.get("getUsers")!.auth).toEqual(apiKey);
    expect(kept.inverse[0]).toMatchObject({ endpoint: { auth: apiKey } });
    const none = define(kept.apiEndpoints, { auth: { type: "none" } });
    expect(none.apiEndpoints.get("getUsers")!.auth).toEqual({ type: "none" });
    const cleared = define(none.apiEndpoints, { auth: null });
    expect("auth" in cleared.apiEndpoints.get("getUsers")!).toBe(false);
    // A new endpoint carries the one its draft gives.
    const created = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: {
            name: "bearerCheck",
            method: "GET",
            server: "https-httpbin-org",
            path: "/bearer",
            auth: { type: "bearer", secretName: "TOKEN" },
          },
        },
      ],
      ctx(),
    );
    expect(created.apiEndpoints.get("bearerCheck")!.auth).toEqual({
      type: "bearer",
      secretName: "TOKEN",
    });
  });

  it("update: patch 의 `{{secret.KEY}}` placeholder 는 같은 키의 기존 원문을 보존한다 (AI 가 redacted 정의를 그대로 돌려줘도 secret 이 지워지지 않음 — live 발견)", () => {
    const seeded = new Map<string, ApiEndpoint>([
      [
        "getUsers",
        endpoint({
          headers: [
            { key: "X-API-Key", value: "sk-REAL-1", enabled: true },
            { key: "Cookie", value: "session=ck-REAL-2", enabled: true },
          ],
          queryParams: [
            {
              key: "api_key",
              value: "qk-REAL-3",
              type: "string",
              required: true,
            },
          ],
        }),
      ],
    ]);
    const out = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: {
            id: "ep_users",
            name: "getUsers",
            method: "GET",
            server: "https-api-example-com",
            path: "/users",
            headers: [
              {
                key: "X-API-Key",
                value: "{{secret.X_API_KEY}}",
                enabled: true,
              },
              { key: "Cookie", value: "{{secret.COOKIE}}", enabled: false },
              {
                key: "Authorization",
                value: "Bearer {{secret.TOKEN}}",
                enabled: true,
              },
            ],
            queryParams: [
              {
                key: "api_key",
                value: "{{secret.API_KEY}}",
                type: "string",
                required: true,
              },
            ],
          },
        },
      ],
      {
        projectId: "p",
        apiEndpoints: seeded,
        apiServers: seedServers(),
        readsRedacted: true,
      },
    );
    const next = out.apiEndpoints.get("getUsers")!;
    expect(next.headers).toEqual([
      { key: "X-API-Key", value: "sk-REAL-1", enabled: true },
      { key: "Cookie", value: "session=ck-REAL-2", enabled: false }, // 값 보존 · enabled 는 patch
      { key: "Authorization", value: "Bearer {{secret.TOKEN}}", enabled: true }, // 새 키는 그대로 (vault 참조)
    ]);
    expect(next.queryParams[0].value).toBe("qk-REAL-3");
    // inverse 는 원문 그대로 (되돌리면 원상)
    const inverse = out.inverse[0] as Extract<
      DataOp,
      { op: "define_endpoint" }
    >;
    expect(inverse.op).toBe("define_endpoint");
    expect(inverse.endpoint.headers?.map((h) => h.value)).toEqual([
      "sk-REAL-1",
      "session=ck-REAL-2",
    ]);
  });

  it.each([
    ["평문을 참조로 바꾼다", "sk-REAL-1", "{{secret.API}}"],
    ["마지막 } 를 친다", "{{secret.API}", "{{secret.API}}"],
    ["Bearer 참조로 바꾼다", "Bearer sk-REAL-1", "Bearer {{secret.API}}"],
  ])(
    "update: 사람이 저장한 참조는 그 값 그대로다 — %s",
    (_name, before, after) => {
      const param = { key: "token", type: "string" as const, required: true };
      const out = reduceDataOps(
        new Map(),
        [
          {
            op: "define_endpoint",
            endpoint: {
              id: "ep_users",
              name: "getUsers",
              method: "GET",
              server: "https-api-example-com",
              path: "/users",
              headers: [{ key: "Authorization", value: after, enabled: true }],
              queryParams: [{ ...param, value: after }],
            },
          },
        ],
        {
          projectId: "p",
          apiServers: seedServers(),
          apiEndpoints: new Map([
            [
              "getUsers",
              endpoint({
                headers: [
                  { key: "Authorization", value: before, enabled: true },
                ],
                queryParams: [{ ...param, value: before }],
              }),
            ],
          ]),
        },
      );
      const next = out.apiEndpoints.get("getUsers")!;
      expect(next.headers[0].value).toBe(after);
      expect(next.queryParams[0].value).toBe(after);
    },
  );

  it("delete: Map 에서 빠지고 inverse 는 같은 id 로 재정의 (참조 보존) · 왕복", () => {
    const out = reduceDataOps(
      new Map(),
      [{ op: "delete_endpoint", endpointId: "ep_users" }],
      ctx(),
    );
    expect(out.apiEndpoints.size).toBe(0);
    expect(out.endpointsDeleted).toEqual(new Set(["ep_users"]));
    expect(out.inverse[0]).toMatchObject({
      op: "define_endpoint",
      endpoint: { id: "ep_users", name: "getUsers" },
    });
    const back = reduceDataOps(new Map(), out.inverse, {
      projectId: "p",
      apiServers: seedServers(),
      apiEndpoints: out.apiEndpoints,
    });
    expect(back.apiEndpoints.get("getUsers")?.id).toBe("ep_users");
    expect(back.endpointsUpserted).toEqual(new Set(["ep_users"]));
  });

  it("없는 id 삭제 · 다른 endpoint 와 이름 충돌 · 빈 이름은 throw (무변경)", () => {
    expect(() =>
      reduceDataOps(
        new Map(),
        [{ op: "delete_endpoint", endpointId: "nope" }],
        ctx(),
      ),
    ).toThrow(DataChangeError);
    expect(() =>
      reduceDataOps(
        new Map(),
        [
          {
            op: "define_endpoint",
            endpoint: {
              name: "getUsers",
              method: "POST",
              server: "https-x",
              path: "/y",
            },
          },
        ],
        ctx(),
      ),
    ).toThrow(/endpoint name getUsers is already in use/);
    expect(() =>
      reduceDataOps(
        new Map(),
        [
          {
            op: "define_endpoint",
            endpoint: {
              name: "  ",
              method: "GET",
              server: "https-x",
              path: "/",
            },
          },
        ],
        ctx(),
      ),
    ).toThrow(DataChangeError);
  });
});

describe("applyDataChange — define_endpoint (cross-store)", () => {
  function makeStore() {
    const state: Record<string, unknown> = {
      collections: new Map<string, DataTable>([
        [
          "users",
          {
            id: "users",
            name: "Users",
            project_id: "p",
            schema: [{ id: "f1", key: "name", type: "string" }],
            mockData: [],
            useMockData: true,
          },
        ],
      ]),
      variables: new Map(),
      apiServers: seedServers(),
      apiEndpoints: seedEndpoints(),
      errors: new Map(),
    };
    const set = (patch: unknown) =>
      Object.assign(state, typeof patch === "function" ? patch(state) : patch);
    const get = () => state;
    attachTestDataStore(set as never, get as never);
    return {
      state,
      apply: createApplyDataChangeAction(set as never, get as never),
      endpoints: () => state.apiEndpoints as Map<string, ApiEndpoint>,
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

  it("update → 문서 쓰기 1 (endpoint 만) · 메모리 Map · History 1 (elementId = endpoint id)", async () => {
    const { apply, endpoints } = makeStore();
    const result = await apply(
      {
        ops: [
          {
            op: "define_endpoint",
            endpoint: {
              id: "ep_users",
              name: "getUsers",
              method: "GET",
              server: "https-api-example-com",
              path: "/users",
              headers: [
                {
                  key: "Authorization",
                  value: "Bearer {{secret.TOKEN}}",
                  enabled: true,
                },
              ],
            },
          },
        ],
        origin: "ai",
      },
      { projectId: "p" },
    );
    expect(result.endpointIds).toEqual(["ep_users"]);
    expect(endpoints().get("getUsers")?.headers[0].key).toBe("Authorization");
    expect(testDataCommits).toHaveLength(1);
    expect(testDataCommits[0]!.endpoints!.map((e) => e.id)).toEqual([
      "ep_users",
    ]);
    expect(testDataCommits[0]!.collections).toEqual([]);
    expect(addEntry).toHaveBeenCalledTimes(1);
    expect(addEntry.mock.calls[0][0]).toMatchObject({
      type: "data",
      elementId: "ep_users",
    });
  });

  it.each([
    ["ai", "sk-REAL-1"],
    ["agent", "sk-REAL-1"],
    ["user", "{{secret.API}}"],
    ["import", "{{secret.API}}"],
  ] as const)(
    "origin %s 가 보낸 참조 → 저장 값 %s (가려진 정의를 읽은 쪽만 '그대로')",
    async (origin, saved) => {
      const { apply, endpoints, state } = makeStore();
      state.apiEndpoints = new Map([
        [
          "getUsers",
          endpoint({
            headers: [{ key: "X-API-Key", value: "sk-REAL-1", enabled: true }],
          }),
        ],
      ]);
      await apply(
        {
          ops: [
            {
              op: "define_endpoint",
              endpoint: {
                id: "ep_users",
                name: "getUsers",
                method: "GET",
                server: "https-api-example-com",
                path: "/users",
                headers: [
                  { key: "X-API-Key", value: "{{secret.API}}", enabled: true },
                ],
              },
            },
          ],
          origin,
        },
        { projectId: "p" },
      );
      expect(endpoints().get("getUsers")!.headers[0].value).toBe(saved);
    },
  );

  it("create → 쓰기 1 · inverse (delete_endpoint) 재적용 → 삭제 쓰기 · Map 원상", async () => {
    const { apply, endpoints } = makeStore();
    const result = await apply(
      {
        ops: [
          {
            op: "define_endpoint",
            endpoint: {
              name: "bearerCheck",
              method: "GET",
              server: "https-httpbin-org",
              path: "/bearer",
            },
          },
        ],
        origin: "ai",
      },
      { projectId: "p" },
    );
    expect(testDataCommits[0]!.endpoints).toHaveLength(1);
    expect(endpoints().size).toBe(2);
    await apply({ ops: result.inverse, origin: "user" });
    expect(testDataCommits[1]!.endpointsDeleted).toHaveLength(1);
    expect(endpoints().size).toBe(1);
  });

  it("endpoint 생성 + bind_element 한 묶음에서 요소가 없으면 아무것도 쓰지 않는다 (한 transaction)", async () => {
    const { apply, endpoints } = makeStore();
    await expect(
      apply(
        {
          ops: [
            {
              op: "define_endpoint",
              endpoint: {
                name: "bearerCheck",
                method: "GET",
                server: "https-httpbin-org",
                path: "/bearer",
              },
            },
            { op: "bind_element", elementId: "ghost", collectionId: "users" },
          ],
          origin: "ai",
        },
        { projectId: "p" },
      ),
    ).rejects.toThrow();
    expect(endpoints().size).toBe(1);
    expect(testDataCommits).toHaveLength(0);
    expect(addEntry).not.toHaveBeenCalled();
  });
});

describe("reduceDataOps — set_source{endpointId} 연결 (ADR-218 m3)", () => {
  const c1 = (): DataTable => ({
    id: "c1",
    name: "Users",
    project_id: "p",
    schema: [{ id: "f1", key: "id", type: "number" }],
    mockData: [],
    useMockData: true,
  });
  // ep_a 는 c1 에 연결됨, ep_b 는 미연결
  const twoEndpoints = () =>
    new Map<string, ApiEndpoint>([
      ["A", endpoint({ id: "ep_a", name: "A", targetCollectionId: "c1" })],
      ["B", endpoint({ id: "ep_b", name: "B", targetCollectionId: undefined })],
    ]);

  it("연결 교체: ep_b 연결 → ep_a 해제 + ep_b.targetCollectionId=c1 + useMockData=false", () => {
    const out = reduceDataOps(
      new Map([["c1", c1()]]),
      [
        {
          op: "set_source",
          collectionId: "c1",
          source: "api",
          endpointId: "ep_b",
        },
      ],
      {
        projectId: "p",
        apiEndpoints: twoEndpoints(),
        apiServers: seedServers(),
      },
    );
    expect(out.collections.get("c1")!.useMockData).toBe(false);
    expect(out.apiEndpoints.get("A")!.targetCollectionId).toBeUndefined();
    expect(out.apiEndpoints.get("B")!.targetCollectionId).toBe("c1");
    expect(out.endpointsUpserted).toEqual(new Set(["ep_a", "ep_b"]));
  });

  it("연결 교체 역연산 왕복 → ep_a·ep_b·source 원상", () => {
    const before = new Map([["c1", c1()]]);
    const eps = twoEndpoints();
    const forward = reduceDataOps(
      before,
      [
        {
          op: "set_source",
          collectionId: "c1",
          source: "api",
          endpointId: "ep_b",
        },
      ],
      { projectId: "p", apiEndpoints: eps, apiServers: seedServers() },
    );
    const back = reduceDataOps(forward.collections, forward.inverse, {
      projectId: "p",
      apiServers: seedServers(),
      apiEndpoints: forward.apiEndpoints,
    });
    expect(back.apiEndpoints.get("A")!.targetCollectionId).toBe("c1");
    expect(back.apiEndpoints.get("B")!.targetCollectionId).toBeUndefined();
    expect(back.collections.get("c1")!.useMockData).toBe(true);
  });

  it('disconnect: endpointId="" → 현재 연결(ep_a) 해제', () => {
    const out = reduceDataOps(
      new Map([["c1", c1()]]),
      [
        {
          op: "set_source",
          collectionId: "c1",
          source: "manual",
          endpointId: "",
        },
      ],
      {
        projectId: "p",
        apiEndpoints: twoEndpoints(),
        apiServers: seedServers(),
      },
    );
    expect(out.apiEndpoints.get("A")!.targetCollectionId).toBeUndefined();
    expect(out.collections.get("c1")!.useMockData).toBe(true);
    expect(out.endpointsUpserted).toEqual(new Set(["ep_a"]));
  });

  it("없는 endpointId → throw (무변경)", () => {
    expect(() =>
      reduceDataOps(
        new Map([["c1", c1()]]),
        [
          {
            op: "set_source",
            collectionId: "c1",
            source: "api",
            endpointId: "nope",
          },
        ],
        {
          projectId: "p",
          apiEndpoints: twoEndpoints(),
          apiServers: seedServers(),
        },
      ),
    ).toThrow(DataChangeError);
  });
});

describe("define_endpoint — the response paths the Preview session's load reads", () => {
  it("cursorPath · selectedKeysPath ride the draft: set, kept by other edits, cleared by an empty value, undone", async () => {
    const { toEndpointDraft } = await import("./dataChange");
    const set = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: toEndpointDraft(
            endpoint({
              responseMapping: {
                dataPath: "data",
                cursorPath: "next",
                selectedKeysPath: "selected",
              },
            }),
          ),
        },
      ],
      ctx(),
    );
    expect(set.apiEndpoints.get("getUsers")!.responseMapping).toEqual({
      dataPath: "data",
      cursorPath: "next",
      selectedKeysPath: "selected",
    });
    // (Another field's edit — the editor sends the whole endpoint — keeps them.)
    const other = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: toEndpointDraft({
            ...set.apiEndpoints.get("getUsers")!,
            path: "/people",
          }),
        },
      ],
      {
        projectId: "p",
        apiEndpoints: set.apiEndpoints,
        apiServers: seedServers(),
      },
    );
    expect(other.apiEndpoints.get("getUsers")!.responseMapping).toEqual({
      dataPath: "data",
      cursorPath: "next",
      selectedKeysPath: "selected",
    });
    // (An empty value clears one.)
    const cleared = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: {
            ...toEndpointDraft(other.apiEndpoints.get("getUsers")!),
            cursorPath: "",
          },
        },
      ],
      {
        projectId: "p",
        apiEndpoints: other.apiEndpoints,
        apiServers: seedServers(),
      },
    );
    expect(cleared.apiEndpoints.get("getUsers")!.responseMapping).toEqual({
      dataPath: "data",
      selectedKeysPath: "selected",
    });
    // (Undoing the first edit takes both away again.)
    const undone = reduceDataOps(new Map(), set.inverse, {
      projectId: "p",
      apiEndpoints: set.apiEndpoints,
      apiServers: seedServers(),
    });
    expect(undone.apiEndpoints.get("getUsers")!.responseMapping).toEqual({
      dataPath: "data",
    });
  });

  it("S2 D.3 — errorsPath (a submit's field errors) rides the draft: set, kept by other edits, cleared by an empty value", async () => {
    const { toEndpointDraft } = await import("./dataChange");
    const set = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: toEndpointDraft(
            endpoint({
              responseMapping: { dataPath: "", errorsPath: "errors" },
            }),
          ),
        },
      ],
      ctx(),
    );
    expect(set.apiEndpoints.get("getUsers")!.responseMapping).toEqual({
      dataPath: "",
      errorsPath: "errors",
    });
    const other = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: toEndpointDraft({
            ...set.apiEndpoints.get("getUsers")!,
            path: "/people",
          }),
        },
      ],
      {
        projectId: "p",
        apiEndpoints: set.apiEndpoints,
        apiServers: seedServers(),
      },
    );
    expect(other.apiEndpoints.get("getUsers")!.responseMapping.errorsPath).toBe(
      "errors",
    );
    const cleared = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: {
            ...toEndpointDraft(other.apiEndpoints.get("getUsers")!),
            errorsPath: "",
          },
        },
      ],
      {
        projectId: "p",
        apiEndpoints: other.apiEndpoints,
        apiServers: seedServers(),
      },
    );
    expect(cleared.apiEndpoints.get("getUsers")!.responseMapping).toEqual({
      dataPath: "",
    });
  });

  it("ADR-284 — totalPath and the query format ride the draft: set, kept by other edits, cleared by null, undone", async () => {
    const { toEndpointDraft } = await import("./dataChange");
    const set = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: toEndpointDraft(
            endpoint({
              responseMapping: { dataPath: "data", totalPath: "meta.total" },
              querySerialization: {
                kind: "suffix",
                suffixes: { contains: "_like", startsWith: "_start" },
              },
            }),
          ),
        },
      ],
      ctx(),
    );
    const saved = set.apiEndpoints.get("getUsers")!;
    expect(saved.responseMapping).toEqual({
      dataPath: "data",
      totalPath: "meta.total",
    });
    expect(saved.querySerialization).toEqual({
      kind: "suffix",
      suffixes: { contains: "_like", startsWith: "_start" },
    });
    const other = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: toEndpointDraft({ ...saved, path: "/people" }),
        },
      ],
      {
        projectId: "p",
        apiEndpoints: set.apiEndpoints,
        apiServers: seedServers(),
      },
    );
    expect(other.apiEndpoints.get("getUsers")!.querySerialization).toEqual(
      saved.querySerialization,
    );
    const { querySerialization: _format, ...plain } = saved;
    const cleared = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: toEndpointDraft(plain as ApiEndpoint),
        },
      ],
      {
        projectId: "p",
        apiEndpoints: other.apiEndpoints,
        apiServers: seedServers(),
      },
    );
    expect(cleared.apiEndpoints.get("getUsers")!).not.toHaveProperty(
      "querySerialization",
    );
    const undone = reduceDataOps(new Map(), set.inverse, {
      projectId: "p",
      apiEndpoints: set.apiEndpoints,
      apiServers: seedServers(),
    });
    expect(undone.apiEndpoints.get("getUsers")!).not.toHaveProperty(
      "querySerialization",
    );
    expect(undone.apiEndpoints.get("getUsers")!.responseMapping).toEqual({
      dataPath: "data",
    });
  });

  it("ADR-342 — 서버 종류 설정이 저장·재편집을 지난다: `suffixes: {}` 는 비어 있는 채로 남고, 새 키 · 응답 경로가 살아남는다", async () => {
    const { toEndpointDraft } = await import("./dataChange");
    const spring = {
      kind: "suffix" as const,
      suffixes: {},
      sortStyle: "joined" as const,
      sortParam: "sort",
      pageParam: "page",
      limitParam: "size",
      pageBase: 0 as const,
      pageSize: 20,
      oneOfLimit: 100,
      referencePaths: "dot" as const,
      listStyle: "comma" as const,
      preset: "springPageable",
    };
    const set = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: toEndpointDraft(
            endpoint({
              responseMapping: {
                dataPath: "content",
                totalPath: "totalElements",
                lastPath: "last",
              },
              querySerialization: spring,
            }),
          ),
        },
      ],
      ctx(),
    );
    const saved = set.apiEndpoints.get("getUsers")!;
    // `{}` 가 기본 표 (`_like` …) 로 바뀌지 않는다 — 비어 있다는 선언이다.
    expect(saved.querySerialization).toEqual(spring);
    expect(saved.querySerialization?.suffixes).toEqual({});
    expect(saved.responseMapping).toMatchObject({
      dataPath: "content",
      totalPath: "totalElements",
      lastPath: "last",
    });
    // 다시 열어 다른 칸만 고쳐도 그대로.
    const again = reduceDataOps(
      new Map(),
      [
        {
          op: "define_endpoint",
          endpoint: toEndpointDraft({ ...saved, path: "/people" }),
        },
      ],
      {
        projectId: "p",
        apiEndpoints: set.apiEndpoints,
        apiServers: seedServers(),
      },
    );
    const reopened = again.apiEndpoints.get("getUsers")!;
    expect(reopened.querySerialization).toEqual(spring);
    expect(reopened.responseMapping).toMatchObject({ lastPath: "last" });
  });
});
