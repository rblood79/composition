import { describe, expect, it, vi } from "vitest";
import type { ActionBarModel } from "../../components/overlay/actionBar/actionBarPolicy";
import type { ContextMenuItem } from "../../components/overlay/contextMenu/types";
import { stableActionBarModel } from "../actionBar";

/**
 * ADR-330 Phase 2: the bar keeps its buttons (the same item objects) while a selection change
 * leaves the same buttons, and a kept button runs the action built for the selection at press
 * time — not the one captured when the button was first drawn.
 */
const action = (
  id: string,
  run: () => void,
  extra: Partial<Extract<ContextMenuItem, { kind: "action" }>> = {},
): ContextMenuItem => ({
  kind: "action",
  id,
  labelKey: `contextMenu.${id}`,
  run,
  ...extra,
});
const model = (
  context: ActionBarModel["context"],
  items: ContextMenuItem[],
): ActionBarModel => ({ context, items });

describe("ADR-330 stableActionBarModel", () => {
  it("keeps the shown model when the next one has the same buttons", () => {
    const live = () => null;
    const first = stableActionBarModel(
      null,
      model("single", [action("duplicate", () => {})]),
      live,
    );
    const second = stableActionBarModel(
      first,
      model("single", [action("duplicate", () => {})]),
      live,
    );
    expect(second).toBe(first);
    expect(second?.items[0]).toBe(first?.items[0]);
  });

  it("draws new buttons when a label, a toggle, the context or the live source changes", () => {
    const live = () => null;
    const shown = stableActionBarModel(
      null,
      model("single", [action("duplicate", () => {})]),
      live,
    );
    const params = stableActionBarModel(
      shown,
      model("single", [
        action("duplicate", () => {}, { labelParams: { count: 2 } }),
      ]),
      live,
    );
    expect(params).not.toBe(shown);
    const context = stableActionBarModel(
      shown,
      model("frame", [action("duplicate", () => {})]),
      live,
    );
    expect(context).not.toBe(shown);
    const toggle = (checked: boolean): ContextMenuItem => ({
      kind: "toggle",
      id: "pin",
      labelKey: "contextMenu.pin",
      checked,
      run: () => {},
    });
    const off = stableActionBarModel(
      null,
      model("single", [toggle(false)]),
      live,
    );
    expect(
      stableActionBarModel(off, model("single", [toggle(true)]), live),
    ).not.toBe(off);
    expect(
      stableActionBarModel(
        shown,
        model("single", [action("duplicate", () => {})]),
        () => null,
      ),
    ).not.toBe(shown);
    expect(stableActionBarModel(shown, null, live)).toBeNull();
  });

  it("a kept button runs the item the live model has at press time (submenu children too)", () => {
    const first = vi.fn();
    const pressed = vi.fn();
    const left = vi.fn();
    let current: ActionBarModel | null = null;
    const live = () => current;
    const align = (run: () => void): ContextMenuItem => ({
      kind: "submenu",
      id: "align",
      labelKey: "contextMenu.align",
      items: [action("align-left", run)],
    });
    const shown = stableActionBarModel(
      null,
      model("multi", [align(first), action("group", first)]),
      live,
    );
    current = model("multi", [align(left), action("group", pressed)]);
    const [submenu, group] = shown!.items;
    if (group.kind !== "action" || submenu.kind !== "submenu")
      throw new Error("bar items");
    group.run();
    const child = submenu.items[0];
    if (child.kind !== "action") throw new Error("align item");
    child.run();
    expect(pressed).toHaveBeenCalledTimes(1);
    expect(left).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    // The live model no longer offers it: the press does nothing.
    current = model("multi", [align(left)]);
    group.run();
    expect(pressed).toHaveBeenCalledTimes(1);
  });
});
