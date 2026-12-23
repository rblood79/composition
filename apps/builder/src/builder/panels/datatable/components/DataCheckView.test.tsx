// @vitest-environment jsdom
/**
 * 「데이터 점검」 — 한 줄이 객체 · 문제 값 · 사유 · 영향 · 고칠 자리를 잇고, 줄의 버튼이 그 표의 칸으로 간다.
 * 같은 결과를 표 목록의 입구와 배지가 읽는다.
 */
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = {
  collections: new Map<string, unknown>([
    [
      "warehouses",
      {
        id: "warehouses",
        name: "Warehouses",
        keyField: "w-id",
        useMockData: true,
        schema: [{ id: "w-id", key: "id", type: "string" }],
        mockData: [{ id: "A" }, { id: "B" }, { id: "B" }],
      },
    ],
    [
      "orders",
      {
        id: "orders",
        name: "Orders",
        keyField: "o-id",
        useMockData: true,
        schema: [
          { id: "o-id", key: "id", type: "string" },
          {
            id: "o-wh",
            key: "wh",
            type: "reference",
            reference: {
              collectionId: "warehouses",
              keyField: "w-id",
              constraints: { required: true },
            },
          },
        ],
        mockData: [
          { id: "1", wh: "A" },
          { id: "2", wh: "Z" },
        ],
      },
    ],
  ]),
  apiEndpoints: new Map<string, unknown>(),
  apiRuns: new Map(),
  runtimeReads: new Map<string, unknown>(),
  readAllEndpoint: vi.fn(async () => {}),
  deleteCollection: vi.fn(),
};
vi.mock("../../../stores/data", () => ({
  useDataStore: (selector: (s: typeof state) => unknown) => selector(state),
}));

import { I18nProvider } from "@/i18n";
import { DataCheckView } from "./DataCheckView";
import { DataTableList } from "./DataTableList";
import { useDataTableEditorStore } from "../stores/dataTableEditorStore";
import type { DataTable } from "../../../../types/builder/data.types";
import { dataCheck } from "../utils/dataCheck";
import {
  DataUsageSourceContext,
  type DataUsageSource,
} from "../usage/dataUsageSource";

const USAGE: DataUsageSource = {
  useCollectionUsage: () => new Map(),
  useFieldUsage: () => [],
};
const result = () =>
  dataCheck([...state.collections.values()] as DataTable[], "UTC");

const view = (node: React.ReactNode) =>
  render(
    <I18nProvider initialLocale="en-US">
      <DataUsageSourceContext.Provider value={USAGE}>
        {node}
      </DataUsageSourceContext.Provider>
    </I18nProvider>,
  );

afterEach(() => {
  cleanup();
  useDataTableEditorStore.setState({ mode: null, locate: null });
});

describe("DataCheckView", () => {
  it("한 줄에 표 · 필드 · 문제 값 · 사유 · 영향이 함께 보인다", () => {
    view(<DataCheckView check={{ status: "ready", result: result() }} />);
    const lines = screen.getAllByRole("listitem");
    const missing = lines.find((line) => line.dataset.code === "missing")!;
    expect(missing.textContent).toContain("Orders");
    expect(missing.textContent).toContain("Z");
    expect(missing.textContent).toMatch(/Impact/);
    const shared = lines.find((line) => line.dataset.code === "keyShared")!;
    expect(shared.textContent).toContain("Warehouses");
    expect(shared.textContent).toContain("B");
  });

  it("ADR-351 — 계층의 순환 줄은 종류 · 도는 길을 보이고 고리 하나에 한 줄이다", () => {
    const before = state.collections;
    state.collections = new Map<string, unknown>([
      [
        "units",
        {
          id: "units",
          name: "Units",
          keyField: "u-id",
          useMockData: true,
          schema: [
            { id: "u-id", key: "id", type: "string" },
            {
              id: "u-up",
              key: "up",
              type: "reference",
              reference: {
                collectionId: "units",
                keyField: "u-id",
                hierarchy: { name: "Org", kind: "membership" },
              },
            },
          ],
          mockData: [
            { id: "A", up: "B" },
            { id: "B", up: "A" },
            { id: "C", up: "A" },
          ],
        },
      ],
    ]);
    try {
      view(<DataCheckView check={{ status: "ready", result: result() }} />);
      const lines = document.querySelectorAll('[data-code="cycle"]');
      expect(lines).toHaveLength(1);
      expect(lines[0]!.textContent).toContain("Units · up (Membership)");
      expect(lines[0]!.textContent).toMatch(/A.*B.*A/);
    } finally {
      state.collections = before;
    }
  });
  it("줄의 「행 보기」 는 그 표의 그 행 · 필드로 연다", () => {
    view(<DataCheckView check={{ status: "ready", result: result() }} />);
    const line = screen
      .getAllByRole("listitem")
      .find((item) => item.dataset.code === "missing")!;
    fireEvent.click(line.querySelector("button")!);
    const store = useDataTableEditorStore.getState();
    expect(store.mode).toEqual({ type: "table-edit", tableId: "orders" });
    expect(store.locate).toMatchObject({
      tableId: "orders",
      fieldId: "o-wh",
      rowIndex: 1,
    });
    const orders = state.collections.get("orders") as DataTable;
    expect(store.locate?.row).toBe(orders.mockData[1]);
  });

  it("공유 결과가 준비될 때까지 전체 정상을 표시하지 않는다", () => {
    view(<DataCheckView check={{ status: "pending" }} />);
    expect(screen.getByRole("status").textContent).toMatch(
      /Checking project data/,
    );
    expect(screen.queryByText(/checked items are OK/)).toBeNull();
  });

  it("보이지 않는 진단 수는 표시한 줄 배열 길이가 아니라 전체 집계에서 읽는다", () => {
    const checkResult = {
      ...result(),
      violation: 201,
    };
    view(<DataCheckView check={{ status: "ready", result: checkResult }} />);
    expect(
      screen.getByText(/199 more results exceed the display limit/),
    ).toBeDefined();
  });
});

describe("DataCheckView — 모두 정상", () => {
  it("줄이 없으면 정상 문구를 보인다", () => {
    const held = new Map(state.collections);
    state.collections.delete("orders");
    state.collections.set("warehouses", {
      id: "warehouses",
      name: "Warehouses",
      keyField: "w-id",
      useMockData: true,
      schema: [{ id: "w-id", key: "id", type: "string" }],
      mockData: [{ id: "A" }, { id: "B" }],
    });
    try {
      view(<DataCheckView check={{ status: "ready", result: result() }} />);
      expect(screen.queryAllByRole("listitem")).toHaveLength(0);
      expect(document.body.textContent).toMatch(/checked items are OK/);
    } finally {
      state.collections.clear();
      for (const [key, value] of held) state.collections.set(key, value);
    }
  });
});

describe("DataTableList — 점검의 입구와 배지", () => {
  it("입구는 위반 · 미확인 수를 보이고 점검 화면을 연다", () => {
    view(
      <DataTableList
        projectId="p1"
        check={result()}
        editingId={null}
        onEditingChange={() => {}}
        onCreateClick={() => {}}
      />,
    );
    const entry = document.querySelector<HTMLElement>(
      ".datatable-check-entry",
    )!;
    expect(entry.textContent).toMatch(/2/);
    expect(entry.dataset.status).toBe("violation");
    fireEvent.click(entry);
    expect(useDataTableEditorStore.getState().mode).toEqual({
      type: "checks",
      projectId: "p1",
    });
    const badges = [...document.querySelectorAll(".datatable-check-badge")];
    expect(badges.map((badge) => badge.textContent)).toEqual(["1", "1"]);
  });
});

describe("ADR-350 Decision 7 — 「Read all」 on an API table's unknown line", () => {
  it("reads the table, shows the read in progress and why one stopped", () => {
    const held = [...state.collections];
    state.collections.clear();
    state.collections.set("people", {
      id: "people",
      name: "People",
      keyField: "p-id",
      useMockData: false,
      schema: [{ id: "p-id", key: "id", type: "string" }],
      mockData: [],
      runtimeData: [{ id: "x" }],
    });
    state.apiEndpoints.set("people", {
      id: "api",
      name: "people",
      targetCollectionId: "people",
    });
    try {
      const check = () => ({
        status: "ready" as const,
        result: dataCheck(
          [...state.collections.values()] as DataTable[],
          "UTC",
        ),
      });
      const first = view(<DataCheckView check={check()} />);
      fireEvent.click(screen.getByRole("button", { name: "Read all" }));
      expect(state.readAllEndpoint).toHaveBeenCalledWith("people");
      first.unmount();

      state.runtimeReads.set("people", { complete: false, reading: true });
      const reading = view(<DataCheckView check={check()} />);
      expect(screen.getByRole("button", { name: "Reading…" })).toHaveProperty(
        "disabled",
        true,
      );
      reading.unmount();

      state.runtimeReads.set("people", {
        complete: false,
        reason: "noProgress",
      });
      view(<DataCheckView check={check()} />);
      expect(document.body.textContent).toMatch(
        /returned a page it already gave/,
      );
    } finally {
      state.collections.clear();
      for (const [key, value] of held) state.collections.set(key, value);
      state.apiEndpoints.clear();
      state.runtimeReads.clear();
    }
  });
});
