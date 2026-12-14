import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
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
            querySerialization: { kind: "suffix", asOfParam: "asOf" },
            responseMapping: { dataPath: "items" },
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
        view: {
          where: {
            id: "where",
            op: "and",
            items: [{ id: "v", fields: [], op: "validAt", period: "life" }],
          },
        },
      }),
    );
    h.flush();
    await act(async () => {
      for (let i = 0; i < 30; i += 1)
        await new Promise((r) => setTimeout(r, 0));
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
