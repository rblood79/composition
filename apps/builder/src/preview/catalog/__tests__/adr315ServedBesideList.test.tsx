import { act, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  answerBody,
  type MockBodyRequest,
} from "../../../../scripts/mock-query-server.mjs";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-315 Phase 5 증분 5g · ADR-325 Decision 6 — a Table whose server answers its pinned rows and
 * its groups keeps them when another list reads the same collection: the Table's state is then a
 * view list of its own (another request than the collection's own load), and that list is shown
 * with the pinned rows' answer and the open groups' answers as when the Table reads alone.
 *
 * Fixture (a page of 2; Name · Type · Status are the Table's Columns):
 *   s1 Bora B 2 · s2 Chan A 1 · s3 Ara B 3 · s4 Dana A 5 · s5 Eun A 4
 * The mock query server is the oracle.
 */
afterEach(() => {
  vi.restoreAllMocks();
});
const settle = () =>
  act(async () => {
    for (let i = 0; i < 40; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-type", key: "type", type: "string" },
  { id: "f-status", key: "status", type: "number" },
];
const ROWS = [
  { id: "s1", name: "Bora", type: "B", status: 2 },
  { id: "s2", name: "Chan", type: "A", status: 1 },
  { id: "s3", name: "Ara", type: "B", status: 3 },
  { id: "s4", name: "Dana", type: "A", status: 5 },
  { id: "s5", name: "Eun", type: "A", status: 4 },
];

type Body = MockBodyRequest & Record<string, unknown>;

/**
 * The collection's own load (no view in the body) is its first two rows of five — a server's default
 * limit: not the whole data, no next page; every other request is the mock query server's answer.
 */
function stubServer() {
  const bodies: Body[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
    const body = (init?.body ? JSON.parse(String(init.body)) : {}) as Body;
    bodies.push(body);
    if (!body.page && !body.group && !body.groupOf && !body.keys)
      return Response.json({ items: ROWS.slice(0, 2), total: ROWS.length });
    return Response.json(answerBody(ROWS, body));
  });
  return bodies;
}

const data = (pageSize = 2) => ({
  collections: [
    {
      id: "users",
      name: "Users",
      schema: SCHEMA,
      keyField: "f-id",
      mockData: [],
      useMockData: false,
    },
  ],
  apiEndpoints: [
    {
      id: "list",
      name: "listUsers",
      baseUrl: "https://api.example.test",
      method: "POST",
      path: "/users",
      targetCollection: "Users",
      querySerialization: {
        kind: "body",
        pageSize,
        keyRows: true,
        groupRows: true,
      },
      responseMapping: {
        dataPath: "items",
        totalPath: "total",
        cursorPath: "cursor",
      },
    },
  ],
});

async function open(beside: boolean, pageSize?: number) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(beside ? ["Table", "GridList"] : ["Table"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      ...data(pageSize),
    } as never);
  });
  for (const id of h.ids as NodeId[])
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "users",
          name: "Users",
        } as never)!,
      ),
    );
  h.flush();
  await settle();
  const root = () => h.session.root!;
  const table = () =>
    [...root().domInputs.values()].find((record) => record.ruleId === "Table")!;
  const tableEl = () =>
    h.view.container.querySelector('[role="grid"], table') as HTMLElement;
  const rows = () =>
    [...tableEl().querySelectorAll('tbody:not([data-empty]) [role="row"]')]
      .map((row) =>
        [...row.querySelectorAll('[role="rowheader"], [role="gridcell"]')].map(
          (cell) => (cell.textContent ?? "").trim(),
        ),
      )
      .filter((cells) => cells.length > 0);
  const pinnedRows = () =>
    [...tableEl().querySelectorAll('tbody [role="row"]')].map((row) => [
      row.getAttribute("data-key"),
      row.getAttribute("data-pinned-row"),
    ]);
  const column = (key: string) => {
    const header = table()
      .children.map((child) => root().domInputs.get(child))
      .find((record) => record?.ruleId === "TableHeader")!;
    return header.children
      .map((child) => root().domInputs.get(child)!)
      .find((record) => record.props.key === key)!;
  };
  return { h, table, rows, pinnedRows, column, id: h.ids[0] as NodeId };
}

describe("a Table's served pins · groups beside another reader of the collection", () => {
  it.each([false, true])(
    "beside a GridList = %s: the pinned row's own answer is pinned on top",
    async (beside) => {
      stubServer();
      const t = await open(beside);
      t.h.declare(t.h.ids[0] as NodeId, { allowsRowPinning: true } as never);
      await settle();
      act(() => t.h.session.tables.pinTableRow(t.table().id, "s4", "top"));
      await settle();
      expect(t.pinnedRows()).toEqual([
        ["s4", "top"],
        ["s1", null],
        ["s2", null],
      ]);
      t.h.view.unmount();
    },
    120_000,
  );

  it.each([false, true])(
    "beside a GridList = %s: the groups are the server's, an open group's rows its answer",
    async (beside) => {
      const bodies = stubServer();
      const t = await open(beside);
      t.h.workspace.execute(
        setFields({
          targets: [
            t.h.workspace.positionOfRecord(t.column("status").id)!.target,
          ],
          props: { aggregate: { kind: "set", value: "sum" } },
        }),
      );
      t.h.flush();
      await settle();
      act(() =>
        t.h.session.tables.setTableState(t.table().id, { grouping: ["type"] }),
      );
      await settle();
      expect(t.rows()).toEqual([
        ["B (2)", "", "5"],
        ["A (3)", "", "10"],
      ]);
      const row = [
        ...t.h.view.container.querySelectorAll('[role="row"][aria-expanded]'),
      ].find((item) => (item.textContent ?? "").includes("B (2)"))!;
      act(() => {
        fireEvent.click(row.querySelector('[slot="chevron"]') as HTMLElement);
      });
      await settle();
      expect(bodies.some((body) => body.groupOf)).toBe(true);
      expect(t.rows()).toEqual([
        ["B (2)", "", "5"],
        ["B", "Bora", "2"],
        ["B", "Ara", "3"],
        ["A (3)", "", "10"],
      ]);
      t.h.view.unmount();
    },
    120_000,
  );

  it("beside a GridList: groups open as the grouping comes — their rows are asked once the Table's own list lands", async () => {
    stubServer();
    const t = await open(true);
    t.h.workspace.execute(
      setFields({
        targets: [
          t.h.workspace.positionOfRecord(t.column("status").id)!.target,
        ],
        props: { aggregate: { kind: "set", value: "sum" } },
      }),
    );
    t.h.flush();
    await settle();
    act(() =>
      t.h.session.tables.setTableState(t.table().id, {
        grouping: ["type"],
        expandedKeys: "all",
      }),
    );
    await settle();
    expect(t.rows()).toEqual([
      ["B (2)", "", "5"],
      ["B", "Bora", "2"],
      ["B", "Ara", "3"],
      ["A (3)", "", "10"],
      ["A", "Chan", "1"],
      ["A", "Dana", "5"],
      ["A", "Eun", "4"],
    ]);
    t.h.view.unmount();
  }, 120_000);

  it("beside a GridList: the Table's list's next page of groups — its open groups' rows are asked for too", async () => {
    const bodies = stubServer();
    const t = await open(true, 1);
    act(() =>
      t.h.session.tables.setTableState(t.table().id, {
        grouping: ["type"],
        expandedKeys: "all",
      }),
    );
    await settle();
    expect(t.rows().map((cells) => cells[0])).toEqual(["B (2)", "B", "B"]);
    // (The Table's list's end: its next page — the group A.)
    await act(() => t.h.session.showMore("users", t.id, false));
    await settle();
    expect(
      bodies.flatMap((body) => (body.groupOf ? [body.groupOf.values] : [])),
    ).toEqual([["B"], ["B"], ["A"], ["A"], ["A"]]);
    expect(t.rows().map((cells) => cells[0])).toEqual([
      "B (2)",
      "B",
      "B",
      "A (3)",
      "A",
      "A",
      "A",
    ]);
    t.h.view.unmount();
  }, 120_000);
});
