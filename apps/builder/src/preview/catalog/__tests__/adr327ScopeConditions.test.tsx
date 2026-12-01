import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  NodeId,
  ViewConditionGroup,
} from "../../../../../../packages/shared/src/catalog/document/types";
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

/**
 * ADR-327 Phase 0 (G0) — a FilterBar scope over a Table and a Chart (리뷰 round 1 h1 · m2), probes
 * from `.agent/runs/adr327-codex-design-r1/codex327RestoreProbe.test.tsx` kept with **today's**
 * results as expected values:
 * - F4 — Phase 1 (Decision 10a): the scope narrows the Table to one row and the Chart over the same
 *   local rows to the same row (before: six — the `"records"` read skipped the scope's conditions).
 * - F16 — a `table-search` condition assigned to a scope is written to the address and the browser
 *   memory and restored. Phase 5 (Decision 10d) leaves it out of both.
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
      collections: [USERS],
      variables: [],
      apiEndpoints: [],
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
  };
}

const SEARCH = tree({
  id: "table-search",
  fields: [["data:field:f-name" as never]],
  op: "contains",
  value: "User 2",
});

describe("ADR-327 F16 · m2 — a search in the scope tree is remembered (Phase 5 leaves it out)", () => {
  it("the address and the browser memory keep `table-search`, and a new session restores it", async () => {
    const storage = memory();
    const props = { rememberFilters: true };
    const h = await scope({ storage, address: true, props });
    await h.write(SEARCH);
    expect([...storage.items.values()].some((v) => v.includes("User 2"))).toBe(
      true,
    );
    expect(
      catalogFilterTreeFromAddress(
        catalogPathQuery(h.session.path!, catalogFilterAddressKey(BAR))!,
      ),
    ).toEqual(SEARCH);
    h.view.unmount();
    const restored = await scope({ storage, props });
    expect(restored.scopes.tree(restored.bar)).toEqual(SEARCH);
    restored.view.unmount();
  });
});

describe("ADR-327 F4 · h1 — a local Chart in a scope reads its conditions (Phase 1 · Decision 10a)", () => {
  it("the scope narrows the Table to `User 2` and the Chart over the same rows to the same row", async () => {
    const h = await scope({ list: "Table", paired: true });
    const data = () =>
      [...h.session.root!.domInputs.values()].find((r) => r.ruleId === "Chart")
        ?.props.data as unknown[] | undefined;
    expect(data()).toHaveLength(6);
    await h.write(SEARCH);
    expect(h.scopes.tree(h.bar)).toEqual(SEARCH);
    expect(h.scopes.refusedOf(h.bar)).toBe(0);
    expect(h.options()).toEqual(["User 2"]);
    // (The oracle is the Table's shown rows, not the Chart's own output.)
    expect(data()?.map((row) => (row as { name: string }).name)).toEqual(
      h.options(),
    );
    h.view.unmount();
  });
});

describe("ADR-327 R5 — a scope with a grouped-view Chart (Decision 10e · breakdown §7 Phase 0)", () => {
  it("a name search cannot reach the grouped Chart (its rows have no `name`): the whole item is left out — the Table is not narrowed either", async () => {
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
    await h.write(SEARCH);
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
