/** ADR-359 Phase 4 (G2) — the Canvas lays authored state values over a record's rest values. */
import "fake-indexeddb/auto";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { stateWritesOf } from "../../../../../../packages/shared/src/catalog/document/stateTable";
import { catalogEffectiveState } from "../../../../../../packages/shared/src/catalog/runtime/drawnState";
import { catalogStateOutline } from "../../../../../../packages/shared/src/catalog/runtime/rulePaint";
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

const toggled = async (rules: unknown, props = {}) => {
  const h = await openAdr296();
  const id = h.add("ToggleButton", { isSelected: true, ...props });
  stated(h, id, rules);
  const root = h.workspace.root;
  const recordId = h.workspace.recordsOfNode(id)[0]!;
  const label = () =>
    [...root.drawnInputs.values()].find(
      (record) =>
        record.parentId === recordId && root.typeOf(record) === "Text",
    )!;
  return { h, id, recordId, root, label };
};

it("a state's text values reach the label inside, on the Canvas only (inherit)", async () => {
  const { h, id, root, label } = await toggled({
    selected: {
      color: set("#aa0000"),
      letterSpacing: set(4),
      textTransform: set("uppercase"),
    },
  });
  try {
    expect(label().derivedProps?.color).toBe("#aa0000");
    expect(label().inheritedText).toMatchObject({
      letterSpacing: 4,
      textTransform: "uppercase",
    });
    // What the DOM reads stays at rest.
    expect(root.canvasInputs.get(label().id)!.derivedProps?.color).not.toBe(
      "#aa0000",
    );
    // Turned off and on by edits, the label is sent to the engine with the state's values: the
    //  plan reads the button above as the edit leaves it.
    const sent = () =>
      JSON.stringify(
        (
          root as unknown as {
            styleFor(record: unknown): Record<string, unknown>;
          }
        ).styleFor(root.canvasInputs.get(label().id)!),
      );
    const update = vi.spyOn(
      (root as unknown as { layout: { updateNodeStyle: () => void } }).layout,
      "updateNodeStyle",
    );
    for (const isSelected of [false, true]) {
      update.mockClear();
      h.declare(id, { isSelected });
      const last = (update.mock.calls as unknown as [string, unknown][])
        .filter(([target]) => target === label().id)
        .at(-1);
      expect([isSelected, JSON.stringify(last?.[1])]).toEqual([
        isSelected,
        sent(),
      ]);
    }
    // The rows taken away: the label is sent once more, without them.
    update.mockClear();
    stated(h, id, undefined);
    expect(
      (update.mock.calls as unknown as [string, unknown][]).some(
        ([target]) => target === label().id,
      ),
    ).toBe(true);
    h.declare(id, { isSelected: false });
    expect(label().derivedProps?.color).not.toBe("#aa0000");
    expect(label().inheritedText?.letterSpacing).toBeUndefined();
  } finally {
    h.workspace.dispose();
  }
});

it("a state's border width covers the rest sides, as the sheet's shorthand", async () => {
  const h = await openAdr296();
  try {
    const id = h.add("ToggleButton", { isSelected: true });
    h.run((reader) => {
      const entry = reader.getEntry(id) as NodeEntry;
      return {
        label: "State",
        ops: [
          {
            kind: "put",
            entry: {
              ...entry,
              visual: { ...entry.visual, borderTopWidth: set(8) },
              stateRules: { selected: { borderWidth: set(2) } },
            } as never,
          },
        ],
      };
    });
    const visual = h.workspace.root.drawnInputs.get(
      h.workspace.recordsOfNode(id)[0]!,
    )!.visual as Record<string, unknown>;
    expect([visual.borderWidth, visual.borderTopWidth]).toEqual([2, undefined]);
  } finally {
    h.workspace.dispose();
  }
});

it("a Slider thumb's focus ring is its Slider's part rule (§6.4)", () => {
  const input = {
    type: "SliderThumb",
    rule: { variants: {}, sizes: {} },
    node: { props: {}, derivedProps: {} },
  };
  const ring = (state: "focusVisible" | undefined) =>
    catalogStateOutline({ ...input, state } as never);
  expect(ring("focusVisible")?.width).toBeGreaterThan(0);
  expect(ring(undefined)).toBeUndefined();
});
