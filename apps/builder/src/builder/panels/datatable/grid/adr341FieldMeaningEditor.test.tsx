// @vitest-environment jsdom
/**
 * ADR-341 Phase 1 — the field editor's meaning: 「선택지」 in the type list makes choices from the
 * rows' values (사용자 결정 1), a choice's value edit carries `renameOptionValues`, an overlapping
 * label is told where it is typed and not written (사용자 결정 13), the table's title field switch,
 * role · where it shows · the default aggregate. Every write is one DataChange.
 */
import {
  within,
  cleanup,
  fireEvent,
  render,
  waitFor,
  screen,
} from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const { applyDataChange, toastWarn } = vi.hoisted(() => ({
  applyDataChange: vi.fn(async () => ({})),
  toastWarn: vi.fn(),
}));

const collection = {
  id: "c1",
  name: "Users",
  project_id: "p",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-age", key: "age", type: "string" },
    {
      id: "f-status",
      key: "status",
      type: "string",
      options: [
        { value: "A", label: "Available", tone: "positive" },
        { value: "F", label: "Failed" },
      ],
    },
    { id: "f-qty", key: "qty", type: "number" },
  ],
  mockData: [
    { id: "1", age: "30", status: "A", qty: 1 },
    { id: "2", age: "x", status: "F", qty: 2 },
    { id: "3", age: "", status: "A", qty: 3 },
  ],
  useMockData: true,
};

/** The other collections of the store (ADR-337 — what a reference may point at). */
const OTHERS = [
  {
    id: "teams",
    name: "Teams",
    schema: [{ id: "t-id", key: "id", type: "string" }],
    mockData: [],
  },
  {
    id: "pages",
    name: "Pages",
    system: "pages",
    schema: [{ id: "f-pages-id", key: "id", type: "string" }],
    mockData: [],
  },
] as const;

vi.mock("../../../stores/data", () => ({
  useDataStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      applyDataChange,
      collections: new Map<string, unknown>([
        ["c1", collection],
        ...OTHERS.map((item) => [item.id, item] as const),
      ]),
    }),
}));
vi.mock("../../../stores/toast", () => ({
  globalToast: { warning: toastWarn, error: vi.fn(), success: vi.fn() },
}));

import type { ReactNode } from "react";
import { I18nProvider } from "@/i18n";
import type { DataTable } from "../../../../types/builder/data.types";
import {
  DataUsageSourceContext,
  type DataUsageSource,
} from "../usage/dataUsageSource";
import { ColumnEditor } from "./ColumnEditorPopover";

/** ADR-248 4e-9 C: no node uses the collection. */
const USAGE: DataUsageSource = {
  useCollectionUsage: () => new Map(),
  useFieldUsage: () => [],
};

const table = collection as unknown as DataTable;
const age = table.schema[1]!;
const status = table.schema[2]!;
const qty = table.schema[3]!;

const wrap = (node: ReactNode) => (
  <I18nProvider initialLocale="en-US">
    <DataUsageSourceContext.Provider value={USAGE}>
      {node}
    </DataUsageSourceContext.Provider>
  </I18nProvider>
);

const keyInput = (c: HTMLElement) =>
  c.querySelector(".datatable-field-key input") as HTMLInputElement;

function lastOps() {
  const call = applyDataChange.mock.calls.at(-1) as unknown as
    [{ ops: unknown[] }] | undefined;
  return call?.[0].ops;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// 패널 Section 의 내용 영역도 제목 이름의 group 이다 (Disclosure 계약, 2026-11-10) — 같은 이름의 필드 묶음은
// 구획 안쪽 것을 고른다.
const fieldGroup = (name: string) =>
  screen
    .getAllByRole("group", { name })
    .find((el) => !el.classList.contains("section-content"))!;

const pick = async (group: string, option: string) => {
  fireEvent.click(within(fieldGroup(group)).getByRole("button"));
  fireEvent.click(
    await waitFor(() => screen.getByRole("option", { name: option })),
  );
};
const commit = (input: HTMLInputElement, value: string) => {
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: "Enter" });
};

describe("ADR-341 Phase 1 — the field editor's meaning", () => {
  it("「Choice」 in the type list makes choices from the rows' values (값에서 만들기)", async () => {
    render(wrap(<ColumnEditor table={table} field={age} onClose={() => {}} />));
    await pick("Type", "Choice");
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(1));
    expect(lastOps()).toEqual([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f-age",
        patch: { options: [{ value: "30" }, { value: "x" }] },
      },
    ]);
  });

  it("leaving 「Choice」 for its own type drops the choices", async () => {
    render(
      wrap(<ColumnEditor table={table} field={status} onClose={() => {}} />),
    );
    await pick("Type", "String");
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(1));
    expect(lastOps()).toEqual([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f-status",
        patch: { options: null },
      },
    ]);
  });

  it("a choice's value edit renames the rows' values in the same change", async () => {
    const { container } = render(
      wrap(<ColumnEditor table={table} field={status} onClose={() => {}} />),
    );
    const value = container.querySelector(
      ".datatable-field-choice-value input",
    ) as HTMLInputElement;
    commit(value, "AVL");
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(1));
    expect(lastOps()).toEqual([
      {
        op: "update_field",
        collectionId: "c1",
        fieldId: "f-status",
        patch: {
          options: [
            { value: "AVL", label: "Available", tone: "positive" },
            { value: "F", label: "Failed" },
          ],
        },
        renameOptionValues: [{ from: "A", to: "AVL" }],
      },
    ]);
  });

  it("a label that is another choice's value is told where it is typed — nothing written (사용자 결정 13)", async () => {
    const { container } = render(
      wrap(<ColumnEditor table={table} field={status} onClose={() => {}} />),
    );
    const label = container.querySelectorAll(
      ".datatable-field-choice-label input",
    )[0] as HTMLInputElement;
    commit(label, "F");
    await waitFor(() =>
      expect(
        container.querySelector("[data-choice-note]")?.textContent,
      ).toContain("a pasted text would name two choices"),
    );
    expect(applyDataChange).not.toHaveBeenCalled();
  });

  it("grade · color · the table's title field · role · show in · default aggregate", async () => {
    const { rerender } = render(
      wrap(<ColumnEditor table={table} field={status} onClose={() => {}} />),
    );
    await pick("Color", "Yellow");
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(1));
    expect(lastOps()).toMatchObject([
      {
        op: "update_field",
        patch: {
          options: [
            {
              value: "A",
              label: "Available",
              tone: "positive",
              color: "yellow",
            },
            { value: "F", label: "Failed" },
          ],
        },
      },
    ]);
    fireEvent.click(within(fieldGroup("Title field")).getByRole("switch"));
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(2));
    expect(lastOps()).toEqual([
      {
        op: "update_collection",
        collectionId: "c1",
        patch: { titleField: "f-status" },
      },
    ]);
    rerender(
      wrap(<ColumnEditor table={table} field={age} onClose={() => {}} />),
    );
    await pick("Role", "Code (identifier)");
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(3));
    expect(lastOps()).toMatchObject([{ patch: { role: "identifier" } }]);
    await pick("Show in", "Detail only");
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(4));
    expect(lastOps()).toMatchObject([{ patch: { visibility: "detail" } }]);
    rerender(
      wrap(<ColumnEditor table={table} field={qty} onClose={() => {}} />),
    );
    await pick("Default aggregate", "Refuse number aggregates");
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(5));
    expect(lastOps()).toMatchObject([{ patch: { aggregate: "none" } }]);
  });

  it("「Make a reference table」 — a collection of the choices and the field a reference to it, one change", async () => {
    render(
      wrap(<ColumnEditor table={table} field={status} onClose={() => {}} />),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Make a reference table" }),
    );
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(1));
    const [create, update] = lastOps() as [
      Record<string, unknown> & { schema: { id: string; key: string }[] },
      Record<string, unknown>,
    ];
    expect(create).toMatchObject({
      op: "create_collection",
      name: "Users status codes",
      rows: [
        { value: "A", label: "Available", tone: "positive" },
        { value: "F", label: "Failed" },
      ],
    });
    const valueId = create.schema.find((f) => f.key === "value")!.id;
    expect(create.keyField).toBe(valueId);
    expect(update).toEqual({
      op: "update_field",
      collectionId: "c1",
      fieldId: "f-status",
      patch: {
        type: "reference",
        reference: { collectionId: create.id, keyField: valueId },
        options: null,
      },
    });
  });

  it("「Choice」 is not offered on a field choices do not fit (a boolean)", async () => {
    const flag = { id: "f-flag", key: "flag", type: "boolean" } as never;
    render(
      wrap(<ColumnEditor table={table} field={flag} onClose={() => {}} />),
    );
    fireEvent.click(within(fieldGroup("Type")).getByRole("button"));
    const listbox = await waitFor(() => screen.getByRole("listbox"));
    expect(
      within(listbox).queryByRole("option", { name: /^Choice/ }),
    ).toBeNull();
  });

  it("past the choice limit, 「Choice」 offers the reference table — every distinct value", async () => {
    const many = {
      ...table,
      mockData: Array.from({ length: 101 }, (_, i) => ({ age: `v${i}` })),
    } as DataTable;
    render(wrap(<ColumnEditor table={many} field={age} onClose={() => {}} />));
    await pick("Type", "Choice");
    expect(applyDataChange).not.toHaveBeenCalled();
    fireEvent.click(
      await waitFor(() =>
        screen.getByRole("button", { name: "Make a reference table" }),
      ),
    );
    await waitFor(() => expect(applyDataChange).toHaveBeenCalledTimes(1));
    const [create, update] = lastOps() as [
      { op: string; rows: unknown[] },
      { op: string; patch: { type: string } },
    ];
    expect(create.op).toBe("create_collection");
    expect(create.rows).toHaveLength(101);
    expect(update.patch.type).toBe("reference");
  });

  it("the reference table offer goes away when another type is picked (판독 MEDIUM)", async () => {
    const many = {
      ...table,
      mockData: Array.from({ length: 101 }, (_, i) => ({ age: `v${i}` })),
    } as DataTable;
    render(wrap(<ColumnEditor table={many} field={age} onClose={() => {}} />));
    await pick("Type", "Choice");
    await waitFor(() =>
      screen.getByRole("button", { name: "Make a reference table" }),
    );
    await pick("Type", "Boolean");
    await waitFor(() =>
      expect(
        // (The type change opens its clear / keep dialog — the panel behind is hidden, not gone.)
        screen.queryByRole("button", {
          name: "Make a reference table",
          hidden: true,
        }),
      ).toBeNull(),
    );
  });
});
