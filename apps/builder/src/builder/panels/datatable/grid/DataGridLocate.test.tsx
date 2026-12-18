// @vitest-environment jsdom
/**
 * 「데이터 점검」 의 줄이 가리킨 자리 (`dataTableEditorStore.locate`) — 격자가 읽고 지운다: 행이면 그 칸으로
 * 포커스, 필드뿐이면 그 열의 편집기, 다른 표의 자리는 건드리지 않는다.
 */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { collections } = vi.hoisted(() => ({
  collections: new Map<string, unknown>(),
}));
vi.mock("../../../stores/data", () => ({
  useDataStore: Object.assign(
    (selector: (s: Record<string, unknown>) => unknown) =>
      selector({ applyDataChange: vi.fn(), collections }),
    { getState: () => ({ applyDataChange: vi.fn(), collections }) },
  ),
}));

import { I18nProvider } from "@/i18n";
import type { DataTable } from "../../../../types/builder/data.types";
import { useDataTableEditorStore } from "../stores/dataTableEditorStore";
import { DataUsageSourceContext } from "../usage/dataUsageSource";
import { DataGrid } from "./DataGrid";

const table = {
  id: "c1",
  name: "Users",
  project_id: "p",
  schema: [
    { id: "f-id", key: "id", type: "number" },
    { id: "f-name", key: "name", type: "string" },
    { id: "f-age", key: "age", type: "number" },
  ],
  mockData: [
    { id: 1, name: "Ann", age: 30 },
    { id: 2, name: "Bob", age: 41 },
  ],
  useMockData: true,
} as unknown as DataTable;

const USAGE = {
  useCollectionUsage: () => new Map<string, number>(),
  useFieldUsage: () => [],
};
const mount = (gridTable = table, virtualized = false) =>
  render(
    <I18nProvider initialLocale="en-US">
      <DataUsageSourceContext.Provider value={USAGE}>
        <DataGrid table={gridTable} virtualized={virtualized} />
      </DataUsageSourceContext.Provider>
    </I18nProvider>,
  );

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  useDataTableEditorStore.setState({ mode: null, locate: null });
});

describe("DataGrid — 「데이터 점검」 이 가리킨 자리", () => {
  it("행을 가리키면 그 행 · 필드의 칸에 포커스가 가고 가리킨 자리는 지워진다", async () => {
    useDataTableEditorStore.setState({
      locate: { tableId: "c1", fieldId: "f-name", rowKey: "2", nonce: 1 },
    });
    const { container } = mount();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        container.querySelector('[data-row-index="1"][data-field-key="name"]'),
      ),
    );
    expect(useDataTableEditorStore.getState().locate).toBeNull();
  });

  it("키가 없는 행은 순서로 가리킨다", async () => {
    useDataTableEditorStore.setState({
      locate: { tableId: "c1", fieldId: "f-age", rowIndex: 1, nonce: 4 },
    });
    const { container } = mount();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        container.querySelector('[data-row-index="1"][data-field-key="age"]'),
      ),
    );
  });

  it("필드만 가리키면 그 열의 편집기가 열린다", async () => {
    useDataTableEditorStore.setState({
      locate: { tableId: "c1", fieldId: "f-age", nonce: 2 },
    });
    mount();
    await waitFor(() =>
      expect(
        document
          .querySelector(".datatable-field-popover [role=dialog]")
          ?.getAttribute("aria-label"),
      ).toBe("age"),
    );
    expect(useDataTableEditorStore.getState().locate).toBeNull();
  });

  it("이미 바뀐 행 순서는 원본 행 객체로 다시 찾는다", async () => {
    useDataTableEditorStore.setState({
      locate: {
        tableId: "c1",
        fieldId: "f-name",
        rowIndex: 0,
        row: table.mockData[1],
        nonce: 5,
      },
    });
    const { container } = mount();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        container.querySelector('[data-row-index="1"][data-field-key="name"]'),
      ),
    );
  });

  it.each(["field", "cell"] as const)(
    "가로 화면 밖 %s 주소는 가상화된 격자를 스크롤한다",
    async (kind) => {
      const schema = Array.from({ length: 18 }, (_, index) => ({
        id: `f-${index}`,
        key: `col-${index}`,
        type: "string" as const,
      }));
      const wide = {
        ...table,
        schema,
        mockData: Array.from({ length: 80 }, () => ({ "col-17": "value" })),
      };
      const { container, getByRole } = mount(wide, true);
      const grid = getByRole("grid");
      useDataTableEditorStore.setState({
        locate: {
          tableId: "c1",
          fieldId: "f-17",
          ...(kind === "cell" ? { rowIndex: 70 } : {}),
          nonce: 7,
        },
      });
      await waitFor(() => expect(grid.scrollLeft).toBeGreaterThan(1000));
      if (kind === "cell") expect(grid.scrollTop).toBeGreaterThan(1000);
      fireEvent.scroll(grid);
      if (kind === "field") {
        await waitFor(() =>
          expect(
            document
              .querySelector(".datatable-field-popover [role=dialog]")
              ?.getAttribute("aria-label"),
          ).toBe("col-17"),
        );
      } else {
        await waitFor(() =>
          expect(document.activeElement).toBe(
            container.querySelector(
              '[data-row-index="70"][data-field-key="col-17"]',
            ),
          ),
        );
      }
      expect(useDataTableEditorStore.getState().locate).toBeNull();
    },
  );

  it("다른 표를 가리킨 자리는 건드리지 않는다", () => {
    useDataTableEditorStore.setState({
      locate: { tableId: "other", fieldId: "f-age", nonce: 3 },
    });
    mount();
    expect(useDataTableEditorStore.getState().locate).not.toBeNull();
  });
});
