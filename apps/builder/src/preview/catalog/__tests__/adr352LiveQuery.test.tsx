/**
 * ADR-352 Phase 4 — a live Chart keeps a history of ONE question. Driven by the real Preview session: the request's
 * name changes when it is asked, its rows only when it is answered (a Chart given its `dataSource` by hand missed
 * this — 2026-12-27 review).
 */
import { act, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chartShown } from "../../../../../../packages/shared/src/components/chart/drawnTargets";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

afterEach(() => vi.restoreAllMocks());

const T = Date.UTC(2026, 0, 1);
const rows = (sensor: string) =>
  [0, 1, 2].map((n) => ({
    id: `${sensor}${n}`,
    at: new Date(T + n * 1000 + (sensor === "B" ? 500 : 0)).toISOString(),
    v: n,
    sensor,
  }));
const settle = () =>
  act(async () => {
    for (let i = 0; i < 25; i++) await new Promise((r) => setTimeout(r, 4));
  });

/** A line bound to a telemetry collection; pressing the button asks for sensor B instead of A. */
async function open(liveMode: string, by: "address" | "view", status = 200) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const sensor = new URL(String(input)).searchParams.get("s");
    if (sensor === "B" && status !== 200) return new Response("", { status });
    const items = sensor ? rows(sensor) : [...rows("A"), ...rows("B")];
    return new Response(JSON.stringify({ items, total: items.length }), {
      headers: { "content-type": "application/json" },
    });
  });
  const h = await openAdr280Preview(["Chart", "Button"]);
  const [chart, button] = h.ids;
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        {
          id: "t",
          name: "T",
          schema: [
            { id: "f-id", key: "id", type: "string" },
            { id: "f-at", key: "at", type: "date" },
            { id: "f-v", key: "v", type: "number" },
            { id: "f-sensor", key: "sensor", type: "string" },
          ],
          mockData: [],
          runtimeData: by === "view" ? [...rows("A"), ...rows("B")] : [],
          useMockData: false,
        },
      ],
      variables: [
        { id: "sensor", name: "sensor", type: "string", defaultValue: "A" },
      ],
      apiEndpoints: [
        {
          id: "q",
          name: "q",
          baseUrl: "https://api.example.test",
          method: "GET",
          path: "/t",
          ...(by === "address"
            ? { queryParams: [{ key: "s", value: "{{ sensor }}" }] }
            : {}),
          targetCollection: "T",
          responseMapping: { dataPath: "items", totalPath: "total" },
        },
      ],
    } as never);
  });
  const ref = catalogBindingRef({
    source: "dataTable",
    collectionId: "t",
    name: "T",
  } as never)!;
  const view = {
    where: {
      id: "where",
      op: "and",
      items: [
        {
          id: "w1",
          fields: [["data:field:f-sensor"]],
          op: "equals",
          value: "!var.data:variable:sensor",
        },
      ],
    },
  };
  act(() => {
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: chart! }],
        (by === "view" ? { ...ref, view } : ref) as never,
      ),
    );
  });
  h.flush();
  h.declare(chart!, {
    chartType: "line",
    dimension: "at",
    metric: "v",
    color: "",
    dimensionScale: "time",
    liveMode,
    livePause: true,
  } as never);
  h.rule(button!, "onPress", {
    opcode: "setState",
    variableId: "data:variable:sensor",
    op: "set",
    value: "B",
  } as never);
  await settle();
  await settle();
  const record = () =>
    [...h.session.root!.domInputs.values()].find((r) => r.ruleId === "Chart")!;
  const shown = () => chartShown(record().id)?.rows.map((r) => r.id);
  return {
    shown,
    ask: () =>
      act(() => {
        fireEvent.click(h.element(button!)!);
      }),
    text: () => h.element(chart!)?.textContent ?? "",
    says: () =>
      h.element(chart!)?.querySelector(".react-aria-ChartNotice")
        ?.textContent ?? "",
    // (`idle` — an interval's reload asks quietly.)
    reload: (state: "loading" | "idle" = "idle") =>
      h.session.reload("t", state).catch(() => {}),
    close: () => h.view.unmount(),
  };
}

describe("ADR-352 — another question starts another history", () => {
  it.each([
    ["history", "address"],
    ["latest", "address"],
    ["history", "view"],
  ] as const)("%s · the sensor in the %s", async (mode, by) => {
    const h = await open(mode, by);
    expect(h.shown()).toEqual(["A0", "A1", "A2"]);
    h.ask();
    // (Asked, not answered: A's rows are no answer to B.)
    if (by === "address") expect(h.shown()).toBeUndefined();
    await settle();
    await settle();
    expect(h.shown()).toEqual(["B0", "B1", "B2"]);
    h.close();
  });

  it.each([
    ["address", "idle"],
    ["address", "loading"],
    ["view", "idle"],
    ["view", "loading"],
  ] as const)(
    "the same question failing again and again keeps the last answer and its time · the sensor in the %s · asked %s",
    async (by, state) => {
      const h = await open("history", by);
      // (Rows the Builder gave name no request: the session's own load is the first of this one.)
      await act(async () => {
        await h.reload();
      });
      await settle();
      expect(h.shown()).toEqual(["A0", "A1", "A2"]);
      const clock = vi.spyOn(Date, "now");
      const start = Date.UTC(2026, 0, 2, 3, 0, 0);
      const answer = vi.mocked(globalThis.fetch).getMockImplementation()!;
      const said = new Set<string>();
      let release = () => {};
      vi.mocked(globalThis.fetch).mockImplementation(async () => {
        await new Promise<void>((done) => (release = done));
        return new Response("", { status: 500 });
      });
      for (let n = 1; n <= 3; n++) {
        clock.mockReturnValue(start + n * 60_000);
        let done: Promise<unknown>;
        act(() => {
          done = h.reload(state);
        });
        await settle();
        // (Asked again, not answered: from the second time on the failure stays said.)
        if (n > 1) said.add(h.says());
        await act(async () => {
          release();
          await done;
        });
        await settle();
        said.add(h.says());
        expect(h.shown()).toEqual(["A0", "A1", "A2"]);
      }
      expect([...said]).toHaveLength(1);
      expect([...said][0]).toContain("Update failed");
      // (Its answer came before the first of the three.)
      expect([...said][0]).not.toContain(
        new Date(start + 60_000).toLocaleTimeString(),
      );
      vi.mocked(globalThis.fetch).mockImplementation(answer);
      await act(async () => {
        await h.reload();
      });
      await settle();
      expect(h.says()).toBe("");
      h.close();
    },
  );

  it("refused the new sensor, it does not go on showing the old one", async () => {
    const h = await open("latest", "address", 403);
    expect(h.shown()).toEqual(["A0", "A1", "A2"]);
    h.ask();
    await settle();
    await settle();
    expect(h.shown()).toBeUndefined();
    expect(h.text()).not.toContain("Update failed");
    h.close();
  });
});
