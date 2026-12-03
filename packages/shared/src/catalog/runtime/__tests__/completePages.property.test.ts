import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  CatalogPagesOverCapError,
  catalogCompletePages,
  type CatalogQueryPage,
} from "../wholePages";

/**
 * Property (c29898487 — ADR-327 every page of a Chart's query): reading a server's pages in turn
 * returns every row once, in order, when there are at most `cap` of them, and refuses past the cap.
 * A numbered page format names a next page after any full page, so a set of exactly `cap` rows
 * is within it (before the fix: refused as over the cap — 10,000 rows on a 10,000 cap). A server
 * that goes round (a cursor already asked for) never yields rows.
 */
interface Server {
  rows: number;
  size: number;
  cap: number;
  /** Numbered pages: a full page always names the next number, even when no row is left. */
  numbered: boolean;
  /** Whether the caller knows the format is numbered (`inferredNextPage`). */
  told?: boolean;
  total: boolean;
  /** After this many pages the server answers an earlier cursor again (undefined: never). */
  loopAfter?: number;
}

function serve(server: Server) {
  let asked = 0;
  const page = (index: number): CatalogQueryPage => {
    const from = index * server.size;
    const items = Array.from(
      { length: Math.max(0, Math.min(server.size, server.rows - from)) },
      (_, i) => from + i,
    );
    const more = server.numbered
      ? items.length === server.size
      : from + items.length < server.rows;
    let next: string | undefined = more ? `p${index + 1}` : undefined;
    if (server.loopAfter !== undefined && index + 1 >= server.loopAfter && next)
      next = "p1";
    return {
      items,
      ...(next ? { cursor: next } : {}),
      ...(server.total ? { total: server.rows } : {}),
    };
  };
  const load = async (cursor: string) => {
    asked += 1;
    if (asked > 1000) throw new Error("runaway");
    return page(Number(cursor.slice(1)));
  };
  return { first: page(0), load, asked: () => asked };
}

const servers = fc.record(
  {
    rows: fc.integer({ min: 0, max: 40 }),
    size: fc.integer({ min: 1, max: 7 }),
    cap: fc.integer({ min: 1, max: 40 }),
    numbered: fc.boolean(),
    told: fc.boolean(),
    total: fc.boolean(),
    loopAfter: fc.integer({ min: 1, max: 4 }),
  },
  { requiredKeys: ["rows", "size", "cap", "numbered", "told", "total"] },
);
// (Bias towards the edge: rows exactly the cap, a multiple of the page size.)
const edge = fc
  .record({
    pages: fc.integer({ min: 1, max: 6 }),
    size: fc.integer({ min: 1, max: 7 }),
    numbered: fc.boolean(),
    total: fc.boolean(),
  })
  .map(({ pages, size, numbered, total }): Server => ({
    rows: pages * size,
    size,
    cap: pages * size,
    numbered,
    total,
  }));

describe("catalogCompletePages — every page up to the cap (property)", () => {
  it("returns every row once in order within the cap, refuses past it, never yields from a loop", async () => {
    await fc.assert(
      fc.asyncProperty(fc.oneof(servers, edge), async (server) => {
        const { first, load } = serve(server);
        const outcome = await catalogCompletePages(first, server.cap, load, {
          inferredNextPage: server.numbered && server.told,
        }).then(
          (page) => ({ page }),
          (error: unknown) => ({ error }),
        );
        if (server.loopAfter !== undefined) {
          // (A server that goes round may still end before it loops; it never yields a row twice.)
          if ("page" in outcome) {
            const items = outcome.page.items as number[];
            expect(new Set(items).size).toBe(items.length);
            expect(items).toEqual(
              Array.from({ length: server.rows }, (_, i) => i),
            );
          }
          return;
        }
        // (A numbered format the caller was not told of names a next page after a full last
        //  page: without a total, exactly the cap cannot be told from more — refused.)
        const unknowable =
          server.numbered &&
          !server.told &&
          !server.total &&
          server.rows === server.cap &&
          server.rows % server.size === 0;
        if (unknowable) {
          expect((outcome as { error: unknown }).error).toBeInstanceOf(
            CatalogPagesOverCapError,
          );
          return;
        }
        if (server.rows <= server.cap) {
          expect(outcome).toHaveProperty("page");
          expect((outcome as { page: CatalogQueryPage }).page.items).toEqual(
            Array.from({ length: server.rows }, (_, i) => i),
          );
        } else {
          expect((outcome as { error: unknown }).error).toBeInstanceOf(
            CatalogPagesOverCapError,
          );
        }
      }),
      { numRuns: 500 },
    );
  });
});
