import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  answerBody,
  answerSuffix,
} from "../../../../scripts/mock-query-server.mjs";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";
import { roles, withHierarchies } from "./support/hierarchy";

/**
 * ADR-342 §4.1 · §4.3 — a Table whose server answers a parent's child rows (`childrenOf`). The
 * mock query server is the independent oracle (`mock-query-server.mjs` — it answers the rows whose
 * parent field names the parent, the top level for `null`). Expected requests are written by hand.
 *
 * Hierarchy (parent field → children): E → M1 · M2, M1 → P1, X alone. Rows say whether they have
 * children (`kids`).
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
  { id: "f-parent", key: "parent", type: "string" },
  { id: "f-kids", key: "kids", type: "boolean" },
];
const ROWS = [
  { id: "E", name: "Eng", parent: null, kids: true },
  { id: "X", name: "Xtra", parent: null, kids: false },
  { id: "M1", name: "Mid1", parent: "E", kids: true },
  { id: "M2", name: "Mid2", parent: "E", kids: false },
  { id: "P1", name: "Part1", parent: "M1", kids: false },
];

interface Seen {
  search: string;
  body?: Record<string, any>;
}

function stubServer(
  rows: readonly Record<string, unknown>[] = ROWS,
  treeCount: number | undefined = rows.length,
  /** A server that reads `parentOf=root` as the top level (the reserved value — `childTopValue`). */
  rootIsTop = false,
  /** A plain request (no parent asked) answers every row, as a contract-following server does. */
  plainIsAll = false,
) {
  const seen: Seen[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    seen.push({ search: decodeURIComponent(url.search), body });
    if (body)
      return new Response(
        JSON.stringify({
          ...answerBody(rows, body),
          ...(treeCount !== undefined ? { treeCount } : {}),
        }),
        { headers: { "content-type": "application/json" } },
      );
    // (A flat parameter format: the parameter a declaration names says whose children — the rows'
    //  own `parent` field is the hierarchy. `level=top` · no parent parameter = the top level.)
    const params = url.searchParams;
    const named = params.get("parentOf") ?? params.get("parent");
    const top =
      params.get("level") === "top" ||
      !named ||
      (rootIsTop && named === "root");
    const plain = plainIsAll && !named && params.get("level") !== "top";
    const pool = rows.filter((row) => {
      if (plain) return true;
      const value = row.parent;
      const none = value === null || value === undefined || value === "";
      return top ? none : String(value) === named;
    });
    const rest = new URLSearchParams(
      [...params].filter(
        ([key]) => key !== "level" && key !== "parentOf" && key !== "parent",
      ),
    );
    const answer = answerSuffix(pool, rest);
    return new Response(
      JSON.stringify({ items: answer.items, total: pool.length }),
      {
        headers: { "content-type": "application/json" },
      },
    );
  });
  return seen;
}

const bodyEndpoint = (
  format: Record<string, unknown> = { kind: "body", childRows: true },
  method = "POST",
  queryParams?: readonly { key: string; value: string }[],
  mapping: Record<string, unknown> = {},
) => ({
  collections: [
    {
      id: "parts",
      name: "Parts",
      schema: SCHEMA,
      keyField: "f-id",
      mockData: [],
      useMockData: false,
    },
  ],
  apiEndpoints: [
    {
      id: "list",
      name: "listParts",
      baseUrl: "https://api.example.test",
      method,
      path: "/parts",
      targetCollection: "Parts",
      ...(queryParams ? { queryParams } : {}),
      querySerialization: { pageSize: 50, ...format },
      responseMapping: {
        dataPath: "items",
        totalPath: "total",
        cursorPath: "cursor",
        keysUnique: true,
        ...mapping,
      },
    },
  ],
});

async function openTable(
  data: Record<string, unknown>,
  fieldMap: Record<string, string> = {
    parentId: "f-parent",
    hasChildren: "f-kids",
    value: "f-id",
  },
  /** A second list reading the same collection with no view (the collection's own load is its). */
  alsoPlainList = false,
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(
    alsoPlainList ? ["Table", "ListBox"] : ["Table"],
  );
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      ...withHierarchies(data, [
        { parentId: fieldMap.parentId, hasChildren: fieldMap.hasChildren },
      ]),
    } as never);
  });
  const id = h.ids[0] as NodeId;
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "parts",
        name: "Parts",
        fieldMap: roles(fieldMap),
      } as never)!,
    ),
  );
  if (alsoPlainList)
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: h.ids[1] as NodeId }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "parts",
          name: "Parts",
        } as never)!,
      ),
    );
  h.flush();
  await settle();
  const table = () =>
    [...h.session.root!.domInputs.values()].find(
      (record) => record.ruleId === "Table",
    )!;
  /** The body's rows: level · expanded · the first cell's text. */
  const rows = () =>
    [
      ...h.view.container.querySelectorAll(
        'tbody:not([data-empty]) [role="row"]',
      ),
    ].map((row) => [
      row.getAttribute("aria-level"),
      row.getAttribute("aria-expanded"),
      (row.querySelector('[role="rowheader"]')?.textContent ?? "").trim(),
    ]);
  const set = async (patch: Record<string, unknown>) => {
    act(() => h.session.tables.setTableState(table().id, patch));
    await settle();
  };
  return { h, table, rows, set, errors };
}

describe("ADR-342 — a server answering a parent's children", () => {
  it("body · childRows: the top level first, a parent's children when it opens, leaves never asked", async () => {
    const seen = stubServer();
    const t = await openTable(bodyEndpoint());
    expect(t.h.session.tables.tableSliceServable(t.table().id, "tree")).toEqual(
      { accepts: "whole" },
    );
    // (The collection loaded once before the Table was bound — that request has no body.) The
    // Table's page asks the top level only — E and X, not the whole data.
    const asked = () =>
      seen.flatMap((request) =>
        request.body ? [request.body.childrenOf] : [],
      );
    expect(asked()).toEqual([{ field: "parent", parent: null }]);
    expect(t.rows()).toEqual([
      ["1", "false", "Eng"],
      ["1", null, "Xtra"],
    ]);
    // Open E: one request — E's children. M1 says it has children (a chevron), M2 does not.
    await t.set({ expandedKeys: ["E"] });
    expect(asked().slice(1)).toEqual([{ field: "parent", parent: "E" }]);
    expect(t.rows()).toEqual([
      ["1", "true", "Eng"],
      ["2", "false", "Mid1"],
      ["2", null, "Mid2"],
      ["1", null, "Xtra"],
    ]);
    // Open M1 as well: its children — and no request for M2 · X (they have none).
    await t.set({ expandedKeys: ["E", "M1"] });
    expect(asked().slice(2)).toEqual([{ field: "parent", parent: "M1" }]);
    expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
      "1:Eng",
      "2:Mid1",
      "3:Part1",
      "2:Mid2",
      "1:Xtra",
    ]);
    // Closing and opening again asks nothing more — the answers are held.
    await t.set({ expandedKeys: ["E"] });
    await t.set({ expandedKeys: ["E", "M1"] });
    expect(asked()).toHaveLength(3);
    // A leaf (M2 · X says it has no children) opened by the state is not asked either.
    await t.set({ expandedKeys: ["E", "M1", "M2", "X"] });
    expect(asked()).toHaveLength(3);
    expect(t.errors).not.toHaveBeenCalled();
    t.h.view.unmount();
  }, 120_000);

  it("no child declaration: the request carries no childrenOf and the tree is built here, as before (HC5)", async () => {
    const seen = stubServer();
    const t = await openTable(bodyEndpoint({ kind: "body" }));
    expect(t.h.session.tables.tableSliceServable(t.table().id, "tree")).toEqual(
      { accepts: "loaded", reason: "treeIndex" },
    );
    expect(seen.every((request) => !request.body?.childrenOf)).toBe(true);
    // Every row loaded: the top rows are E and X, E's children are under it.
    expect(t.rows()).toEqual([
      ["1", "false", "Eng"],
      ["1", null, "Xtra"],
    ]);
    t.h.view.unmount();
  }, 120_000);

  it("rows with no child-presence field: the tree loads whole and runs here (treeNoChildFlag)", async () => {
    const seen = stubServer();
    const t = await openTable(bodyEndpoint(), {
      parentId: "f-parent",
      value: "f-id",
    });
    expect(t.h.session.tables.tableSliceServable(t.table().id, "tree")).toEqual(
      { accepts: "loaded", reason: "treeNoChildFlag" },
    );
    expect(seen.every((request) => !request.body?.childrenOf)).toBe(true);
    t.h.view.unmount();
  }, 120_000);

  it("suffix · childParentParams + childTopParam: the top is `level=top`, a parent's children `parentOf=<key>`", async () => {
    const seen = stubServer();
    const t = await openTable(
      bodyEndpoint(
        {
          kind: "suffix",
          childParentParams: { parent: "parentOf" },
          childTopParam: { name: "level", value: "top" },
        },
        "GET",
      ),
    );
    const asked = () => seen.map((request) => request.search);
    expect(asked().at(-1)).toBe("?level=top&_page=1&_limit=50");
    expect(t.rows().map((row) => row[2])).toEqual(["Eng", "Xtra"]);
    await t.set({ expandedKeys: ["E"] });
    expect(asked().at(-1)).toBe("?parentOf=E&_page=1&_limit=50");
    expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
      "1:Eng",
      "2:Mid1",
      "2:Mid2",
      "1:Xtra",
    ]);
    t.h.view.unmount();
  }, 120_000);

  it.each(["suffix", "none"])(
    "template · childTemplateField (%s — ADR-351 Decision 1): the URL template carries the parent (`{{ parentKey }}`), empty at the top",
    async (kind) => {
      // (A `none` format carries no page of its own.)
      const page = kind === "none" ? "" : "_page=1&_limit=50";
      const seen = stubServer();
      const t = await openTable(
        bodyEndpoint({ kind, childTemplateField: "parent" }, "GET", [
          { key: "parent", value: "{{ parentKey }}" },
        ]),
      );
      const asked = () => seen.map((request) => request.search);
      expect(asked().at(-1)).toBe(page && `?${page}`);
      expect(t.rows().map((row) => row[2])).toEqual(["Eng", "Xtra"]);
      await t.set({ expandedKeys: ["E"] });
      expect(asked().at(-1)).toBe(`?parent=E${page && `&${page}`}`);
      expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
        "1:Eng",
        "2:Mid1",
        "2:Mid2",
        "1:Xtra",
      ]);
      // Two parents open: each parent's children are its own request's rows (a shared request
      // identity would give both the last answer).
      await t.set({ expandedKeys: ["E", "M1"] });
      expect(asked().slice(-1)[0]).toBe(`?parent=M1${page && `&${page}`}`);
      expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
        "1:Eng",
        "2:Mid1",
        "3:Part1",
        "2:Mid2",
        "1:Xtra",
      ]);
      t.h.view.unmount();
    },
    120_000,
  );

  it("a template endpoint without childTemplateField: the hierarchy is refused, no rows beyond the top", async () => {
    stubServer();
    const t = await openTable(
      bodyEndpoint({ kind: "suffix" }, "GET", [
        { key: "parent", value: "{{ parentKey }}" },
      ]),
    );
    expect(t.h.session.tables.tableSliceServable(t.table().id, "tree")).toEqual(
      { accepts: "none", reason: "treeTemplateUndeclared" },
    );
    t.h.view.unmount();
  }, 120_000);

  describe("§4.7 — the whole hierarchy read here (levels one by one, counted)", () => {
    // (Rows with no child-presence field: the tree loads whole, every row is asked for children.)
    const noFlag = { parentId: "f-parent", value: "f-id" };
    const asks = (seen: Seen[]) =>
      seen.flatMap((request) =>
        request.body?.childrenOf ? [request.body.childrenOf.parent] : [],
      );

    it("wholeTree rejects a truncated list even without treeCountPath", async () => {
      vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
        Response.json({ items: ROWS.slice(0, 2), total: 5 }),
      );
      const t = await openTable(
        bodyEndpoint({ kind: "body", childRows: true, wholeTree: true }),
        noFlag,
      );
      expect(t.h.session.viewFailures.get("parts")).toBe("treeMismatch");
      expect(t.rows()).toEqual([]);
      t.h.view.unmount();
    });

    it("wholeTree refuses a stalled cursor instead of treating it as the last page", async () => {
      vi.spyOn(globalThis, "fetch").mockImplementation(async (_, init) => {
        const body = JSON.parse(String(init?.body ?? "{}"));
        const index = body.page?.cursor ? 1 : 0;
        return Response.json({ items: [ROWS[index]], cursor: "next" });
      });
      const t = await openTable(
        bodyEndpoint({ kind: "body", childRows: true, wholeTree: true }),
        noFlag,
      );
      expect(t.h.session.viewFailures.get("parts")).toBe("incomplete");
      expect(t.rows()).toEqual([]);
      t.h.view.unmount();
    });

    it("rejects a duplicate key even when distinct keys match treeCount", async () => {
      stubServer([ROWS[0]!, ROWS[1]!, { ...ROWS[0], name: "Conflict" }], 2);
      const t = await openTable(
        bodyEndpoint(undefined, "POST", undefined, {
          treeCountPath: "treeCount",
        }),
        noFlag,
      );
      expect(t.h.session.viewFailures.get("parts")).toBe("treeMismatch");
      expect(t.rows()).toEqual([]);
      t.h.view.unmount();
    });

    it("asks for a parent named all as a row key", async () => {
      const seen = stubServer([
        { ...ROWS[0], id: "all" },
        { ...ROWS[2], parent: "all", kids: false },
      ]);
      const t = await openTable(
        bodyEndpoint(undefined, "POST", undefined, {
          treeCountPath: "treeCount",
        }),
        noFlag,
      );
      expect(asks(seen)).toEqual([null, "all", "M1"]);
      await t.set({ expandedKeys: ["all"] });
      expect(t.rows().map((row) => row[2])).toEqual(["Eng", "Mid1"]);
      t.h.view.unmount();
    });

    it.each([1, 6])(
      "reserves every page before sending it across %i branches",
      async (branches) => {
        const roots = Array.from({ length: branches }, (_, i) => ({
          ...ROWS[0],
          id: "root" + i,
        }));
        const children = Array.from({ length: 1005 }, (_, i) => ({
          ...ROWS[1],
          id: "child" + i,
          parent: "root" + (i % branches),
        }));
        const seen = stubServer([...roots, ...children]);
        const t = await openTable(
          bodyEndpoint(
            { kind: "body", childRows: true, pageSize: 1 },
            "POST",
            undefined,
            { treeCountPath: "treeCount" },
          ),
          noFlag,
        );
        expect(asks(seen)).toHaveLength(1000);
        expect(t.h.session.viewFailures.get("parts")).toBe("treeRequestCap");
        expect(t.rows()).toEqual([]);
        t.h.view.unmount();
      },
    );

    it("allows a complete walk that uses exactly the request limit", async () => {
      const seen = stubServer(
        Array.from({ length: 1000 }, (_, i) => ({
          ...ROWS[1],
          id: "root" + i,
        })),
      );
      const t = await openTable(
        bodyEndpoint({
          kind: "body",
          childRows: true,
          wholeTree: true,
          pageSize: 1,
        }),
        noFlag,
      );
      expect(asks(seen)).toHaveLength(1000);
      expect(t.h.session.viewFailures.get("parts")).toBeUndefined();
      expect(t.rows().length).toBeGreaterThan(0);
      t.h.view.unmount();
    });

    it("treeCountPath says 5: the top, then every row's children — the tree shows whole", async () => {
      const seen = stubServer();
      const t = await openTable(
        bodyEndpoint(undefined, "POST", undefined, {
          treeCountPath: "treeCount",
        }),
        noFlag,
      );
      // (Asked by level: the top, then each row of it, then each row of the next level.)
      expect(asks(seen)).toEqual([null, "E", "X", "M1", "M2", "P1"]);
      expect(t.h.session.viewFailures.get("parts")).toBeUndefined();
      await t.set({ expandedKeys: ["E", "M1"] });
      expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
        "1:Eng",
        "2:Mid1",
        "3:Part1",
        "2:Mid2",
        "1:Xtra",
      ]);
      t.h.view.unmount();
    }, 120_000);

    it("a count that is not the rows' (a cycle · a branch not reached): refused, not a part", async () => {
      // (A ↔ B name each other: no top row, the count says 2.)
      stubServer(
        [
          { id: "A", name: "A", parent: "B", kids: true },
          { id: "B", name: "B", parent: "A", kids: true },
        ],
        2,
      );
      const t = await openTable(
        bodyEndpoint(undefined, "POST", undefined, {
          treeCountPath: "treeCount",
        }),
        noFlag,
      );
      expect(t.h.session.viewFailures.get("parts")).toBe("treeMismatch");
      expect(t.rows()).toEqual([]);
      t.h.view.unmount();
    }, 120_000);

    it("no treeCountPath: nothing asked, refused (a part could not be told from the whole)", async () => {
      const seen = stubServer();
      const t = await openTable(bodyEndpoint(), noFlag);
      expect(asks(seen)).toEqual([]);
      expect(t.h.session.viewFailures.get("parts")).toBe("treeUncounted");
      expect(t.rows()).toEqual([]);
      t.h.view.unmount();
    }, 120_000);

    it("wholeTree: one request for every level — no per-parent request", async () => {
      const seen = stubServer();
      const t = await openTable(
        bodyEndpoint({ kind: "body", childRows: true, wholeTree: true }),
        noFlag,
      );
      expect(
        seen.flatMap((request) =>
          request.body?.childrenOf ? [request.body.childrenOf] : [],
        ),
      ).toEqual([{ field: "parent", levels: "all" }]);
      await t.set({ expandedKeys: ["E"] });
      expect(t.rows().map((row) => row[2])).toEqual([
        "Eng",
        "Mid1",
        "Mid2",
        "Xtra",
      ]);
      t.h.view.unmount();
    }, 120_000);
  });

  it("childTopValue and a top row whose key is the same text: refused before anything opens", async () => {
    stubServer(
      [
        { id: "root", name: "Root", parent: null, kids: true },
        { id: "c1", name: "C1", parent: "root", kids: false },
      ],
      undefined,
      true,
    );
    const t = await openTable(
      bodyEndpoint(
        {
          kind: "suffix",
          childParentParams: { parent: "parentOf" },
          childTopValue: "root",
        },
        "GET",
      ),
    );
    expect(t.h.session.viewFailures.get("parts")).toBe("treeTopCollision");
    expect(t.rows()).toEqual([]);
    t.h.view.unmount();
  }, 120_000);

  it("childTopValue and a child row whose key is the same text: refused when its parent opens", async () => {
    stubServer(
      [
        { id: "a", name: "A", parent: null, kids: true },
        { id: "root", name: "Root", parent: "a", kids: false },
      ],
      undefined,
      true,
    );
    const t = await openTable(
      bodyEndpoint(
        {
          kind: "suffix",
          childParentParams: { parent: "parentOf" },
          childTopValue: "root",
        },
        "GET",
      ),
    );
    expect(t.h.session.viewFailures.get("parts")).toBeUndefined();
    await t.set({ expandedKeys: ["a"] });
    expect(t.h.session.viewFailures.get("parts")).toBe("treeTopCollision");
    t.h.view.unmount();
  }, 120_000);

  it("another list reads the same collection and its plain load brings every row: the tree is built here from them — no whole-tree walk, no `treeCountPath` needed (ADR-325 Decision 6, user decision 2026-12-14)", async () => {
    const seen = stubServer(ROWS, undefined, false, true);
    const t = await openTable(bodyEndpoint(), undefined, true);
    expect(t.h.session.tables.tableSliceServable(t.table().id, "tree")).toEqual(
      { accepts: "whole" },
    );
    await t.set({ expandedKeys: ["E", "M1"] });
    expect(t.rows().map((row) => `${row[0]}:${row[2]}`)).toEqual([
      "1:Eng",
      "2:Mid1",
      "3:Part1",
      "2:Mid2",
      "1:Xtra",
    ]);
    expect(
      seen.some((request) => request.body?.childrenOf?.parent !== undefined),
    ).toBe(false);
    expect(t.h.session.viewFailures.get("parts")).toBeUndefined();
    t.h.view.unmount();
  }, 120_000);
});

describe("ADR-342 — a child answer belongs to its parent and load", () => {
  it.each([
    { id: "other", parent: "X" },
    { id: "X", parent: "E" },
    { id: "E", parent: "E" },
  ])(
    "rejects $id under E with parent $parent before storing it",
    async (item) => {
      stubServer();
      const t = await openTable(bodyEndpoint());
      vi.mocked(fetch).mockResolvedValueOnce(
        Response.json({
          items: [{ ...item, name: "WrongChild", kids: false }],
          total: 1,
        }),
      );
      await t.set({ expandedKeys: ["E"] });
      expect(t.rows()).toEqual([
        ["1", "false", expect.stringMatching(/Eng.*(hierarchy|계층)/)],
        ["1", null, "Xtra"],
      ]);
      t.h.view.unmount();
    },
  );

  it("rejects the same child key under two parents without replacing the first row", async () => {
    stubServer([
      ...ROWS,
      { id: "M2", name: "WrongChild", parent: "M1", kids: false },
    ]);
    const t = await openTable(bodyEndpoint());
    await t.set({ expandedKeys: ["E", "M1"] });
    expect(t.rows().map((row) => row[2])).toEqual([
      "Eng",
      expect.stringMatching(/Mid1.*(hierarchy|계층)/),
      "Mid2",
      "Xtra",
    ]);
    t.h.view.unmount();
  });

  it("reloads an expanded branch and removes the children of a new leaf", async () => {
    const rows = structuredClone(ROWS);
    stubServer(rows);
    const t = await openTable(bodyEndpoint());
    await t.set({ expandedKeys: ["E"] });
    rows[2]!.name = "UpdatedMid";
    await act(() => t.h.session.reload("parts"));
    await settle();
    expect(t.rows()[1]?.[2]).toBe("UpdatedMid");
    rows[0]!.name = "UpdatedRoot";
    rows[0]!.kids = false;
    rows.splice(2);
    await act(() => t.h.session.reload("parts"));
    await settle();
    expect(t.rows()).toEqual([
      ["1", null, "UpdatedRoot"],
      ["1", null, "Xtra"],
    ]);
    t.h.view.unmount();
  });

  it("ignores a child request still in flight when the top level reloads", async () => {
    const rows = structuredClone(ROWS);
    stubServer(rows);
    const t = await openTable(bodyEndpoint());
    let finish!: (response: Response) => void;
    vi.mocked(fetch).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await t.set({ expandedKeys: ["E"] });
    rows[0]!.kids = false;
    rows.splice(2);
    await act(() => t.h.session.reload("parts"));
    finish(Response.json({ items: ROWS.slice(2, 4), total: 2 }));
    await settle();
    expect(t.rows()).toEqual([
      ["1", null, "Eng"],
      ["1", null, "Xtra"],
    ]);
    t.h.view.unmount();
  });

  it("allows a new expansion after a failed child request", async () => {
    stubServer();
    const t = await openTable(bodyEndpoint());
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 503 }));
    const expand = async () => {
      act(() =>
        t.h.view.container
          .querySelector<HTMLElement>('tbody [role="row"] [slot="chevron"]')!
          .click(),
      );
      await settle();
    };
    await expand();
    expect(t.rows()[0]?.[2]).toMatch(/Eng.*(failed|실패)/i);
    await expand();
    expect(t.rows().map((row) => row[2])).toEqual([
      "Eng",
      "Mid1",
      "Mid2",
      "Xtra",
    ]);
    t.h.view.unmount();
  });
});
