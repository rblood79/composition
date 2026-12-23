import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";
import { withHierarchies } from "./support/hierarchy";

/**
 * ADR-351 G7 — a count of each row's children over the rows here is empty unless they are proven to be
 * every row (R has one child C): a level's own last page proves that level only (F16 · Decision 7).
 */
afterEach(() => vi.restoreAllMocks());
const settle = () =>
  act(async () => {
    for (let i = 0; i < 40; i += 1) await new Promise((r) => setTimeout(r, 0));
  });
const TOP = [{ id: "R", parent: null }];
const ALL = [...TOP, { id: "C", parent: "R" }];

async function countOfR(
  answer: Record<string, unknown>,
  format: Record<string, unknown>,
  /** Rows the Builder sent instead of the Preview's own load; `whole` = it knows they are all. */
  sent?: { whole: boolean },
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const asked: unknown[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
    asked.push(init?.body ? JSON.parse(String(init.body)) : undefined);
    return Response.json(answer);
  });
  const h = await openAdr280Preview(["ListBox"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      ...withHierarchies(
        {
          collections: [
            {
              id: "parts",
              name: "Parts",
              keyField: "f-id",
              schema: [
                { id: "f-id", key: "id", type: "string" },
                { id: "f-parent", key: "parent", type: "string" },
                {
                  id: "f-count",
                  key: "count",
                  type: "number",
                  rollup: {
                    from: { collectionId: "parts", field: "f-parent" },
                    fn: "count",
                  },
                },
              ],
              mockData: [],
              useMockData: false,
              ...(sent
                ? {
                    runtimeData: answer.items as Record<string, unknown>[],
                    ...(sent.whole ? { runtimeWhole: true } : {}),
                  }
                : {}),
            },
          ],
        },
        [{ parentId: "f-parent" }],
      ),
      apiEndpoints: [
        {
          id: "list",
          name: "list",
          baseUrl: "https://api.example.test",
          method: "POST",
          path: "/parts",
          targetCollection: "Parts",
          querySerialization: { kind: "body", ...format },
          responseMapping: {
            dataPath: "items",
            totalPath: "total",
            ...(sent ? {} : { cursorPath: "cursor" }),
          },
        },
      ],
    } as never);
  });
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: h.ids[0] as NodeId }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "parts",
        name: "Parts",
      } as never)!,
    ),
  );
  h.flush();
  await settle();
  const node = h.session.graph!.getEntry(h.ids[0] as never);
  const rows = (
    h.session as unknown as {
      boundRows: (
        ...args: unknown[]
      ) => { values: Record<string, unknown>; key: string }[];
    }
  ).boundRows((node as { binding: unknown }).binding, "items", h.ids[0]);
  h.view.unmount();
  return { count: rows.find((row) => row.key === "R")?.values.count, asked };
}

describe("ADR-351 G7 — a rollup of a hierarchy's own rows", () => {
  it("the top level alone, its last page: empty — not 0", async () => {
    // (No total: the page's end is the top level's.)
    const { count, asked } = await countOfR(
      { items: TOP },
      { childRows: true },
    );
    expect(count ?? null).toBeNull();
    // (And no second read of the table for its own reference — F16.)
    expect(asked).toHaveLength(1);
  });
  it("a level's `total` counts that level: still empty (판독 HIGH-5)", async () => {
    const { count } = await countOfR(
      { items: TOP, total: 1 },
      { childRows: true },
    );
    expect(count ?? null).toBeNull();
  });
  it("rows the Builder sent: counted only when it knows they are every row", async () => {
    const answer = { items: ALL };
    expect(
      (await countOfR(answer, { kind: "none" }, { whole: false })).count ??
        null,
    ).toBeNull();
    expect(
      (await countOfR(answer, { kind: "none" }, { whole: true })).count,
    ).toBe(1);
  });
  it("every row, by an endpoint whose pages end: the real count", async () => {
    expect((await countOfR({ items: ALL }, {})).count).toBe(1);
  });
  it("more rows than came: empty", async () => {
    expect(
      (await countOfR({ items: TOP, total: 2 }, {})).count ?? null,
    ).toBeNull();
  });
});
