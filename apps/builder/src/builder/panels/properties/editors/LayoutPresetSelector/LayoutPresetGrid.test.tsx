import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LayoutPresetGrid } from ".";
import { LAYOUT_PRESETS } from "./presetDefinitions";

vi.mock("@/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n")>()),
  useI18n: () => ({ t: (key: string) => key }),
}));

describe("LayoutPresetGrid", () => {
  // The "applied" mark is read from the slots' names and display, so an edited layout can carry
  // another preset's mark: the marked preset stays pressable.
  it("asks before applying the preset that carries the applied mark", () => {
    const applyPreset = vi.fn();
    render(
      <LayoutPresetGrid
        breakpoint="desktop"
        existingSlots={[
          {
            slotName: "main",
            elementId: "a",
            hasChildren: false,
            childCount: 0,
          },
        ]}
        currentPresetKey="content-index"
        applyPreset={applyPreset}
        isApplying={false}
      />,
    );
    fireEvent.click(
      screen
        .getByText(LAYOUT_PRESETS["content-index"]!.name)
        .closest("button")!,
    );
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    fireEvent.click(screen.getByText("propertiesPanel.slotReplace"));
    expect(applyPreset).toHaveBeenCalledWith("content-index", "replace");
  });
});
