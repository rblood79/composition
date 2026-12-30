/**
 * ADR-350 Decision 7 — whether a collection's API rows are its whole answer (`runtimeReads`): one
 * run's end read as the Preview reads it, and 「Read all」 (every page by the shared whole read).
 */
import { onServer } from "./__tests__/support/testApiServer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { wholeRuntimeTables } from "../../panels/datatable/utils/runtimeReadBasis";
import {
  dataCheck,
  withWholeRows,
} from "../../panels/datatable/utils/dataCheck";
import type {
  ApiEndpoint,
  ApiRunRecord,
  DataTable,
  RuntimeRead,
} from "../../../types/builder/data.types";

const vault = vi.hoisted(() => ({ secrets: new Map<string, string>() }));
vi.mock("../../panels/datatable/utils/secretVault", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getSecretRevisions: async () => new Map(),
  getProjectSecrets: async () => vault.secrets,
  assertSecretOrigins: async () => false,
}));
vi.mock("../../../lib/db", () => ({
  getDB: async () => ({ collection_runtime: { put: async () => {} } }),
}));

const { createExecuteApiEndpointAction, createReadAllEndpointAction } =
  await import("./dataActions");

const ROWS = [{ name: "a" }, { name: "b" }, { name: "c" }];
const TABLE: DataTable = {
  id: "c1",
  name: "people",
  project_id: "p",
  schema: [{ id: "f_name", key: "name", type: "string" }],
  mockData: [],
  useMockData: false,
};
const endpoint = (patch: Partial<ApiEndpoint> = {}): ApiEndpoint => ({
  id: "api_1",
  name: "people",
  project_id: "p",
  method: "GET",
  ...onServer("https://example.test"),
  path: "/people",
  headers: [],
  queryParams: [
    { key: "cursor", value: "{{ cursor }}", type: "string", required: false },
  ],
  bodyType: "none",
  responseMapping: {
    dataPath: "items",
    cursorPath: "next",
    totalPath: "total",
  },
  executionMode: "client",
  timeout: 1000,
  retryCount: 0,
  targetCollectionId: "c1",
  ...patch,
});

/** Pages of one; `stuck` names the same next cursor every time. */
function stubServer(kind: "pages" | "stuck" | "one" = "pages") {
  const asked: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL) => {
      // (the dev proxy carries the address in `url`)
      const raw = new URL(String(input), "http://localhost");
      const url =
        raw.pathname === "/api/proxy"
          ? new URL(raw.searchParams.get("url")!)
          : raw;
      asked.push(url.searchParams.get("cursor") ?? "");
      const at = Number(url.searchParams.get("cursor") || 0);
      const body =
        kind === "one"
          ? { items: ROWS, total: ROWS.length }
          : {
              items: ROWS.slice(at, at + 1),
              next:
                kind === "stuck"
                  ? "1"
                  : at + 1 < ROWS.length
                    ? String(at + 1)
                    : null,
              total: ROWS.length,
            };
      return new Response(JSON.stringify(body), {
        headers: { "content-type": "application/json" },
      });
    }),
  );
  return asked;
}

function store(ep: ApiEndpoint) {
  const state = {
    apiEndpoints: new Map([[ep.name, ep]]),
    collections: new Map([[TABLE.id, { ...TABLE }]]),
    runtimeRows: new Map<string, Record<string, unknown>[]>(),
    runtimeReads: new Map<string, RuntimeRead>(),
    loadingApis: new Set<string>(),
    apiRuns: new Map<string, ApiRunRecord>(),
    errors: new Map(),
  };
  const set = (patch: unknown) =>
    Object.assign(state, typeof patch === "function" ? patch(state) : patch);
  const get = () => state;
  return {
    state,
    run: () =>
      createExecuteApiEndpointAction(set as never, get as never)(ep.id),
    readAll: () =>
      createReadAllEndpointAction(set as never, get as never)(TABLE.id),
  };
}

describe("ADR-350 Decision 7 — one run's rows", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("are whole when the answer's total is reached", async () => {
    stubServer("one");
    const h = store(endpoint());
    await h.run();
    expect(h.state.runtimeReads.get("c1")).toMatchObject({ complete: true });
  });

  it("are not known whole when the answer names a next page", async () => {
    stubServer("pages");
    const h = store(endpoint());
    await h.run();
    expect(h.state.runtimeReads.get("c1")).toEqual({ complete: false });
  });

  it("are not known whole when the endpoint declares neither pages nor a total", async () => {
    stubServer("one");
    const h = store(endpoint({ responseMapping: { dataPath: "items" } }));
    await h.run();
    expect(h.state.runtimeReads.get("c1")).toEqual({ complete: false });
  });
});

describe("ADR-350 Decision 7 — 「Read all」", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads every page and the rows are whole", async () => {
    const asked = stubServer("pages");
    const h = store(endpoint());
    await h.readAll();
    expect(asked).toEqual(["", "1", "2"]);
    expect(h.state.runtimeRows.get("c1")).toEqual(ROWS);
    expect(h.state.runtimeReads.get("c1")).toMatchObject({ complete: true });
  });

  it("stops when the server goes round: the rows here stay as they were, and it says why", async () => {
    const asked = stubServer("stuck");
    const h = store(endpoint());
    await h.readAll();
    expect(asked).toEqual(["", "1"]);
    // (no run before it: no rows — a read that stops short writes none)
    expect(h.state.runtimeRows.get("c1")).toBeUndefined();
    expect(h.state.runtimeReads.get("c1")).toEqual({
      complete: false,
      reason: "noProgress",
    });
  });

  it("an endpoint that answers by parent, on a table with no hierarchy: nothing asked, the reason", async () => {
    const asked = stubServer("pages");
    const h = store(
      endpoint({
        querySerialization: {
          kind: "suffix",
          childParentParams: { parentId: "parent" },
        },
      } as Partial<ApiEndpoint>),
    );
    await h.readAll();
    expect(asked).toEqual([]);
    expect(h.state.runtimeReads.get("c1")).toEqual({
      complete: false,
      reason: "treeHierarchyUnmapped",
    });
  });
});

describe("ADR-351 G5 · G1 — a hierarchy read whole changes what the checks say", () => {
  afterEach(() => vi.unstubAllGlobals());
  const HIERARCHY: DataTable = {
    ...TABLE,
    keyField: "f_name",
    schema: [
      { id: "f_name", key: "name", type: "string" },
      {
        id: "f_up",
        key: "up",
        type: "reference",
        reference: {
          collectionId: "c1",
          keyField: "f_name",
          hierarchy: { name: "Up", kind: "other" },
        },
      },
    ],
  };
  const API = endpoint({
    queryParams: [],
    querySerialization: {
      kind: "suffix",
      childParentParams: { up: "of" },
      childTopParam: { name: "level", value: "top" },
    },
    responseMapping: { dataPath: "items", treeCountPath: "count" },
  } as Partial<ApiEndpoint>);
  /** The server's rows by parent; `count` = what it says the whole is. */
  const serve = (
    rows: { name: string; up: string | null }[],
    count: number | undefined = rows.length,
    hold?: () => Promise<void>,
  ) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        await hold?.();
        const raw = new URL(String(input), "http://localhost");
        const url =
          raw.pathname === "/api/proxy"
            ? new URL(raw.searchParams.get("url")!)
            : raw;
        const of = url.searchParams.get("of");
        return Response.json({
          items: rows.filter((row) => row.up === of),
          ...(count === undefined ? {} : { count }),
        });
      }),
    );
  /** The data check's lines for the table as it is known now. */
  const lines = (h: ReturnType<typeof store>) =>
    dataCheck(
      withWholeRows(
        [...h.state.collections.values()].map((table) => ({
          ...table,
          runtimeData: h.state.runtimeRows.get(table.id) ?? table.runtimeData,
        })) as DataTable[],
        new Set(wholeRuntimeTables(h.state as never)),
      ),
      "UTC",
    ).items.map((item) => `${item.code} ${item.status} ${item.value ?? ""}`);
  const open = () => {
    const h = store(API);
    h.state.collections.set("c1", { ...HIERARCHY });
    // (One run gave C, whose parent M was not in it.)
    h.state.runtimeRows.set("c1", [{ name: "C", up: "M" }]);
    return h;
  };

  it("an absent parent is unknown, then gone when the whole holds it", async () => {
    const h = open();
    expect(lines(h)).toContain("missing unknown M");
    serve([
      { name: "M", up: null },
      { name: "C", up: "M" },
    ]);
    await h.readAll();
    expect(h.state.runtimeReads.get("c1")).toMatchObject({ complete: true });
    expect(h.state.runtimeRows.get("c1")).toHaveLength(2);
    expect(lines(h)).toEqual([]);
  });
  it("no count: the rows here and what is unknown stay", async () => {
    const h = open();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ items: [{ name: "M", up: null }] })),
    );
    await h.readAll();
    expect(h.state.runtimeReads.get("c1")).toEqual({
      complete: false,
      reason: "treeUncounted",
    });
    expect(h.state.runtimeRows.get("c1")).toEqual([{ name: "C", up: "M" }]);
    expect(lines(h)).toContain("missing unknown M");
  });
  it("the hierarchy edited while it reads: the late answer is not the table's", async () => {
    const h = open();
    const schema = [
      ...HIERARCHY.schema,
      { id: "f_kids", key: "kids", type: "boolean" as const },
    ];
    h.state.collections.set("c1", { ...HIERARCHY, schema });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    serve([{ name: "M", up: null }], 1, () => held);
    const reading = h.readAll();
    await new Promise((resolve) => setTimeout(resolve, 20));
    h.state.collections.set("c1", {
      ...HIERARCHY,
      schema: schema.map((field) =>
        field.id === "f_up"
          ? {
              ...field,
              reference: {
                ...field.reference!,
                hierarchy: {
                  ...field.reference!.hierarchy!,
                  hasChildren: "f_kids",
                },
              },
            }
          : field,
      ),
    });
    release();
    await reading;
    expect(h.state.runtimeRows.get("c1")).toEqual([{ name: "C", up: "M" }]);
    expect(wholeRuntimeTables(h.state as never)).toEqual([]);
  });
});

describe("ADR-350 Decision 7 — 「Read all」 never loses the rows a run found", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("an answer whose rows the response path does not name: no rows written, the reason", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ data: ROWS, total: ROWS.length }), {
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    const h = store(endpoint({ responseMapping: { dataPath: "" } }));
    // (one run finds the rows by convention — `resolveResponseData`)
    await h.run();
    const found = h.state.runtimeRows.get("c1");
    expect(found).toEqual(ROWS);
    await h.readAll();
    expect(h.state.runtimeRows.get("c1")).toBe(found);
    expect(h.state.runtimeReads.get("c1")).toEqual({
      complete: false,
      reason: "unmapped",
    });
  });

  it("a newer run that failed during the read does not leave the read 「reading」", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls === 1) {
          await held;
          return new Response(
            JSON.stringify({ items: ROWS, total: ROWS.length }),
            { headers: { "content-type": "application/json" } },
          );
        }
        throw new Error("offline");
      }),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const h = store(endpoint());
    const reading = h.readAll();
    await vi.waitFor(() => expect(calls).toBe(1));
    expect(h.state.runtimeReads.get("c1")).toMatchObject({ reading: true });
    await expect(h.run()).rejects.toThrow();
    release();
    await reading;
    expect(h.state.runtimeReads.get("c1")?.reading).toBeUndefined();
  });
});

describe("ADR-350 Decision 7 — 「Read all」 sends what a run sends", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vault.secrets = new Map();
  });

  it("asks under the server's prefix, and follows no redirect (ADR-356)", async () => {
    const asked: { url: string; redirect?: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const raw = new URL(String(input), "http://localhost");
        asked.push({
          url:
            raw.pathname === "/api/proxy"
              ? raw.searchParams.get("url")!
              : raw.href,
          redirect: init?.redirect,
        });
        return new Response(JSON.stringify({ items: ROWS, total: 3 }), {
          headers: { "content-type": "application/json" },
        });
      }),
    );
    const h = store(endpoint(onServer("https://example.test/t1/")));
    await h.readAll();
    expect(asked).toHaveLength(1);
    expect(new URL(asked[0]!.url).pathname).toBe("/t1/people");
    expect(asked[0]!.redirect).toBe("manual");
    expect(h.state.runtimeReads.get("c1")).toMatchObject({ complete: true });
  });
});

describe("ADR-350 판독 2026-12-22 — what is not known whole stays not known", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("HIGH-1: a page format the run did not send — the server's own short page is not the end", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify(ROWS.slice(0, 2)), {
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    const h = store(
      endpoint({
        queryParams: [],
        responseMapping: { dataPath: "" },
        querySerialization: { kind: "suffix", pageSize: 50 },
      } as Partial<ApiEndpoint>),
    );
    await h.run();
    expect(h.state.runtimeRows.get("c1")).toHaveLength(2);
    expect(h.state.runtimeReads.get("c1")).toEqual({ complete: false });
  });

  it("MEDIUM-2: a read that fails past the first page keeps the run's rows and says it failed", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls === 1)
          return new Response(JSON.stringify({ items: ROWS }), {
            headers: { "content-type": "application/json" },
          });
        if (calls === 2)
          return new Response(
            JSON.stringify({ items: ROWS.slice(0, 1), next: "1" }),
            { headers: { "content-type": "application/json" } },
          );
        return new Response("down", { status: 500, statusText: "Error" });
      }),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const h = store(
      endpoint({ responseMapping: { dataPath: "items", cursorPath: "next" } }),
    );
    await h.run();
    expect(h.state.runtimeRows.get("c1")).toEqual(ROWS);
    await h.readAll();
    expect(h.state.runtimeRows.get("c1")).toEqual(ROWS);
    expect(h.state.runtimeReads.get("c1")).toEqual({
      complete: false,
      reason: "failed",
    });
  });

  it("MEDIUM-3: an edit to the endpoint after a whole read makes the rows not known whole", async () => {
    stubServer("one");
    const ep = endpoint();
    const h = store(ep);
    await h.run();
    expect(wholeRuntimeTables(h.state)).toEqual(["c1"]);
    h.state.apiEndpoints = new Map([
      [ep.name, { ...ep, path: "/people?active=1" }],
    ]);
    expect(wholeRuntimeTables(h.state)).toEqual([]);
  });

  it("ADR-351 — a computed field added or a field taken away leaves the rows known whole; a received one does not", async () => {
    stubServer("one");
    const h = store(endpoint());
    await h.run();
    const [name] = TABLE.schema;
    const whole = (schema: DataTable["schema"]) => {
      h.state.collections.set("c1", { ...TABLE, schema });
      return wholeRuntimeTables(h.state);
    };
    const count = {
      id: "f_count",
      key: "count",
      type: "number" as const,
      rollup: {
        from: { collectionId: "c1", field: "f_name" },
        fn: "count" as const,
      },
    };
    expect(whole([name!, count])).toEqual(["c1"]);
    expect(whole([])).toEqual(["c1"]);
    expect(whole([name!, { id: "f_age", key: "age", type: "number" }])).toEqual(
      [],
    );
    expect(whole([{ ...name!, type: "number" }])).toEqual([]);
  });

  it("ADR-351 — rows known whole stay so while they are read again", async () => {
    stubServer("one");
    const h = store(endpoint());
    await h.run();
    const reading = h.readAll();
    expect(h.state.runtimeReads.get("c1")?.reading).toBe(true);
    expect(wholeRuntimeTables(h.state)).toEqual(["c1"]);
    await reading;
    expect(wholeRuntimeTables(h.state)).toEqual(["c1"]);
  });
});
