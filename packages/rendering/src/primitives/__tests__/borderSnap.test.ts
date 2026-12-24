import { afterEach, describe, expect, it } from "vitest";

import {
  borderWidth,
  setBorderSnapRatio,
  snapBorderWidth,
  snapBoxEdge,
  snapBoxRect,
} from "../border";
import {
  TABLE_HIGHLIGHT_LINE_CSS,
  tableHighlightLine,
} from "../tableSelection";

/**
 * The Canvas's border widths follow Blink `ClampLineWidth` — the same rule as the engine's
 * `snap_line_width` (`style.rs`), so a drawn border fills the box the engine laid out.
 */
describe("snapBorderWidth", () => {
  afterEach(() => setBorderSnapRatio(undefined));

  it("no ratio: the authored width", () => {
    expect(snapBorderWidth(0.5)).toBe(0.5);
    expect(snapBorderWidth(1.5)).toBe(1.5);
  });

  it("DPR 1: 0 < w < 1 → 1, else floor", () => {
    setBorderSnapRatio(1);
    for (const [width, used] of [
      [0.5, 1],
      [0.01, 1],
      [1, 1],
      [1.5, 1],
      [2.7, 2],
      [0, 0],
    ])
      expect(snapBorderWidth(width), String(width)).toBe(used);
  });

  it("DPR 2: device pixels — a hairline is one device pixel", () => {
    setBorderSnapRatio(2);
    expect(snapBorderWidth(0.5)).toBe(0.5);
    expect(snapBorderWidth(0.3)).toBe(0.5);
    expect(snapBorderWidth(1.25)).toBe(1);
  });

  it("fractional DPR: idempotent (a snapped width snaps to itself)", () => {
    setBorderSnapRatio(1.5);
    const once = snapBorderWidth(1);
    expect(once).toBeCloseTo(1 / 1.5, 6);
    expect(snapBorderWidth(once)).toBe(once);
  });
});

/**
 * A box edge's painted place (2026-12-24): Blink paints a box on its pixel-snapped rect — each
 * edge on a device px, the width what is between them. A Gantt's date line at 691.857 stands at
 * 692 on a 2x screen; unsnapped, the Canvas spread it over two device px.
 */
describe("snapBoxEdge · snapBoxRect — a box's edges on the device px grid", () => {
  afterEach(() => setBorderSnapRatio(undefined));

  it("no ratio set (the Preview iframe · publish · tests): as given", () => {
    expect(snapBoxEdge(691.857)).toBe(691.857);
    expect(snapBoxRect({ x: 0.3, y: 0.7, width: 10.2, height: 1 })).toEqual({
      x: 0.3,
      y: 0.7,
      width: 10.2,
      height: 1,
    });
  });

  it("each edge rounds on its own: a 1px line stays 1 device step, a bar keeps its far edge", () => {
    setBorderSnapRatio(2);
    expect(snapBoxEdge(691.857)).toBe(692);
    expect(snapBoxEdge(691.2)).toBe(691);
    expect(snapBoxEdge(691.25)).toBe(691.5);
    // a 1px line at a fraction: one css px wide at the nearest device px
    expect(snapBoxRect({ x: 691.857, y: 0, width: 1, height: 41 })).toEqual({
      x: 692,
      y: 0,
      width: 1,
      height: 41,
    });
    // a bar: its left · right edges each to their nearest — the width follows (245.43 → 245.5)
    const bar = snapBoxRect({ x: 120.857, y: 14.5, width: 245.43, height: 12 });
    expect([bar.x, bar.x + bar.width]).toEqual([121, 366.5]);
    expect([bar.y, bar.height]).toEqual([14.5, 12]);
    // other fields ride along
    expect(
      snapBoxRect({ x: 0.2, y: 0, width: 1, height: 1, fill: "#000" }).fill,
    ).toBe("#000");
  });

  it("at 1x a half rounds up, as Blink's LayoutUnit", () => {
    setBorderSnapRatio(1);
    expect(snapBoxEdge(30.5)).toBe(31);
    expect(snapBoxRect({ x: 0, y: 31.5, width: 1, height: 31.5 })).toEqual({
      x: 0,
      y: 32,
      width: 1,
      height: 31,
    });
  });
});

/**
 * Line widths the Canvas draws are the theme's (2026-12-24 사용자: 고정값 금지 — 모두 테마 연동):
 * a Table highlight's line is the thin border width the theme installs.
 */
describe("a Table highlight's line is the theme's thin border width", () => {
  it("follows the installed width, and the sheet reads the same variable", () => {
    const was = borderWidth.thin;
    try {
      expect(tableHighlightLine()).toBe(was);
      borderWidth.thin = 3;
      expect(tableHighlightLine()).toBe(3);
    } finally {
      borderWidth.thin = was;
    }
    expect(TABLE_HIGHLIGHT_LINE_CSS).toBe("var(--border-width-thin)");
  });
});
