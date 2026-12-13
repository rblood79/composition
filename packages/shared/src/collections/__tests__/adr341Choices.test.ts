import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../../catalog/runtime/dataBinding";
import { catalogGroupBoundRows } from "../../catalog/runtime/tableGroupRows";
import { catalogTableStateRowSlices } from "../../catalog/runtime/tableRowSlices";
import { viewRowsOrder, viewRunSchema } from "../view/evaluate";
import { fieldOptionSortOf } from "../fieldMeaning";
import { catalogFilterBarFieldList } from "../../catalog/runtime/filterBarFields";

/** ADR-341 Phase 5 — choices in sorting and as a connection's rows. */
const status = {
  id: "f-status",
  key: "status",
  type: "string",
  options: [
    { value: "B", label: "Working" },
    { value: "A", label: "Open", tone: "positive" as const },
    { value: "Z", label: "Gone", inactive: true },
    { value: "C", label: "Done", color: "blue" as const },
  ],
};
const source = {
  id: "parts",
  name: "parts",
  schema: [{ id: "f-id", key: "id", type: "string" }, status],
  mockData: [
    { id: "1", status: "C" },
    { id: "2", status: "A" },
    { id: "3", status: "X" },
    { id: "4", status: null },
    { id: "5", status: "B" },
  ],
  useMockData: true,
  keyField: "f-id",
} as never;

describe("ADR-341 Phase 5 — a choice field sorts by its choices' order (Decision 4)", () => {
  const rows = (source as { mockData: unknown[] }).mockData;
  const [field] = viewRunSchema([status]);
  const ids = (direction: "ascending" | "descending") =>
    [...viewRowsOrder(rows, [{ field: field!, direction }])].map(
      (index) => (rows[index] as { id: string }).id,
    );
  it("ascending: the first choice first, a value outside the choices after them, the empty last", () => {
    // (B A [Z] C: 5 · 2 · 1; X outside → after; empty last)
    expect(ids("ascending")).toEqual(["5", "2", "1", "3", "4"]);
  });
  it("descending reverses the choices; the empty stays last", () => {
    expect(ids("descending")).toEqual(["3", "1", "2", "5", "4"]);
  });
  it("the order key changes with the choices (a kept rank is not reused)", () => {
    const one = fieldOptionSortOf(status as never)!;
    const other = fieldOptionSortOf({
      ...status,
      options: [...status.options].reverse(),
    } as never)!;
    expect(one.key).not.toBe(other.key);
  });
  it("a field with no choices sorts as it did", () => {
    const plain = { id: "f-x", key: "status", type: "string" };
    const [run] = viewRunSchema([plain]);
    expect(run!.order).toBeUndefined();
  });
});

describe("ADR-341 Phase 5 — a connection to a field's choices (DataBindingRef.options)", () => {
  it("its rows are the choices (an inactive one disabled) — value · label · tone · color, key = value, in order", () => {
    const bound = catalogBoundRows(
      {
        collectionId: "data:collection:parts" as never,
        fieldMap: {},
        options: "data:field:f-status" as never,
      },
      [source],
      "items",
    )!;
    // (The inactive choice stays — disabled: a cell that holds it still shows its label.)
    expect(bound.map((row) => row.key)).toEqual(["B", "A", "Z", "C"]);
    expect(bound.map((row) => row.values.label)).toEqual([
      "Working",
      "Open",
      "Gone",
      "Done",
    ]);
    expect(bound.disabledKeys).toEqual(["Z"]);
    expect(bound[1]!.values.tone).toBe("positive");
    expect(bound[3]!.values.color).toBe("blue");
  });
  it("a field with no choices gives no rows", () => {
    expect(
      catalogBoundRows(
        {
          collectionId: "data:collection:parts" as never,
          fieldMap: {},
          options: "data:field:f-id" as never,
        },
        [source],
        "items",
      ),
    ).toBeUndefined();
  });
});

describe("ADR-341 Phase 5 — a grouped choice field's groups stand in the choices' order", () => {
  const rank = fieldOptionSortOf(status as never)!.rank;
  const member = (key: string, code: unknown) => ({
    key,
    values: { id: key, status: code } as Record<string, unknown>,
  });
  const keys = (orders?: Record<string, (value: unknown) => number>) =>
    catalogGroupBoundRows(
      [
        member("1", "C"),
        member("2", "A"),
        member("3", "X"),
        member("4", null),
        member("5", "B"),
      ],
      {
        keys: ["status"],
        aggregates: [],
        expanded: "all",
        ...(orders ? { orders } : {}),
      },
    ).map((group) => group.values.status);
  it("by the choices, a value outside them after, the empty last", () =>
    expect(keys({ status: rank })).toEqual(["B", "A", "C", "X", null]));
  it("without a choice order: first met, as before", () =>
    expect(keys()).toEqual(["C", "A", "X", null, "B"]));
});

describe("ADR-341 Phase 5 — the filter bar's default fields (사용자 결정 11)", () => {
  const collection = {
    kind: "collection",
    id: "data:collection:parts",
    schema: [
      { id: "f-id", key: "id", type: "string" },
      { id: "f-sn", key: "sn", type: "string", role: "audit" },
      { id: "f-note", key: "note", type: "string", visibility: "hidden" },
      { id: "f-name", key: "name", type: "string" },
    ],
  };
  const list = (props: Record<string, unknown>, plain = false) => {
    const bar = {
      kind: "node",
      id: "bar",
      filtersOf: ["table"],
      props: Object.fromEntries(
        Object.entries(props).map(([key, value]) => [
          key,
          { kind: "set", value },
        ]),
      ),
    } as never;
    const read = (id: string) =>
      id === "table"
        ? ({
            kind: "node",
            binding: { collectionId: "data:collection:parts" },
          } as never)
        : id === "data:collection:parts"
          ? ((plain
              ? {
                  ...collection,
                  schema: collection.schema.map(
                    ({ role: _r, visibility: _v, ...field }) => field,
                  ),
                }
              : collection) as never)
          : undefined;
    return catalogFilterBarFieldList(bar, read).map(
      (field) => [field.key, field.hidden] as const,
    );
  };
  it("an audit · hidden field is off by default; the author can turn it on; a hidden candidate stays hidden", () => {
    expect(list({})).toEqual([
      ["id", false],
      ["sn", true],
      ["note", true],
      ["name", false],
    ]);
    expect(list({ shownFields: ["f-sn"], hiddenFields: ["f-name"] })).toEqual([
      ["id", false],
      ["sn", false],
      ["note", true],
      ["name", true],
    ]);
  });
  it("a table that declares nothing offers every field, as before", () => {
    expect(list({}, true).every(([, hidden]) => hidden === false)).toBe(true);
  });
});

describe("ADR-341 Phase 5 — a sorted group order (판독 수리)", () => {
  it("a grouped choice column the Table is sorted by keeps that sort's direction (no second order)", () => {
    const slices = (
      sort: { column: string; direction: "ascending" | "descending" }[],
    ) =>
      catalogTableStateRowSlices(
        { sort, grouping: ["status"] } as never,
        [{ key: "status", defaultGrouped: undefined }],
        undefined,
        [status] as never,
      )?.groups?.orders;
    expect(slices([])).toBeDefined();
    expect(
      slices([{ column: "status", direction: "descending" }]),
    ).toBeUndefined();
  });
});

it("searches visible choices and invalidates misses when only the labels change", () => {
  const search = (text: string, options = status.options, match?: "fuzzy") =>
    catalogBoundRows(
      { collectionId: "data:collection:parts", fieldMap: {} },
      [{ ...(source as object), schema: [{ ...status, options }] } as never],
      "items",
      undefined,
      undefined,
      { search: { text, keys: ["status"], match } },
    )?.map((row) => row.key);
  expect(search("Open")).toEqual(["2"]);
  expect(search("Working", status.options, "fuzzy")).toEqual(["5"]);
  expect(search("X")).toEqual(["3"]);
  expect(search("Ready")).toEqual([]);
  const edited = status.options.map((o) =>
    o.value === "A" ? { ...o, label: "Ready" } : o,
  );
  expect(search("Ready", edited)).toEqual(["2"]);
  expect(search("Open", edited)).toEqual([]);
});
