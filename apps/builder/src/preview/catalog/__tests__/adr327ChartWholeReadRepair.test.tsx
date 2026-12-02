import { act } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type {
  NodeId,
  ViewQuery,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { answerBody } from "../../../../scripts/mock-query-server.mjs";
import {
  addView,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-327 Phase 1 수리 검증 — the design review's ten reproductions of the whole read (Codex
 * 판독 2026-12-02), each a case here. Oracle = the source's rows (o1 … o5 — Seoul · Seoul · Busan ·
 * Busan · Seoul, price 10 · 11 · 5 · 7 · 1) and the requests the server saw.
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
type Row = (typeof ROWS)[number];
const f = (id: string) => [`data:field:${id}` as const];
const NONE = { id: "where", op: "and" as const, items: [] };
const COUNT_CITY: ViewQuery = {
  where: NONE,
  groupBy: [f("f-city")],
  aggregates: [{ fn: "count", as: "n" }],
};
const SEOUL: ViewQuery = {
  where: {
    id: "where",
    op: "and",
    items: [{ id: "c", fields: [f("f-city")], op: "equals", value: "Seoul" }],
  },
};
/** A condition on a computed field — the view runs here, on every row (ADR-291). */
const COMPUTED: ViewQuery = {
  where: {
    id: "where",
    op: "and",
    items: [{ id: "t", fields: [f("f-total")], op: "gt", value: 0 }],
  },
};

const settle = () =>
  act(async () => {
    for (let i = 0; i < 12; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

interface ServeOptions {
  rows?: readonly Row[];
  /** `cursor` — POST body, `?page={{ cursor }}` + `next` · `total`; `numbered` — GET `_page` · `_limit`. */
  endpoint?: "cursor" | "numbered";
  size: number;
  claimedTotal?: number;
  omitTotal?: boolean;
  /** A request held until `release()` (by its page and body). */
  hold?: (page: number, body?: Record<string, unknown>) => boolean;
  /** The first request for this page fails (a network error). */
  failOnce?: number;
  /** `numbered` — the page size when the request names none (`_limit`); else `size`. */
  defaultSize?: number;
  /** A server going round: from this page on it answers the page before again, with the same cursor. */
  repeatFrom?: number;
  /** The page a request is answered as (by the page asked) — a server going back. */
  answerAs?: (asked: number) => number;
}

function serve(options: ServeOptions) {
  const { rows: source = ROWS, size, claimedTotal } = options;
  const requests: { url: URL; page: number; body?: Record<string, unknown> }[] =
    [];
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let failed = false;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const body = init?.body
      ? (JSON.parse(String(init.body)) as Record<string, unknown>)
      : undefined;
    const asked = Number(
      url.searchParams.get(
        options.endpoint === "numbered" ? "_page" : "page",
      ) || 1,
    );
    const page = options.answerAs
      ? options.answerAs(asked)
      : options.repeatFrom !== undefined && asked >= options.repeatFrom
        ? options.repeatFrom - 1
        : asked;
    requests.push({ url, page: asked, ...(body ? { body } : {}) });
    if (options.hold?.(page, body)) await held;
    if (options.failOnce === asked && !failed) {
      failed = true;
      throw new TypeError("network");
    }
    const { page: _page, ...rest } = body ?? {};
    const rows = answerBody(source, rest).items;
    const limit =
      options.endpoint === "numbered"
        ? Number(url.searchParams.get("_limit")) ||
          (options.defaultSize ?? size)
        : size;
    const more = page * limit < rows.length;
    return new Response(
      JSON.stringify({
        items: rows.slice((page - 1) * limit, page * limit),
        ...(options.endpoint === "numbered"
          ? options.omitTotal
            ? {}
            : { total: claimedTotal ?? rows.length }
          : {
              next: more ? String(page + 1) : null,
              total: claimedTotal ?? rows.length,
            }),
      }),
      { headers: { "content-type": "application/json" } },
    );
  });
  return { requests, release };
}

interface Bound {
  type: "Chart" | "ListBox";
  /** A shared view (by id) · an inline view · none. */
  view?: "shared" | ViewQuery;
  /** Bound after the others have their first page. */
  later?: boolean;
}

async function open(
  endpoint: "cursor" | "numbered",
  nodes: Bound[],
  /** The Builder's API rows (`runtimeData`). */
  options: { runtime?: readonly Row[]; pageSize?: number } = {},
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(nodes.map((node) => node.type));
  const ids = h.ids as NodeId[];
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
          runtimeData: options.runtime ?? ROWS,
          useMockData: false,
        },
      ],
      variables: [],
      apiEndpoints: [
        endpoint === "numbered"
          ? {
              id: "list",
              name: "listOrders",
              baseUrl: "https://api.example.test",
              method: "GET",
              path: "/orders?q={{ filterText }}",
              targetCollection: "Orders",
              responseMapping: { dataPath: "items", totalPath: "total" },
              querySerialization: {
                kind: "suffix",
                pageSize: options.pageSize ?? 2,
              },
            }
          : {
              id: "list",
              name: "listOrders",
              baseUrl: "https://api.example.test",
              method: "POST",
              path: "/orders?page={{ cursor }}",
              targetCollection: "Orders",
              responseMapping: {
                dataPath: "items",
                cursorPath: "next",
                totalPath: "total",
              },
              querySerialization: { kind: "body" },
            },
      ],
    } as never);
  });
  const VIEW = "project:view:g4";
  const ref = () =>
    catalogBindingRef({
      source: "dataTable",
      collectionId: "orders",
      name: "Orders",
    })!;
  const bind = (index: number) => {
    const view = nodes[index]!.view;
    h.workspace.execute(
      catalogBindingCommand([{ kind: "node", id: ids[index]! }], {
        ...ref(),
        ...(view === "shared"
          ? { viewId: VIEW as never }
          : view
            ? { view }
            : {}),
      }),
    );
  };
  act(() => {
    if (nodes.some((node) => node.view === "shared"))
      h.workspace.execute(
        addView({
          entry: {
            kind: "view",
            id: VIEW as never,
            name: "G4",
            source: { collectionId: "data:collection:orders" as never },
            ...COUNT_CITY,
          },
        }),
      );
    nodes.forEach((node, index) => !node.later && bind(index));
  });
  h.flush();
  await settle();
  await settle();
  if (nodes.some((node) => node.later)) {
    act(() => nodes.forEach((node, index) => node.later && bind(index)));
    h.flush();
    await settle();
    await settle();
  }
  const chart = () =>
    [...h.session.root!.domInputs.values()].find((r) => r.ruleId === "Chart");
  const listRows = (index: number) =>
    [...(h.element(ids[index]!)?.querySelectorAll('[role="option"]') ?? [])]
      .map((option) => option.textContent ?? "")
      .filter((text) => !/No results/.test(text));
  return {
    ...h,
    ids,
    data: () => chart()?.props.data as Record<string, unknown>[] | undefined,
    keys: () => chart()?.props.dataKeys as string[] | undefined,
    notice: () => chart()?.props.dataNotice,
    listRows,
  };
}

const ids = (rows: Record<string, unknown>[] | undefined) =>
  rows?.map((row) => row.id);
const cities = (rows: Record<string, unknown>[] | undefined) =>
  rows?.map((row) => row.city).sort();

describe("ADR-327 수리 검증 — the whole read", () => {
  it("H1 — a Chart's own view that runs here (a computed field) past the cap: the Chart is refused, the plain list beside it keeps its rows", async () => {
    serve({ size: 2, claimedTotal: 20_000 });
    const h = await open("cursor", [
      { type: "Chart", view: COMPUTED },
      { type: "ListBox" },
    ]);
    expect(h.data()).toEqual([]);
    expect(h.notice()).toBe("refused");
    expect(h.listRows(1)).toHaveLength(2);
    h.view.unmount();
  });

  it("H2 — a numbered page endpoint with no view: every page is asked for by its number", async () => {
    const server = serve({ endpoint: "numbered", size: 2 });
    const h = await open("numbered", [{ type: "Chart" }]);
    expect(ids(h.data())).toEqual(ROWS.map((row) => row.id));
    expect(h.notice()).toBeUndefined();
    expect(
      server.requests.map((request) => request.url.searchParams.get("_page")),
    ).toEqual(["1", "2", "3"]);
    h.view.unmount();
  });

  it("M1 — the total reached on a full last page: no page past it, the rows are whole", async () => {
    const server = serve({
      endpoint: "numbered",
      size: 2,
      rows: ROWS.slice(0, 4),
    });
    const h = await open("numbered", [{ type: "Chart" }]);
    expect(ids(h.data())).toEqual(["o1", "o2", "o3", "o4"]);
    expect(h.notice()).toBeUndefined();
    expect(server.requests).toHaveLength(2);
    h.view.unmount();
  });

  it("H3 — rows past the cap another list loaded in one answer: a Chart bound later is refused", async () => {
    const many = Array.from({ length: 10_001 }, (_, i) => ({
      ...ROWS[i % 5]!,
      id: `m${i}`,
    }));
    serve({ size: 20_000, rows: many });
    const h = await open("cursor", [
      { type: "ListBox" },
      { type: "Chart", later: true },
    ]);
    expect(h.data()).toEqual([]);
    expect(h.notice()).toBe("refused");
    h.view.unmount();
  });

  it("H4 — a page that failed once, then came by 「load more」: the Chart reads the rest and is whole", async () => {
    serve({ size: 2, failOnce: 2 });
    const h = await open("cursor", [{ type: "Chart" }, { type: "ListBox" }]);
    expect(h.notice()).toBe("failed");
    expect(h.listRows(1)).toHaveLength(2);
    await act(() => h.session.loadMore("orders"));
    await settle();
    await settle();
    expect(ids(h.data())).toEqual(ROWS.map((row) => row.id));
    expect(h.notice()).toBeUndefined();
    h.view.unmount();
  });

  it("H5 — while the next pages come, the rows so far are marked 「loading」, then whole", async () => {
    const server = serve({ size: 2, hold: (page) => page === 2 });
    const h = await open("cursor", [{ type: "Chart" }]);
    expect(ids(h.data())).toEqual(["o1", "o2"]);
    expect(h.notice()).toBe("loading");
    server.release();
    await settle();
    await settle();
    expect(ids(h.data())).toEqual(ROWS.map((row) => row.id));
    expect(h.notice()).toBeUndefined();
    h.view.unmount();
  });

  it("M2 — an edit while a Chart's view list reads its pages does not ask them again (HC5)", async () => {
    const server = serve({
      size: 1,
      hold: (page, body) => !!body?.group && page === 2,
    });
    const h = await open("cursor", [
      { type: "Chart", view: "shared" },
      { type: "ListBox", view: SEOUL },
    ]);
    expect(h.notice()).toBe("loading");
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id: h.ids[0]! }],
          props: { showLegend: { kind: "set", value: false } },
        }),
      );
    });
    h.flush();
    await settle();
    server.release();
    await settle();
    await settle();
    expect(cities(h.data())).toEqual(["Busan", "Seoul"]);
    expect(
      server.requests
        .filter((request) => request.body?.group)
        .map((r) => r.page),
    ).toEqual([1, 2]);
    h.view.unmount();
  });

  it("H6 — a grouped view's rows are keyed by their group values, not their place in the answer", async () => {
    serve({ size: 5 });
    const h = await open("cursor", [{ type: "Chart", view: "shared" }]);
    expect([...(h.keys() ?? [])].sort()).toEqual(['["Busan"]', '["Seoul"]']);
    h.view.unmount();
  });
});

describe("ADR-327 수리 검증 2 — the whole read (Codex 수리 검증 2026-12-02)", () => {
  it("H2 — the first numbered page carries its size: a server whose own size is smaller still pages by it", async () => {
    const server = serve({ endpoint: "numbered", size: 2, defaultSize: 1 });
    const h = await open("numbered", [{ type: "Chart" }]);
    expect(ids(h.data())).toEqual(ROWS.map((row) => row.id));
    expect(h.notice()).toBeUndefined();
    expect(server.requests[0]!.url.searchParams.get("_limit")).toBe("2");
    h.view.unmount();
  });

  it("H3 — the Builder's API rows past the cap, before the session's own answer: the Chart is refused", async () => {
    const many = Array.from({ length: 10_001 }, (_, i) => ({
      ...ROWS[i % 5]!,
      id: `m${i}`,
    }));
    // (The session's first page is held: the Chart reads the Builder's rows meanwhile.)
    const server = serve({ size: 2, hold: (page) => page === 1 });
    const h = await open("cursor", [{ type: "Chart" }], { runtime: many });
    expect(h.data()).toEqual([]);
    expect(h.notice()).toBe("refused");
    server.release();
    await settle();
    h.view.unmount();
  });

  it("H4 — the first request failed: the Builder's rows are not the query's answer — the Chart says so", async () => {
    serve({ size: 5, failOnce: 1 });
    const h = await open("cursor", [{ type: "Chart" }]);
    expect(h.data()).toEqual([]);
    expect(h.notice()).toBe("failed");
    h.view.unmount();
  });

  it("H4 — the last page failed, then came by 「load more」: the Chart is whole (no later refresh before)", async () => {
    serve({ size: 3, failOnce: 2 });
    const h = await open("cursor", [{ type: "Chart" }, { type: "ListBox" }]);
    expect(h.notice()).toBe("failed");
    await act(() => h.session.loadMore("orders"));
    await settle();
    expect(ids(h.data())).toEqual(ROWS.map((row) => row.id));
    expect(h.notice()).toBeUndefined();
    h.view.unmount();
  });

  it("H4 — a shared view list whose page failed, then came by the list's 「더 보기」: the Chart is whole", async () => {
    serve({ size: 1, failOnce: 2 });
    const h = await open("cursor", [
      { type: "Chart", view: "shared" },
      { type: "ListBox", view: "shared" },
      { type: "ListBox" },
    ]);
    expect(h.notice()).toBe("failed");
    expect(h.listRows(1)).toHaveLength(1);
    await act(() => h.session.showMore("orders", h.ids[1]!, false));
    await settle();
    await settle();
    expect(cities(h.data())).toEqual(["Busan", "Seoul"]);
    expect(h.notice()).toBeUndefined();
    h.view.unmount();
  });

  it("H5 — a Chart bound to a list that has its first page: 「loading」 while the rest comes, then whole", async () => {
    const server = serve({
      size: 1,
      hold: (page, body) => !!body?.group && page === 2,
    });
    const h = await open("cursor", [
      { type: "ListBox", view: "shared" },
      { type: "ListBox" },
      { type: "Chart", view: "shared", later: true },
    ]);
    expect(h.notice()).toBe("loading");
    server.release();
    await settle();
    await settle();
    expect(cities(h.data())).toEqual(["Busan", "Seoul"]);
    expect(h.notice()).toBeUndefined();
    h.view.unmount();
  });

  it.each([9999, 10000, 10001])(
    "총건수 없는 번호 페이지의 %i행 상한을 실제 응답으로 판정한다",
    async (count) => {
      const rows = Array.from({ length: count }, (_, i) => ({
        ...ROWS[0]!,
        id: String(i),
      }));
      const server = serve({
        endpoint: "numbered",
        size: 1000,
        rows,
        omitTotal: true,
      });
      const h = await open("numbered", [{ type: "Chart" }], { pageSize: 1000 });
      try {
        expect(h.notice()).toBe(count > 10000 ? "refused" : undefined);
        expect(h.data()).toHaveLength(count > 10000 ? 0 : count);
        expect(server.requests.map((r) => r.page)).toEqual(
          Array.from({ length: count < 10000 ? 10 : 11 }, (_, i) => i + 1),
        );
      } finally {
        h.view.unmount();
      }
    },
  );

  it.each([10000, 10001])(
    "분리된 Chart 조회도 번호 페이지의 마지막 응답에서 %i행을 판정한다",
    async (count) => {
      const rows = Array.from({ length: count }, (_, i) => ({
        ...ROWS[0]!,
        id: String(i),
      }));
      const server = serve({
        endpoint: "numbered",
        size: 1000,
        rows,
        omitTotal: true,
      });
      const h = await open(
        "numbered",
        [{ type: "Chart", view: SEOUL }, { type: "ListBox" }],
        { pageSize: 1000 },
      );
      try {
        expect(h.notice()).toBe(count > 10000 ? "refused" : undefined);
        expect(h.data()).toHaveLength(count > 10000 ? 0 : count);
        expect(
          server.requests
            .filter((r) => r.url.searchParams.has("city"))
            .map((r) => r.page),
        ).toEqual(Array.from({ length: 11 }, (_, i) => i + 1));
      } finally {
        h.view.unmount();
      }
    },
  );

  it("M — a numbered endpoint with no view pages: the list's 「더 보기」 asks for page 2 (the Chart refused past the cap)", async () => {
    serve({ endpoint: "numbered", size: 2, claimedTotal: 20_000 });
    const h = await open("numbered", [{ type: "Chart" }, { type: "ListBox" }]);
    expect(h.notice()).toBe("refused");
    expect(h.listRows(1)).toHaveLength(2);
    await act(() => h.session.showMore("orders", h.ids[1]!, false));
    await settle();
    expect(h.listRows(1)).toHaveLength(4);
    h.view.unmount();
  });

  it("M — a computed-field view a Chart shares with a list, past the cap: the Chart says 「too many」 (not 「part」)", async () => {
    serve({ size: 2, claimedTotal: 20_000 });
    const h = await open("cursor", [
      { type: "Chart", view: COMPUTED },
      { type: "ListBox", view: COMPUTED },
    ]);
    expect(h.data()).toEqual([]);
    expect(h.notice()).toBe("refused");
    h.view.unmount();
  });

  it("종료 판독 — a server going round (the same cursor, the same rows): 「더 보기」 brings that page again, the Chart stays refused (no duplicate rows drawn as whole)", async () => {
    serve({ size: 2, rows: ROWS.slice(0, 4), repeatFrom: 2 });
    const h = await open("cursor", [{ type: "Chart" }, { type: "ListBox" }]);
    expect(h.notice()).toBe("failed");
    await act(() => h.session.loadMore("orders"));
    await settle();
    await settle();
    expect(h.data()).toEqual([]);
    expect(h.notice()).toBe("failed");
    h.view.unmount();
  });

  it("종료 판독 — a page that failed, then came by 「더 보기」 as the page before again (the same cursor): the Chart stays refused", async () => {
    serve({ size: 2, rows: ROWS.slice(0, 4), failOnce: 2, repeatFrom: 2 });
    const h = await open("cursor", [{ type: "Chart" }, { type: "ListBox" }]);
    expect(h.notice()).toBe("failed");
    await act(() => h.session.loadMore("orders"));
    await settle();
    await settle();
    expect(h.data()).toEqual([]);
    expect(h.notice()).toBe("failed");
    h.view.unmount();
  });

  it("종료 판독 — a page that failed, then came by 「더 보기」 as page one again (a cursor already gone through): the Chart stays refused", async () => {
    serve({
      size: 2,
      claimedTotal: 6,
      failOnce: 3,
      answerAs: (asked) => (asked >= 3 ? 1 : asked),
    });
    const h = await open("cursor", [{ type: "Chart" }, { type: "ListBox" }]);
    expect(h.notice()).toBe("failed");
    await act(() => h.session.loadMore("orders"));
    await settle();
    await settle();
    expect(h.data()).toEqual([]);
    expect(h.notice()).toBe("failed");
    h.view.unmount();
  });
});
