import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { generateCodeView } from "../../../../../../packages/shared/src/codeView/generate";
import type { CodeViewCollection } from "../../../../../../packages/shared/src/codeView/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-341 Phase 6 — Code 보기: 필드의 선택지에 연결한 목록 (`binding.options`) 은 그 선택지를 행으로 쓴다.
 * 코드는 문서의 선택지 목록을 배열로 두고 (`value` 키 · `label` 이름), 비활성 선택지는 `inactive` 로 남는다.
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const TASKS: CodeViewCollection & {
  readonly mockData: readonly Record<string, unknown>[];
} = {
  id: "tasks",
  name: "Tasks",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    {
      id: "f-status",
      key: "status",
      type: "string",
      options: [
        { value: "OPEN", label: "접수", tone: "informative" },
        { value: "DONE", tone: "positive" },
        { value: "OLD", inactive: true },
      ],
    },
  ],
  mockData: [{ id: "t1", status: "OPEN" }],
};

describe("ADR-341 Phase 6 — Code 보기의 선택지 연결", () => {
  it("선택지에 연결한 ListBox 는 문서의 선택지를 행 배열로 쓰고, 연결하지 않으면 컬렉션 행이다", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const h = await openAdr280Preview(["ListBox"]);
    act(() => {
      h.session.receive({
        type: "CATALOG_DATA",
        version: 1,
        collections: [{ ...TASKS, runtimeData: [], useMockData: true }],
        variables: [],
        apiEndpoints: [],
      } as never);
    });
    const [list] = h.ids as [NodeId];
    const HOME = "project:page:home" as never;
    const code = () =>
      generateCodeView({
        reader: h.workspace.runtime.graph,
        pageId: HOME,
        collections: [TASKS],
      }).code;

    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: list }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "tasks",
          name: "tasks",
        })!,
      ),
    );
    await settle();
    const plain = code();
    expect(plain).not.toContain("접수");

    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: list }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "tasks",
          name: "tasks",
          options: "f-status",
        })!,
      ),
    );
    await settle();
    const withOptions = code();
    expect(withOptions).toContain("value: 'OPEN'");
    expect(withOptions).toContain("label: '접수'");
    expect(withOptions).toContain("label: 'DONE'"); // (라벨이 없으면 값이 이름이다)
    expect(withOptions).toContain("inactive: true");
    expect(withOptions).toContain("isDisabled={item.inactive}");
    h.view.unmount();
  });
});
