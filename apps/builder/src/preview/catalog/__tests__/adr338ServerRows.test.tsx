import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  answerBody,
  answerSuffix,
} from "../../../../scripts/mock-query-server.mjs";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import { catalogBoundRows } from "../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { catalogTableTotalsCommand } from "../../../builder/catalogRuntime/tableTotals";
import { columnFilters } from "./adr320ColumnFilters";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-338 구현 판독 — references beside a server's pages:
 *
 * - H1 · M3 — the target's rows for a reference are a list of their own: the target's Table keeps its
 *   server grouping · pinned rows, and a search of the target takes no reference's value.
 * - H2 — a Column of a reference cell (`type.size`) never turns the other fields' request into a
 *   calculation over the page that came.
 *
 * (A Column's key alone changes here: the Cells keep their own text — `{type}`. ADR-341 사용자 결정 3:
 *  a reference field's `{type}` in a display place shows its target's title — Teams' `name`.)
 *
 * Fixture (a server page of 2, also when the request names none):
 */
const ROWS = [
  { id: "s1", name: "Bora", type: "B", status: 2 },
  { id: "s2", name: "Chan", type: "A", status: 1 },
  { id: "s3", name: "Ara", type: "B", status: 3 },
  { id: "s4", name: "Dana", type: "A", status: 5 },
  { id: "s5", name: "Eun", type: "A", status: 4 },
];
const TEAMS = {
  id: "teams",
  name: "Teams",
  useMockData: true,
  keyField: "t-code",
  schema: [
    { id: "t-code", key: "code", type: "string" },
    { id: "t-name", key: "name", type: "string" },
    { id: "t-size", key: "size", type: "number" },
  ],
  mockData: [
    { code: "A", name: "Alpha", size: 10 },
    { code: "B", name: "Beta", size: 1 },
  ],
};
const ORDERS = {
  id: "orders",
  name: "Orders",
  useMockData: true,
  schema: [
    { id: "o-id", key: "id", type: "string" },
    {
      id: "o-user",
      key: "user",
      type: "reference",
      reference: { collectionId: "users", keyField: "f-id" },
    },
  ],
  mockData: [
    { id: "o1", user: "s1" },
    { id: "o2", user: "s5" },
  ],
};
const BODY = { kind: "body", pageSize: 2, groupRows: true, keyRows: true };
const SUFFIX = { kind: "suffix", pageSize: 2, searchParam: "q" };

afterEach(() => {
  vi.restoreAllMocks();
});
const settle = (ms = 0) =>
  act(async () => {
    if (ms) await new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 30; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

/** The mock query server (the independent oracle); `filterText` = a plain `name_like` search. */
function stubServer() {
  const asked: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    asked.push(decodeURIComponent(url.search) + String(init?.body ?? ""));
    const json = (value: unknown) =>
      new Response(JSON.stringify(value), {
        headers: { "content-type": "application/json" },
      });
    if (init?.body) return json(answerBody(ROWS, JSON.parse(`${init.body}`)));
    if (url.searchParams.has("name_like") || url.pathname === "/search") {
      const text = url.searchParams.get("name_like") ?? "";
      const items = ROWS.filter((row) => row.name.includes(text));
      return json({ items, total: items.length });
    }
    const answer = answerSuffix(ROWS, url.searchParams, {
      field: "id",
      only: "pin",
      except: "unpin",
    });
    const page = Number(url.searchParams.get("_page") ?? 1);
    const total = Number(answer.headers["X-Total-Count"]);
    return json({
      items: url.searchParams.has("_limit")
        ? answer.items
        : answer.items.slice((page - 1) * 2, page * 2),
      total,
      ...(page * 2 < total ? { next: String(page + 1) } : {}),
    });
  });
  return asked;
}

const data = (
  querySerialization: Record<string, unknown> | undefined,
  { self = false } = {},
) => ({
  collections: [
    TEAMS,
    ORDERS,
    {
      id: "users",
      name: "Users",
      keyField: "f-id",
      schema: [
        { id: "f-id", key: "id", type: "string" },
        { id: "f-name", key: "name", type: "string" },
        {
          id: "f-type",
          key: "type",
          type: "reference",
          reference: { collectionId: "teams", keyField: "t-code" },
        },
        { id: "f-status", key: "status", type: "number" },
        ...(self
          ? [
              {
                id: "f-boss",
                key: "boss",
                type: "reference",
                reference: {
                  collectionId: "users",
                  keyField: "f-id",
                  // (ADR-351 — a reference to its own rows is a hierarchy.)
                  hierarchy: { name: "boss", kind: "membership" },
                },
              },
            ]
          : []),
      ],
      mockData: [],
      useMockData: false,
    },
  ],
  apiEndpoints: [
    {
      id: "list",
      name: "listUsers",
      baseUrl: "https://api.example.test",
      method: querySerialization?.kind === "body" ? "POST" : "GET",
      path: querySerialization ? "/users" : "/search",
      targetCollection: "Users",
      ...(querySerialization
        ? { querySerialization }
        : { queryParams: [{ key: "name_like", value: "{{ filterText }}" }] }),
      responseMapping: {
        dataPath: "items",
        totalPath: "total",
        ...(querySerialization
          ? {
              cursorPath:
                querySerialization.kind === "body" ? "cursor" : "next",
            }
          : {}),
      },
    },
  ],
});

async function open(source: ReturnType<typeof data>, orders = false) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const h = await openAdr280Preview(["Table", "GridList"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      ...source,
    } as never);
  });
  const bind = async (index: number, collectionId: string, name: string) => {
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: h.ids[index] as NodeId }],
        catalogBindingRef({
          source: "dataTable",
          collectionId,
          name,
        } as never)!,
      ),
    );
    h.flush();
    await settle();
  };
  await bind(0, "users", "Users");
  if (orders) await bind(1, "orders", "Orders");
  const root = () => h.session.root!;
  const table = () =>
    [...root().domInputs.values()].find((record) => record.ruleId === "Table")!;
  const column = (key: string) =>
    table()
      .children.map((id) => root().domInputs.get(id)!)
      .find((record) => record.ruleId === "TableHeader")!
      .children.map((id) => root().domInputs.get(id)!)
      .find((record) => record.props.key === key)!;
  const edit = async (key: string, props: Record<string, unknown>) => {
    h.workspace.execute(
      setFields({
        targets: [h.workspace.positionOfRecord(column(key).id)!.target],
        props: Object.fromEntries(
          Object.entries(props).map(([name, value]) => [
            name,
            { kind: "set", value },
          ]),
        ) as never,
      }),
    );
    h.flush();
    await settle();
  };
  const rows = (scope = "tbody") =>
    [
      ...h.view.container.querySelectorAll(
        `${scope}:not([data-empty]) [role="row"]`,
      ),
    ].map((row) =>
      [...row.querySelectorAll('[role="rowheader"], [role="gridcell"]')].map(
        (cell) => (cell.textContent ?? "").trim(),
      ),
    );
  const set = async (patch: Record<string, unknown>) => {
    act(() => h.session.tables.setTableState(table().id, patch));
    await settle();
  };
  /** What the Orders list reads of the users. */
  const orderNames = () => {
    const bound = catalogBoundRows(
      { collectionId: "data:collection:orders", fieldMap: {} } as never,
      (
        h.session as unknown as { itemSources(): readonly never[] }
      ).itemSources(),
    )!;
    return {
      names: bound.map((row) => row.values["user.name"]),
      missing: bound.missingTargets ?? 0,
    };
  };
  return { h, table, rows, set, edit, orderNames };
}

describe("ADR-338 — the target's Table beside a list that points at it (H1)", () => {
  const cases = [
    ["no list", false, false],
    ["a list of orders", true, false],
    ["a reference to itself", false, true],
  ] as const;
  for (const [name, orders, self] of cases)
    it(`its server groups · pinned rows stay — ${name}`, async () => {
      stubServer();
      const t = await open(data(BODY, { self }), orders);
      await t.set({ grouping: ["type"] });
      expect(t.rows().map((row) => row[0])).toEqual(["B (2)", "A (3)"]);
      await t.set({ grouping: [] });
      await t.set({ sort: [{ column: "name", direction: "ascending" }] });
      act(() => t.h.session.tables.pinTableRow(t.table().id, "s5", "top"));
      await settle();
      expect(t.rows().map((row) => row[0])).toEqual(["Eun", "Ara", "Bora"]);
      if (orders)
        expect(t.orderNames()).toEqual({ names: ["Bora", "Eun"], missing: 0 });
      t.h.view.unmount();
    });

  it("a search of the target takes no reference's value (M3)", async () => {
    const asked = stubServer();
    const t = await open(data(undefined), true);
    expect(t.orderNames()).toEqual({ names: ["Bora", "Eun"], missing: 0 });
    const before = asked.length;
    await act(() => t.h.session.setFilterText("users", "Bo"));
    await settle();
    expect(t.rows().map((row) => row[0])).toEqual(["Bora"]);
    expect(t.orderNames()).toEqual({ names: ["Bora", "Eun"], missing: 0 });
    // (The search's own request alone — the references' one is the same as before.)
    expect(asked.slice(before)).toEqual(["?name_like=Bo"]);
    t.h.view.unmount();
  });

  it("a rule's reload asks for the references' rows again", async () => {
    const asked = stubServer();
    const t = await open(data(undefined), true);
    const before = asked.length;
    await act(() => t.h.session.reload("users"));
    await settle();
    expect(asked.length - before).toBe(2);
    t.h.view.unmount();
  });

  it("rows that did not all come: no value, and not counted as gone", async () => {
    const real = stubServer();
    const t = await open(data(SUFFIX), false);
    const answer = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) =>
      String(input).includes("_page=2")
        ? new Response("", { status: 500 })
        : answer(input, init),
    );
    t.h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: t.h.ids[1] as NodeId }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "orders",
          name: "Orders",
        } as never)!,
      ),
    );
    t.h.flush();
    await settle();
    expect(real.length).toBeGreaterThan(0);
    expect(t.orderNames()).toEqual({ names: ["Bora", undefined], missing: 0 });
    t.h.view.unmount();
  });

  it("rows the Builder loaded again: a new one is found by the reference", async () => {
    const gone = ROWS.pop()!;
    try {
      stubServer();
      const source = data(SUFFIX);
      const send = (
        t: Awaited<ReturnType<typeof open>>,
        runtimeData: unknown,
      ) =>
        act(() => {
          t.h.session.receive({
            type: "CATALOG_DATA",
            version: 1,
            variables: [],
            ...source,
            collections: source.collections.map((item) =>
              item.id === "users" ? { ...item, runtimeData } : item,
            ),
          } as never);
        });
      const t = await open(source, true);
      send(t, [...ROWS]);
      await settle();
      expect(t.orderNames()).toEqual({
        names: ["Bora", undefined],
        missing: 1,
      });
      ROWS.push(gone);
      send(t, [...ROWS]);
      await settle();
      expect(t.orderNames()).toEqual({ names: ["Bora", "Eun"], missing: 0 });
      t.h.view.unmount();
    } finally {
      if (!ROWS.includes(gone)) ROWS.push(gone);
    }
  });

  it("a body format whose answer names no next page is not cut at a page size", async () => {
    const asked = stubServer();
    const source = data({ kind: "body", pageSize: 2 });
    delete (source.apiEndpoints[0]!.responseMapping as { cursorPath?: string })
      .cursorPath;
    const t = await open(source, true);
    await t.set({ grouping: ["type"] });
    expect(asked.filter((text) => text.includes('"limit"'))).toEqual([]);
    t.h.view.unmount();
  });
});

describe("ADR-338 — a Column of a reference cell on a server's pages (H2)", () => {
  for (const format of [BODY, SUFFIX])
    it(`a search asks the server for the own fields — ${format.kind}`, async () => {
      stubServer();
      const t = await open(data(format));
      await t.edit("type", { key: "type.name" });
      act(() => t.h.session.tables.searchTable(t.table().id, "Dana"));
      await settle(400);
      expect(t.rows()).toEqual([["Dana", "Alpha", "5"]]);
      t.h.view.unmount();
    });

  it("a search with no own field to ask for runs here over every row", async () => {
    stubServer();
    const t = await open(data(SUFFIX));
    await t.edit("type", { key: "type.name" });
    await t.edit("name", { allowsSearching: false });
    await t.edit("status", { allowsSearching: false });
    act(() => t.h.session.tables.searchTable(t.table().id, "Alph"));
    await settle(400);
    expect(t.rows().map((row) => row[0])).toEqual(["Chan", "Dana", "Eun"]);
    t.h.view.unmount();
  });

  for (const format of [BODY, SUFFIX])
    it(`a sort by the cell keeps the filter and reads every row — ${format.kind}`, async () => {
      stubServer();
      const t = await open(data(format));
      await t.edit("type", { key: "type.size", allowsSorting: true });
      await t.set({
        filters: columnFilters({
          column: "status",
          condition: { op: "gte", value: 3 },
        }),
      });
      await t.set({ sort: [{ column: "type.size", direction: "ascending" }] });
      expect(t.rows()).toEqual([
        ["Ara", "Beta", "3"],
        ["Dana", "Alpha", "5"],
        ["Eun", "Alpha", "4"],
      ]);
      t.h.view.unmount();
    });

  it("totals · groups are over every row, the own fields' too", async () => {
    stubServer();
    const t = await open(data(BODY));
    await t.edit("type", { key: "type.size", aggregate: "sum" });
    await t.edit("status", { aggregate: "sum" });
    t.h.workspace.execute(
      catalogTableTotalsCommand(
        t.h.workspace.runtime.graph,
        t.h.ids[0] as NodeId,
        true,
        t.h.workspace.newId,
      ),
    );
    t.h.flush();
    await settle();
    expect(t.rows("tfoot")).toEqual([["", "32", "15"]]);
    await t.set({ grouping: ["name"] });
    expect(t.rows()).toHaveLength(5);
    t.h.view.unmount();
  });

  // (A slice that runs here takes the Table's groups and totals with it: the server's are of the
  //  rows it was asked for, which know nothing of that slice. `suffix` never serves them.)
  for (const format of [BODY, SUFFIX]) {
    it(`a search of the cell alone: totals · groups of the rows found — ${format.kind}`, async () => {
      stubServer();
      const t = await open(data(format));
      await t.edit("type", { key: "type.name" });
      await t.edit("name", { allowsSearching: false });
      await t.edit("status", { allowsSearching: false, aggregate: "sum" });
      t.h.workspace.execute(
        catalogTableTotalsCommand(
          t.h.workspace.runtime.graph,
          t.h.ids[0] as NodeId,
          true,
          t.h.workspace.newId,
        ),
      );
      t.h.flush();
      await settle();
      act(() => t.h.session.tables.searchTable(t.table().id, "Alph"));
      await settle(400);
      expect(t.rows().map((row) => row[0])).toEqual(["Chan", "Dana", "Eun"]);
      expect(t.rows("tfoot")).toEqual([["", "", "10"]]);
      await t.set({ grouping: ["name"] });
      expect(t.rows().map((row) => row[0])).toEqual([
        "Chan (1)",
        "Dana (1)",
        "Eun (1)",
      ]);
      t.h.view.unmount();
    });

    it(`a sort by the cell: groups count every row — ${format.kind}`, async () => {
      ROWS[0]!.status = 1;
      try {
        stubServer();
        const t = await open(data(format));
        await t.edit("type", { key: "type.size", allowsSorting: true });
        await t.set({ grouping: ["status"] });
        await t.set({
          sort: [{ column: "type.size", direction: "descending" }],
        });
        expect(t.rows().map((row) => row[0])).toEqual([
          "1 (2)",
          "5 (1)",
          "4 (1)",
          "3 (1)",
        ]);
        t.h.view.unmount();
      } finally {
        ROWS[0]!.status = 2;
      }
    });
  }
});
