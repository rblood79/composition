import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  insertNodes,
  moveNodes,
  removeTargets,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  NodeEntry,
  NodeId,
  NodeParent,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "../../../builder/catalogRuntime/paletteInsert";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * 2026-12-29: a Text added to a list item (from the palette, or dropped beside its label in Layers)
 * blanked the whole Preview — RAC gives a Text without a slot the item label's id, and the label and
 * the added Text, each with an HTML id of its own, passed it back and forth without end.
 * Measurement: jsdom, the palette's ListBox · SelectBoxGroup.
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const settle = () =>
  act(async () => {
    for (let i = 0; i < 10; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

async function open(type: string, itemType: string) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const h = await openAdr280Preview([type]);
  const { workspace } = h;
  const { root } = workspace;
  const item = [...root.canvasInputs.values()].find(
    (record) => root.typeOf(record) === itemType,
  )!;
  const itemId = item.id.split("::").pop() as NodeId;
  const run = async (command: Parameters<typeof workspace.execute>[0]) => {
    workspace.execute(command);
    h.flush();
    await settle();
  };
  const add = (id: NodeId, words: string, index?: number) =>
    run(
      insertNodes({
        parent: { kind: "node", id: itemId },
        ...(index === undefined ? {} : { index }),
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(
              workspace.runtime.graph.library,
              "Text",
            ),
            children: [],
            props: { children: { kind: "set", value: words } },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
  const label = String(
    item.children
      .map((id) => root.domInputs.get(id)!)
      .find((record) => record.props.slot === "label")!.props.children,
  );
  const option = () => document.querySelector('[role="option"]')!;
  const nameOf = () =>
    (option().getAttribute("aria-labelledby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent)
      .join(" ");
  return { h, workspace, itemId, run, add, label, option, nameOf };
}
const X = "project:node:extra-one" as NodeId;
const Y = "project:node:extra-two" as NodeId;

describe("a Text added to a list item", () => {
  it.each([
    ["ListBox", "ListBoxItem"],
    ["SelectBoxGroup", "SelectBox"],
  ])(
    "%s: is drawn, and the item keeps its label as its name",
    async (...types) => {
      const { add, label, option, nameOf } = await open(...types);
      await settle();
      expect(nameOf()).toBe(label);
      await add(X, "Extra");
      await add(Y, "First", 0);
      expect(option().textContent).toContain("Extra");
      expect(option().textContent).toContain("First");
      expect(nameOf()).toBe(label);
      const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
    },
  );

  it("with the label deleted the first Text names the item; back again, the label does", async () => {
    const { workspace, itemId, run, add, label, option, nameOf, h } =
      await open("ListBox", "ListBoxItem");
    await add(X, "Extra");
    await add(Y, "Other");
    const { root, runtime } = workspace;
    const labelId = [...root.domInputs.values()]
      .find(
        (record) =>
          record.props.slot === "label" && record.props.children === label,
      )!
      .id.split("::")
      .pop() as NodeId;
    await run(
      removeTargets({
        targets: [{ kind: "node", id: labelId }],
        newId: workspace.newId,
      }),
    );
    expect(option().textContent).toContain("Other");
    expect(nameOf()).toBe("Extra");
    const { parent } = {
      parent: {
        kind: "descendant",
        ownerId: itemId,
        address: (
          runtime.graph.getEntry(itemId) as NodeEntry
        ).descendantOverrides.find(({ kind }) => kind === "fillSlot")!.address,
      } as NodeParent,
    };
    await run(
      moveNodes({ ids: [Y], parent, index: 0, newId: workspace.newId }),
    );
    expect(option().textContent).toContain("Other");
    workspace.undo();
    workspace.undo();
    h.flush();
    await settle();
    expect(option().textContent).toContain(label);
    expect(nameOf()).toBe(label);
  });
});
