/**
 * ADR-352 Phase 7 — 조회하는 차트의 첫 화면: 답이 오기 전은 「No data」 가 아니라 불러오는 중이고, 실패하면 이유와 다시 읽을 길이 있으며,
 * 다시 읽는 동안도 불러오는 중이다. 행이 있는 차트의 새로 읽기는 그림을 지킨다.
 */
import { act } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type {
  NodeId,
  ViewQuery,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

beforeAll(() => loadFormulaEngine());
afterEach(() => vi.restoreAllMocks());

const settle = () =>
  act(async () => {
    for (let i = 0; i < 12; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const ENGINE: ViewQuery = {
  where: {
    id: "where",
    op: "and",
    items: [
      {
        id: "c",
        fields: [["data:field:f-name"]],
        op: "equals",
        value: "Engine",
      },
    ],
  },
};

/** 답을 손으로 내는 서버. */
function server(total?: number) {
  const waiting: ((ok: boolean) => void)[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(
    (_url, init) =>
      new Promise((resolve) => {
        waiting.push((ok) =>
          resolve(
            ok
              ? new Response(
                  JSON.stringify({
                    items: [
                      { id: "a", name: "Engine", hours: 12 },
                      { id: "b", name: "Hull", hours: 7 },
                    ],
                    // (조건이 있는 조회의 전체는 온 행이다.)
                    ...(total === undefined
                      ? {}
                      : {
                          total: /Engine/.test(String(init?.body)) ? 2 : total,
                        }),
                  }),
                  { headers: { "content-type": "application/json" } },
                )
              : new Response("no", { status: 500 }),
          ),
        );
      }),
  );
  return {
    asked: () => waiting.length,
    answer: async (ok: boolean) => {
      for (const done of waiting.splice(0)) done(ok);
      await settle();
      await settle();
    },
  };
}

async function open({
  rows,
  view,
}: {
  /** Builder 가 이미 받아 둔 행. */
  rows?: readonly Record<string, unknown>[];
  /** 차트의 조회 — 옆의 목록은 조건 없이 읽어 차트가 따로 청한다. */
  view?: ViewQuery;
} = {}) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(view ? ["Chart", "ListBox"] : ["Chart"]);
  const [chart, list] = h.ids as [NodeId, NodeId | undefined];
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        {
          id: "orders",
          name: "Orders",
          schema: [
            { id: "f-id", key: "id", type: "string" },
            { id: "f-name", key: "name", type: "string" },
            { id: "f-hours", key: "hours", type: "number" },
          ],
          mockData: [],
          ...(rows ? { runtimeData: rows } : {}),
          useMockData: false,
        },
      ],
      variables: [],
      apiEndpoints: [
        {
          id: "list",
          name: "listOrders",
          baseUrl: "https://api.example.test",
          method: view ? "POST" : "GET",
          path: "/orders",
          targetCollection: "Orders",
          responseMapping: view
            ? { dataPath: "items", totalPath: "total" }
            : { dataPath: "items" },
          ...(view ? { querySerialization: { kind: "body" } } : {}),
        },
      ],
    } as never);
  });
  const ref = () =>
    catalogBindingRef({
      source: "dataTable",
      collectionId: "orders",
      name: "Orders",
    })!;
  act(() => {
    h.workspace.execute(
      catalogBindingCommand([{ kind: "node", id: chart }], {
        ...ref(),
        ...(view ? { view } : {}),
      }),
    );
    if (list)
      h.workspace.execute(
        catalogBindingCommand([{ kind: "node", id: list }], ref()),
      );
  });
  h.flush();
  await settle();
  const props = () =>
    [...h.session.root!.domInputs.values()].find((r) => r.ruleId === "Chart")!
      .props as Record<string, unknown>;
  return { ...h, chart, props };
}

describe("ADR-352 Phase 7 — 조회하는 차트", () => {
  it("첫 조회 → 실패 → 다시 읽기 → 도착", async () => {
    const api = server();
    const h = await open();
    // (실패는 차트가 말한다 — 부른 쪽의 거절은 여기서 받는다.)
    act(() => void h.session.reload("orders").catch(() => undefined));
    await settle();
    expect(api.asked()).toBeGreaterThan(0);
    expect(h.props().dataNotice).toBe("loading");
    expect(h.props().dataRetry).toBeUndefined();
    await api.answer(false);
    expect(h.props().dataNotice).toBe("failed");
    expect(h.props().dataRetry).toBe("orders");
    const button = await vi.waitFor(() => {
      const found = h
        .element(h.chart)
        ?.querySelector<HTMLElement>('[role="alert"] button');
      expect(found).toBeTruthy();
      return found!;
    });
    act(() => button.click());
    await settle();
    expect(api.asked()).toBe(1);
    expect(h.props().dataNotice).toBe("loading");
    await api.answer(true);
    // (끝을 밝히지 않는 서버라 「일부일 수 있음」 은 남는다.)
    expect(h.props().dataNotice).toBe("incomplete");
    expect(h.props().dataRetry).toBeUndefined();
    expect(h.props().data).toHaveLength(2);
  });
  it("되살아난 차트의 새로 읽기는 그림을 지킨다 — 조용히 다시 읽는 동안에는 실패가 남는다", async () => {
    const api = server();
    const h = await open();
    const ask = async (state?: "idle") => {
      act(() => void h.session.reload("orders", state).catch(() => undefined));
      await settle();
    };
    await ask();
    await api.answer(false);
    // (주기 조회 — 아무도 기다리지 않는다: 「No data」 도 불러오는 중도 아니다.)
    await ask("idle");
    expect(h.props().dataNotice).toBe("failed");
    expect(h.props().dataRetry).toBe("orders");
    await api.answer(true);
    expect(h.props().data).toHaveLength(2);
    await ask();
    expect(h.props().data).toHaveLength(2);
    expect(h.props().dataNotice).not.toBe("loading");
    await api.answer(true);
    expect(h.props().data).toHaveLength(2);
  });
  it("행 상한을 넘은 Builder 의 행은 첫 조회 중에도 그리지 않는다 — 상한 안이면 그대로 그린다", async () => {
    server();
    const make = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        id: `r${i}`,
        name: `n${i % 5}`,
        hours: 1,
      }));
    for (const [n, notice, drawn] of [
      [10_001, "refused", 0],
      [20, undefined, 20],
    ] as const) {
      const h = await open({ rows: make(n) });
      act(() => void h.session.reload("orders").catch(() => undefined));
      await settle();
      expect(h.props().dataNotice, String(n)).toBe(notice);
      expect((h.props().data as unknown[]).length, String(n)).toBe(drawn);
      h.view.unmount();
    }
  });
  it("차트만의 조회가 실패했을 때 — 다시 읽는 동안 불러오는 중이다", async () => {
    const api = server(5);
    const h = await open({ view: ENGINE });
    act(() => void h.session.reload("orders").catch(() => undefined));
    await settle();
    await api.answer(true);
    expect(api.asked()).toBeGreaterThan(0);
    await api.answer(false);
    expect(h.props().dataNotice).toBe("failed");
    expect(h.props().dataRetry).toBe("orders");
    act(() => void h.session.reload("orders").catch(() => undefined));
    await settle();
    expect(h.props().dataNotice).toBe("loading");
    expect(h.props().dataRetry).toBeUndefined();
    await api.answer(true);
    expect(api.asked()).toBeGreaterThan(0);
    expect(h.props().dataNotice).toBe("loading");
    await api.answer(true);
    expect(h.props().dataRetry).toBeUndefined();
    expect(h.props().dataNotice).not.toBe("failed");
    expect(h.props().data).toHaveLength(2);
  });
  it("차트만의 조회가 실패했을 때 — 주기 조회는 답이 올 때까지 실패와 다시 시도를 지킨다", async () => {
    const api = server(5);
    const h = await open({ view: ENGINE });
    const ask = async (state?: "idle") => {
      act(() => void h.session.reload("orders", state).catch(() => undefined));
      await settle();
    };
    const failed = () => {
      expect(h.props().dataNotice).toBe("failed");
      expect(h.props().dataRetry).toBe("orders");
      expect(h.props().data).toHaveLength(0);
    };
    await ask();
    await api.answer(true);
    await api.answer(true);
    expect(h.props().data).toHaveLength(2);
    await ask("idle");
    await api.answer(true);
    await api.answer(false);
    failed();
    for (const ok of [false, true]) {
      await ask("idle");
      failed();
      // (모음의 조회는 답했고 차트의 조회가 가는 중이다 — 앞의 행도 「불러오는 중」 도 아니다.)
      await api.answer(true);
      expect(api.asked()).toBeGreaterThan(0);
      failed();
      await api.answer(ok);
      if (!ok) failed();
    }
    expect(h.props().dataNotice).not.toBe("failed");
    expect(h.props().dataRetry).toBeUndefined();
    expect(h.props().data).toHaveLength(2);
  });
});
