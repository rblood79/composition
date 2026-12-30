// @vitest-environment jsdom
/**
 * ADR-212 Phase 1 — 생성 진입 6종. 붙여넣기는 규칙 파서 → 스키마 미리보기 → createDataTable
 * (152 wrapper, HC1) 한 번 · 결과는 role=status 와 편집기 열림. "AI 로 설명" 은 AI 입력창
 * 초안 + AI 패널 표시 (전송 0).
 */
import { cleanup, fireEvent, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const {
  collections,
  createDataTable,
  applyDataChange,
  createAndBindDataTable,
  openApiCreator,
  openTableEditor,
  setVisibility,
  quickConnect,
} = vi.hoisted(() => ({
  collections: new Map(),
  applyDataChange: vi.fn(async (_change: unknown) => ({ collectionIds: [] })),
  createDataTable: vi.fn(async (input: { name: string }) => ({
    id: "new-1",
    name: input.name,
  })),
  createAndBindDataTable: vi.fn(
    async ({ input }: { input: { name: string } }) => ({
      id: "new-qc",
      name: input.name,
    }),
  ),
  openApiCreator: vi.fn(),
  openTableEditor: vi.fn(),
  setVisibility: vi.fn(),
  quickConnect: {
    precheck: vi.fn(() => ({ ok: true }) as { ok: boolean; reason?: string }),
    readBack: vi.fn(() => true),
  },
}));

vi.mock("../../../stores/data", () => ({
  useDataStore: Object.assign(
    (selector: (s: Record<string, unknown>) => unknown) =>
      selector({ collections, createDataTable, applyDataChange }),
    { getState: () => ({ apiServers: new Map() }) },
  ),
}));
vi.mock("../stores/dataTableEditorStore", () => ({
  useDataTableEditorStore: (
    selector: (s: Record<string, unknown>) => unknown,
  ) => selector({ openApiCreator, openTableEditor }),
}));
vi.mock("../../../layout/panelWorkspaceVisibility", () => ({
  setPanelWorkspacePanelVisibility: setVisibility,
}));

import type { ReactNode } from "react";
import { I18nProvider, useI18n } from "@/i18n";
import { globalToast } from "../../../stores/toast";
import { DataTableCreator } from "./DataTableCreator";
import { SPRING_OPENAPI_30 } from "../../../../../../../packages/shared/src/collections/intake/__tests__/fixtures/springSamples";
import { useDataPanelStatusStore } from "../stores/dataPanelStatusStore";
import { useAiComposerDraftStore } from "../../ai/aiComposerDraft";
import {
  QuickConnectHostContext,
  type QuickConnectHost,
} from "../usage/quickConnectHost";

/** ADR-248 4e-9 C: the quick connect host (the catalog Builder provides the workspace's). */
const QUICK_CONNECT = {
  capture: () => null,
  precheck: quickConnect.precheck,
  planColumns: () => null,
  execute: createAndBindDataTable,
  readBack: quickConnect.readBack,
} as unknown as QuickConnectHost;

const wrap = (node: ReactNode) => (
  <I18nProvider initialLocale="en-US">
    <QuickConnectHostContext.Provider value={QUICK_CONNECT}>
      {node}
    </QuickConnectHostContext.Provider>
  </I18nProvider>
);
const press = (el: Element) => {
  fireEvent.pointerDown(el, { pointerType: "mouse", button: 0 });
  fireEvent.pointerUp(el, { pointerType: "mouse", button: 0 });
  fireEvent.click(el);
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  useDataPanelStatusStore.setState({ status: null });
  useAiComposerDraftStore.setState({ draft: null });
});

describe("DataTableCreator (ADR-212 Phase 1)", () => {
  it("시작 방법 6 이 radio 로 있고 기본은 프리셋", () => {
    const { getAllByRole } = render(
      wrap(<DataTableCreator projectId="p" onClose={() => {}} />),
    );
    const radios = getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("value"))).toEqual([
      "empty",
      "preset",
      "paste",
      "file",
      "schema",
      "api",
      "ai",
    ]);
    expect((radios[1] as HTMLInputElement).checked).toBe(true);
  });

  it("붙여넣기: 규칙 파서 → 미리보기 → createDataTable 1회 → status + 편집기 열림", async () => {
    const { container, getByLabelText, getByText } = render(
      wrap(<DataTableCreator projectId="p" onClose={() => {}} />),
    );
    fireEvent.click(getByLabelText("Paste"));
    fireEvent.change(getByLabelText("Table name"), {
      target: { value: "Members" },
    });
    fireEvent.change(getByLabelText("Paste rows"), {
      target: { value: "name\temail\nAna\tana@x.test\nBo\tbo@x.test" },
    });
    expect(getByText(/Preview — 2 fields · 2 rows/)).toBeTruthy();
    const create = [...container.querySelectorAll(".creator-footer button")].at(
      -1,
    )!;
    press(create);
    await vi.waitFor(() => expect(createDataTable).toHaveBeenCalledTimes(1));
    const input = createDataTable.mock.calls[0][0] as unknown as {
      name: string;
      schema: { key: string }[];
      mockData: unknown[];
    };
    expect(input.name).toBe("Members");
    expect(input.schema.map((f) => f.key)).toEqual(["name", "email"]);
    expect(input.mockData).toHaveLength(2);
    await vi.waitFor(() =>
      expect(useDataPanelStatusStore.getState().status?.message).toMatch(
        /Members/,
      ),
    );
    expect(openTableEditor).toHaveBeenCalledWith("new-1");
  });

  it("붙여넣기: 열 이름 제안 (_ID → 참조) 은 일치율과 함께 보이고, 고르기 전에는 연결하지 않는다", async () => {
    collections.set("warehouses", {
      id: "warehouses",
      name: "Warehouses",
      keyField: "k",
      schema: [{ id: "k", key: "id", type: "string" }],
      mockData: [{ id: "A" }, { id: "B" }],
      useMockData: true,
    });
    try {
      const { container, getByLabelText, getByRole, findByRole } = render(
        wrap(<DataTableCreator projectId="p" onClose={() => {}} />),
      );
      const user = userEvent.setup();
      fireEvent.click(getByLabelText("Paste"));
      fireEvent.change(getByLabelText("Paste rows"), {
        target: { value: "WAREHOUSE_ID\tQTY\nA\t1\nB\t2\nC\t3" },
      });
      const create = () =>
        press(
          [...container.querySelectorAll(".creator-footer button")].at(-1)!,
        );
      // 고르기 전: 연결 없음
      create();
      await vi.waitFor(() => expect(createDataTable).toHaveBeenCalled());
      const before = createDataTable.mock.calls.at(-1)![0] as unknown as {
        schema: { key: string; type: string; reference?: unknown }[];
      };
      expect(before.schema.find((f) => f.key === "WAREHOUSE_ID")).toMatchObject(
        { type: "string" },
      );
      expect(before.schema.some((f) => f.reference)).toBe(false);
      // 고른 뒤: 일치율이 보이고 참조로 만들어진다
      await user.click(
        getByRole("button", {
          name: /WAREHOUSE_ID · Data meaning suggestions/,
        }),
      );
      await user.click(
        await findByRole("option", {
          name: /Reference Warehouses · Matched 2/,
        }),
      );
      create();
      await vi.waitFor(() => expect(createDataTable).toHaveBeenCalledTimes(2));
      const after = createDataTable.mock.calls.at(-1)![0] as unknown as {
        schema: { key: string; type: string; reference?: unknown }[];
        mockData: Record<string, unknown>[];
      };
      expect(after.schema.find((f) => f.key === "WAREHOUSE_ID")).toMatchObject({
        type: "reference",
        reference: { collectionId: "warehouses", keyField: "k" },
      });
      expect(after.mockData[0]).toMatchObject({ WAREHOUSE_ID: "A" });
    } finally {
      collections.delete("warehouses");
    }
  });

  it("ADR-313 — 붙여넣기 미리보기 열 표: 큰 정수는 기본 선택 (글자 + bigInt) · key 필드 선택 칸 · 값은 저장 값으로", async () => {
    const { container, getByLabelText, getAllByText } = render(
      wrap(<DataTableCreator projectId="p" onClose={() => {}} />),
    );
    fireEvent.click(getByLabelText("Paste"));
    fireEvent.change(getByLabelText("Paste rows"), {
      target: { value: "ID\tUSE_YN\n9007199254740993\tY\n1001\tN" },
    });
    // (열 표 — key 필드 칸과 열마다의 타입 · 값 표현 칸.)
    expect(getAllByText("Key field").length).toBeGreaterThan(0);
    expect(container.querySelectorAll(".datatable-intake-column")).toHaveLength(
      2,
    );
    press([...container.querySelectorAll(".creator-footer button")].at(-1)!);
    await vi.waitFor(() => expect(createDataTable).toHaveBeenCalled());
    const input = createDataTable.mock.calls.at(-1)![0] as unknown as {
      schema: { key: string; type: string; id?: string; encoding?: unknown }[];
      mockData: Record<string, unknown>[];
      keyField?: string;
    };
    expect(input.schema.map((f) => [f.key, f.type, f.encoding])).toEqual([
      ["ID", "string", { kind: "bigInt" }],
      // (Y/N 은 후보일 뿐 — 고르지 않으면 글자 열.)
      ["USE_YN", "string", undefined],
    ]);
    expect(input.schema.every((f) => typeof f.id === "string")).toBe(true);
    expect(input.mockData).toEqual([
      { ID: "9007199254740993", USE_YN: "Y" },
      { ID: "1001", USE_YN: "N" },
    ]);
    expect(input.keyField).toBeUndefined();
  });

  it("ADR-313 — Schema: api-docs 붙여넣기 → 응답 스키마 · 행 경로 content · 열 표 · 표 + API 정의 한 변경 (네트워크 0)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { container, getByLabelText, findByText } = render(
      wrap(<DataTableCreator projectId="p" onClose={() => {}} />),
    );
    fireEvent.click(getByLabelText("Schema"));
    fireEvent.change(
      await vi.waitFor(() => getByLabelText("Or paste the JSON")),
      {
        target: { value: JSON.stringify(SPRING_OPENAPI_30) },
      },
    );
    await findByText(/Columns — 10 fields/);
    expect(container.querySelectorAll(".datatable-intake-column")).toHaveLength(
      10,
    );
    press([...container.querySelectorAll(".creator-footer button")].at(-1)!);
    await vi.waitFor(() => expect(applyDataChange).toHaveBeenCalled());
    const change = applyDataChange.mock.calls.at(-1)![0] as unknown as {
      ops: Record<string, unknown>[];
    };
    expect(change.ops.map((op) => op.op)).toEqual([
      "define_api_server",
      "create_collection",
      "set_source",
      "define_endpoint",
    ]);
    const created = change.ops[1] as {
      schema: { key: string; id: string; required?: boolean }[];
      keyField?: string;
    };
    expect(created.schema.map((f) => f.key)).toEqual([
      "REG_DTM",
      "createdAt",
      "USER_ID",
      "USER_NM",
      "USE_YN",
      "SALARY_AMT",
      "JOIN_DT",
      "ZIP_CD",
      "email",
      "DEPT_ID",
    ]);
    // (key 후보 USER_ID 가 key 필드 기본 — 필수 · 이름 · int64.)
    expect(created.keyField).toBe(
      created.schema.find((f) => f.key === "USER_ID")!.id,
    );
    expect(
      (change.ops[3] as { endpoint: Record<string, unknown> }).endpoint,
    ).toMatchObject({
      server: (change.ops[0] as { server: { key: string } }).server.key,
      method: "GET",
      path: "/api/users",
      dataPath: "content",
      totalPath: "totalElements",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("프리셋: 카드 선택 → 생성 조건 (seed · blank %) → 라벨 해소된 스키마 + seed 재현 행", async () => {
    const run = async (seedValue: string, blank: string) => {
      const { container, getByRole, getByText } = render(
        wrap(<DataTableCreator projectId="p" onClose={() => {}} />),
      );
      press(getByText("Contacts").closest("button")!);
      fireEvent.change(getByRole("textbox", { name: "Seed" }), {
        target: { value: seedValue },
      });
      // (The panel number field commits on blur.)
      const blankField = getByRole("textbox", { name: "Blank %" });
      fireEvent.change(blankField, { target: { value: blank } });
      fireEvent.blur(blankField);
      press([...container.querySelectorAll(".creator-footer button")].at(-1)!);
      await vi.waitFor(() => expect(createDataTable).toHaveBeenCalled());
      const input = createDataTable.mock.calls.at(-1)![0] as unknown as {
        name: string;
        schema: { key: string; label?: string }[];
        mockData: Record<string, unknown>[];
      };
      cleanup();
      return input;
    };
    const a = await run("demo", "0");
    expect(a.name).toBe("Contacts");
    expect(a.schema.find((f) => f.key === "email")?.label).toBe("Email");
    expect(a.mockData).toHaveLength(15);
    const b = await run("demo", "0");
    expect(b.mockData).toEqual(a.mockData);
    // blank 90% — required 아닌 email 은 대부분 비고 required name 은 전부 채워진다
    const c = await run("demo", "90");
    expect(c.mockData.every((row) => row.name !== null)).toBe(true);
    expect(
      c.mockData.filter((row) => row.email === null).length,
    ).toBeGreaterThan(7);
  });

  it("빈 테이블은 id 필드 하나로 만든다", async () => {
    const { container, getByLabelText } = render(
      wrap(<DataTableCreator projectId="p" onClose={() => {}} />),
    );
    fireEvent.click(getByLabelText("Empty table"));
    press([...container.querySelectorAll(".creator-footer button")].at(-1)!);
    await vi.waitFor(() => expect(createDataTable).toHaveBeenCalledTimes(1));
    expect(
      (createDataTable.mock.calls[0][0] as unknown as { schema: unknown[] })
        .schema,
    ).toEqual([{ key: "id", type: "string", required: true }]);
  });

  it("AI 로 설명: 초안을 AI 입력창에 넣고 AI 패널을 연다 — createDataTable 0", () => {
    const onClose = vi.fn();
    const { container, getByLabelText } = render(
      wrap(<DataTableCreator projectId="p" onClose={onClose} />),
    );
    fireEvent.click(getByLabelText("Describe to AI"));
    fireEvent.change(getByLabelText("Table name"), {
      target: { value: "Posts" },
    });
    fireEvent.change(getByLabelText("Describe the table"), {
      target: { value: "blog posts with title and tags" },
    });
    press([...container.querySelectorAll(".creator-footer button")].at(-1)!);
    expect(useAiComposerDraftStore.getState().draft).toBe(
      'Create a table "Posts": blog posts with title and tags',
    );
    expect(setVisibility).toHaveBeenCalledWith("ai", true);
    expect(createDataTable).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("API 에서: API 생성 패널로 넘긴다", () => {
    const { container, getByLabelText } = render(
      wrap(<DataTableCreator projectId="p" onClose={() => {}} />),
    );
    fireEvent.click(getByLabelText("From API"));
    press([...container.querySelectorAll(".creator-footer button")].at(-1)!);
    expect(openApiCreator).toHaveBeenCalledWith("p");
  });
});

// ADR-013 — Properties Data 행에서 연 연결 모드
describe("DataTableCreator — 연결 모드 (ADR-013)", () => {
  const connect = {
    elementId: "lb-1",
    pageId: "pg-1",
    elementType: "ListBox",
    elementLabel: "ListBox_1",
    binding: {},
  };
  const createButton = (container: HTMLElement) =>
    [...container.querySelectorAll(".creator-footer button")].at(-1)!;

  it("대상 안내 + 「Create & connect」 · 빈 테이블은 createAndBindDataTable 1회 (createDataTable 0) → read-back → status 에 대상 이름", async () => {
    const { container, getByLabelText, getByRole } = render(
      wrap(
        <DataTableCreator projectId="p" connect={connect} onClose={() => {}} />,
      ),
    );
    expect(getByRole("note").textContent).toMatch(/ListBox_1/);
    fireEvent.click(getByLabelText("Empty table"));
    expect(createButton(container).textContent).toBe("Create & connect");
    press(createButton(container));
    await vi.waitFor(() =>
      expect(createAndBindDataTable).toHaveBeenCalledTimes(1),
    );
    expect(createDataTable).not.toHaveBeenCalled();
    expect(quickConnect.precheck).toHaveBeenCalledWith(connect, "p");
    const [call] = createAndBindDataTable.mock.calls[0] as unknown as [
      {
        input: { name: string; project_id: string };
        target: unknown;
        projectId: string;
        replaceColumns: boolean;
      },
    ];
    expect(call.input.project_id).toBe("p");
    expect(call.target).toEqual(connect);
    expect(call.replaceColumns).toBe(false);
    expect(quickConnect.readBack).toHaveBeenCalledWith("lb-1", "new-qc");
    await vi.waitFor(() =>
      expect(useDataPanelStatusStore.getState().status?.message).toMatch(
        /ListBox_1/,
      ),
    );
    expect(openTableEditor).toHaveBeenCalledWith("new-qc");
  });

  it("실행 직전 검증 실패 (대상 삭제 등) 는 무변경 중단 — 어느 생성 액션도 부르지 않는다", async () => {
    quickConnect.precheck.mockReturnValueOnce({ ok: false, reason: "missing" });
    const { container, getByLabelText } = render(
      wrap(
        <DataTableCreator projectId="p" connect={connect} onClose={() => {}} />,
      ),
    );
    fireEvent.click(getByLabelText("Empty table"));
    press(createButton(container));
    await Promise.resolve();
    expect(createAndBindDataTable).not.toHaveBeenCalled();
    expect(createDataTable).not.toHaveBeenCalled();
    expect(openTableEditor).not.toHaveBeenCalled();
  });

  it("API/AI 는 연결 모드 미지원 — 사유 note + 「Continue without connecting」 로만 일반 인계", () => {
    const { container, getByLabelText, getAllByRole } = render(
      wrap(
        <DataTableCreator projectId="p" connect={connect} onClose={() => {}} />,
      ),
    );
    fireEvent.click(getByLabelText("From API"));
    expect(
      getAllByRole("note").some((n) =>
        /Not available in connect mode/.test(n.textContent ?? ""),
      ),
    ).toBe(true);
    expect(createButton(container).textContent).toBe(
      "Continue without connecting",
    );
    press(createButton(container));
    expect(openApiCreator).toHaveBeenCalledWith("p");
    expect(createAndBindDataTable).not.toHaveBeenCalled();
  });

  it("connect 없이 열면 종전 그대로 — note 0 · 「Create」 · createDataTable", () => {
    const { container, queryByRole } = render(
      wrap(<DataTableCreator projectId="p" onClose={() => {}} />),
    );
    expect(queryByRole("note")).toBeNull();
    expect(createButton(container).textContent).toBe("Create");
  });
});

function LocaleSwitch() {
  const { setLocale } = useI18n();
  return <button onClick={() => setLocale("ko-KR")}>한국어</button>;
}

it("keeps the current locale for file errors without changing the table name", async () => {
  const error = vi.spyOn(globalToast, "error");
  const view = render(
    wrap(
      <>
        <LocaleSwitch />
        <DataTableCreator
          projectId="p"
          initialMethod="file"
          onClose={() => {}}
        />
      </>,
    ),
  );
  fireEvent.change(view.getByLabelText("Table name"), {
    target: { value: "kept" },
  });
  fireEvent.click(view.getByText("한국어"));
  const file = new File(["invalid"], "bad.json", { type: "application/json" });
  Object.defineProperty(file, "text", { value: async () => "invalid" });
  fireEvent.change(view.container.querySelector('input[type="file"]')!, {
    target: { files: [file] },
  });
  await vi.waitFor(() =>
    expect(error).toHaveBeenCalledWith("파일에서 행을 읽지 못했습니다."),
  );
  error.mockRestore();
});

it("changes preset labels and field counts without changing the selection", async () => {
  const view = render(
    wrap(
      <>
        <LocaleSwitch />
        <DataTableCreator projectId="p" onClose={() => {}} />
      </>,
    ),
  );
  const card = view.getByText("Users").closest("button")!;
  const count = card
    .querySelector(".list-item-meta")!
    .textContent!.split(" ")[0];
  expect(view.getByRole("group", { name: "Users & Auth" })).toBeTruthy();
  press(card);
  fireEvent.click(view.getByText("한국어"));
  await view.findByRole("group", { name: "사용자 및 인증" });
  expect(card.textContent).toContain("사용자");
  expect(card.textContent).toContain("필드 " + count + "개");
  expect(card.getAttribute("aria-pressed")).toBe("true");
});
