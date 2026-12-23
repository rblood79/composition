import { act } from "@testing-library/react";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import { catalogTableTotalsCommand } from "../../../builder/catalogRuntime/tableTotals";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  answerBody,
  answerSuffix,
  answerTreeFilter,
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
  { id: "f-type", key: "type", type: "string" },
  {
    id: "f-status",
    key: "status",
    type: "number",
    unit: { fieldId: "f-unit" },
  },
  { id: "f-unit", key: "unit", type: "string" },
];
let ROWS: Record<string, unknown>[] = [];
const rowsOf = (units: [string | null, string | null, string | null]) => [
  {
    id: "R",
    name: "Root",
    parent: null,
    kids: true,
    type: "t",
    status: 1,
    unit: units[0],
  },
  {
    id: "Q",
    name: "Quay",
    parent: null,
    kids: false,
    type: "t",
    status: 2,
    unit: units[1],
  },
  {
    id: "L",
    name: "Leaf",
    parent: "R",
    kids: false,
    type: "t",
    status: 4,
    unit: units[2],
  },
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
  /** A server that sends its totals row with the rows (`responseMapping.totalsPath`). */
  serverTotals?: Record<string, unknown>,
) {
  const seen: Seen[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    seen.push({ search: decodeURIComponent(url.search), body });
    if (body)
      return new Response(
        JSON.stringify({
          ...(body.childrenOf && body.where
            ? answerTreeFilter(rows, body, {
                key: "id",
                field: "parent",
                kids: "kids",
              })
            : answerBody(rows, body)),
          ...(treeCount !== undefined ? { treeCount } : {}),
          ...(serverTotals ? { totals: serverTotals } : {}),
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
    const pool = rows.filter((row) => {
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
      JSON.stringify({
        items: answer.items,
        total: pool.length,
        ...(serverTotals ? { totals: serverTotals } : {}),
      }),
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

describe("ADR-342 §4.3 — a quantity's unit state over a server's totals (unitStates)", () => {
  const groupRequests = (seen: Seen[]) =>
    seen.flatMap((request) => (request.body?.group ? [request.body] : []));
  async function withUnits(
    format: Record<string, unknown>,
    mapping: Record<string, unknown> = {},
    serverTotals?: Record<string, unknown>,
    method = "POST",
    fieldMap: Record<string, string> | undefined = format.childRows
      ? undefined
      : { value: "f-id" },
  ) {
    const seen = stubServer(ROWS, ROWS.length, false, serverTotals);
    const t = await openTable(
      bodyEndpoint(format, method, undefined, mapping),
      fieldMap,
    );
    const header = [...t.h.workspace.root.domInputs.values()].find(
      (record) => record.ruleId === "TableHeader",
    )!;
    const status = header.children
      .map((child) => t.h.workspace.root.domInputs.get(child)!)
      .find((record) => record.props.key === "status")!;
    t.h.workspace.execute(
      setFields({
        targets: [t.h.workspace.positionOfRecord(status.id)!.target],
        props: { aggregate: { kind: "set", value: "sum" } },
      }),
    );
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
    const totals = () =>
      [
        ...(t.h.view.container.querySelectorAll(
          'tfoot [role="row"] [role="rowheader"], tfoot [role="row"] [role="gridcell"]',
        ) ?? []),
      ].map((cell) => (cell.textContent ?? "").trim());
    return { seen, t, totals };
  }

  const KG: [string, string, string] = ["kg", "kg", "kg"];

  it("unitStates declared, a row without its unit: the totals request asks the unit's companions — the footer says the unit is unknown", async () => {
    ROWS = rowsOf(["kg", null, "kg"]);
    const { seen, t, totals } = await withUnits({
      kind: "body",
      groupRows: true,
      unitStates: true,
    });
    const aggregates = groupRequests(seen)
      .at(-1)!
      .group.aggregates.map((entry: any) => entry.as);
    expect(aggregates).toEqual(
      expect.arrayContaining([
        "status",
        "unitCount:status",
        "unitMin:status",
        "unitValues:status",
        "groupRowCount",
      ]),
    );
    // (1 kg · 2 with no unit · 4 kg: the unit values are 2 of 3 rows — not proven.)
    expect(totals().at(-1)).toBe("Unit unknown");
    t.h.view.unmount();
  }, 120_000);

  it("unitStates declared, every row kg: the footer is the sum with its unit", async () => {
    ROWS = rowsOf(KG);
    const { t, totals } = await withUnits({
      kind: "body",
      groupRows: true,
      unitStates: true,
    });
    expect(totals().at(-1)).toMatch(/^7\s*kg$/);
    t.h.view.unmount();
  }, 120_000);

  it("two units: the footer says the units are mixed", async () => {
    ROWS = rowsOf(["kg", "lb", "kg"]);
    const { t, totals } = await withUnits({
      kind: "body",
      groupRows: true,
      unitStates: true,
    });
    expect(totals().at(-1)).toBe("Mixed units");
    t.h.view.unmount();
  }, 120_000);

  it.each([false, true])(
    "keeps server rows past the local cap without unitStates (tree=%s)",
    async (tree) => {
      const leaf = rowsOf(KG)[1]!;
      ROWS = Array.from({ length: 10001 }, (_, i) => ({
        ...leaf,
        id: "row" + i,
      }));
      const { seen, t, totals } = await withUnits(
        {
          kind: "body",
          groupRows: true,
          extendedAggregates: true,
          ...(tree ? { childRows: true, treeAggregates: true } : {}),
        },
        tree ? { treeCountPath: "treeCount" } : {},
      );
      expect(t.rows().length).toBeGreaterThan(0);
      expect(totals().at(-1)).toBe("Unit unknown");
      expect(groupRequests(seen).length).toBeGreaterThan(0);
      expect(
        groupRequests(seen).flatMap((r) =>
          r.group.aggregates.map((a: { as: string }) => a.as),
        ),
      ).not.toContain("unitCount:status");
      t.h.view.unmount();
    },
  );

  it("rechecks the tree count after a reload crosses the local cap", async () => {
    ROWS = rowsOf(KG);
    const { t, totals } = await withUnits(
      { kind: "body", groupRows: true, childRows: true, treeAggregates: true },
      { treeCountPath: "treeCount" },
    );
    expect(totals().at(-1)).toMatch(/^6\s*kg$/);
    vi.mocked(fetch).mockRestore();
    const leaf = ROWS[2]!;
    const seen = stubServer([
      ROWS[0]!,
      ...Array.from({ length: 10000 }, (_, i) => ({ ...leaf, id: "row" + i })),
    ]);
    await act(async () => {
      await t.h.session.reload("parts");
    });
    await settle();
    expect(t.rows().map((r) => r[2])).toEqual(["Root"]);
    expect(totals().at(-1)).toBe("Unit unknown");
    expect(seen.some((r) => r.body?.childrenOf?.parent === null)).toBe(true);
    t.h.view.unmount();
  });
  it("unitStates not declared: no companion is asked — the rows load whole and the state is read here (unitNoAggregates)", async () => {
    ROWS = rowsOf(KG);
    const { seen, t } = await withUnits({ kind: "body", groupRows: true });
    expect(
      t.h.session.tables.tableSliceServable(t.table().id, "totals"),
    ).toEqual({ accepts: "loaded", reason: "unitNoAggregates" });
    expect(
      groupRequests(seen).every((body) =>
        body.group.aggregates.every((entry: any) => !/^unit/.test(entry.as)),
      ),
    ).toBe(true);
    t.h.view.unmount();
  }, 120_000);

  it("a hierarchy: the companions read the same scope — a scope's own row count stands beside them", async () => {
    // (Leaves are L (lb) and Q (kg): mixed — R, a parent, is not read.)
    ROWS = rowsOf(["kg", "kg", "lb"]);
    const { seen, t, totals } = await withUnits({
      kind: "body",
      childRows: true,
      groupRows: true,
      treeAggregates: true,
      unitStates: true,
    });
    const group = groupRequests(seen).at(-1)!.group;
    const tree = { by: "parent", scope: "leaves" };
    expect(group.aggregates).toEqual(
      expect.arrayContaining([
        { fn: "sum", field: "status", as: "status", tree },
        { fn: "uniqueCount", field: "unit", as: "unitCount:status", tree },
        { fn: "min", field: "unit", as: "unitMin:status", tree },
        { fn: "valueCount", field: "unit", as: "unitValues:status", tree },
        { fn: "count", as: "unitRows:status", tree },
      ]),
    );
    expect(totals().at(-1)).toBe("Mixed units");
    t.h.view.unmount();
  }, 120_000);
  it("a hierarchy: the leaves' own row count is what the unit values are matched against — a parent with no unit is not one of them", async () => {
    // (Leaves L · Q are kg: 4 + 2 = 6 kg. R, a parent with no unit, is no leaf — against the
    //  group's three rows `unitValues` 2 would look short.)
    ROWS = rowsOf([null, "kg", "kg"]);
    const { t, totals } = await withUnits({
      kind: "body",
      childRows: true,
      groupRows: true,
      treeAggregates: true,
      unitStates: true,
    });
    expect(totals().at(-1)).toMatch(/^6\s*kg$/);
    t.h.view.unmount();
  }, 120_000);
  it("a hierarchy grouped by the server: the totals row keeps the unit — the aggregates' meaning is not lost under the groups", async () => {
    ROWS = rowsOf(KG);
    const { t, totals } = await withUnits({
      kind: "body",
      childRows: true,
      groupRows: true,
      treeAggregates: true,
      unitStates: true,
    });
    await t.set({ grouping: ["type"] });
    await settle();
    // (Leaves L · Q: 4 + 2 = 6 kg — the footer reads the server's totals row with the unit.)
    expect(totals().at(-1)).toMatch(/^6\s*kg$/);
    t.h.view.unmount();
  }, 120_000);
});
