import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { setBorderSnapRatio } from "@composition/rendering";
import {
  NO_PAINT_GRID_PHASE,
  clearPaintGrid,
  gridBox,
  gridEdgeX,
  gridEdgeY,
  paintGridReach,
  paintGridPhase,
  paintGridY,
  setPaintGrid,
} from "../paintGrid";

/**
 * The device px grid a draw snaps to is its page's (`paintGrid.ts`): the executor says where the
 * draw's origin stands in the page's layout, a box is painted on its pixel-snapped rect there, and a
 * node's picture is keyed by that place's phase. 2026-12-24: a node at a fractional place was a
 * device px off its Preview (a Gantt toolbar's period at y 7.25, a list header's "Task" at 55.5).
 */
describe("paintGrid", () => {
  afterEach(() => {
    clearPaintGrid();
    setBorderSnapRatio(undefined);
  });

  it("off the grid: a box as given, a line snaps inside its own box", () => {
    setBorderSnapRatio(2);
    expect(gridBox(20.3, 10.2)).toEqual({
      x: 0,
      y: 0,
      width: 20.3,
      height: 10.2,
    });
    expect(paintGridY()).toBe(0);
  });

  it("on the grid: the box's edges are the page's device px", () => {
    setBorderSnapRatio(2);
    setPaintGrid(0.25, 7.25);
    const box = gridBox(20.3, 10);
    // x: 0.25 → 0.5 (1 device px) … 20.55 → 20.5; y: 7.25 → 7.5 … 17.25 → 17.5
    expect(box.x).toBeCloseTo(0.25, 9);
    expect(box.width).toBeCloseTo(20, 9);
    expect(box.y).toBeCloseTo(0.25, 9);
    expect(box.height).toBeCloseTo(10, 9);
    expect(paintGridY()).toBe(7.25);
    clearPaintGrid();
    expect(gridBox(20.3, 10).x).toBe(0);
    expect(paintGridY()).toBe(0);
  });

  it("a box on whole device px is the box given — no move, no copy of its size", () => {
    setBorderSnapRatio(2);
    setPaintGrid(12, 40.5);
    expect(gridBox(100, 32)).toEqual({ x: 0, y: 0, width: 100, height: 32 });
  });

  it("an empty box is not placed", () => {
    setBorderSnapRatio(2);
    setPaintGrid(0.25, 0.25);
    expect(gridBox(0, 10)).toEqual({ x: 0, y: 0, width: 0, height: 10 });
  });

  it("the phase is the place inside its device px: whole device px apart, the same picture", () => {
    setBorderSnapRatio(2);
    expect(paintGridPhase(7.25, 0)).toBe(paintGridPhase(8.25, 0));
    expect(paintGridPhase(7.25, 0)).toBe(paintGridPhase(7.75, 0));
    expect(paintGridPhase(7.25, 0)).not.toBe(paintGridPhase(7, 0));
    expect(paintGridPhase(0, 7.25)).not.toBe(paintGridPhase(7.25, 0));
    expect(paintGridPhase(12, 40.5)).toBe(0);
    // (float noise from summed offsets does not make another phase)
    expect(paintGridPhase(0.1 + 0.2, 0)).toBe(paintGridPhase(0.3, 0));
    expect(paintGridPhase(7.9999999, 0)).toBe(0);
    // a picture recorded off the grid is no place's
    expect(NO_PAINT_GRID_PHASE).toBeLessThan(0);
    for (const at of [0, 0.25, 7.3, 99.99])
      expect(paintGridPhase(at, at)).toBeGreaterThanOrEqual(0);
  });

  it("a paint on the grid reaches half a device px past its box — a partial redraw covers it", () => {
    expect(paintGridReach()).toBe(0);
    setBorderSnapRatio(2);
    expect(paintGridReach()).toBe(0.25);
    setBorderSnapRatio(1);
    expect(paintGridReach()).toBe(0.5);
    // (the damage's safety: a screen px and this reach — a row of the old color stayed at 400 %)
    const renderer = readFileSync(
      resolve(__dirname, "../SkiaRenderer.ts"),
      "utf8",
    );
    expect(renderer).toContain(
      "const safety = 1 / Math.max(camera.zoom, 0.001) + paintGridReach();",
    );
  });

  it("an edge of the draw under way: the page's device px on the grid, as given off it", () => {
    setBorderSnapRatio(2);
    expect(gridEdgeX(1.2)).toBe(1.2);
    setPaintGrid(4, 10.25);
    expect(gridEdgeX(1.2)).toBeCloseTo(1, 9);
    expect(gridEdgeY(1)).toBeCloseTo(1.25, 9);
    clearPaintGrid();
    expect(gridEdgeY(1)).toBe(1);
  });

  it("the phase follows the ratio the boxes snap to", () => {
    setBorderSnapRatio(1);
    expect(paintGridPhase(7.5, 0)).not.toBe(paintGridPhase(7, 0));
    setBorderSnapRatio(2);
    expect(paintGridPhase(7.5, 0)).toBe(paintGridPhase(7, 0));
  });
});
