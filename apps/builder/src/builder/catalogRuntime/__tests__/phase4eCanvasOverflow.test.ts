import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CATALOG_SCROLLBAR_LINGER_MS,
  CATALOG_SCROLLBAR_TIMING,
  catalogOverflowClips,
  catalogOverflowContent,
  catalogOverflowHatch,
  catalogScrollRange,
  catalogScrollbar,
  createCatalogScrollbarLinger,
  type CatalogOverflowTree,
} from "../canvasOverflow";

/** box (overflow per test) > [inner (visible) > [deep], side]; scene and local rects. */
function tree(overflow: Record<string, string>): CatalogOverflowTree {
  const children: Record<string, string[]> = {
    box: ["inner", "side"],
    inner: ["deep"],
  };
  const parent: Record<string, string> = {
    inner: "box",
    side: "box",
    deep: "inner",
  };
  return {
    overflowOf: (id) => overflow[id] ?? "visible",
    childrenOf: (id) => children[id] ?? [],
    parentOf: (id) => parent[id],
  };
}

const rect = (x: number, y: number, width: number, height: number) => ({
  x,
  y,
  width,
  height,
});

// Scene boxes: box 0,0 100×100; inner inside; deep leaves at the bottom; side leaves on the right.
const scene = new Map([
  ["box", rect(0, 0, 100, 100)],
  ["inner", rect(10, 10, 80, 80)],
  ["deep", rect(20, 60, 40, 70)],
  ["side", rect(90, 10, 30, 20)],
]);
// Local (parent-relative) rects of the same tree.
const local = new Map([
  ["box", rect(0, 0, 100, 100)],
  ["inner", rect(10, 10, 80, 80)],
  ["deep", rect(10, 50, 40, 70)],
  ["side", rect(90, 10, 30, 20)],
]);

describe("catalog Canvas overflow", () => {
  it.each([-1, 0, 0.00002, 0.5, 0.51, 1.25])(
    "normalizes %s px overflow for both scrolling and scrollbars",
    (overflow) => {
      const range = catalogScrollRange(
        "box",
        tree({ box: "auto" }),
        (id) => local.get(id),
        { right: 8, bottom: 4 },
        { right: 92 + overflow, bottom: 96 + overflow },
      );
      const expected = overflow > 0.5 ? overflow : 0;
      expect(range.maxScrollLeft).toBeCloseTo(expected, 8);
      expect(range.maxScrollTop).toBeCloseTo(expected, 8);
      const bar = catalogScrollbar(100, 100, range);
      if (expected === 0) {
        expect(range).toEqual({ maxScrollLeft: 0, maxScrollTop: 0 });
        expect(bar).toBeUndefined();
      } else {
        expect(bar?.horizontal?.width).toBeLessThan(100);
        expect(bar?.vertical?.height).toBeLessThan(100);
      }
    },
  );

  it("clips for every overflow but visible (CSS)", () => {
    expect(
      ["visible", "hidden", "clip", "auto", "scroll", undefined].map(
        catalogOverflowClips,
      ),
    ).toEqual([false, true, true, true, true, false]);
  });

  it("scrolls by the descendants' extent past the box, plus the end padding", () => {
    const t = tree({ box: "auto" });
    // deep ends at 10 + 50 + 70 = 130 down; side at 90 + 30 = 120 right.
    expect(
      catalogScrollRange("box", t, (id) => local.get(id), {
        right: 0,
        bottom: 8,
      }),
    ).toEqual({ maxScrollTop: 38, maxScrollLeft: 20 });
    // A descendant that clips its own content stops the descent.
    expect(
      catalogScrollRange(
        "box",
        tree({ box: "auto", inner: "hidden" }),
        (id) => local.get(id),
        { right: 0, bottom: 0 },
      ),
    ).toEqual({ maxScrollTop: 0, maxScrollLeft: 20 });
  });

  it("shows the descendants that leave a clipping box", () => {
    const info = catalogOverflowContent("box", tree({ box: "hidden" }), scene);
    expect(info?.overflowChildren.map((c) => c.id).sort()).toEqual([
      "deep",
      "side",
    ]);
    expect(info?.overflowType).toBe("hidden");
    expect(catalogOverflowContent("box", tree({}), scene)).toBeNull();
    expect(
      catalogOverflowContent(
        "box",
        tree({ box: "hidden", inner: "clip" }),
        scene,
      )?.overflowChildren.map((c) => c.id),
    ).toEqual(["side"]);
  });

  it("hatches a selected box leaving its nearest scroll/auto ancestor", () => {
    expect(
      catalogOverflowHatch("deep", tree({ box: "scroll" }), scene),
    ).toEqual({
      containerBounds: scene.get("box"),
      childBounds: scene.get("deep"),
      overflowType: "scroll",
    });
    // hidden does not scroll; a box inside the container is not hatched.
    expect(
      catalogOverflowHatch("deep", tree({ box: "hidden" }), scene),
    ).toBeNull();
    expect(
      catalogOverflowHatch("inner", tree({ box: "auto" }), scene),
    ).toBeNull();
    // The nearest clipping ancestor decides (inner clips: deep belongs to inner, not box).
    expect(
      catalogOverflowHatch(
        "deep",
        tree({ box: "auto", inner: "hidden" }),
        scene,
      ),
    ).toBeNull();
  });
});

// Overlay scrollbars (2026-12-24): the Preview's browser bar is a thumb that shows only while the
// box scrolls — no track, nothing at rest. The Canvas keeps the thumb geometry and a per-box timer.
describe("catalog Canvas overlay scrollbar", () => {
  afterEach(() => vi.useRealTimers());

  // The thumbs Chrome painted on macOS (overlay scrollbars) right after a scroll — measured
  // 2026-12-24 on a page of boxes at device scale 2 and 1 (`.agent/runs/2026-12-24-remaining-
  // parity-2/artifacts/scrollbar/impl/thumb-measure.mjs`). Each row: the padding-box side, the
  // scroll size and position along the axis, whether the other axis scrolls too, and the painted
  // thumb's start … end from the padding edge.
  type Row = [
    side: number,
    scroll: number,
    at: number,
    both: boolean,
    start: number,
    end: number,
  ];
  const AT_2X: Row[] = [
    [100, 300, 0, false, 2, 31.5],
    [100, 300, 40, false, 15, 44.5],
    [100, 300, 100, false, 35, 64.5],
    [100, 300, 200, false, 68.5, 98],
    [100, 150, 25, false, 18.5, 81],
    [100, 150, 50, false, 35.5, 98],
    // (shorter than the minimum: 26 px, painted 22)
    [160, 1000, 333, false, 55, 77],
    [160, 1000, 840, false, 136, 158],
    [60, 10000, 5000, false, 19, 41],
    [60, 10000, 9940, false, 36, 58],
    [100, 5000, 1, false, 2, 24],
    [100, 5000, 7, false, 2, 24],
    [37, 91, 13, false, 4.5, 26.5],
    [37, 91, 54, false, 13, 35],
    // (fractional sizes snap to device px)
    [133.4, 401.7, 100, false, 35, 75.5],
    [133.4, 401.7, 268, false, 91, 131.5],
    [240, 500, 60, false, 30.5, 141.5],
    [240, 500, 260, false, 127, 238],
    [333, 1234, 450, false, 123, 209],
    [333, 1234, 901, false, 245, 331],
    // (both axes scroll: each track ends 16 px early — the scroll corner)
    [100, 300, 0, true, 2, 26],
    [100, 300, 40, true, 13, 37],
    [100, 300, 200, true, 58, 82],
    [240, 500, 60, true, 28.5, 132],
    [240, 500, 260, true, 118.5, 222],
    [140, 1500, 950, true, 70, 92],
    [180, 1200, 700, true, 96.5, 118.5],
    // (a track shorter than the minimum thumb: the thumb fills it, its end insets giving way
    //  before it is painted shorter than 18 px; under 28 device px there is none)
    [30, 400, 50, false, 2.5, 24.5],
    [24, 400, 50, false, 2, 22],
    [22, 400, 50, false, 2, 20],
    [20, 400, 50, false, 1, 19],
    [18, 400, 50, false, 0, 18],
    [14, 400, 50, false, 0, 14],
    [36, 400, 50, true, 1, 19],
  ];
  const AT_1X: Row[] = [
    [100, 300, 40, false, 15, 44],
    [100, 300, 200, false, 69, 98],
    [100, 150, 25, false, 18, 81],
    [160, 1000, 333, false, 55, 77],
    [37, 91, 13, false, 4, 26],
    [133.4, 401.7, 100, false, 35, 75],
    [240, 500, 60, false, 30, 141],
    [100, 300, 40, true, 13, 37],
    [240, 500, 60, true, 28, 132],
    [180, 1200, 700, true, 96, 118],
    [28, 400, 50, false, 2, 24],
    [44, 400, 50, true, 2, 24],
  ];
  const along = ([side, scroll, at, both]: Row, deviceScale: number) => {
    // The same box read on each axis (the other axis overflows by 300 when it scrolls too).
    const vertical = catalogScrollbar(
      200,
      side,
      { maxScrollTop: scroll - side, maxScrollLeft: both ? 300 : 0 },
      { scrollTop: at, scrollLeft: 0 },
      { deviceScale },
    )?.vertical;
    const horizontal = catalogScrollbar(
      side,
      200,
      { maxScrollTop: both ? 300 : 0, maxScrollLeft: scroll - side },
      { scrollTop: 0, scrollLeft: at },
      { deviceScale },
    )?.horizontal;
    return {
      vertical: vertical && [vertical.y, vertical.y + vertical.height],
      horizontal: horizontal && [horizontal.x, horizontal.x + horizontal.width],
    };
  };

  it.each([
    [2, AT_2X],
    [1, AT_1X],
  ])(
    "its thumbs are the browser's at device scale %i — length, place, minimum, corner",
    (deviceScale, rows) => {
      for (const row of rows)
        expect([row.slice(0, 4), along(row, deviceScale)]).toEqual([
          row.slice(0, 4),
          { vertical: [row[4], row[5]], horizontal: [row[4], row[5]] },
        ]);
    },
  );

  it("a track under 28 device px has no thumb (26 px at 2×, 27 px at 1×)", () => {
    expect(along([13, 400, 50, false, 0, 0], 2)).toEqual({});
    expect(along([28, 400, 50, true, 0, 0], 2)).toEqual({});
    expect(along([27, 400, 50, false, 0, 0], 1)).toEqual({});
    expect(along([43, 400, 50, true, 0, 0], 1)).toEqual({});
  });

  it("shows the asked axes only — the other bar still keeps its corner", () => {
    const both = { maxScrollTop: 200, maxScrollLeft: 260 };
    const at = { scrollTop: 40, scrollLeft: 60 };
    const all = catalogScrollbar(240, 100, both, at, { deviceScale: 2 })!;
    // (measured: 13 … 37 and 28.5 … 132 — the tracks end 16 px early)
    expect(all).toEqual({
      vertical: { x: 231, y: 13, width: 7, height: 24 },
      horizontal: { x: 28.5, y: 91, width: 103.5, height: 7 },
    });
    expect(
      catalogScrollbar(240, 100, both, at, {
        deviceScale: 2,
        axes: { x: false, y: true },
      }),
    ).toEqual({ vertical: all.vertical });
    expect(
      catalogScrollbar(240, 100, both, at, {
        deviceScale: 2,
        axes: { x: true, y: false },
      }),
    ).toEqual({ horizontal: all.horizontal });
    expect(
      catalogScrollbar(240, 100, both, at, { axes: { x: false, y: false } }),
    ).toBeUndefined();
  });

  it("is thumbs only: 7 px thick, 2 px inside the far padding edge — the border is outside the track", () => {
    // 300 px of content in a 100 px box, scrolled to 40 of 200 (the first measured row at 2×).
    expect(
      catalogScrollbar(
        200,
        100,
        { maxScrollTop: 200, maxScrollLeft: 0 },
        { scrollTop: 40, scrollLeft: 0 },
        { deviceScale: 2 },
      ),
    ).toEqual({ vertical: { x: 191, y: 15, width: 7, height: 29.5 } });
    // Borders 10 · 2 · 2 · 2 (measured: 88 of 300 at 60 → 19.5 … 41.5 from the padding edge).
    expect(
      catalogScrollbar(
        240,
        100,
        { maxScrollTop: 212, maxScrollLeft: 0 },
        { scrollTop: 60, scrollLeft: 0 },
        { deviceScale: 2, border: [10, 2, 2, 2] },
      ),
    ).toEqual({ vertical: { x: 229, y: 29.5, width: 7, height: 22 } });
    // A uniform border, the horizontal thumb, and the default scale (1).
    expect(
      catalogScrollbar(
        248,
        68,
        { maxScrollTop: 0, maxScrollLeft: 260 },
        { scrollTop: 0, scrollLeft: 60 },
        { border: 4 },
      ),
    ).toEqual({ horizontal: { x: 34, y: 55, width: 111, height: 7 } });
  });

  it("a thumb holds, then fades out — one timer a box, a scroll starts it again", () => {
    vi.useFakeTimers();
    const { hold, fade } = CATALOG_SCROLLBAR_TIMING;
    expect(CATALOG_SCROLLBAR_LINGER_MS).toBe(hold + fade);
    const changed: string[] = [];
    const linger = createCatalogScrollbarLinger((id) => changed.push(id));
    expect([linger.shown("a"), linger.opacity("a")]).toEqual([false, 0]);
    linger.show("a");
    vi.advanceTimersByTime(hold - 100);
    linger.show("b");
    // Scrolled again before its hold ended: `a` holds from now, as `b`.
    linger.show("a");
    expect(vi.getTimerCount()).toBe(2);
    vi.advanceTimersByTime(hold - 1);
    // (whole, and nothing asked to draw while it holds)
    expect([linger.opacity("a"), linger.opacity("b"), changed]).toEqual([
      1,
      1,
      [],
    ]);
    // The fade: a redraw a step, the share falling to nothing.
    vi.advanceTimersByTime(1);
    const first = linger.opacity("a");
    expect(first).toBeLessThan(1);
    expect(first).toBeGreaterThan(0.9);
    expect(changed.sort()).toEqual(["a", "b"]);
    vi.advanceTimersByTime(fade / 2);
    const middle = linger.opacity("a");
    expect(middle).toBeLessThan(0.6);
    expect(middle).toBeGreaterThan(0.4);
    expect(linger.shown("a")).toBe(true);
    vi.advanceTimersByTime(fade / 2);
    expect([linger.shown("a"), linger.shown("b")]).toEqual([false, false]);
    expect([linger.opacity("a"), linger.opacity("b")]).toEqual([0, 0]);
    // (one redraw a step for each box, the last one clearing the thumb)
    expect(changed.filter((id) => id === "a").length).toBeGreaterThan(8);
    expect(changed.at(-1)).toMatch(/^[ab]$/);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a scroll during the fade makes the thumb whole again", () => {
    vi.useFakeTimers();
    const { hold, fade } = CATALOG_SCROLLBAR_TIMING;
    const linger = createCatalogScrollbarLinger(() => {});
    linger.show("a");
    vi.advanceTimersByTime(hold + fade / 2);
    expect(linger.opacity("a")).toBeLessThan(0.6);
    linger.show("a");
    expect(linger.opacity("a")).toBe(1);
    expect(vi.getTimerCount()).toBe(1);
    linger.dispose();
  });

  it("forgets a box and disposes without ending anything (no timer is left)", () => {
    vi.useFakeTimers();
    const ended: string[] = [];
    const linger = createCatalogScrollbarLinger((id) => ended.push(id));
    linger.show("gone");
    linger.show("kept");
    linger.forget("gone");
    expect([linger.shown("gone"), vi.getTimerCount()]).toEqual([false, 1]);
    linger.dispose();
    expect([linger.shown("kept"), vi.getTimerCount()]).toEqual([false, 0]);
    vi.advanceTimersByTime(CATALOG_SCROLLBAR_LINGER_MS * 2);
    expect(ended).toEqual([]);
  });
});
