import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  NodeId,
  ViewConditionGroup,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import { addView } from "../../../../../../packages/shared/src/catalog/commands";
import { setFilterBarTargets } from "../../../../../../packages/shared/src/catalog/commands/filterBar";
import {
  catalogFilterAddressKey,
  catalogFilterTreeFromAddress,
  catalogPathQuery,
} from "../../../../../../packages/shared/src/catalog/runtime/filterAddress";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";
import { answerSuffix } from "../../../../scripts/mock-query-server.mjs";

/**
 * ADR-327 — a FilterBar scope over a Table and a Chart (리뷰 round 1 h1 · m2), probes from
 * `.agent/runs/adr327-codex-design-r1/codex327RestoreProbe.test.tsx`:
 * - F4 — Phase 1 (Decision 10a): the scope narrows the Table to one row and the Chart over the same
 *   local rows to the same row (before: six — the `"records"` read skipped the scope's conditions).
 * - Phase 5 (G5, Decision 10b ~ 10e · 사용자 결정 5 and 2026-12-02): a scoped Table's search is its
 *   scope's `table-search` condition — the Chart follows it (its fuzzy match too), the bar shows no
 *   chip · counts none · its 「Clear」 keeps it, the address and the browser memory never hold it
 *   (F16 — before: both did, and a new session restored it), and a scope that cannot take it (R5 —
 *   a grouped Chart) leaves it the Table's own. The search is written by the Table (its controller
 *   — `searchTable`), never a hand-made tree.
 *
 * Fixture — u1 … u6: type A A B B C C, status male female male female male female.
 */
afterEach(() => vi.restoreAllMocks());

const settle = () =>
  act(async () => {
    for (let i = 0; i < 10; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const ROWS = ["A", "A", "B", "B", "C", "C"].map((type, index) => ({
  id: `u${index + 1}`,
  name: `User ${index + 1}`,
  type,
  status: index % 2 === 0 ? "male" : "female",
}));
const USERS = {
  id: "users",
  name: "Users",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-name", key: "name", type: "string" },
    { id: "f-type", key: "type", type: "string" },
    { id: "f-status", key: "status", type: "string" },
  ],
  mockData: ROWS,
  runtimeData: [],
  useMockData: true,
};
const tree = (
  ...items: ViewConditionGroup["items"][number][]
): ViewConditionGroup => ({ id: "filter-scope", op: "and", items });
const BAR = "project:node:filterbar-0";
const BY_TYPE = "project:view:by-type";

function memory(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

async function scope(
  options: {
    storage?: ReturnType<typeof memory>;
    address?: boolean;
    /** The address the app opens at (before the bar is connected — a link followed). */
    path?: string;
    props?: Record<string, unknown>;
    /** The list the bar filters (default a ListBox). */
    list?: "ListBox" | "Table" | "Chart";
    paired?: boolean;
    /** The paired Chart reads a shared view grouped by `type` (count) — R5. */
    groupedChart?: boolean;
    /** The rows are a server's (a suffix format with a search parameter `q` — HC5). */
    remote?: boolean;
    /** The collection has no `status` field (the Table's sample Column names none). */
    noStatus?: boolean;
    /** The collection has a field named `value` — a role's name too. */
    valueField?: boolean;
  } = {},
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(
    [
      "FilterBar",
      options.list ?? "ListBox",
      ...(options.paired ? ["Chart"] : []),
    ],
    {
      ...(options.storage ? { tableStateStorage: options.storage } : {}),
      ...(options.address ? { addressFilters: true } : {}),
    },
  );
  const [bar, list] = h.ids as [NodeId, NodeId];
  expect(bar).toBe(BAR);
  if (options.path) act(() => void h.session.navigateTo(options.path!));
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        ((users) =>
          options.remote
            ? { ...users, mockData: [], runtimeData: ROWS, useMockData: false }
            : users)(
          options.noStatus
            ? {
                ...USERS,
                schema: USERS.schema.filter((f) => f.key !== "status"),
                mockData: ROWS.map(({ status: _status, ...row }) => row),
              }
            : options.valueField
              ? {
                  ...USERS,
                  schema: [
                    ...USERS.schema,
                    { id: "f-value", key: "value", type: "string" },
                  ],
                  mockData: ROWS.map((row) => ({ ...row, value: "raw" })),
                }
              : USERS,
        ),
      ],
      variables: [],
      apiEndpoints: options.remote
        ? [
            {
              id: "list",
              name: "listUsers",
              baseUrl: "https://api.example.test",
              method: "GET",
              path: "/users",
              targetCollection: "Users",
              responseMapping: { dataPath: "items", totalPath: "total" },
              querySerialization: {
                kind: "suffix",
                pageSize: 10,
                searchParam: "q",
              },
            },
          ]
        : [],
    } as never);
  });
  const ref = catalogBindingRef({
    source: "dataTable",
    collectionId: "users",
    name: "Users",
  })!;
  const chart = options.paired ? h.ids[2] : undefined;
  h.workspace.execute(
    catalogBindingCommand(
      (options.paired ? h.ids.slice(1) : [list])
        .filter((id) => !(options.groupedChart && id === chart))
        .map((id) => ({ kind: "node", id })),
      ref,
    ),
  );
  if (options.groupedChart && chart) {
    h.workspace.execute(
      addView({
        entry: {
          kind: "view",
          id: BY_TYPE as never,
          name: "By type",
          source: { collectionId: "data:collection:users" as never },
          where: { id: "where", op: "and", items: [] },
          groupBy: [["data:field:f-type" as never]],
          aggregates: [{ fn: "count", as: "n" }],
        },
      }),
    );
    h.workspace.execute(
      catalogBindingCommand([{ kind: "node", id: chart }], {
        ...ref,
        viewId: BY_TYPE as never,
      }),
    );
  }
  // (The authored values first, then the connection — the scope starts once, from them.)
  if (options.props) h.declare(bar, options.props as never);
  h.workspace.execute(
    setFilterBarTargets(bar, options.paired ? h.ids.slice(1) : [list]),
  );
  h.flush();
  await settle();
  await waitFor(
    () =>
      expect(
        h.element(bar)?.querySelector("button[aria-haspopup]"),
      ).toBeTruthy(),
    { timeout: 5000 },
  );
  const scopes = h.session.tables.scopes;
  return {
    ...h,
    bar,
    scopes,
    options: () =>
      [
        ...(h
          .element(list)
          ?.querySelectorAll(
            options.list === "Table" ? '[role="row"]' : '[role="option"]',
          ) ?? []),
      ].flatMap((item) => /User \d/.exec(item.textContent ?? "")?.[0] ?? []),
    refusedText: () =>
      h.element(bar)?.querySelector(".filter-bar-refused")?.textContent ?? "",
    write: async (value: unknown) => {
      act(() => void scopes.assign(bar, value));
      await settle();
    },
    /** The Table record (its controller's id). */
    table: () =>
      [...h.session.root!.domInputs.values()].find((r) => r.ruleId === "Table")
        ?.id,
    /** The Table's search box writes `text` (a SearchField's rule · the 「Search text」 Do). */
    search: async (text: string) => {
      const id = [...h.session.root!.domInputs.values()].find(
        (r) => r.ruleId === "Table",
      )!.id;
      act(() => void h.session.tables.searchTable(id, text));
      await settle();
    },
    /**
     * Keystrokes that land inside one debounce window by construction — the wall clock between them
     * is zero, so a loaded machine cannot stretch the gap past the window.
     */
    searchBurst: async (texts: string[]) => {
      const id = [...h.session.root!.domInputs.values()].find(
        (r) => r.ruleId === "Table",
      )!.id;
      act(() => {
        for (const text of texts) void h.session.tables.searchTable(id, text);
      });
      await settle();
    },
    chartRows: () =>
      (
        [...h.session.root!.domInputs.values()].find(
          (r) => r.ruleId === "Chart",
        )?.props.data as Record<string, unknown>[] | undefined
      )?.map((row) => row.name),
  };
}

/** A bar condition on the name (not a search — a chip). */
const BY_NAME = tree({
  id: "by-name",
  fields: [["data:field:f-name" as never]],
  op: "contains",
  value: "User 2",
});
const FEMALE = tree({
  id: "by-status",
  fields: [["data:field:f-status" as never]],
  op: "equals",
  value: "female",
});
const ALL = ["User 1", "User 2", "User 3", "User 4", "User 5", "User 6"];

describe("ADR-327 F16 · m2 · Decision 10d — a scoped search is never remembered", () => {
  it("the address and the browser memory keep the bar's condition but not the search, and a new session starts with none", async () => {
    const storage = memory();
    const props = { rememberFilters: true };
    const h = await scope({
      storage,
      address: true,
      props,
      list: "Table",
      paired: true,
    });
    await h.write(FEMALE);
    await h.search("User 2");
    expect(h.scopes.tree(h.bar)?.items.map((item) => item.id)).toEqual([
      "by-status",
      "table-search",
    ]);
    expect(h.options()).toEqual(["User 2"]);
    expect([...storage.items.values()].some((v) => v.includes("User 2"))).toBe(
      false,
    );
    expect([...storage.items.values()].some((v) => v.includes("female"))).toBe(
      true,
    );
    expect(
      catalogFilterTreeFromAddress(
        catalogPathQuery(h.session.path!, catalogFilterAddressKey(BAR))!,
      ),
    ).toEqual(FEMALE);
    // (The address followed again — the app's back · a link to the same tree — keeps the search.)
    act(() => void h.scopes.followAddress());
    expect(h.options()).toEqual(["User 2"]);
    h.view.unmount();
    const restored = await scope({
      storage,
      props,
      list: "Table",
      paired: true,
    });
    expect(restored.scopes.tree(restored.bar)).toEqual(FEMALE);
    expect(
      restored.session.tables.tableState(restored.table()!).search,
    ).toBeUndefined();
    expect(restored.options()).toEqual(["User 2", "User 4", "User 6"]);
    restored.view.unmount();
  });

  it("a search found in the memory (written before Phase 5) is not restored — the bar's condition is", async () => {
    const storage = memory();
    const props = { rememberFilters: true };
    const first = await scope({ storage, props, list: "Table", paired: true });
    await first.write(FEMALE);
    first.view.unmount();
    const [key] = [...storage.items.keys()];
    expect(key).toBeTruthy();
    storage.items.set(
      key!,
      JSON.stringify({
        [BAR]: {
          ...FEMALE,
          items: [
            ...FEMALE.items,
            {
              id: "table-search",
              fields: [["data:field:f-name"]],
              op: "contains",
              value: "User 2",
            },
          ],
        },
      }),
    );
    const h = await scope({ storage, props, list: "Table", paired: true });
    expect(h.scopes.tree(h.bar)).toEqual(FEMALE);
    expect(h.options()).toEqual(["User 2", "User 4", "User 6"]);
    h.view.unmount();
  });
});

describe("ADR-327 F4 · h1 — a local Chart in a scope reads its conditions (Phase 1 · Decision 10a)", () => {
  it("the scope narrows the Table to `User 2` and the Chart over the same rows to the same row", async () => {
    const h = await scope({ list: "Table", paired: true });
    const data = () =>
      [...h.session.root!.domInputs.values()].find((r) => r.ruleId === "Chart")
        ?.props.data as unknown[] | undefined;
    expect(data()).toHaveLength(6);
    await h.write(BY_NAME);
    expect(h.scopes.tree(h.bar)).toEqual(BY_NAME);
    expect(h.scopes.refusedOf(h.bar)).toBe(0);
    expect(h.options()).toEqual(["User 2"]);
    // (The oracle is the Table's shown rows, not the Chart's own output.)
    expect(data()?.map((row) => (row as { name: string }).name)).toEqual(
      h.options(),
    );
    h.view.unmount();
  });
});

describe("ADR-327 Phase 5 (G5) — a scoped Table's search narrows the scope's Chart", () => {
  it("the Table's search is the scope's `table-search`: the Table and the Chart show the same rows, the bar no chip", async () => {
    const h = await scope({ list: "Table", paired: true });
    await h.search("User 2");
    expect(h.options()).toEqual(["User 2"]);
    // (The oracle is the Table's shown rows, not the Chart's own output.)
    expect(h.chartRows()).toEqual(h.options());
    expect(h.session.tables.tableState(h.table()!).search).toBe("User 2");
    // (The Table holds no search of its own — the scope's is the one value.)
    expect(
      h.session.tables.tableStates.get(h.table()!)?.search,
    ).toBeUndefined();
    // (사용자 결정 2026-12-02 — the search box's only: no chip, not counted, kept by 「Clear」.)
    expect(h.scopes.barTree(h.bar)).toBeUndefined();
    expect(h.refusedText()).toBe("");
    const barRecord = [...h.session.root!.domInputs.values()].find(
      (r) => r.sourceId === h.bar,
    )!.id;
    expect(h.session.tables.filterBarApplied(barRecord)).toBe(0);
    expect(h.element(h.bar)?.querySelectorAll('[role="group"]').length).toBe(0);
    await h.write(FEMALE);
    expect(h.options()).toEqual(["User 2"]);
    act(() => void h.scopes.clear(h.bar));
    await settle();
    expect(h.scopes.tree(h.bar)?.items.map((item) => item.id)).toEqual([
      "table-search",
    ]);
    // (Clearing the search box clears the scope's search — every list again.)
    await h.search("");
    expect(h.scopes.tree(h.bar)).toBeUndefined();
    expect(h.options()).toEqual(ALL);
    expect(h.chartRows()).toEqual(ALL);
    h.view.unmount();
  });

  it("the Table's other slices written after its scoped search hold no search of their own", async () => {
    const h = await scope({ list: "Table", paired: true });
    await h.search("User 2");
    act(
      () =>
        void h.session.tables.setTableState(h.table()!, {
          sort: [{ column: "name", direction: "descending" }],
        }),
    );
    await settle();
    expect(h.session.tables.tableStates.get(h.table()!)?.sort).toBeTruthy();
    expect(
      h.session.tables.tableStates.get(h.table()!)?.search,
    ).toBeUndefined();
    expect(h.options()).toEqual(["User 2"]);
    h.view.unmount();
  });

  it("the Table's authored search (`searchText`) starts as the scope's search", async () => {
    const h = await scope({ list: "Table", paired: true });
    h.declare(h.ids[1]!, { searchText: "User 2" });
    await settle();
    expect(h.scopes.tree(h.bar)?.items.map((item) => item.id)).toEqual([
      "table-search",
    ]);
    expect(h.options()).toEqual(["User 2"]);
    expect(h.chartRows()).toEqual(["User 2"]);
    h.view.unmount();
  });

  it("a search the Table held as its own (R5) is dropped once the scope takes a search", async () => {
    const h = await scope({ list: "Table", paired: true, groupedChart: true });
    await h.search("User 2");
    expect(h.session.tables.tableStates.get(h.table()!)?.search).toBe("User 2");
    // (The Chart reads the collection itself again — the scope can carry a name search now.)
    act(() => {
      h.workspace.execute(
        catalogBindingCommand(
          [{ kind: "node", id: h.ids[2]! }],
          catalogBindingRef({
            source: "dataTable",
            collectionId: "users",
            name: "Users",
          })!,
        ),
      );
      h.flush();
    });
    await settle();
    await h.search("User 3");
    expect(h.scopes.tree(h.bar)?.items.map((item) => item.id)).toEqual([
      "table-search",
    ]);
    expect(
      h.session.tables.tableStates.get(h.table()!)?.search,
    ).toBeUndefined();
    expect(h.options()).toEqual(["User 3"]);
    expect(h.chartRows()).toEqual(["User 3"]);
    h.view.unmount();
  });

  it("a search Column naming no field (a role's value · a key the schema lacks — the Table reads it from its rows, a Chart reading the collection cannot): the search stays the Table's own (Codex 종료 판독 2026-12-02)", async () => {
    const h = await scope({ list: "Table", paired: true, noStatus: true });
    await h.search("User 2");
    // (Not the scope's with the Column left out — that searched other fields than the Table.)
    expect(h.scopes.tree(h.bar)).toBeUndefined();
    expect(h.session.tables.tableStates.get(h.table()!)?.search).toBe("User 2");
    expect(h.options()).toEqual(["User 2"]);
    expect(h.chartRows()).toEqual(ALL);
    h.view.unmount();
  });

  it("a search Column named as a role (`label` · `value` …) reads the role's value, not the field of that name: the search stays the Table's own (Codex 종료 판독 2)", async () => {
    const h = await scope({ list: "Table", paired: true, valueField: true });
    const root = () => h.session.root!;
    const column = [...root().domInputs.values()].find(
      (r) => r.ruleId === "Column" && r.props.key === "status",
    )!;
    // (The collection has a field `value` — the Table's `value` cell is still the role's value.)
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [h.workspace.positionOfRecord(column.id)!.target],
          props: { key: { kind: "set", value: "value" } },
        }),
      );
      h.flush();
    });
    await settle();
    await h.search("User 2");
    expect(h.scopes.tree(h.bar)).toBeUndefined();
    expect(h.session.tables.tableStates.get(h.table()!)?.search).toBe("User 2");
    expect(h.options()).toEqual(["User 2"]);
    expect(h.chartRows()).toEqual(ALL);
    h.view.unmount();
  });

  it("a Column's key changed under a scoped search (to a role's name): the scope's search is taken out and the text stays the Table's own (Codex 종료 판독 3)", async () => {
    const h = await scope({ list: "Table", paired: true, valueField: true });
    await h.search("User 2");
    expect(h.chartRows()).toEqual(["User 2"]);
    const column = [...h.session.root!.domInputs.values()].find(
      (r) => r.ruleId === "Column" && r.props.key === "status",
    )!;
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [h.workspace.positionOfRecord(column.id)!.target],
          props: { key: { kind: "set", value: "value" } },
        }),
      );
      h.flush();
    });
    await settle();
    expect(h.scopes.tree(h.bar)).toBeUndefined();
    expect(h.session.tables.tableStates.get(h.table()!)?.search).toBe("User 2");
    expect(h.options()).toEqual(["User 2"]);
    expect(h.chartRows()).toEqual(ALL);
    h.view.unmount();
  });

  it("a list of the scope stops taking the search (the Chart bound to a grouped view under a scoped search): the text stays the Table's own (Codex 종료 판독 4)", async () => {
    const h = await scope({ list: "Table", paired: true });
    await h.search("User 2");
    expect(h.chartRows()).toEqual(["User 2"]);
    act(() => {
      h.workspace.execute(
        addView({
          entry: {
            kind: "view",
            id: BY_TYPE as never,
            name: "By type",
            source: { collectionId: "data:collection:users" as never },
            where: { id: "where", op: "and", items: [] },
            groupBy: [["data:field:f-type" as never]],
            aggregates: [{ fn: "count", as: "n" }],
          },
        }),
      );
      h.workspace.execute(
        catalogBindingCommand([{ kind: "node", id: h.ids[2]! }], {
          ...catalogBindingRef({
            source: "dataTable",
            collectionId: "users",
            name: "Users",
          })!,
          viewId: BY_TYPE as never,
        }),
      );
      h.flush();
    });
    await settle();
    expect(h.scopes.tree(h.bar)).toBeUndefined();
    expect(h.scopes.refusedOf(h.bar)).toBe(0);
    expect(h.session.tables.tableStates.get(h.table()!)?.search).toBe("User 2");
    expect(h.options()).toEqual(["User 2"]);
    h.view.unmount();
  });

  it("a chip and a search held when the Chart is bound to a grouped view: both leave the scope without a viewer's change told — the Table keeps the text, the chip is counted refused (Codex 종료 판독 5)", async () => {
    const h = await scope({ list: "Table", paired: true });
    await h.write(BY_NAME);
    await h.search("User 2");
    const told: { appliedChanged: boolean; byRule: boolean }[] = [];
    const stop = h.scopes.subscribe((change) => told.push(change));
    act(() => {
      h.workspace.execute(
        addView({
          entry: {
            kind: "view",
            id: BY_TYPE as never,
            name: "By type",
            source: { collectionId: "data:collection:users" as never },
            where: { id: "where", op: "and", items: [] },
            groupBy: [["data:field:f-type" as never]],
            aggregates: [{ fn: "count", as: "n" }],
          },
        }),
      );
      h.workspace.execute(
        catalogBindingCommand([{ kind: "node", id: h.ids[2]! }], {
          ...catalogBindingRef({
            source: "dataTable",
            collectionId: "users",
            name: "Users",
          })!,
          viewId: BY_TYPE as never,
        }),
      );
      h.flush();
    });
    await settle();
    stop();
    expect(told.filter((change) => change.appliedChanged)).toEqual([]);
    expect(h.scopes.tree(h.bar)).toBeUndefined();
    expect(h.scopes.refusedOf(h.bar)).toBe(1);
    expect(h.session.tables.tableStates.get(h.table()!)?.search).toBe("User 2");
    h.view.unmount();
  });

  it("a Column made not searchable under a scoped search: the scope's condition follows the Table's Columns", async () => {
    const h = await scope({ list: "Table", paired: true });
    await h.search("User 2");
    const fieldsOf = () =>
      JSON.stringify(
        h.scopes.tree(h.bar)?.items.find((i) => i.id === "table-search"),
      );
    const before = fieldsOf();
    const column = [...h.session.root!.domInputs.values()].find(
      (r) => r.ruleId === "Column" && r.props.key === "status",
    )!;
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [h.workspace.positionOfRecord(column.id)!.target],
          props: { allowsSearching: { kind: "set", value: false } },
        }),
      );
      h.flush();
    });
    await settle();
    expect(fieldsOf()).not.toBe(before);
    expect(fieldsOf()).not.toContain("status");
    expect(h.chartRows()).toEqual(["User 2"]);
    h.view.unmount();
  });

  it("a fuzzy Table (`searchMatch: fuzzy`): the Chart follows its match — `Usr2` finds `User 2`", async () => {
    const h = await scope({ list: "Table", paired: true });
    const table = h.ids[1]!;
    h.declare(table, { searchMatch: "fuzzy" });
    await settle();
    await h.search("Usr2");
    expect(h.options()).toEqual(["User 2"]);
    expect(h.chartRows()).toEqual(["User 2"]);
    h.view.unmount();
  });
});

describe("ADR-327 R5 — a scope with a grouped-view Chart (Decision 10e · breakdown §7 Phase 0)", () => {
  it("Phase 5: a search the scope cannot take (the grouped Chart's rows have no `name`) stays the Table's own — the Table narrows, the Chart does not", async () => {
    const h = await scope({ list: "Table", paired: true, groupedChart: true });
    const groups = () =>
      (
        [...h.session.root!.domInputs.values()].find(
          (r) => r.ruleId === "Chart",
        )?.props.data as Record<string, unknown>[] | undefined
      )?.map((row) => [row.type, row.n]);
    await h.search("User 2");
    expect(h.scopes.tree(h.bar)).toBeUndefined();
    expect(h.scopes.refusedOf(h.bar)).toBe(0);
    expect(h.options()).toEqual(["User 2"]);
    expect(h.session.tables.tableStates.get(h.table()!)?.search).toBe("User 2");
    expect(groups()).toEqual([
      ["A", 2],
      ["B", 2],
      ["C", 2],
    ]);
    h.view.unmount();
  });

  it("a name condition cannot reach the grouped Chart (its rows have no `name`): the whole item is left out — the Table is not narrowed either", async () => {
    const h = await scope({ list: "Table", paired: true, groupedChart: true });
    const groups = () =>
      (
        [...h.session.root!.domInputs.values()].find(
          (r) => r.ruleId === "Chart",
        )?.props.data as Record<string, unknown>[] | undefined
      )?.map((row) => [row.type, row.n]);
    const BY_TYPE_ROWS = [
      ["A", 2],
      ["B", 2],
      ["C", 2],
    ];
    expect(groups()).toEqual(BY_TYPE_ROWS);
    await h.write(BY_NAME);
    // ADR-320 §5.8 — one assignment for the scope: an item some list cannot take is left out whole
    //   and counted. So Phase 5 judges first and keeps a refused search as the Table's own (R5).
    expect(h.scopes.refusedOf(h.bar)).toBe(1);
    expect(h.scopes.tree(h.bar)?.items ?? []).toEqual([]);
    expect(h.options()).toEqual([
      "User 1",
      "User 2",
      "User 3",
      "User 4",
      "User 5",
      "User 6",
    ]);
    expect(groups()).toEqual(BY_TYPE_ROWS);
    h.view.unmount();
  });
});

describe("ADR-327 HC5 — a scoped search typed on a server's rows sends no request twice", () => {
  it("three keystrokes within 300 ms: one request per list for the newest text, none for the shorter ones, none repeated", async () => {
    const requests: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(String(input));
      requests.push(decodeURIComponent(url.search));
      return new Response(
        JSON.stringify({
          items: answerSuffix(ROWS, url.searchParams).items,
          total: ROWS.length,
        }),
        { headers: { "content-type": "application/json" } },
      );
    });
    const h = await scope({ list: "Table", paired: true, remote: true });
    expect(h.session.tables.tableSliceServable(h.table()!, "search")).toEqual({
      accepts: "whole",
    });
    const before = requests.length;
    await h.searchBurst(["U", "Us", "User 2"]);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 350));
    });
    await settle();
    const sent = requests.slice(before);
    expect(h.scopes.tree(h.bar)?.items.map((item) => item.id)).toEqual([
      "table-search",
    ]);
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.map((search) => new URLSearchParams(search).get("q"))).toEqual(
      sent.map(() => "User 2"),
    );
    // (HC5 — the same query is never sent twice: the Table and the Chart read one view.)
    expect(new Set(sent).size).toBe(sent.length);
    expect(h.options()).toEqual(["User 2"]);
    expect(h.chartRows()).toEqual(["User 2"]);
    h.view.unmount();
  }, 120_000);
});
