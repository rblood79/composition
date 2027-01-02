/** ADR-359 Phase 4 (G2) — the Canvas lays authored state values over a record's rest values. */
import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { stateWritesOf } from "../../../../../../packages/shared/src/catalog/document/stateTable";
import { catalogEffectiveState } from "../../../../../../packages/shared/src/catalog/runtime/drawnState";
import { openAdr296 } from "@/preview/catalog/__tests__/support/adr296Harness";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";

const set = <T>(value: T) => ({ kind: "set" as const, value });

it("a selected ToggleButton draws its selected color over a hover row (§4.4)", async () => {
  const h = await openAdr296();
  try {
    const id = h.add("ToggleButton", { isSelected: true });
    h.run((reader) => ({
      label: "State",
      ops: [
        {
          kind: "put",
          entry: {
            ...(reader.getEntry(id) as NodeEntry),
            stateRules: {
              selected: { color: set("#aa0000") },
              hover: {
                color: set("#0000bb"),
                backgroundColor: set("#654321"),
              },
            },
          },
        },
      ],
    }));
    const recordId = h.workspace.recordsOfNode(id)[0]!;
    const root = h.workspace.root;
    const drawn = () => root.drawnInputs.get(recordId)!.visual;
    expect(drawn().color).toBe("#aa0000");
    expect(drawn().backgroundColor).toBeUndefined();
    // The rest value stays what the DOM writes inline and the panels edit.
    expect(root.canvasInputs.get(recordId)!.visual.color).toBeUndefined();
    h.declare(id, { isSelected: false });
    expect(drawn().color).toBeUndefined();
  } finally {
    h.workspace.dispose();
  }
});

const stated = (
  h: Awaited<ReturnType<typeof openAdr296>>,
  id: NodeId,
  stateRules: unknown,
) =>
  h.run((reader) => ({
    label: "State",
    ops: [
      {
        kind: "put",
        entry: { ...(reader.getEntry(id) as NodeEntry), stateRules } as never,
      },
    ],
  }));

it("a later row's shorthand drops an earlier row's longhands", () => {
  const rows = {
    hover: { borderTopWidth: 3, paddingLeft: 9, fillAlpha: 0.2 },
    selected: { borderWidth: 1, paddingX: 4, fill: "#111111" },
  };
  expect(stateWritesOf(rows, new Set(["hovered", "selected"]))).toEqual({
    borderWidth: 1,
    paddingX: 4,
    fill: "#111111",
  });
});

it("a group item's selection is the group's, over the display state it carries", async () => {
  const h = await openAdr296();
  try {
    const id = h.add("ToggleButton", { isSelected: false });
    const record = h.workspace.root.canvasInputs.get(
      h.workspace.recordsOfNode(id)[0]!,
    )!;
    const state = catalogEffectiveState(
      {
        ...record,
        displayState: "selected",
        derivedProps: { _isSelected: false },
      },
      (key) => h.workspace.root.canvasInputs.get(key),
      h.workspace.root.typeOf,
      undefined,
    );
    expect([...state]).toEqual([]);
  } finally {
    h.workspace.dispose();
  }
});

it.each(["ActionBar", "Disclosure", "ToggleButton"])(
  "%s: the element with its state value is the node's own",
  async (type) => {
    const h = await openAdr296();
    try {
      const id = h.add(type);
      stated(h, id, { hover: { opacity: set(0.5) } });
      const host = document.createElement("div");
      host.innerHTML = renderToStaticMarkup(
        renderCatalogDom(h.workspace.root, h.workspace.recordsOfNode(id)[0]!),
      );
      const held = [
        ...host.querySelectorAll('[data-catalog-hover~="opacity"]'),
      ];
      expect(
        held.map((element) => element.getAttribute("data-catalog-id")),
      ).toEqual([h.workspace.recordsOfNode(id)[0]]);
    } finally {
      h.workspace.dispose();
    }
  },
);
