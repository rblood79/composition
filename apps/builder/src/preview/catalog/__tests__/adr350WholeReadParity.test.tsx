import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  NodeId,
  ViewQuery,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { readEndpointWhole } from "../../../../../../packages/shared/src/collections/readEndpointWhole";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { builderEndpointResolver } from "../../../builder/panels/datatable/utils/endpointWholeRead";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-350 G5 — one whole read: the Preview session (a list whose view runs here reads every page)
 * and the Builder's 「Read all」 (`readEndpointWhole`) ask one server the same requests and agree
 * on whether the rows are whole. Fixture: three rows, a page of one.
 */
afterEach(() => vi.restoreAllMocks());

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-status", key: "status", type: "string" },
];
const ROWS = [
  { id: "k1", status: "closed" },
  { id: "k2", status: "open" },
  { id: "k3", status: "open" },
];
// (`status = closed` with the endpoint's own `status` key: never sent — the view runs here)
const VIEW: ViewQuery = {
  where: {
    id: "where",
    op: "and",
    items: [
      {
        id: "own",
        fields: [["data:field:f-status"]],
        op: "equals",
        value: "closed",
      },
    ],
  },
};
const settle = () =>
  act(async () => {
    for (let i = 0; i < 12; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

type Server = "url" | "stuck" | "repeat" | "short" | "body";
/** Pages of one; the cursor read from the URL (`body`: from nowhere — it has no place). */
function stubServer(kind: Server) {
  const requests: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    requests.push(
      `${String(init?.method ?? "GET").toUpperCase()} ${url.pathname}${url.search}${init?.body ? ` ${String(init.body)}` : ""}`,
    );
    const cursor = url.searchParams.get("cursor");
    const at = cursor ? Number(cursor) : 0;
    const next =
      kind === "stuck"
        ? "1"
        : kind === "repeat"
          ? at === 0
            ? "1"
            : "0"
          : at + 1 < ROWS.length
            ? String(at + 1)
            : null;
    return new Response(
      JSON.stringify({
        items: ROWS.slice(at, at + 1),
        next,
        total: kind === "short" ? ROWS.length + 1 : ROWS.length,
      }),
      { headers: { "content-type": "application/json" } },
    );
  });
  return { requests };
}

const ENDPOINT = {
  id: "list",
  name: "listItems",
  baseUrl: "https://api.example.test",
  method: "GET",
  path: "/items?cursor={{ cursor }}",
  queryParams: [{ key: "status", value: "closed" }],
  querySerialization: { kind: "suffix" },
  targetCollectionId: "items",
  targetCollection: "Items",
  responseMapping: {
    dataPath: "items",
    cursorPath: "next",
    totalPath: "total",
  },
};

async function previewRead(endpoint: Record<string, unknown>) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(["ListBox"]);
  const [list] = h.ids as [NodeId];
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        {
          id: "items",
          name: "Items",
          schema: SCHEMA.map((field) => ({ ...field })),
          mockData: [],
          runtimeData: [],
          useMockData: false,
        },
      ],
      variables: [],
      apiEndpoints: [endpoint],
    } as never);
  });
  act(() => {
    h.workspace.execute(
      catalogBindingCommand([{ kind: "node", id: list }], {
        ...catalogBindingRef({
          source: "dataTable",
          collectionId: "items",
          name: "Items",
        })!,
        view: VIEW,
      }),
    );
  });
  h.flush();
  await settle();
  await settle();
  await settle();
  const failure = h.session.viewFailures.get("items");
  const rows = (h.session.collectionItems("items") as { id: string }[]).map(
    (row) => row.id,
  );
  h.view.unmount();
  return {
    complete: failure === undefined && rows.length === ROWS.length,
    failure,
  };
}

async function builderRead(endpoint: Record<string, unknown>) {
  const result = await readEndpointWhole({
    endpoint: endpoint as never,
    signal: new AbortController().signal,
    // (the Builder's own resolution of a page's templates)
    resolve: (cursor) => builderEndpointResolver(new Map(), cursor),
    rowsOf: async (items) => (Array.isArray(items) ? items : []) as never,
  });
  return result;
}

describe("ADR-350 G5 — the Preview's whole read and the Builder's 「Read all」 agree", () => {
  it.each([
    ["cursor in the address — every page", "url", ENDPOINT, true],
    ["the same cursor every time", "stuck", ENDPOINT, false],
    ["a cursor already gone through", "repeat", ENDPOINT, false],
    ["fewer rows than the total", "short", ENDPOINT, false],
    [
      "a cursor with no place in the request (a `body` format on GET)",
      "url",
      { ...ENDPOINT, path: "/items", querySerialization: { kind: "body" } },
      false,
    ],
  ] as const)("%s", async (_name, kind, endpoint, whole) => {
    const preview = stubServer(kind);
    const shown = await previewRead(endpoint);
    vi.restoreAllMocks();
    const builder = stubServer(kind);
    const read = await builderRead(endpoint);
    expect(builder.requests).toEqual(preview.requests);
    expect(shown.complete).toBe(whole);
    expect(read.complete).toBe(whole);
  });
});

describe("ADR-350 사용자 결정 2026-12-22 — an endpoint that answers by parent", () => {
  it("is not read whole: its pages are the top level only (the reason, no request)", async () => {
    const server = stubServer("url");
    const read = await builderRead({
      ...ENDPOINT,
      querySerialization: {
        kind: "suffix",
        childParentParams: { parentId: "parent" },
      },
    });
    expect(read).toMatchObject({ complete: false, reason: "treeLevels" });
    expect(server.requests).toEqual([]);
  });
});
