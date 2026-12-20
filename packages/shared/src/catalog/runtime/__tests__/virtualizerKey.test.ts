import { describe, expect, it } from "vitest";
import { catalogVirtualizerKey } from "../catalogVirtualizer.components";

describe("the Virtualizer's key", () => {
  it("changes with the device's size unit and with the cells' minimum", () => {
    const desktop = { selection: 40, drag: 16 };
    const touch = { selection: 52, drag: 20 };
    expect(catalogVirtualizerKey(touch, 40)).not.toBe(
      catalogVirtualizerKey(desktop, 40),
    );
    expect(catalogVirtualizerKey(touch)).not.toBe(
      catalogVirtualizerKey(desktop),
    );
    expect(catalogVirtualizerKey(desktop, 32)).not.toBe(
      catalogVirtualizerKey(desktop, 40),
    );
    expect(catalogVirtualizerKey(desktop, 40)).toBe(
      catalogVirtualizerKey({ ...desktop }, 40),
    );
  });
});
