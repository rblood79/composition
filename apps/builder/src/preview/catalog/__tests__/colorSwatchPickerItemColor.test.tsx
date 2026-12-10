import { describe, expect, it } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { openAdr280Preview } from "./support/adr280Harness";

describe("ColorSwatchPicker item color edit in a running Preview", () => {
  it("RAC keys an item by its color — the edit draws the new item, the picker stays", async () => {
    const h = await openAdr280Preview(["ColorSwatchPicker"]);
    try {
      const items = () =>
        h.view.container.querySelectorAll(".react-aria-ColorSwatchPickerItem");
      h.flush();
      const count = items().length;
      expect(count).toBeGreaterThan(1);
      const root = h.workspace.root;
      const item = [...root.canvasInputs.values()].filter(
        (record) => root.typeOf(record) === "ColorSwatchPickerItem",
      )[1]!;
      h.workspace.execute(
        setFields({
          targets: [h.workspace.positionOfRecord(item.id)!.target],
          props: { color: { kind: "set", value: "#123456" } },
          label: "Edit properties",
        }),
      );
      h.flush();
      expect(items()).toHaveLength(count);
      expect(
        items()[1]!.querySelector<HTMLElement>(".react-aria-ColorSwatch")!.style
          .backgroundColor,
      ).toBe("rgb(18, 52, 86)");
    } finally {
      h.view.unmount();
    }
  });
});
