/**
 * ADR-327 Phase 3 (Decision 13) — a Chart with only an `onAction` rule (no selection) names its marks:
 * a histogram's 「Enter」 on the first bin runs the rule with that bin's key, and `!item.key.count`
 * reads the bin as drawn (`chartDrawnTargets` — the DOM host's scene for the record's rows). The whole
 * Preview path: the palette Chart, a rule, the session's variable. jsdom has no layout — a 480 × 320
 * box. Oracle (하드코딩): values 1, 1, 2, 9 — the first bin holds 1, 1, 2 (3); bound Users scores
 * 10 … 60 — the first bin holds one.
 */
import { act, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { addRecord } from "../../../../../../packages/shared/src/catalog/commands";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function chartBox() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 480, height: 320 }),
  );
  if (typeof window.matchMedia !== "function")
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          matches: true,
          media: query,
          addEventListener() {},
          removeEventListener() {},
        }) as unknown as MediaQueryList,
    );
  if (typeof ResizeObserver === "undefined")
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    );
}

describe("ADR-327 Phase 3 — onAction-only Chart · !item", () => {
  it('대상 하나 형태 (Meter) Enter → !item.key.value = 합친 행 (key "")', async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    chartBox();
    const h = await openAdr280Preview(["Chart"]);
    const chart = h.ids[0] as NodeId;
    const graph = h.workspace.runtime.graph;
    const pageId = (
      graph.getEntry(graph.projectId) as unknown as { pageIds: string[] }
    ).pageIds[0]!;
    const total = "project:stateVariable:total";
    h.workspace.execute(
      addRecord({
        entry: {
          kind: "stateVariable",
          id: total,
          ownerId: pageId,
          name: "total",
          valueType: "string",
          defaultValue: "",
        } as never,
      }),
    );
    h.declare(chart, {
      chartType: "meter",
      dimension: "",
      metric: "value",
      color: "",
      data: [{ value: 40 }, { value: 20 }],
    } as never);
    h.rule(chart, "onAction", {
      opcode: "setState",
      variableId: total,
      op: "set",
      value: "!item.key.value",
    } as never);
    const plot = await waitFor(() => {
      const el = h.view.container.querySelector<HTMLElement>(
        "[data-chart-targets]",
      );
      expect(el?.getAttribute("role")).toBe("listbox");
      return el!;
    });
    act(() => plot.focus());
    for (const key of ["ArrowRight", "Enter"])
      act(() => {
        fireEvent.keyDown(plot, { key });
      });
    await waitFor(() =>
      expect(h.session.readVariable({ variableId: total } as never)).toEqual({
        value: "60",
      }),
    );
    h.view.unmount();
  });

  it.each([
    ["sample rows", false, "3"],
    ["bound collection", true, "1"],
  ] as const)(
    "histogram Enter → !item.key.count (%s)",
    async (_name, bound, want) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      chartBox();
      const h = await openAdr280Preview(["Chart"]);
      const chart = h.ids[0] as NodeId;
      if (bound) {
        act(() => {
          h.session.receive({
            type: "CATALOG_DATA",
            version: 1,
            collections: [
              {
                id: "users",
                name: "Users",
                schema: [
                  { id: "f-id", key: "id", type: "string" },
                  { id: "f-score", key: "score", type: "number" },
                ],
                mockData: [10, 20, 30, 40, 50, 60].map((score, i) => ({
                  id: `u${i + 1}`,
                  score,
                })),
                runtimeData: [],
                useMockData: true,
              },
            ],
            variables: [],
            apiEndpoints: [],
          } as never);
        });
        h.workspace.execute(
          catalogBindingCommand(
            [{ kind: "node", id: chart }],
            catalogBindingRef({
              source: "dataTable",
              collectionId: "users",
              name: "Users",
            })!,
          ),
        );
      }
      const graph = h.workspace.runtime.graph;
      const pageId = (
        graph.getEntry(graph.projectId) as unknown as { pageIds: string[] }
      ).pageIds[0]!;
      const cnt = "project:stateVariable:cnt";
      h.workspace.execute(
        addRecord({
          entry: {
            kind: "stateVariable",
            id: cnt,
            ownerId: pageId,
            name: "cnt",
            valueType: "string",
            defaultValue: "",
          } as never,
        }),
      );
      h.declare(chart, {
        chartType: "histogram",
        metric: bound ? "score" : "value",
        color: "",
        ...(bound
          ? {}
          : { data: [{ value: 1 }, { value: 1 }, { value: 2 }, { value: 9 }] }),
      } as never);
      h.rule(chart, "onAction", {
        opcode: "setState",
        variableId: cnt,
        op: "set",
        value: "!item.key.count",
      } as never);
      const plot = await waitFor(() => {
        const el = h.view.container.querySelector<HTMLElement>(
          "[data-chart-targets]",
        );
        expect(el).not.toBeNull();
        return el!;
      });
      act(() => plot.focus());
      for (const key of ["ArrowRight", "Enter"])
        act(() => {
          fireEvent.keyDown(plot, { key });
        });
      await waitFor(() =>
        expect(h.session.readVariable({ variableId: cnt } as never)).toEqual({
          value: want,
        }),
      );
      h.view.unmount();
    },
  );
});
