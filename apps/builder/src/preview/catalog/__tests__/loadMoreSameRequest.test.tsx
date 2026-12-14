import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * A list's 「Load more」 (ADR-310 Decision 10) on an endpoint that names where its answer holds the
 * next cursor (`cursorPath`) but whose request has no place for it (no `{{ cursor }}`, not a URL):
 * the next page's request is the first one again — the server answers the same rows and the same
 * cursor, and the list's end asks again — the request storm seen live (2026-12-14). Also a server
 * that names a cursor already gone through. 「Load more」 then stops (the cursor stays: the rows are
 * not known to be whole), and a view that runs here over every row records why it shows none.
 */
afterEach(() => {
  vi.restoreAllMocks();
});
const settle = () =>
  act(async () => {
    for (let i = 0; i < 30; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const ROWS = [
  { id: "s1", name: "Bora" },
  { id: "s2", name: "Chan" },
  { id: "s3", name: "Ara" },
];

describe("「Load more」 on a cursor the request cannot carry", () => {
  it.each([
    ["a GET endpoint with a cursorPath and no {{ cursor }}", [], 0],
    [
      "a server that answers the same cursor again (it goes round)",
      [{ key: "page", value: "{{ cursor }}" }],
      1,
    ],
  ])(
    "%s: the list's end does not ask the same page again",
    async (_name, queryParams, more) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const asked: string[] = [];
      vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        asked.push(String(input));
        // (The server's default page: two rows, and its next cursor — whatever is asked.)
        return Response.json({ items: ROWS.slice(0, 2), next: "2" });
      });
      const h = await openAdr280Preview(["GridList"]);
      act(() => {
        h.session.receive({
          type: "CATALOG_DATA",
          version: 1,
          variables: [],
          collections: [
            {
              id: "users",
              name: "Users",
              keyField: "f-id",
              schema: [
                { id: "f-id", key: "id", type: "string" },
                { id: "f-name", key: "name", type: "string" },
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
              method: "GET",
              path: "/users",
              targetCollection: "Users",
              queryParams,
              responseMapping: { dataPath: "items", cursorPath: "next" },
            },
          ],
        } as never);
      });
      const id = h.ids[0] as NodeId;
      h.workspace.execute(
        catalogBindingCommand(
          [{ kind: "node", id }],
          catalogBindingRef({
            source: "dataTable",
            collectionId: "users",
            name: "Users",
            fieldMap: { value: "f-id", label: "f-name" },
          } as never)!,
        ),
      );
      h.flush();
      await settle();
      const first = asked.length;
      expect(first).toBeGreaterThan(0);
      // (The list's end seen — as the DOM's LoadMoreItem calls it, three times.)
      for (let i = 0; i < 3; i += 1) {
        await act(() => h.session.showMore("users", id, false));
        await settle();
      }
      expect(asked.slice(first)).toHaveLength(more);
      h.view.unmount();
    },
    120_000,
  );
});

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
];
function receive(
  h: Awaited<ReturnType<typeof openAdr280Preview>>,
  endpoint: Record<string, unknown>,
) {
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      collections: [
        {
          id: "users",
          name: "Users",
          keyField: "f-id",
          schema: SCHEMA.map((field) => ({ ...field })),
          mockData: [],
          useMockData: false,
        },
      ],
      apiEndpoints: [
        {
          id: "list",
          name: "listUsers",
          baseUrl: "https://api.example.test",
          method: "GET",
          path: "/users",
          targetCollection: "Users",
          queryParams: [],
          responseMapping: { dataPath: "items", cursorPath: "next" },
          ...endpoint,
        },
      ],
    } as never);
  });
}
function bind(
  h: Awaited<ReturnType<typeof openAdr280Preview>>,
  id: NodeId,
  view?: unknown,
) {
  h.workspace.execute(
    catalogBindingCommand([{ kind: "node", id }], {
      ...catalogBindingRef({
        source: "dataTable",
        collectionId: "users",
        name: "Users",
        fieldMap: { value: "f-id", label: "f-name" },
      } as never)!,
      ...(view ? { view } : {}),
    } as never),
  );
}
const named = (value: string) => ({
  where: {
    id: "where",
    op: "and",
    items: [
      { id: "own", fields: [["data:field:f-name"]], op: "equals", value },
    ],
  },
});

describe("a view that runs here over every row, on a cursor the request cannot carry", () => {
  it("shows no row and records why — never the first page as the whole, never a second request", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const asked: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      asked.push(String(input));
      return Response.json({ items: ROWS.slice(0, 2), next: "2" });
    });
    const h = await openAdr280Preview(["GridList"]);
    // (A `suffix` format with no page size carries no page; the endpoint's own `name` makes the
    //  view's `name` unsendable — the view runs here and needs every row.)
    receive(h, {
      queryParams: [{ key: "name", value: "Bora" }],
      querySerialization: { kind: "suffix" },
    });
    bind(h, h.ids[0] as NodeId, named("Ara"));
    h.flush();
    await settle();
    expect(h.session.viewFailures.get("users")).toBe("cursorUnsendable");
    expect(asked).toHaveLength(1);
    h.view.unmount();
  }, 120_000);
});

describe("「Load more」 on a list a view of its own answers (ADR-325 Decision 6)", () => {
  it("a server that goes round (2 → 3 → 2): the view list asks each cursor once", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const asked: { url: string; body?: string }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      asked.push({
        url: String(input),
        ...(init?.body ? { body: String(init.body) } : {}),
      });
      const at = (
        JSON.parse(String(init?.body ?? "{}")) as { page?: { cursor?: string } }
      ).page?.cursor;
      return Response.json({
        items: ROWS.slice(0, 2),
        next: at === "2" ? "3" : "2",
      });
    });
    const h = await openAdr280Preview(["GridList", "GridList"]);
    receive(h, { method: "POST", querySerialization: { kind: "body" } });
    const [plain, viewed] = h.ids as [NodeId, NodeId];
    bind(h, plain);
    bind(h, viewed, named("Bora"));
    h.flush();
    await settle();
    const first = asked.length;
    expect(first).toBeGreaterThan(0);
    for (let i = 0; i < 3; i += 1) {
      await act(() => h.session.showMore("users", viewed, false));
      await settle();
    }
    const more = asked.slice(first);
    expect(
      more.map((request) => /"cursor":"(\d)"/.exec(request.body ?? "")?.[1]),
    ).toEqual(["2", "3"]);
    h.view.unmount();
  }, 120_000);
});
