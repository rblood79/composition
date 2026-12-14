import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  NodeId,
  ViewConditionGroup,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-343 Decision 5 — when the viewer's day turns, a list the server answered with the as-of
 * parameter (`asOf=<day>`) asks again: the request's text changed, so yesterday's answer is not
 * today's. Hand-written expectation: the first request carries the opening day, one after local
 * midnight carries the next.
 */
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const valid = { id: "v", fields: [], op: "validAt", period: "life" } as const;
async function previewParts(where: ViewConditionGroup, paged = false) {
  const h = await openAdr280Preview(["GridList"]);
  const [list] = h.ids as [NodeId];
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        {
          id: "parts",
          name: "Parts",
          schema: [
            { id: "f-pid", key: "id", type: "string" },
            { id: "f-from", key: "from", type: "string" },
            { id: "f-to", key: "to", type: "string" },
            { id: "f-due", key: "due", type: "date" },
          ],
          periods: [
            {
              id: "life",
              start: "f-from",
              end: "f-to",
              asOfServer: true,
              dateOnly: true,
            },
          ],
          mockData: [],
          runtimeData: [],
          useMockData: false,
        },
      ],
      variables: [],
      apiEndpoints: [
        {
          id: "list",
          name: "listParts",
          baseUrl: "https://api.example.test",
          method: "GET",
          path: "/parts",
          targetCollection: "Parts",
          querySerialization: {
            kind: "suffix",
            asOfParam: "asOf",
            ...(paged ? { pageSize: 1 } : {}),
          },
          responseMapping: {
            dataPath: "items",
            ...(paged ? { totalPath: "total" } : {}),
          },
        },
      ],
    } as never);
  });
  h.workspace.execute(
    catalogBindingCommand([{ kind: "node", id: list }], {
      ...catalogBindingRef({
        source: "dataTable",
        collectionId: "parts",
        name: "Parts",
      })!,
      view: { where },
    }),
  );
  h.flush();
  await act(async () => {
    for (let i = 0; i < 30; i += 1) await new Promise((r) => setTimeout(r, 0));
  });
  return { h, list };
}

describe("ADR-343 day clock — an as-of answer is asked again when the day turns", () => {
  it("asOf=<day> changes at local midnight → a new request", async () => {
    // (Local time — the session's day is the viewer's.)
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      now: new Date(2026, 11, 14, 23, 59, 30),
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const urls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(String(input));
      urls.push(`${url.pathname}${url.search}`);
      return new Response(JSON.stringify({ items: [{ id: "p1" }] }), {
        headers: { "content-type": "application/json" },
      });
    });
    const { h } = await previewParts({
      id: "where",
      op: "and",
      items: [valid],
    });
    expect(urls).toEqual(["/parts?asOf=2026-12-14"]);
    // (Past the next local midnight.)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3 * 60 * 1000);
      for (let i = 0; i < 30; i += 1)
        await new Promise((r) => setTimeout(r, 0));
    });
    expect(urls).toEqual(["/parts?asOf=2026-12-14", "/parts?asOf=2026-12-15"]);
    h.view.unmount();
  });
});

it.each(["or", "withinNext"])(
  "loads both pages for an unsent %s and renders only the second page's match",
  async (mode) => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      now: new Date(2026, 11, 14, 12),
    });
    const urls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(String(input));
      urls.push(url.search);
      const page = Number(url.searchParams.get("_page"));
      const items =
        page === 1
          ? [
              {
                id: "old",
                from: "2000-01-01",
                to: "2001-01-01",
                due: "2001-01-01",
              },
            ]
          : [{ id: "new", from: "2026-12-12", to: "", due: "2026-12-15" }];
      return new Response(JSON.stringify({ items, total: 2 }), {
        headers: { "content-type": "application/json" },
      });
    });
    const { h, list } = await previewParts(
      {
        id: "where",
        op: mode === "or" ? "or" : "and",
        items:
          mode === "or"
            ? [valid, { ...valid, id: "w", value: "2026-12-14" }]
            : [
                {
                  id: "d",
                  fields: [["data:field:f-due"]],
                  op: "withinNext",
                  value: 3,
                  unit: "day",
                },
              ],
      },
      true,
    );
    expect(urls).toEqual(["?_page=1&_limit=1", "?_page=2&_limit=1"]);
    expect(h.element(list)?.textContent).toContain("new");
    expect(h.element(list)?.textContent).not.toContain("old");
    h.view.unmount();
  },
);
