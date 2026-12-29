import { cleanup, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogCanvasNodeData } from "../../../builder/catalogRuntime/canvasBinding";
import type { SkiaNodeData } from "../../../builder/workspace/canvas/skia/nodeRendererTypes";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * S2 `DialogTrigger` · `DatePicker` · `ComboBox`: RAC marks a trigger pressed while its overlay is open
 * (`isPressed: state.isOpen`), S2 takes that off (no held press scale) and keeps the hover paint while
 * it is open (`isHovered || overlayTriggerState.isOpen`). Both consumers read the rule's `isExpanded`.
 */
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const TYPES = [
  ["Popover", "Button"],
  ["ContextualHelp", "ActionButton"],
  ["DatePicker", "Button"],
  ["DateRangePicker", "Button"],
  ["ComboBox", "Button"],
] as const;

const fillOf = (data: SkiaNodeData | undefined): number[] | undefined =>
  data?.box?.fillColor
    ? Array.from(data.box.fillColor as ArrayLike<number>)
    : (data?.children ?? []).map(fillOf).find(Boolean);

describe("an open overlay's trigger", () => {
  it.each(TYPES)("%s: expanded, not pressed", async (type) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const h = await openAdr280Preview([type]);
    h.declare(h.ids[0]!, { isOpen: true });
    const trigger = () =>
      document.querySelector<HTMLElement>('button[aria-expanded="true"]');
    await waitFor(() => expect(trigger()).not.toBeNull());
    expect(trigger()!.hasAttribute("data-pressed")).toBe(false);
    expect(
      warn.mock.calls.filter((call) => String(call[0]).includes("PressRes")),
    ).toEqual([]);
    h.view.unmount();
  });

  // (A field button's template writes its own fill — inline on both sides, so only its glyph turns.)
  it.each(TYPES)(
    "%s: the Canvas trigger takes its hover paint while open",
    async (type, button) => {
      const h = await openAdr280Preview([type]);
      const root = h.workspace.root;
      const record = () =>
        [...root.canvasInputs.values()].find(
          (entry) =>
            root.typeOf(entry) === button &&
            entry.derivedProps?._overlayOpen !== undefined,
        )!;
      const glyph = () =>
        record()
          .children.map((id) => root.canvasInputs.get(id)!)
          .find((child) => root.typeOf(child) === "Icon")?.derivedProps?.color;
      const isField = !["Popover", "ContextualHelp"].includes(type);
      const paint = () =>
        isField ? glyph() : fillOf(catalogCanvasNodeData(root, record().id));
      const rest = paint();
      expect(record().derivedProps?._overlayOpen).toBe(false);
      h.declare(h.ids[0]!, { isOpen: true });
      expect(record().derivedProps?._overlayOpen).toBe(true);
      expect(paint()).not.toEqual(rest);
      h.declare(h.ids[0]!, { isOpen: false });
      expect(paint()).toEqual(rest);
      h.view.unmount();
    },
  );

  it("a NumberField's stepper still shows its press", async () => {
    const h = await openAdr280Preview(["NumberField"]);
    const stepper = h.view.container.querySelector<HTMLElement>(
      'button[slot="increment"]',
    )!;
    const pointer = { pointerType: "mouse", button: 0, pointerId: 1 };
    fireEvent.pointerDown(stepper, pointer);
    expect(stepper.hasAttribute("data-pressed")).toBe(true);
    fireEvent.pointerUp(document, pointer);
    expect(stepper.hasAttribute("data-pressed")).toBe(false);
    h.view.unmount();
  });
});
