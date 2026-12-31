// @vitest-environment jsdom
/**
 * ADR-212 Phase 4 — API 편집기: 요청 바 + Params/Headers/Body/Auth/Response 탭, 모든 쓰기는
 * applyDataChange define_endpoint (HC1), Auth 는 vault 참조 {{secret.NAME}} 만 문서에 (HC6),
 * "테이블로 저장" 은 create_collection+set_source+define_endpoint 한 DataChange.
 */
import { onServer } from "../../../stores/utils/__tests__/support/testApiServer";
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

// jsdom has no Web Animations (the response view segment's selection indicator asks for them).
(Element.prototype as { getAnimations?: () => Animation[] }).getAnimations ??=
  () => [];

const { applyDataChange, execute, apiRuns, collections } = vi.hoisted(() => ({
  applyDataChange: vi.fn(async () => ({ endpointIds: ["ep1"] })),
  execute: vi.fn(async () => ({})),
  apiRuns: new Map<string, unknown>(),
  collections: new Map<string, unknown>(),
}));

const { servers } = vi.hoisted(() => ({
  servers: new Map<string, unknown>(),
}));
vi.mock("../../../stores/data", () => ({
  useDataStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      applyDataChange,
      executeApiEndpoint: execute,
      loadingApis: new Set(),
      apiRuns,
      collections,
      apiServers: servers,
    }),
}));

import type { ReactNode } from "react";
import { I18nProvider } from "@/i18n";
import type { ApiEndpoint } from "../../../../types/builder/data.types";
import { apiSchemaResponse } from "../../../stores/utils/apiSchemaResponse";
import { ApiEndpointEditor } from "./ApiEndpointEditor";
import { WorkspaceContext } from "../../../catalogRuntime/react.runtime";
import type { CatalogWorkspace } from "../../../catalogRuntime/workspace";

const endpoint = {
  id: "ep1",
  project_id: "p",
  name: "orders",
  method: "GET",
  ...onServer("https://api.test"),
  path: "/orders",
  headers: [],
  queryParams: [],
  bodyType: "none",
  bodyTemplate: "",
  responseMapping: { dataPath: "" },
  timeout: 30000,
} as unknown as ApiEndpoint;

servers.set(endpoint.server.key, endpoint.server);

const wrap = (node: ReactNode) => (
  <I18nProvider initialLocale="en-US">{node}</I18nProvider>
);

function lastOps() {
  const call = applyDataChange.mock.calls.at(-1) as unknown as
    [{ ops: { op: string }[] }] | undefined;
  return call?.[0].ops;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  apiRuns.clear();
  collections.clear();
});

// 패널 Section 의 내용 영역도 제목 이름의 group 이다 (Disclosure 계약, 2026-11-10) — 같은 이름의 필드 묶음은
// 구획 안쪽 것을 고른다.
const fieldGroup = (name: string) =>
  screen
    .getAllByRole("group", { name })
    .find((el) => !el.classList.contains("section-content"))!;

describe("ApiEndpointEditor (ADR-212 Phase 4)", () => {
  it("필드 이름이 없는 본문 인증값은 값 대신 본문 위치를 알린다", () => {
    render(
      wrap(
        <ApiEndpointEditor
          endpoint={{
            ...endpoint,
            bodyType: "json",
            bodyTemplate: '"Bearer MOCK-STRING"',
          }}
          onClose={() => {}}
        />,
      ),
    );
    const warning = screen.getByText(/Credentials are written as text/);
    expect(warning.textContent).toContain("Body");
    expect(warning.textContent).not.toContain("MOCK-STRING");
  });

  it("요청 바 — Method/URL/Send, Send 는 executeApiEndpoint 호출", async () => {
    const { getByRole } = render(
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />),
    );
    const send = getByRole("button", { name: /Send/ });
    fireEvent.pointerDown(send, { button: 0 });
    fireEvent.pointerUp(send, { button: 0 });
    fireEvent.click(send);
    await waitFor(() => expect(execute).toHaveBeenCalledWith("ep1"));
  });

  // 2026-10-05 감사 — 저장은 IDB 쓰기 뒤에 store 에 반영된다. Send/Enter 는 URL 저장이 끝난 뒤에
  // 실행해야 고친 URL 로 나간다. blur 가 이미 저장한 URL 을 Send 가 한 번 더 쓰지도 않는다.
  // 2026-12-23 — 글자 탭 다섯은 패널 최소 폭 (228) 에 들어가지 않는다 (영어에서 모든 라벨이 말줄임).
  // 패널 아이콘 탭 줄: 탭마다 아이콘과 이름, 선택된 탭만 라벨.
  it("탭 줄 — 다섯 탭이 이름을 갖고 선택된 탭만 라벨을 단다", () => {
    render(wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />));
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.getAttribute("aria-label"))).toEqual([
      "Params",
      "Headers",
      "Body",
      "Auth",
      "Response",
    ]);
    for (const tab of tabs) expect(tab.querySelector("svg")).not.toBeNull();
    const labels = () =>
      tabs.map((tab) => tab.querySelector(".panel-tab-label")?.textContent);
    expect(labels()).toEqual([
      "Params",
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    fireEvent.click(screen.getByRole("tab", { name: "Response" }));
    expect(labels()).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      "Response",
    ]);
  });

  it("URL 을 고치고 Enter → 저장이 끝난 뒤에 실행", async () => {
    let finish: () => void = () => {};
    applyDataChange.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ endpointIds: ["ep1"] });
        }),
    );
    const { getByLabelText } = render(
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />),
    );
    const url = getByLabelText("Path") as HTMLInputElement;
    fireEvent.change(url, { target: { value: "https://api.test/users" } });
    fireEvent.keyDown(url, { key: "Enter" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(applyDataChange).toHaveBeenCalledTimes(1);
    expect(execute).not.toHaveBeenCalled();
    finish();
    await waitFor(() => expect(execute).toHaveBeenCalledWith("ep1"));
  });

  it("blur 로 저장한 URL 을 Send 가 다시 저장하지 않는다", async () => {
    const { getByLabelText, getByRole } = render(
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />),
    );
    const url = getByLabelText("Path") as HTMLInputElement;
    fireEvent.change(url, { target: { value: "https://api.test/users" } });
    fireEvent.blur(url);
    const send = getByRole("button", { name: /Send/ });
    fireEvent.pointerDown(send, { button: 0 });
    fireEvent.pointerUp(send, { button: 0 });
    fireEvent.click(send);
    await waitFor(() => expect(execute).toHaveBeenCalledWith("ep1"));
    expect(applyDataChange).toHaveBeenCalledTimes(1);
  });

  it("주소 편집 → define_endpoint (서버 · 그 아래 경로)", async () => {
    const { getByLabelText } = render(
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />),
    );
    const url = getByLabelText("Path") as HTMLInputElement;
    fireEvent.change(url, { target: { value: "https://api.test/users?q=1" } });
    fireEvent.blur(url);
    await waitFor(() => expect(applyDataChange).toHaveBeenCalled());
    const op = lastOps()?.[0] as { op: string; endpoint: { path: string } };
    expect(op.op).toBe("define_endpoint");
    expect(op.endpoint).toMatchObject({
      server: endpoint.server.key,
      path: "/users?q=1",
    });
  });

  it("없는 서버의 주소는 묻고, 추가하면 서버와 API 를 한 변경으로 쓴다 (ADR-356)", async () => {
    const { getByLabelText, getByRole } = render(
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />),
    );
    const url = getByLabelText("Path") as HTMLInputElement;
    fireEvent.change(url, { target: { value: "https://erp.new.test/o" } });
    fireEvent.blur(url);
    expect(applyDataChange).not.toHaveBeenCalled();
    fireEvent.click(getByRole("button", { name: "Add" }));
    await waitFor(() => expect(applyDataChange).toHaveBeenCalled());
    expect(lastOps()).toMatchObject([
      {
        op: "define_api_server",
        server: { key: "new", baseUrl: "https://erp.new.test" },
      },
      { op: "define_endpoint", endpoint: { server: "new", path: "/o" } },
    ]);
  });

  it("서버를 묻는 동안: Send 는 이전 요청을 보내지 않고, 그 사이의 편집은 추가 뒤에도 남는다", async () => {
    const at = (patch: object) =>
      wrap(
        <ApiEndpointEditor
          endpoint={{ ...endpoint, ...patch } as ApiEndpoint}
          onClose={() => {}}
        />,
      );
    const { getByLabelText, getByRole, rerender } = render(at({}));
    const url = getByLabelText("Path") as HTMLInputElement;
    fireEvent.change(url, { target: { value: "https://erp.new.test/o" } });
    fireEvent.keyDown(url, { key: "Enter" });
    const add = await waitFor(() => getByRole("button", { name: "Add" }));
    expect(execute).not.toHaveBeenCalled();
    const headers = [{ key: "X-Since", value: "1", enabled: true }];
    rerender(at({ method: "PUT", headers }));
    fireEvent.click(add);
    await waitFor(() => expect(applyDataChange).toHaveBeenCalled());
    expect(lastOps()![1]).toMatchObject({
      endpoint: { method: "PUT", path: "/o", headers },
    });
    expect(execute).not.toHaveBeenCalled();
  });

  it("붙여 넣은 cURL 의 서버를 묻는 동안에도 Send 는 이전 요청을 보내지 않는다", async () => {
    const { getByLabelText, getByRole } = render(
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />),
    );
    const url = getByLabelText("Path");
    fireEvent.paste(url, {
      clipboardData: { getData: () => "curl https://erp.new.test/o" },
    });
    await waitFor(() => getByRole("button", { name: "Add" }));
    fireEvent.keyDown(url, { key: "Enter" });
    await new Promise((done) => setTimeout(done, 20));
    expect(execute).not.toHaveBeenCalled();
    expect(applyDataChange).not.toHaveBeenCalled();
  });

  // 2026-12-23 — 실행 취소한 주소가 칸에 남아, 눌렀다 나가기만 해도 다시 저장됐다.
  it("URL — 실행 취소를 따라오고 blur 가 취소한 주소를 다시 저장하지 않는다 · 자기 저장은 더 친 글자를 지우지 않는다", async () => {
    const at = (path: string) =>
      wrap(
        <ApiEndpointEditor
          endpoint={{ ...endpoint, path }}
          onClose={() => {}}
        />,
      );
    const { getByLabelText, rerender } = render(at("/orders"));
    const url = getByLabelText("Path") as HTMLInputElement;
    const type = (value: string) =>
      fireEvent.change(url, { target: { value } });
    type("https://api.test/users");
    fireEvent.blur(url);
    type("https://api.test/users/1");
    rerender(at("/users"));
    expect(url.value).toBe("https://api.test/users/1");
    fireEvent.blur(url);
    rerender(at("/users/1"));
    expect(applyDataChange).toHaveBeenCalledTimes(2);
    // undo
    rerender(at("/users"));
    expect(url.value).toBe("/users");
    fireEvent.focus(url);
    fireEvent.blur(url);
    expect(applyDataChange).toHaveBeenCalledTimes(2);
    // the same address typed again is a new edit
    type("https://api.test/users/1");
    fireEvent.blur(url);
    expect(applyDataChange).toHaveBeenCalledTimes(3);
  });

  it("Params 탭 — 저장이 돌아오기 전에 지운 글자도 저장한다", () => {
    applyDataChange.mockImplementation(() => new Promise(() => {}));
    const { getByRole, container } = render(
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />),
    );
    fireEvent.click(getByRole("button", { name: "Add parameter" }));
    const key = container.querySelector(
      ".datatable-kv-row input",
    ) as HTMLInputElement;
    fireEvent.change(key, { target: { value: "p" } });
    fireEvent.change(key, { target: { value: "" } });
    expect(applyDataChange).toHaveBeenCalledTimes(2);
    applyDataChange.mockImplementation(async () => ({ endpointIds: ["ep1"] }));
  });

  it("Params 탭 — 파라미터 추가 → define_endpoint queryParams", async () => {
    const { getByRole, container } = render(
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />),
    );
    fireEvent.click(getByRole("tab", { name: "Params" }));
    const add = getByRole("button", { name: "Add parameter" });
    fireEvent.pointerDown(add, { button: 0 });
    fireEvent.pointerUp(add, { button: 0 });
    fireEvent.click(add);
    const keyInput = container.querySelector(
      ".datatable-kv-row input",
    ) as HTMLInputElement;
    fireEvent.change(keyInput, { target: { value: "page" } });
    await waitFor(() => expect(applyDataChange).toHaveBeenCalled());
    const op = lastOps()?.[0] as {
      op: string;
      endpoint: { queryParams: { key: string }[] };
    };
    expect(op.endpoint.queryParams.some((q) => q.key === "page")).toBe(true);
  });

  // 2026-10-23 사용자 보고 — 이름 칸에 빠르게 치면 글자가 빠졌다: 앞 글자의 저장이 늦게 돌아와
  // (store → endpoint) 그 값으로 draft 를 다시 seed 했다.
  it("Params 탭 — 빠르게 친 글자가 늦게 돌아온 앞 저장에 지워지지 않는다 (다른 편집은 다시 seed)", () => {
    applyDataChange.mockImplementation(() => new Promise(() => {}));
    const { getByRole, container, rerender } = render(
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />),
    );
    fireEvent.click(getByRole("tab", { name: "Params" }));
    const add = getByRole("button", { name: "Add parameter" });
    fireEvent.click(add);
    const keyInput = () =>
      container.querySelector(".datatable-kv-row input") as HTMLInputElement;
    fireEvent.change(keyInput(), { target: { value: "p" } });
    fireEvent.change(keyInput(), { target: { value: "pa" } });
    const withKey = (key: string) =>
      ({
        ...endpoint,
        queryParams: [{ key, value: "", type: "string", required: false }],
      }) as unknown as ApiEndpoint;
    rerender(
      wrap(<ApiEndpointEditor endpoint={withKey("p")} onClose={() => {}} />),
    );
    expect(keyInput().value).toBe("pa");
    rerender(
      wrap(<ApiEndpointEditor endpoint={withKey("pa")} onClose={() => {}} />),
    );
    expect(keyInput().value).toBe("pa");
    rerender(
      wrap(<ApiEndpointEditor endpoint={withKey("q")} onClose={() => {}} />),
    );
    expect(keyInput().value).toBe("q");
    applyDataChange.mockImplementation(async () => ({ endpointIds: ["ep1"] }));
  });

  it("Auth 탭 — 프리셋·secret 이름·값(이 기기에만) 필드가 뜬다 (vault 어법 HC6)", () => {
    const { getByRole } = render(
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />),
    );
    fireEvent.click(getByRole("tab", { name: "Auth" }));
    // 프리셋 선택 (기본 none) → auth 그룹이 존재. Select 상호작용·vault 저장은 live 검증.
    expect(fieldGroup("Auth")).toBeTruthy();
  });

  it("Response 탭 — 405 + Tus-Resumable 은 오류가 아니라 업로드 endpoint 안내 (ADR-201 후속: 자동 Send 프로브 405 노이즈)", () => {
    apiRuns.set("ep1", {
      runId: "r1",
      endpointId: "ep1",
      startedAt: "2026-09-17T00:00:00.000Z",
      durationMs: 12,
      ok: false,
      request: {
        method: "GET",
        url: "https://api.test/upload",
        headers: {},
        bodyType: "none",
      },
      response: {
        status: 405,
        statusText: "Method Not Allowed",
        headers: {
          "tus-resumable": "1.0.0",
          allow: "OPTIONS, POST, HEAD, PATCH, DELETE",
        },
        bodyPreview: "method not allowed",
        bodyTruncated: false,
        bodyBytes: 18,
      },
      error: "HTTP 405: Method Not Allowed",
    });
    const { container, getByText } = render(
      wrap(
        <ApiEndpointEditor
          endpoint={endpoint}
          onClose={() => {}}
          initialTab="response"
        />,
      ),
    );
    const note = container.querySelector("[data-upload-endpoint]");
    expect(note).not.toBeNull();
    expect(note?.getAttribute("data-upload-endpoint")).toBe("1.0.0");
    // {version} 은 formattedMessages 함수 등록이 있어야 치환된다 (정적 문자열만으로는 그대로 노출)
    expect(note?.textContent).toContain("Upload endpoint (TUS 1.0.0)");
    expect(note?.textContent).not.toContain("{version}");
    expect(note?.textContent).toContain("OPTIONS, POST, HEAD, PATCH, DELETE");
    expect(getByText(/Real upload in preview/)).toBeTruthy();
    // 실패 상태 줄 (status 405) 은 그리지 않는다 — 오류가 아니다
    expect(container.querySelector(".datatable-api-status")).toBeNull();
    expect(execute).toHaveBeenCalledWith("ep1");
  });

  it("긴 응답의 실제 배열 경로와 마지막 행까지 저장하고, 다음 응답에는 이전 행을 표시하지 않는다", async () => {
    const results = [{ name: "Tatooine" }, { name: "Alderaan" }];
    const payload = { padding: "x".repeat(2050), results };
    const body = JSON.stringify(payload);
    const response = {
      status: 200,
      statusText: "OK",
      headers: {},
      bodyPreview: body.slice(0, 2048),
      bodyTruncated: true,
      bodyBytes: body.length,
    };
    apiSchemaResponse.set(response, payload);
    apiRuns.set("ep1", { ok: true, response });
    const editor = () =>
      wrap(<ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />);
    const view = render(editor());
    fireEvent.click(screen.getByRole("tab", { name: "Response" }));
    fireEvent.click(screen.getByRole("radio", { name: "Schema" }));
    const save = screen.getByRole("button", { name: "Save as table" });
    fireEvent.pointerDown(save, { button: 0 });
    fireEvent.pointerUp(save, { button: 0 });
    fireEvent.click(save);
    await waitFor(() =>
      expect(lastOps()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ op: "create_collection", rows: results }),
          expect.objectContaining({
            op: "define_endpoint",
            endpoint: expect.objectContaining({ dataPath: "results" }),
          }),
        ]),
      ),
    );
    apiRuns.set("ep1", {
      ok: true,
      response: { ...response, bodyPreview: "{}", bodyTruncated: false },
    });
    view.rerender(editor());
    expect(screen.getByText(/no row array/i)).toBeTruthy();
  });

  // 2026-10-05 감사 — 「기존 테이블에 잇기」 는 고른 기존 collection 에 잇는다 (매번 새 uuid 로
  // set_source 를 보내 없는 collection 이라 항상 실패하던 결함).
  it("Schema — 기존 테이블에 잇기는 고른 collection 으로 set_source·define_endpoint", async () => {
    collections.set("c-orders", {
      id: "c-orders",
      name: "orders table",
      project_id: "p",
      schema: [],
    });
    apiRuns.set("ep1", {
      runId: "r1",
      endpointId: "ep1",
      startedAt: "2026-10-05T00:00:00.000Z",
      durationMs: 5,
      ok: true,
      request: {
        method: "GET",
        url: "https://api.test/orders",
        headers: {},
        bodyType: "none",
      },
      response: {
        status: 200,
        statusText: "OK",
        headers: {},
        bodyPreview: JSON.stringify([{ id: 1, name: "a" }]),
        bodyTruncated: false,
        bodyBytes: 20,
      },
    });
    const { getByRole, getByLabelText } = render(
      wrap(
        <ApiEndpointEditor
          endpoint={endpoint}
          onClose={() => {}}
          initialTab="params"
        />,
      ),
    );
    fireEvent.click(getByRole("tab", { name: "Response" }));
    // (Pretty · Raw · Schema is the panel segment — a single-select toggle group.)
    fireEvent.click(getByRole("radio", { name: /Schema/ }));
    fireEvent.click(getByLabelText("Attach to existing table"));
    const save = getByRole("button", { name: /Save/ });
    fireEvent.pointerDown(save, { button: 0 });
    fireEvent.pointerUp(save, { button: 0 });
    fireEvent.click(save);
    await waitFor(() => expect(applyDataChange).toHaveBeenCalled());
    const ops = lastOps() as {
      op: string;
      collectionId?: string;
      endpoint?: { targetCollectionId?: string };
    }[];
    expect(ops.map((op) => op.op)).toEqual(["set_source", "define_endpoint"]);
    expect(ops[0]!.collectionId).toBe("c-orders");
    expect(ops[1]!.endpoint?.targetCollectionId).toBe("c-orders");
  });

  // 2026-10-05 감사 — Auth 탭은 저장된 vault 이름을 읽어 오고, 값을 바꾸지 않은 blur 는 쓰지 않는다.
  it("Auth 탭 — 실행 취소한 인증 설정을 따라온다", () => {
    const at = (name?: string) =>
      wrap(
        <ApiEndpointEditor
          endpoint={
            {
              ...endpoint,
              headers: name
                ? [
                    {
                      key: "Authorization",
                      value: `Bearer {{secret.${name}}}`,
                      enabled: true,
                    },
                  ]
                : [],
            } as unknown as ApiEndpoint
          }
          onClose={() => {}}
          initialTab="auth"
        />,
      );
    const secret = () =>
      screen
        .queryByRole("group", { name: "Secret name" })
        ?.querySelector("input")?.value;
    const { rerender } = render(at("NEW"));
    rerender(at("OLD"));
    expect(secret()).toBe("OLD");
    rerender(at());
    expect(secret()).toBeUndefined();
    rerender(at("OLD"));
    expect(secret()).toBe("OLD");
  });

  // 2026-12-23 — Basic 은 일반 낱말 키 (`basic` — 한국어 「기본」) 가 아니라 인증 방식의 자기 이름을 쓴다.
  it("Auth 탭 — 인증 방식 넷이 저마다 인증 방식의 이름으로 나온다 (Basic 포함)", async () => {
    render(
      wrap(
        <ApiEndpointEditor
          endpoint={endpoint}
          onClose={() => {}}
          initialTab="auth"
        />,
      ),
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /None/ }));
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "None",
      "Bearer token",
      "API key",
      "Basic auth",
    ]);
  });

  // 2026-12-23 — 인증 탭이 바꾸는 항목은 자기가 정해 정의에 저장한 것이다 (`auth`). 편집마다 · 편집기를 열
  // 때마다 요청을 다시 읽어 추측하면 앞 편집이 남긴 행 (다른 secret 참조 헤더 · 이름이 API key 같은 쿼리) 이
  // 다음 편집에서 지워지거나, 자기가 쓴 항목이 남아 secret 이 두 곳에 실린다.
  it("Auth 탭 — 이어서 바꿔도 · 다시 열어도 자기가 쓴 항목만 바꾼다 (다른 행은 남고 secret 은 한 곳)", async () => {
    let current = {
      ...endpoint,
      headers: [
        { key: "X-Client", value: "{{secret.B}}", enabled: true },
        { key: "Authorization", value: "Bearer {{secret.A}}", enabled: true },
      ],
      queryParams: [
        { key: "key", value: "k", type: "string", required: false },
      ],
    } as unknown as ApiEndpoint;
    const at = () =>
      wrap(
        <ApiEndpointEditor
          endpoint={current}
          onClose={() => {}}
          initialTab="auth"
        />,
      );
    let view = render(at());
    const user = userEvent.setup();
    /** The store's part: the definition saved comes back as the endpoint. */
    const saved = async () => {
      await waitFor(() => expect(applyDataChange).toHaveBeenCalled());
      const next = (
        lastOps()![0] as unknown as {
          endpoint: Partial<ApiEndpoint> & {
            auth?: ApiEndpoint["auth"] | null;
          };
        }
      ).endpoint;
      current = {
        ...current,
        headers: next.headers,
        queryParams: next.queryParams,
        auth: next.auth ?? undefined,
      } as ApiEndpoint;
      applyDataChange.mockClear();
      view.rerender(at());
      return [
        ...(current.headers ?? []).map((h) => `${h.key}: ${h.value}`),
        ...(current.queryParams ?? []).map((q) => `?${q.key}=${q.value}`),
      ];
    };
    const choose = async (shown: RegExp, option: string) => {
      await user.click(screen.getByRole("button", { name: shown }));
      await user.click(await screen.findByRole("option", { name: option }));
    };

    /** Another tab and back: the Auth tab is unmounted meanwhile. */
    const lookAway = () => {
      fireEvent.click(screen.getByRole("tab", { name: "Headers" }));
      fireEvent.click(screen.getByRole("tab", { name: "Auth" }));
    };

    await choose(/Bearer token/, "None");
    expect(await saved()).toEqual(["X-Client: {{secret.B}}", "?key=k"]);
    lookAway();
    // (No preset names no secret: the tab opened again offers the endpoint's own name.)
    await choose(/None/, "API key");
    expect(await saved()).toEqual([
      "X-Client: {{secret.B}}",
      "X-API-Key: {{secret.ORDERS_KEY}}",
      "?key=k",
    ]);
    const name = screen
      .getByRole("group", { name: "Key name" })
      .querySelector("input")!;
    fireEvent.change(name, { target: { value: "X-Foo" } });
    fireEvent.blur(name);
    expect(await saved()).toEqual([
      "X-Client: {{secret.B}}",
      "X-Foo: {{secret.ORDERS_KEY}}",
      "?key=k",
    ]);
    lookAway();
    expect(
      screen.getByRole("group", { name: "Key name" }).querySelector("input")!
        .value,
    ).toBe("X-Foo");
    expect(current.auth).toEqual({
      type: "apiKey",
      in: "header",
      name: "X-Foo",
      secretName: "ORDERS_KEY",
    });
    // The editor closed and opened again (another API chosen and back · a reload): the preset is
    // the one stored — `X-Client`, the first vault reference, is not taken for it.
    view.unmount();
    view = render(at());
    expect(
      screen.getByRole("group", { name: "Key name" }).querySelector("input")!
        .value,
    ).toBe("X-Foo");
    const reopened = screen
      .getByRole("group", { name: "Secret name" })
      .querySelector("input")!;
    fireEvent.change(reopened, { target: { value: "NEXT" } });
    fireEvent.blur(reopened);
    expect(await saved()).toEqual([
      "X-Client: {{secret.B}}",
      "X-Foo: {{secret.NEXT}}",
      "?key=k",
    ]);
    // Its row removed in the Headers tab: no preset is shown (not `X-Client`), and choosing one
    // again leaves `X-Client` alone.
    current = {
      ...current,
      headers: [{ key: "X-Client", value: "{{secret.B}}", enabled: true }],
    } as ApiEndpoint;
    view.unmount();
    view = render(at());
    expect(screen.queryByRole("group", { name: "Key name" })).toBeNull();
    await choose(/None/, "API key");
    expect(await saved()).toEqual([
      "X-Client: {{secret.B}}",
      "X-API-Key: {{secret.ORDERS_KEY}}",
      "?key=k",
    ]);
    const again = screen
      .getByRole("group", { name: "Key name" })
      .querySelector("input")!;
    fireEvent.change(again, { target: { value: "X-Foo" } });
    fireEvent.blur(again);
    expect(await saved()).toEqual([
      "X-Client: {{secret.B}}",
      "X-Foo: {{secret.ORDERS_KEY}}",
      "?key=k",
    ]);
    await choose(/API key/, "Bearer token");
    expect(await saved()).toEqual([
      "X-Client: {{secret.B}}",
      "Authorization: Bearer {{secret.ORDERS_KEY}}",
      "?key=k",
    ]);

    // The last edit undone (the definition before it — rows and preset): the tab follows, and its
    // next edit replaces that entry.
    current = {
      ...current,
      headers: [
        { key: "X-Client", value: "{{secret.B}}", enabled: true },
        { key: "X-Foo", value: "{{secret.ORDERS_KEY}}", enabled: true },
      ],
      auth: {
        type: "apiKey",
        in: "header",
        name: "X-Foo",
        secretName: "ORDERS_KEY",
      },
    } as ApiEndpoint;
    view.rerender(at());
    const keyName = () =>
      screen.getByRole("group", { name: "Key name" }).querySelector("input")!;
    expect(keyName().value).toBe("X-Foo");
    fireEvent.change(keyName(), { target: { value: "X-Bar" } });
    fireEvent.blur(keyName());
    expect(await saved()).toEqual([
      "X-Client: {{secret.B}}",
      "X-Bar: {{secret.ORDERS_KEY}}",
      "?key=k",
    ]);

    // No preset, then an Authorization header written elsewhere (a pasted cURL, the Headers tab):
    // the tab shows it.
    await choose(/API key/, "None");
    expect(await saved()).toEqual(["X-Client: {{secret.B}}", "?key=k"]);
    expect(current.auth).toEqual({ type: "none" });
    // (Opened again it is still none: `X-Client` is the user's own row.)
    view.unmount();
    view = render(at());
    expect(screen.queryByRole("group", { name: "Secret name" })).toBeNull();
    current = {
      ...current,
      headers: [
        ...(current.headers ?? []),
        { key: "Authorization", value: "Bearer {{secret.Z}}", enabled: true },
      ],
    } as ApiEndpoint;
    view.rerender(at());
    expect(
      screen.getByRole("group", { name: "Secret name" }).querySelector("input")!
        .value,
    ).toBe("Z");
  });

  it("붙여 넣은 cURL 은 다른 요청이다 — 저장된 인증 방식을 지운다 (인증 탭이 붙여 넣은 행을 읽는다)", async () => {
    render(
      wrap(
        <ApiEndpointEditor
          endpoint={{ ...endpoint, auth: { type: "none" } } as ApiEndpoint}
          onClose={() => {}}
        />,
      ),
    );
    fireEvent.paste(screen.getByRole("textbox", { name: "Path" }), {
      clipboardData: {
        getData: () =>
          "curl https://api.test/items -H 'Authorization: Bearer {{secret.T}}'",
      },
    });
    await waitFor(() => expect(applyDataChange).toHaveBeenCalled());
    const saved = (
      lastOps()![0] as unknown as {
        endpoint: { auth: unknown; headers: { key: string }[] };
      }
    ).endpoint;
    expect(saved.auth).toBeNull();
    expect(saved.headers.map((h) => h.key)).toEqual(["Authorization"]);
  });

  it("Auth 탭 — 저장된 secret 이름을 보이고 바꾸지 않은 blur 는 쓰지 않는다", async () => {
    const withAuth = {
      ...endpoint,
      headers: [
        {
          key: "Authorization",
          value: "Bearer {{secret.MY_TOKEN}}",
          enabled: true,
        },
      ],
    } as unknown as ApiEndpoint;
    const { getByRole } = render(
      wrap(
        <ApiEndpointEditor
          endpoint={withAuth}
          onClose={() => {}}
          initialTab="auth"
        />,
      ),
    );
    // (The panel field: its legend names the group, the input sits in its box.)
    const secret = getByRole("group", { name: "Secret name" }).querySelector(
      "input",
    ) as HTMLInputElement;
    expect(secret.value).toBe("MY_TOKEN");
    fireEvent.focus(secret);
    fireEvent.blur(secret);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(applyDataChange).not.toHaveBeenCalled();
  });
});

describe("ADR-284 — the query format (Params tab)", () => {
  /** A workspace whose graph binds one node to `users` with an `or` view (task ⑥). */
  const workspace = {
    runtime: {
      subscribeSteps: () => () => {},
      graph: {
        revision: 1,
        bindingsOf: (ref: string) =>
          new Set(ref === "data:collection:users" ? ["project:node:list"] : []),
        getEntry: (id: string) =>
          id === "project:node:list"
            ? {
                kind: "node",
                id,
                name: "People list",
                binding: {
                  source: "dataTable",
                  collectionId: "data:collection:users",
                  view: {
                    where: {
                      id: "where",
                      op: "and",
                      items: [
                        {
                          id: "either",
                          op: "or",
                          items: [
                            {
                              id: "f",
                              fields: [["data:field:f-gender"]],
                              op: "equals",
                              value: "female",
                            },
                            {
                              id: "y",
                              fields: [["data:field:f-age"]],
                              op: "lt",
                              value: 25,
                            },
                          ],
                        },
                        {
                          id: "s",
                          fields: [["data:field:f-name"]],
                          op: "startsWith",
                          value: "K",
                        },
                      ],
                    },
                  },
                },
              }
            : undefined,
      },
    },
  } as unknown as CatalogWorkspace;
  const suffixEndpoint = {
    ...endpoint,
    targetCollection: "Users",
    querySerialization: { kind: "suffix" },
  } as unknown as ApiEndpoint;

  it("the comparison table shows json-server's defaults; the views list what the format cannot carry; a named suffix saves the table", async () => {
    collections.set("users", {
      id: "users",
      name: "Users",
      schema: [
        { id: "f-name", key: "name", type: "string" },
        { id: "f-gender", key: "gender", type: "string" },
        { id: "f-age", key: "age", type: "number" },
      ],
    });
    const { getByRole } = render(
      wrap(
        <WorkspaceContext.Provider value={workspace}>
          <ApiEndpointEditor endpoint={suffixEndpoint} onClose={() => {}} />
        </WorkspaceContext.Provider>,
      ),
    );
    const table = getByRole("group", { name: "Comparison → parameter" });
    const input = (op: string) =>
      [...table.querySelectorAll("label")]
        .find((label) => label.textContent?.startsWith(op))!
        .querySelector("input")!;
    expect(input("contains").value).toBe("{field}_like");
    expect(input("equals").value).toBe("{field}");
    expect(input("startsWith").value).toBe("");
    const views = getByRole("list", {
      name: "Data views reading this collection",
    });
    expect(views.textContent).toContain("People list");
    expect(views.textContent).toContain('"either" or-group');
    expect(views.textContent).toContain('"s" startsWith');
    // (Naming `startsWith` saves the whole table — json-server's rows stay.)
    fireEvent.change(input("startsWith"), {
      target: { value: "{field}_start" },
    });
    fireEvent.blur(input("startsWith"));
    await waitFor(() => expect(lastOps()).toBeDefined());
    const op = lastOps()![0] as unknown as {
      endpoint: {
        querySerialization: { kind: string; suffixes: Record<string, string> };
      };
    };
    expect(op.endpoint.querySerialization.kind).toBe("suffix");
    expect(op.endpoint.querySerialization.suffixes).toMatchObject({
      contains: "_like",
      equals: "",
      startsWith: "_start",
    });
  });

  // 2026-10-29 live — a field typed in and then left by pressing another tab kept nothing: the tab
  // switch removes the field inside React's commit, where its blur is not delivered.
  it("an edit left by pressing another tab is saved (a path field · a query table cell)", async () => {
    const { getByRole } = render(
      wrap(
        <WorkspaceContext.Provider value={workspace}>
          <ApiEndpointEditor endpoint={suffixEndpoint} onClose={() => {}} />
        </WorkspaceContext.Provider>,
      ),
    );
    const cursor = getByRole("group", {
      name: "Next page cursor path",
    }).querySelector("input")!;
    fireEvent.focus(cursor);
    fireEvent.change(cursor, { target: { value: "meta.next" } });
    const table = getByRole("group", { name: "Comparison → parameter" });
    const startsWith = [...table.querySelectorAll("label")]
      .find((label) => label.textContent?.startsWith("startsWith"))!
      .querySelector("input")!;
    fireEvent.focus(startsWith);
    fireEvent.change(startsWith, { target: { value: "{field}_start" } });
    fireEvent.click(getByRole("tab", { name: "Headers" }));
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(2));
    const sent = applyDataChange.mock.calls.map(
      (call) =>
        (call as unknown as [{ ops: { endpoint: ApiEndpoint }[] }])[0].ops[0]!
          .endpoint,
    );
    // (The draft carries the response paths flat — `toEndpointDraft`.)
    expect(
      sent.some(
        (e) => (e as { cursorPath?: string }).cursorPath === "meta.next",
      ),
    ).toBe(true);
    expect(
      sent.some(
        (e) =>
          (e.querySerialization as { suffixes?: Record<string, string> })
            ?.suffixes?.startsWith === "_start",
      ),
    ).toBe(true);
  });
});

// 2026-12-14 — the Preview request storm: a next cursor (`cursorPath`) the request has no place to
// send asks the first page again. The editor says so where the cursor path is, and adds the place.
describe("a next cursor the request has no place for (cursorPath)", () => {
  const paged = (rest: Record<string, unknown> = {}) =>
    ({
      ...endpoint,
      responseMapping: { dataPath: "items", cursorPath: "next" },
      ...rest,
    }) as unknown as ApiEndpoint;
  const notice = () =>
    screen.queryByText(/The request has no place for the cursor/);
  const press = (button: HTMLElement) => {
    fireEvent.pointerDown(button, { button: 0 });
    fireEvent.pointerUp(button, { button: 0 });
    fireEvent.click(button);
  };

  it("says so and adds `cursor={{ cursor }}` to the query", async () => {
    const { getByRole } = render(
      wrap(<ApiEndpointEditor endpoint={paged()} onClose={() => {}} />),
    );
    expect(notice()).not.toBeNull();
    press(getByRole("button", { name: "Add cursor parameter" }));
    await waitFor(() => expect(applyDataChange).toHaveBeenCalled());
    const op = lastOps()?.[0] as unknown as {
      endpoint: { queryParams: { key: string; value: string }[] };
    };
    expect(op.endpoint.queryParams).toEqual([
      expect.objectContaining({ key: "cursor", value: "{{ cursor }}" }),
    ]);
  });

  it("says nothing where the query reads {{ cursor }}, a numbered page format carries the page, or no cursor path is named", () => {
    for (const shape of [
      paged({ queryParams: [{ key: "page", value: "{{ cursor }}" }] }),
      paged({ querySerialization: { kind: "suffix", pageSize: 20 } }),
      endpoint,
    ]) {
      render(wrap(<ApiEndpointEditor endpoint={shape} onClose={() => {}} />));
      expect(notice()).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Add cursor parameter" }),
      ).toBeNull();
      cleanup();
    }
  });

  it("a `body` format on POST: only a list with no view stops — says so", () => {
    render(
      wrap(
        <ApiEndpointEditor
          endpoint={paged({
            method: "POST",
            querySerialization: { kind: "body" },
          })}
          onClose={() => {}}
        />,
      ),
    );
    expect(notice()).toBeNull();
    expect(
      screen.queryByText(/A list with no view has no place for the cursor/),
    ).not.toBeNull();
    expect(
      screen.queryByRole("button", { name: "Add cursor parameter" }),
    ).not.toBeNull();
  });

  it("says nothing where the last Send's next cursor is an address (followed as is)", () => {
    apiRuns.set("ep1", {
      ok: true,
      response: {
        status: 200,
        statusText: "OK",
        headers: {},
        bodyPreview: JSON.stringify({
          items: [],
          next: "https://api.test/orders?page=2",
        }),
        bodyTruncated: false,
        bodyBytes: 60,
      },
    });
    render(wrap(<ApiEndpointEditor endpoint={paged()} onClose={() => {}} />));
    expect(notice()).toBeNull();
  });
});
