import { describe, expect, it } from "vitest";
import { catalogUnionRect, computeWidthFitViewport } from "./catalogViewport";

/** ADR-248 Phase 4e-5 zoom to selection: the fitted rect is the union of the selected boxes. */
describe("catalogUnionRect", () => {
  it("joins the boxes; missing or empty boxes fit nothing", () => {
    expect(
      catalogUnionRect([
        { x: 10, y: 20, width: 30, height: 40 },
        undefined,
        { x: 100, y: 5, width: 10, height: 10 },
      ]),
    ).toEqual({ x: 10, y: 5, width: 100, height: 55 });
    expect(catalogUnionRect([])).toBeUndefined();
    expect(catalogUnionRect([undefined])).toBeUndefined();
    expect(
      catalogUnionRect([{ x: 1, y: 1, width: 0, height: 5 }]),
    ).toBeUndefined();
  });
});

/** Components page (Library): the page's width fills the Canvas; the camera starts at the page's top. */
describe("computeWidthFitViewport", () => {
  const frame = { x: 100, y: 200, width: 1280, height: 9000 };

  it("fits the frame's width to the container and starts at its top", () => {
    const view = computeWidthFitViewport(frame, { width: 1000, height: 700 });
    // (the margin is 16 px on each side — the zoom is what makes the frame's width fill the rest)
    expect(view.scale).toBeCloseTo((1000 - 32) / 1280, 5);
    // frame.x lands at the left margin and frame.y at the top margin of the container
    expect(frame.x * view.scale + view.x).toBeCloseTo(16, 5);
    expect(frame.y * view.scale + view.y).toBeCloseTo(16, 5);
  });

  it("does not blow a narrow frame up past 100 %", () => {
    const view = computeWidthFitViewport(
      { x: 0, y: 0, width: 300, height: 400 },
      { width: 1000, height: 700 },
    );
    expect(view.scale).toBe(1);
    // (centered across the container when it is narrower than the container)
    expect(view.x).toBeCloseTo((1000 - 300) / 2, 5);
  });
});
