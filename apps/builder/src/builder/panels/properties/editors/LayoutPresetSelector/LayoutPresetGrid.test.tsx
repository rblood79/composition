import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LayoutPresetGrid } from ".";
import { leftoverTargets } from "./ExistingSlotDialog";
import { LAYOUT_PRESETS } from "./presetDefinitions";
import type { PresetLeftoverSlot } from "./types";

vi.mock("@/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n")>()),
  useI18n: () => ({ t: (key: string) => key }),
}));

// jsdom has no Web Animations (the segment's moving indicator reads them).
Element.prototype.getAnimations ??= () => [];

function open(leftovers: readonly PresetLeftoverSlot[] = []) {
  const applyPreset = vi.fn();
  render(
    <LayoutPresetGrid
      breakpoint="desktop"
      existingSlots={[
        { slotName: "main", elementId: "a", hasChildren: false, childCount: 0 },
      ]}
      currentPresetKey="content-index"
      applyPreset={applyPreset}
      leftoversOf={() => leftovers}
      isApplying={false}
    />,
  );
  const press = (key: string) =>
    fireEvent.click(
      screen.getByText(LAYOUT_PRESETS[key]!.name).closest("button")!,
    );
  return { applyPreset, press };
}

describe("LayoutPresetGrid", () => {
  // The "applied" mark is read from the slots' names and display, so an edited layout can carry
  // another preset's mark: the marked preset stays pressable.
  it("rearranges at once by default, also the preset that carries the applied mark", () => {
    const { applyPreset, press } = open();
    press("content-index");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(applyPreset).toHaveBeenCalledWith("content-index", "rearrange");
  });

  it("asks where the content of a slot without a place goes; it stays separate by default", () => {
    const { applyPreset, press } = open([
      {
        nodeId: "x",
        slotName: "aside",
        itemCount: 2,
        own: true,
        filled: false,
        targets: ["main"],
      },
    ]);
    press("content-index");
    const dialog = screen.getByRole("alertdialog");
    expect(applyPreset).not.toHaveBeenCalled();
    expect(dialog.textContent).toContain("aside");
    fireEvent.click(
      [...dialog.querySelectorAll("button")].find(
        (button) => button.textContent === "propertiesPanel.slotRearrange",
      )!,
    );
    expect(applyPreset).toHaveBeenCalledWith("content-index", "rearrange", {});
  });

  it("does not offer a slot where page content and the layout's own would meet", () => {
    const slot = (nodeId: string, own: boolean, filled: boolean) => ({
      nodeId,
      slotName: nodeId,
      itemCount: 1,
      own,
      filled,
      targets: ["nav", "main"],
    });
    const rows = [slot("aside", true, false), slot("footer", false, true)];
    expect(leftoverTargets(rows[1]!, rows, { aside: "main" })).toEqual(["nav"]);
    expect(leftoverTargets(rows[0]!, rows, { footer: "main" })).toEqual([
      "nav",
    ]);
    const both = [slot("aside", true, false), slot("footer", true, false)];
    expect(leftoverTargets(both[1]!, both, { aside: "main" })).toEqual([
      "nav",
      "main",
    ]);
  });

  it("Replace confirms first", () => {
    const { applyPreset, press } = open();
    fireEvent.click(screen.getByText("propertiesPanel.slotReplace"));
    press("content-index");
    expect(applyPreset).not.toHaveBeenCalled();
    fireEvent.click(
      [...screen.getByRole("alertdialog").querySelectorAll("button")].find(
        (button) => button.textContent === "propertiesPanel.slotReplace",
      )!,
    );
    expect(applyPreset).toHaveBeenCalledWith("content-index", "replace", {});
  });
});
