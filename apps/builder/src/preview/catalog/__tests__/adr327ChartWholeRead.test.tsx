import { act } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type {
  NodeId,
  ViewQuery,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { answerBody } from "../../../../scripts/mock-query-server.mjs";
import { addView } from "../../../../../../packages/shared/src/catalog/commands";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-327 F11 (리뷰 round 1 h2 · round 2 h1) — a Chart over a paged API collection. Phase 0 pinned
 * the defect (one page); Phase 1 (Decision 9, 조회 상태 셋 · 사용자 결정 2 2026-12-02 권장안) turns it:
 * a cursor query reads every page, past the cap the Chart (not its neighbours) is refused, an answer
 * that cannot tell its end is drawn and marked 「may be part」. The oracle is the source's rows.
 *
 * Fixture — o1 … o5: Seoul · Seoul · Busan · Busan · Seoul, price 10 · 11 · 5 · 7 · 1 (sum 34).
 */
beforeAll(() => loadFormulaEngine());
afterEach(() => vi.restoreAllMocks());

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-city", key: "city", type: "string" },
  { id: "f-price", key: "price", type: "number" },
  { id: "f-qty", key: "qty", type: "number" },
  {
    id: "f-total",
    key: "total",
    type: "number",
    formula: "'f-price' * 'f-qty'",
  },
];
const ROWS = [
  ["Kim", "Seoul", 10, 2],
  ["Park", "Seoul", 11, 2],
  ["Lee", "Busan", 5, 1],
  ["Choi", "Busan", 7, 3],
  ["Jung", "Seoul", 1, 1],
].map(([name, city, price, qty], index) => ({
  id: `o${index + 1}`,
  name: name as string,
  city: city as string,
  price: price as number,
  qty: qty as number,
}));
const f = (id: string) => [`data:field:${id}` as const];
const NONE = { id: "where", op: "and" as const, items: [] };
/** A grouping over raw fields — the server runs it (`group` in the request). */
const COUNT_CITY: ViewQuery = {
  where: NONE,
  groupBy: [f("f-city")],
  aggregates: [{ fn: "count", as: "n" }],
};

const settle = () =>
  act(async () => {
    for (let i = 0; i < 12; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

/** Pages of `size` (`?page=`), the answer `{ items, next, total }` — or bare `{ items }` (no end declared). */
function stubServer(size: number, metadata = true, claimedTotal?: number) {
  const requests: { url: URL; body?: Record<string, unknown> }[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const body = init?.body
      ? (JSON.parse(String(init.body)) as Record<string, unknown>)
      : undefined;
    requests.push({ url, ...(body ? { body } : {}) });
    const { page: _page, ...rest } = body ?? {};
    const rows = answerBody(ROWS, rest).items;
    const page = Number(url.searchParams.get("page") || 1);
    const more = page * size < rows.length;
    return new Response(
      JSON.stringify({
        items: rows.slice((page - 1) * size, page * size),
        ...(metadata
          ? {
              next: more ? String(page + 1) : null,
              total: claimedTotal ?? rows.length,
            }
          : {}),
      }),
      { headers: { "content-type": "application/json" } },
    );
  });
  return { requests };
}

async function preview(
  view: ViewQuery | undefined,
  metadata = true,
  withTable = false,
  /** The list beside the Chart reads its own (another) inline view — each query its own list. */
  otherView?: ViewQuery,
  /**
   * The list beside reads the Chart's own (shared) view, and a third list reads no view — so the
   * views ask apart and the Chart and that list share one view list. `later`: the Chart is bound
   * after that list has its first page.
   */
  shared?: "together" | "later",
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(
    shared
      ? ["Chart", "ListBox", "ListBox"]
      : withTable
        ? ["Chart", "ListBox"]
        : ["Chart"],
  );
  const [list, other, plain] = h.ids as [
    NodeId,
    NodeId | undefined,
    NodeId | undefined,
  ];
  const ref = () =>
    catalogBindingRef({
      source: "dataTable",
      collectionId: "orders",
      name: "Orders",
    })!;
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        {
          id: "orders",
          name: "Orders",
          schema: SCHEMA.map((field) => ({ ...field })),
          mockData: [],
          runtimeData: ROWS,
          useMockData: false,
        },
      ],
      variables: [],
      apiEndpoints: [
        {
          id: "list",
          name: "listOrders",
          baseUrl: "https://api.example.test",
          method: "POST",
          path: metadata
            ? "/orders?page={{ cursor }}"
            : "/orders?filter={{ filterText }}",
          targetCollection: "Orders",
          responseMapping: {
            dataPath: "items",
            ...(metadata ? { cursorPath: "next", totalPath: "total" } : {}),
          },
          querySerialization: { kind: "body" },
        },
      ],
    } as never);
  });
  // (A grouping is a shared view — ADR-284 Decision 1; the binding reads it by id.)
  const VIEW = "project:view:g4";
  act(() => {
    if (view)
      h.workspace.execute(
        addView({
          entry: {
            kind: "view",
            id: VIEW as never,
            name: "G4",
            source: { collectionId: "data:collection:orders" as never },
            ...view,
          },
        }),
      );
    if (other)
      h.workspace.execute(
        catalogBindingCommand([{ kind: "node", id: other }], {
          ...ref(),
          ...(otherView ? { view: otherView } : {}),
          ...(shared ? { viewId: VIEW as never } : {}),
        }),
      );
    if (plain)
      h.workspace.execute(
        catalogBindingCommand([{ kind: "node", id: plain }], ref()),
      );
  });
  const bindChart = () =>
    act(() => {
      h.workspace.execute(
        catalogBindingCommand([{ kind: "node", id: list }], {
          ...ref(),
          ...(view ? { viewId: VIEW as never } : {}),
        }),
      );
    });
  if (shared !== "later") bindChart();
  h.flush();
  await settle();
  await settle();
  if (shared === "later") {
    bindChart();
    h.flush();
    await settle();
    await settle();
  }
  // (The list's rows — an empty list's 「No results」 is an option too in RAC: not counted.)
  const options = () =>
    other
      ? [
          ...(h.element(other)?.querySelectorAll('[role="option"]') ?? []),
        ].filter((option) => !/No results/.test(option.textContent ?? ""))
          .length
      : 0;
  return { ...h, list, options };
}

const chartRecord = (h: Awaited<ReturnType<typeof preview>>) =>
  [...h.session.root!.domInputs.values()].find((r) => r.ruleId === "Chart");
const chartData = (h: Awaited<ReturnType<typeof preview>>) =>
  chartRecord(h)?.props.data as typeof ROWS | undefined;
const chartNotice = (h: Awaited<ReturnType<typeof preview>>) =>
  chartRecord(h)?.props.dataNotice;

describe("ADR-327 F11 — a Chart reads its query's whole (Phase 1 · Decision 9)", () => {
  it("a server grouping answered in two pages: the Chart gets both groups (before: the first only)", async () => {
    const server = stubServer(1);
    const h = await preview(COUNT_CITY);
    expect(
      chartData(h)
        ?.map((row) => [
          (row as unknown as { city: string }).city,
          (row as unknown as { n: number }).n,
        ])
        .sort(),
    ).toEqual([
      ["Busan", 2],
      ["Seoul", 3],
    ]);
    expect(h.session.viewResult(h.list)).toMatchObject({
      complete: true,
      served: true,
      matched: 2,
      total: 2,
    });
    // (The server still groups — every page's request carries the group.)
    expect(server.requests.filter((r) => r.body?.group).length).toBe(2);
    expect(chartNotice(h)).toBeUndefined();
    h.view.unmount();
  });

  it("no view: the Chart draws every row (before: page one — 2 of 5)", async () => {
    stubServer(2);
    const h = await preview(undefined);
    expect(chartData(h)?.map((row) => row.id)).toEqual(ROWS.map((r) => r.id));
    expect(chartNotice(h)).toBeUndefined();
    h.view.unmount();
  });

  it("round 2 h1 — an answer with no total · no pages: the rows that came are drawn and marked 「may be part」 (사용자 결정 2)", async () => {
    // (The endpoint path needs a template — a plain `/orders` is not requested on open and the Chart
    //   draws the Builder's rows: the request below is what makes this the server's answer.)
    const server = stubServer(2, false);
    const h = await preview(undefined, false);
    expect(server.requests.length).toBeGreaterThan(0);
    const data = chartData(h)!;
    expect(data.map((row) => row.id)).toEqual(["o1", "o2"]);
    expect(data.reduce((sum, row) => sum + row.price, 0)).toBe(21);
    expect(ROWS.reduce((sum, row) => sum + row.price, 0)).toBe(34);
    expect(chartNotice(h)).toBe("incomplete");
    h.view.unmount();
  });

  it("a Chart's view beside another list's view: the Chart's own list reads every page, the other its first (two queries)", async () => {
    const server = stubServer(1);
    const SEOUL: ViewQuery = {
      where: {
        id: "where",
        op: "and",
        items: [
          { id: "c", fields: [f("f-city")], op: "equals", value: "Seoul" },
        ],
      },
    };
    const h = await preview(COUNT_CITY, true, true, SEOUL);
    expect(
      chartData(h)
        ?.map((row) => (row as unknown as { city: string }).city)
        .sort(),
    ).toEqual(["Busan", "Seoul"]);
    expect(chartNotice(h)).toBeUndefined();
    // (The list's own query — Seoul, one row a page: its first page.)
    expect(h.options()).toBe(1);
    expect(server.requests.length).toBeGreaterThan(2);
    h.view.unmount();
  });

  it("a view the Chart shares with a list (the views ask apart): every page for both — and past the cap the list keeps its first page, only the Chart is refused", async () => {
    stubServer(1);
    const both = await preview(COUNT_CITY, true, false, undefined, "together");
    expect(
      chartData(both)
        ?.map((row) => (row as unknown as { city: string }).city)
        .sort(),
    ).toEqual(["Busan", "Seoul"]);
    both.view.unmount();
    vi.restoreAllMocks();
    stubServer(1, true, 20_000);
    const over = await preview(COUNT_CITY, true, false, undefined, "together");
    expect(chartData(over)).toEqual([]);
    expect(chartNotice(over)).toBe("refused");
    // (Before: the shared list failed — the ListBox showed nothing either.)
    expect(over.options()).toBe(1);
    over.view.unmount();
  });

  it("a Chart bound to a view a list already read page one of: the view's pages are asked for again, all of them", async () => {
    stubServer(1);
    const h = await preview(COUNT_CITY, true, false, undefined, "later");
    expect(
      chartData(h)
        ?.map((row) => (row as unknown as { city: string }).city)
        .sort(),
    ).toEqual(["Busan", "Seoul"]);
    h.view.unmount();
  });

  it("past the row cap only the Chart is refused — the list beside it keeps its first page (사용자 결정 2)", async () => {
    stubServer(2, true, 20_000);
    const h = await preview(undefined, true, true);
    expect(chartData(h)).toEqual([]);
    expect(chartNotice(h)).toBe("refused");
    expect(h.options()).toBe(2);
    h.view.unmount();
  });
});
