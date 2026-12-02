/**
 * ADR-327 Phase 6 (G6) — the code view writes a Chart's selection surface as the Chart's attributes:
 * the selection props (`selectionMode` · `selectedKeys` · `disallowEmptySelection`), the row key
 * Column (`idKey`), the legend state (`hiddenSeries`), the highlight, and its rules as handlers
 * (`onSelectionChange` · `onAction` · `onHiddenSeriesChange`). The run-only props (`dataKeys` ·
 * `dataNotice` — the resolver's) are not authored and are not written.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { addRecord } from "../../../../../../packages/shared/src/catalog/commands";
import {
  catalogInteractionsCommand,
  catalogNewInteraction,
} from "../../../builder/catalogRuntime/interactions";
import { generateCodeView } from "../../../../../../packages/shared/src/codeView/generate";
import { openAdr280Preview } from "./support/adr280Harness";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ADR-327 Phase 6 — code view: a Chart's selection surface", () => {
  it("selection props · idKey · hidden series · highlight are attributes, rules are handlers", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const h = await openAdr280Preview(["Chart"]);
    const chart = h.ids[0] as NodeId;
    const graph = h.workspace.runtime.graph;
    const pageId = (
      graph.getEntry(graph.projectId) as unknown as { pageIds: string[] }
    ).pageIds[0]! as EntryId<"page">;
    const picked = "project:stateVariable:picked";
    h.workspace.execute(
      addRecord({
        entry: {
          kind: "stateVariable",
          id: picked,
          ownerId: pageId,
          name: "picked",
          valueType: "array",
          defaultValue: [],
        } as never,
      }),
    );
    h.declare(chart, {
      chartType: "scatter",
      dimension: "x",
      metric: "y",
      color: "",
      idKey: "name",
      selectionMode: "multiple",
      disallowEmptySelection: true,
      selectedKeys: ["a"],
      hiddenSeries: ["s1"],
      highlight: ["max"],
      data: [
        { name: "a", x: 1, y: 2 },
        { name: "b", x: 2, y: 3 },
      ],
    } as never);
    // (One command — the owner's rule list is written whole.)
    const owner = { ownerId: chart };
    const set = (trigger: string, value: string) =>
      catalogNewInteraction(
        owner,
        trigger,
        { opcode: "setState", variableId: picked, op: "set", value } as never,
        h.workspace.newId,
      );
    h.workspace.execute(
      catalogInteractionsCommand(
        owner,
        [
          set("onSelectionChange", "!event.keys"),
          set("onAction", "!event.key"),
          set("onHiddenSeriesChange", "!event.keys"),
        ],
        "Rules",
      ),
    );
    h.flush();
    const code = generateCodeView({
      reader: h.workspace.runtime.graph,
      pageId,
      collections: [],
    }).code;
    const tag = code.slice(code.indexOf("<Chart"));
    const chartTag = tag.slice(0, tag.indexOf(">") + 1);
    for (const attribute of [
      'idKey="name"',
      'selectionMode="multiple"',
      "disallowEmptySelection",
      "selectedKeys=",
      "hiddenSeries=",
      "highlight=",
      "onSelectionChange=",
      "onAction=",
      "onHiddenSeriesChange=",
    ])
      expect(code, attribute).toContain(attribute);
    expect(chartTag).not.toContain("dataKeys");
    expect(chartTag).not.toContain("dataNotice");
    h.view.unmount();
  });
});
