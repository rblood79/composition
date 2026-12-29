import { describe, expect, it } from "vitest";
import { buildCatalogShapes } from "../buildCatalogShapes";

/** S2 Divider = a box of `height` painted `backgroundColor` — the layout gives its length and thickness. */
describe("S2 Divider box", () => {
  it("fills its laid-out box in the line color, no border", () => {
    const shapes = buildCatalogShapes(
      {},
      {
        backgroundColor: "rgba(255, 255, 255, 0.14)",
        backgroundAlpha: 1,
        staticTrackWash: false,
        hasVisibleBoxPaint: true,
        hasOpaqueCatalogBackground: false,
      },
      { orientation: "horizontal" },
      { height: 2, borderRadius: "{radius.full}", borderWidth: 0 } as never,
    );
    expect(shapes).toHaveLength(1);
    expect(shapes[0]).toMatchObject({
      type: "roundRect",
      width: "auto",
      height: "auto",
      radius: "{radius.full}",
      fill: "rgba(255, 255, 255, 0.14)",
    });
  });
});
