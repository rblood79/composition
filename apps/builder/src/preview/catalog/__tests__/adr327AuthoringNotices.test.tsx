/**
 * ADR-327 Phase 6 (G6) — what the Builder's panels say before a run (`authoringNotices.ts`):
 * - a Chart's key Column (breakdown §4.1): rows sharing a key, a source with no key Column, a Table
 *   of the same collection keyed by another Column;
 * - a Chart's rows (Decision 9): an endpoint that declares neither its total nor its pages;
 * - a scoped Table's search (Decision 10b): the searchable Columns that keep it the Table's own —
 *   the session's own rule (`scopeSearchFields.ts`, `adr327ScopeConditions.test.tsx`).
 */
import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import { setFilterBarTargets } from "../../../../../../packages/shared/src/catalog/commands/filterBar";
import {
  chartAuthoringNotices,
  tableScopeSearchBlockers,
} from "../../../builder/catalogRuntime/authoringNotices";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { catalogTableSearchCommand } from "../../../builder/catalogRuntime/viewAuthoring";
import { openAdr280Preview } from "./support/adr280Harness";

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
  score: index + 1,
}));
const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-type", key: "type", type: "string" },
  { id: "f-status", key: "status", type: "string" },
  { id: "f-score", key: "score", type: "number" },
];
const ENDPOINT = {
  id: "list",
  name: "listUsers",
  baseUrl: "https://api.example.test",
  method: "GET",
  path: "/users",
  targetCollection: "Users",
  responseMapping: { dataPath: "items" },
};

async function fixture(
  options: {
    /** The collection's rows and schema without these keys. */
    without?: readonly string[];
    /** An endpoint fills the collection (its declarations). */
    endpoint?: Record<string, unknown>;
    /** No FilterBar scope over the Table. */
    unscoped?: boolean;
    /** No search control on the Table. */
    unsearched?: boolean;
    chart?: Record<string, unknown>;
  } = {},
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(["FilterBar", "Table", "Chart"]);
  const [bar, table, chart] = h.ids as [NodeId, NodeId, NodeId];
  const drop = new Set(options.without ?? []);
  const rows = ROWS.map((row) =>
    Object.fromEntries(Object.entries(row).filter(([key]) => !drop.has(key))),
  );
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        {
          id: "users",
          name: "Users",
          schema: SCHEMA.filter((field) => !drop.has(field.key)),
          mockData: rows,
          runtimeData: [],
          useMockData: !options.endpoint,
        },
      ],
      variables: [],
      apiEndpoints: options.endpoint
        ? [{ ...ENDPOINT, ...options.endpoint }]
        : [],
    } as never);
  });
  const ref = catalogBindingRef({
    source: "dataTable",
    collectionId: "users",
    name: "Users",
  })!;
  h.workspace.execute(
    catalogBindingCommand(
      [table, chart].map((id) => ({ kind: "node", id })),
      ref,
    ),
  );
  h.declare(chart, {
    chartType: "scatter",
    dimension: "score",
    metric: "score",
    selectionMode: "single",
    ...options.chart,
  } as never);
  if (!options.unscoped)
    h.workspace.execute(setFilterBarTargets(bar, [table, chart]));
  if (!options.unsearched)
    h.workspace.execute(
      catalogTableSearchCommand(
        h.workspace.runtime.graph,
        { tableId: table, label: "Search" },
        h.workspace.newId,
      ).command,
    );
  h.flush();
  await settle();
  // (The harness's Builder workspace reads no rows — the Preview session's root holds the bound
  //  rows the Builder's Canvas root holds in the app: the same records, the same document.)
  const reading = {
    root: h.session.root!,
    runtime: { graph: h.workspace.runtime.graph },
    recordsOfNode: (id: string) => h.session.root!.recordsOfSource(id),
  };
  const record = (id: NodeId) => reading.root.recordsOfSource(id)[0]!;
  return {
    ...h,
    chartNotices: () => chartAuthoringNotices(reading, record(chart)),
    searchBlockers: () => tableScopeSearchBlockers(reading, record(table)),
    column: (key: string) =>
      [...reading.root.domInputs.values()].find(
        (r) => r.ruleId === "Column" && r.props.key === key,
      )!,
  };
}

/** A reading of one bound Chart record over plain objects (no session — the pure function's inputs). */
function stub(options: {
  rows: readonly Record<string, unknown>[];
  mock?: boolean;
  endpoint?: Record<string, unknown>;
  chart?: Record<string, unknown>;
}) {
  const entries: Record<string, unknown> = {
    node: { kind: "node", id: "node", binding: { collectionId: "users" } },
    users: {
      kind: "collection",
      id: "users",
      schema: [],
      useMockData: !!options.mock,
    },
    project: {
      kind: "project",
      endpointIds: options.endpoint ? ["endpoint"] : [],
    },
    endpoint: {
      kind: "endpoint",
      targetCollectionId: "users",
      ...options.endpoint,
    },
  };
  const record = {
    ruleId: "Chart",
    sourceId: "node",
    props: {
      chartType: "scatter",
      dimension: "score",
      metric: "score",
      selectionMode: "single",
      idKey: "id",
      data: options.rows,
      ...options.chart,
    },
  };
  return {
    root: {
      domInputs: new Map([["chart", record]]),
    },
    recordsOfNode: () => [],
    runtime: {
      graph: {
        projectId: "project",
        getEntry: (id: string) => entries[id],
        bindingsOf: () => [],
      },
    },
  } as never;
}

describe("ADR-327 Phase 6 — Builder panel notices", () => {
  it("a Chart keyed as its source: no key notice · its own rows: no rows notice", async () => {
    const h = await fixture();
    expect(h.chartNotices()).toEqual({ key: [] });
    h.view.unmount();
  });

  it("a key Column whose values repeat, another than the Table's: `duplicate` and `differs` with both Columns", async () => {
    const h = await fixture({ chart: { idKey: "#f-type" } });
    expect(h.chartNotices()).toEqual({
      key: ["duplicate", "differs"],
      keyColumn: "type",
      tableKeyColumn: "id",
    });
    h.view.unmount();
  });

  it("a source with no key Column (`id` · `key` · `value`): `none` — the keys are row numbers", async () => {
    const h = await fixture({ without: ["id"] });
    expect(h.chartNotices().key).toEqual(["none"]);
    h.view.unmount();
  });

  it("a Chart that does not select says nothing of its key", async () => {
    const h = await fixture({
      chart: { idKey: "#f-type", selectionMode: "none" },
    });
    expect(h.chartNotices().key).toEqual([]);
    h.view.unmount();
  });

  it("an endpoint that declares neither its total nor its pages: `incomplete`; a total · a cursor · a page size: none", async () => {
    const bare = await fixture({ endpoint: {} });
    expect(bare.chartNotices().rows).toBe("incomplete");
    bare.view.unmount();
    for (const declared of [
      { responseMapping: { dataPath: "items", totalPath: "total" } },
      { responseMapping: { dataPath: "items", cursorPath: "next" } },
      { querySerialization: { kind: "suffix", pageSize: 10 } },
    ]) {
      const h = await fixture({ endpoint: declared });
      expect(h.chartNotices().rows).toBeUndefined();
      h.view.unmount();
    }
  });

  it("a scoped Table's search: every searchable Column a field — none; a Column naming no field · a role's name — those keys", async () => {
    const all = await fixture();
    expect(all.searchBlockers()).toEqual([]);
    const role = all.column("status");
    act(() => {
      all.workspace.execute(
        setFields({
          targets: [all.workspace.positionOfRecord(role.id)!.target],
          props: { key: { kind: "set", value: "label" } },
        }),
      );
      all.flush();
    });
    await settle();
    expect(all.searchBlockers()).toEqual(["label"]);
    all.view.unmount();
    const missing = await fixture({ without: ["status"] });
    expect(missing.searchBlockers()).toEqual(["status"]);
    missing.view.unmount();
  });

  it("a Table in no scope · not searched · a Column not searchable: no search notice", async () => {
    const unscoped = await fixture({ without: ["status"], unscoped: true });
    expect(unscoped.searchBlockers()).toEqual([]);
    unscoped.view.unmount();
    const unsearched = await fixture({ without: ["status"], unsearched: true });
    expect(unsearched.searchBlockers()).toEqual([]);
    unsearched.view.unmount();
    const h = await fixture({ without: ["status"] });
    const column = h.column("status");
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
    expect(h.searchBlockers()).toEqual([]);
    h.view.unmount();
  });

  it("a key Column whose values read like row numbers is a key Column: `duplicate`, not `none`", () => {
    const rows = [
      { id: "row-1", score: 1 },
      { id: "row-1", score: 2 },
    ];
    expect(
      chartAuthoringNotices(stub({ rows, mock: true }), "chart").key,
    ).toEqual(["duplicate"]);
  });

  it("a grouped view's rows carry the keys the resolver delivered (`dataKeys`): no `none`", () => {
    const rows = [
      { city: "Seoul", n: 2 },
      { city: "Busan", n: 1 },
    ];
    const chart = {
      idKey: undefined,
      dimension: "n",
      metric: "n",
      dataKeys: ['["Seoul"]', '["Busan"]'],
    };
    expect(
      chartAuthoringNotices(stub({ rows, mock: true, chart }), "chart").key,
    ).toEqual([]);
    // (No delivered key and no key Column: row numbers.)
    expect(
      chartAuthoringNotices(
        stub({ rows, mock: true, chart: { ...chart, dataKeys: undefined } }),
        "chart",
      ).key,
    ).toEqual(["none"]);
  });

  it("past the cap: the author's own rows · a collection no endpoint fills say nothing, an endpoint's rows are refused", () => {
    const rows = Array.from({ length: 10_001 }, (_, index) => ({
      id: `u${index}`,
      score: index,
    }));
    const chart = { selectionMode: "none" };
    expect(
      chartAuthoringNotices(stub({ rows, mock: true, chart }), "chart").rows,
    ).toBeUndefined();
    expect(
      chartAuthoringNotices(stub({ rows, chart }), "chart").rows,
    ).toBeUndefined();
    expect(
      chartAuthoringNotices(
        stub({
          rows,
          chart,
          endpoint: { responseMapping: { totalPath: "total" } },
        }),
        "chart",
      ).rows,
    ).toBe("refused");
  });
});
