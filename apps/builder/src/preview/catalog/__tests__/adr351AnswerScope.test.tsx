import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { answerBody } from "../../../../scripts/mock-query-server.mjs";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-351 수리 검증 — what an answer proves: its total counts the rows its request asked for, as the
 * server gave them; a view the server cannot order reads every level here; a place under a computed
 * parent is refused. Rows: R (open) with one child C (closed), D (open) alone.
 */
afterEach(() => vi.restoreAllMocks());
const settle = () =>
  act(async () => {
    for (let i = 0; i < 40; i += 1) await new Promise((r) => setTimeout(r, 0));
  });
const up = (hasChildren?: string) => ({
  collectionId: "p",
  keyField: "f-id",
  hierarchy: {
    name: "Up",
    kind: "other",
    ...(hasChildren ? { hasChildren } : {}),
  },
});
const ROWS = [
  { id: "R", up: null, st: "open" },
  { id: "C", up: "R", st: "closed" },
  { id: "D", up: null, st: "open" },
];
const COUNTED = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-up", key: "up", type: "reference", reference: up() },
  { id: "f-st", key: "st", type: "string" },
  {
    id: "f-count",
    key: "count",
    type: "number",
    rollup: { from: { collectionId: "p", field: "f-up" }, fn: "count" },
  },
];
const statusIs = (value: string) => ({
  where: {
    id: `g-${value}`,
    op: "and",
    items: [
      {
        id: `c-${value}`,
        fields: [["data:field:f-st"]],
        op: "equals",
        value,
      },
    ],
  },
});
const byName = {
  where: { id: "g", op: "and", items: [] },
  sort: [{ field: ["data:field:f-name"], direction: "ascending" }],
};

type Harness = Awaited<ReturnType<typeof openAdr280Preview>>;
const bind = (h: Harness, at: number, fieldMap: object, view?: object) =>
  h.workspace.execute(
    catalogBindingCommand([{ kind: "node", id: h.ids[at] as NodeId }], {
      ...catalogBindingRef({
        source: "dataTable",
        collectionId: "p",
        name: "P",
        fieldMap,
      } as never)!,
      ...(view ? { view } : {}),
    } as never),
  );
const counts = (h: Harness, at = 0) => {
  const node = h.session.graph!.getEntry(h.ids[at] as never) as unknown as {
    binding: unknown;
  };
  const session = h.session as unknown as {
    boundRows(
      ...args: unknown[]
    ): { key: string; values: { count: unknown } }[];
  };
  return Object.fromEntries(
    session
      .boundRows(node.binding, "items", h.ids[at])
      .map((row) => [row.key, row.values.count]),
  );
};

async function counted(
  views: readonly (object | undefined)[],
  options: { total?: number; sent?: boolean } = {},
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
    const answer = answerBody(ROWS, JSON.parse(String(init!.body ?? "{}"))) as {
      items: unknown[];
    };
    return Response.json({
      items: answer.items,
      total: options.total ?? answer.items.length,
    });
  });
  const h = await openAdr280Preview(views.map(() => "ListBox"));
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      collections: [
        {
          id: "p",
          name: "P",
          keyField: "f-id",
          schema: COUNTED,
          mockData: [],
          useMockData: false,
          ...(options.sent ? { runtimeData: ROWS, runtimeWhole: true } : {}),
        },
      ],
      apiEndpoints: [
        {
          id: "e",
          name: "e",
          baseUrl: "https://api.example.test",
          method: "POST",
          path: "/p",
          targetCollection: "P",
          targetCollectionId: "p",
          querySerialization: { kind: "body" },
          responseMapping: { dataPath: "items", totalPath: "total" },
        },
      ],
    } as never);
  });
  views.forEach((view, at) => bind(h, at, {}, view));
  h.flush();
  await settle();
  if (!options.sent) {
    await act(() => h.session.reload("p"));
    await settle();
  }
  return h;
}

describe("the rows an answer proves (Decision 7)", () => {
  it("a view's answer proves no child count — its total is the view's", async () => {
    const h = await counted([statusIs("open")]);
    expect(counts(h)).toEqual({ R: null, D: null });
    h.view.unmount();
  });
  it("an order alone keeps every row: the count holds", async () => {
    const h = await counted([
      {
        where: { id: "g", op: "and", items: [] },
        sort: [{ field: ["data:field:f-st"], direction: "ascending" }],
      },
    ]);
    expect(counts(h)).toEqual({ R: 1, C: 0, D: 0 });
    h.view.unmount();
  });
  it("two views over rows the Builder read whole count over the whole", async () => {
    const h = await counted([statusIs("open"), statusIs("closed")], {
      sent: true,
    });
    // (Each list as it draws: its own view's rows.)
    const session = h.session as unknown as {
      boundRows(...args: unknown[]): {
        key: string;
        values: { count: unknown };
      }[];
    };
    const read = session.boundRows;
    const drawn = new Map<unknown, unknown>();
    session.boundRows = function (...args) {
      const rows = read.apply(this, args);
      drawn.set(
        args[2],
        Object.fromEntries(rows.map((row) => [row.key, row.values.count])),
      );
      return rows;
    };
    act(() => {
      h.session.root!.refreshRows(new Set(["data:collection:p"]));
    });
    expect(drawn.get(h.ids[0])).toEqual({ R: 1, D: 0 });
    expect(drawn.get(h.ids[1])).toEqual({ C: 0 });
    h.view.unmount();
  });
  it("a delete, saved or not, leaves a proven whole proven", async () => {
    const h = await counted([undefined]);
    let seq: number | undefined;
    act(() => {
      seq = (h.session.remove("p", ["D"]) as { seq?: number }).seq;
    });
    expect(counts(h)).toEqual({ R: 1, C: 0 });
    act(() => h.session.beginSave([seq!])?.(true));
    expect(counts(h)).toEqual({ R: 1, C: 0 });
    h.view.unmount();
  });
  it("an insert does not make up for a row that never came", async () => {
    const h = await counted([undefined], { total: 4 });
    act(() => {
      h.session.append("p", { id: "N", up: null });
    });
    expect(counts(h)).toEqual({ R: null, C: null, D: null, N: null });
    h.view.unmount();
  });
});

describe("a tree whose order the server cannot take (Decision 1 · 7)", () => {
  const TREE = [
    { id: "E", up: null, name: "b", kids: true },
    { id: "X", up: null, name: "a", kids: false },
    { id: "M", up: "E", name: "c", kids: false },
  ];
  const rowsShown = (h: Harness) =>
    [
      ...h.view.container.querySelectorAll(
        'tbody:not([data-empty]) [role="row"]',
      ),
    ].map((row) =>
      (row.querySelector('[role="rowheader"]')?.textContent ?? "").trim(),
    );
  it.each(["view", "column"])(
    "a %s sort over a {{ parentKey }} address reads the levels here",
    async (kind) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
        const parent = new URL(String(url)).searchParams.get("parent");
        return Response.json({
          items: TREE.filter((row) => row.up === (parent || null)),
          treeCount: 3,
        });
      });
      const h = await openAdr280Preview(["Table"]);
      act(() => {
        h.session.receive({
          type: "CATALOG_DATA",
          version: 1,
          variables: [],
          collections: [
            {
              id: "p",
              name: "P",
              keyField: "f-id",
              schema: [
                { id: "f-id", key: "id", type: "string" },
                {
                  id: "f-up",
                  key: "up",
                  type: "reference",
                  reference: up("f-kids"),
                },
                { id: "f-name", key: "name", type: "string" },
                { id: "f-kids", key: "kids", type: "boolean" },
              ],
              mockData: [],
              useMockData: false,
            },
          ],
          apiEndpoints: [
            {
              id: "e",
              name: "e",
              baseUrl: "https://api.example.test",
              method: "GET",
              path: "/p",
              queryParams: [{ key: "parent", value: "{{ parentKey }}" }],
              targetCollection: "P",
              targetCollectionId: "p",
              querySerialization: { kind: "none", childTemplateField: "up" },
              responseMapping: {
                dataPath: "items",
                treeCountPath: "treeCount",
                keysUnique: true,
                cursorPath: "cursor",
              },
            },
          ],
        } as never);
      });
      bind(
        h,
        0,
        { value: "f-id", parentId: "f-up" },
        kind === "view" ? byName : undefined,
      );
      h.flush();
      await settle();
      const table = () =>
        [...h.session.root!.domInputs.values()].find(
          (record) => record.ruleId === "Table",
        )!.id;
      if (kind === "column") {
        act(() =>
          h.session.tables.setTableState(table(), {
            sort: [{ column: "name", direction: "ascending" }],
          } as never),
        );
        await settle();
      }
      act(() =>
        h.session.tables.setTableState(table(), {
          expandedKeys: ["E"],
        } as never),
      );
      await settle();
      expect(rowsShown(h)).toEqual(["a", "b", "c"]);
      h.view.unmount();
    },
  );
});

describe("a place on a screen whose parents are computed (Decision 5)", () => {
  it("another parent's place is refused, the same siblings' order holds", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await loadFormulaEngine();
    const h = await openAdr280Preview(["Tree"]);
    act(() => {
      h.session.receive({
        type: "CATALOG_DATA",
        version: 1,
        variables: [],
        apiEndpoints: [],
        collections: [
          {
            id: "p",
            name: "P",
            keyField: "f-id",
            useMockData: true,
            schema: [
              { id: "f-id", key: "id", type: "string" },
              { id: "f-raw", key: "raw", type: "string" },
              {
                id: "f-code",
                key: "code",
                type: "string",
                formula: "'f-raw'",
                reference: up(),
              },
            ],
            mockData: [
              { id: "A", raw: null },
              { id: "B", raw: "A" },
              { id: "C", raw: null },
            ],
          },
        ],
      } as never);
    });
    bind(h, 0, { parentId: "f-code" });
    h.flush();
    await settle();
    const from = [...h.session.root!.domInputs.values()].find(
      (record) => record.ruleId === "Tree",
    )!.id;
    const ids = () =>
      (h.session.collectionItems("p") as { id: string }[]).map((row) => row.id);
    const results: boolean[] = [];
    act(() => {
      results.push(
        h.session.move("p", ["C"], { before: "B" }, undefined, from).ok,
        h.session.insert("p", { before: "B" }, { id: "N" }, undefined, from).ok,
        h.session.move("p", ["B"], { index: 0 }, null, from).ok,
      );
    });
    expect(results).toEqual([false, false, false]);
    expect(ids()).toEqual(["A", "B", "C"]);
    act(() => {
      results.push(
        h.session.move("p", ["C"], { before: "A" }, undefined, from).ok,
        h.session.insert(
          "p",
          { before: "B" },
          { id: "N", raw: "A" },
          undefined,
          from,
        ).ok,
      );
    });
    expect(results.slice(3)).toEqual([true, true]);
    expect(ids()).toEqual(["C", "A", "N", "B"]);
    h.view.unmount();
  });
});
