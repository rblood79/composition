import { describe, expect, it } from "vitest";
import {
  catalogSlotBand,
  catalogSlotBandBox,
  catalogSlotLinePlace,
  SLOT_BAND_MAX,
} from "./catalogChrome";

describe("catalogSlotBand", () => {
  it("keeps a slot's own height and never exceeds SLOT_BAND_MAX scene px for an empty one", () => {
    expect(catalogSlotBand(30, 0.25)).toBe(30);
    expect(catalogSlotBand(0, 0.25)).toBe(SLOT_BAND_MAX);
    expect(catalogSlotBand(0, 2)).toBe(SLOT_BAND_MAX / 2);
  });
});

// 2026-12-24: a Table's empty footer (no height) at the Table's bottom edge — scrolled to its end,
// or a Table as tall as its content — had its band drawn below the Table, over what follows it.
describe("a zero-height slot's band stays inside the box that clips it", () => {
  const table = { x: 100, y: 0, width: 500, height: 140 };

  it("places the line: cut to the box's sides, with the room left under it", () => {
    // The footer at y 139 of a Table 0 … 140, its 600 px of columns scrolled 20 to the left.
    expect(
      catalogSlotLinePlace({ x: 80, y: 139, width: 600, height: 0 }, table),
    ).toEqual({ box: { x: 100, y: 139, width: 500, height: 0 }, room: 1 });
    // 121 px under the line: no band reaches that far — no limit is carried.
    expect(
      catalogSlotLinePlace(
        { x: 101, y: 279, width: 498, height: 0 },
        { ...table, height: 400 },
      ),
    ).toEqual({ box: { x: 101, y: 279, width: 498, height: 0 } });
    // Past the box (rows cut at the Table's height) or beside it: no place to show.
    expect(
      catalogSlotLinePlace({ x: 101, y: 141, width: 498, height: 0 }, table),
    ).toBeUndefined();
    expect(
      catalogSlotLinePlace({ x: 700, y: 100, width: 50, height: 0 }, table),
    ).toBeUndefined();
  });

  it("cuts the zoom's band to the room and draws no sliver of 1 px or less", () => {
    const box = { x: 100, y: 139, width: 500, height: 0 };
    // Nothing clips it: the band as before.
    expect(catalogSlotBandBox({ box }, 3)).toEqual({ ...box, height: 16 });
    // The Table's own bottom border is all that is left: not drawn (not moved up over the last row).
    expect(catalogSlotBandBox({ box, room: 1 }, 3)).toBeUndefined();
    expect(catalogSlotBandBox({ box, room: 10 }, 3)).toEqual({
      ...box,
      height: 10,
    });
    expect(catalogSlotBandBox({ box, room: 40 }, 3)).toEqual({
      ...box,
      height: 16,
    });
    // A slot with a box of its own is hatched at that box.
    expect(catalogSlotBandBox({ box: { ...box, height: 30 } }, 3)).toEqual({
      ...box,
      height: 30,
    });
  });
});
