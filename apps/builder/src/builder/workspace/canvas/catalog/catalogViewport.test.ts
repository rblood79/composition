import { describe, expect, it } from "vitest";
import {
  catalogLayoutVisible,
  catalogUnionRect,
  computeWidthFitViewport,
} from "./catalogViewport";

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
    // The title sits below the toolbar, 28px high and 8px above the body.
    expect(frame.x * view.scale + view.x).toBeCloseTo(16, 5);
    expect(frame.y * view.scale + view.y).toBeCloseTo(92, 5);
  });

  it("leaves a second header row for Local component cards without changing zoom", () => {
    const size = { width: 1000, height: 700 };
    const plain = computeWidthFitViewport(frame, size);
    const local = computeWidthFitViewport(frame, size, true);
    expect(local.scale).toBe(plain.scale);
    expect(local.y - plain.y).toBeCloseTo(36, 5);
  });

  it("fits both component frames between the open side panels", () => {
    const pair = catalogUnionRect([frame, { ...frame, x: 1460 }])!;
    const view = computeWidthFitViewport(
      pair,
      { width: 1400, height: 900 },
      false,
      [
        { x: 48, y: 48, width: 228, height: 800 },
        { x: 1080, y: 48, width: 272, height: 800 },
        { x: 0, y: 0, width: 1400, height: 48 },
      ],
    );
    expect(view.x + view.scale * pair.x).toBeCloseTo(292);
    expect(view.x + view.scale * (pair.x + pair.width)).toBeCloseTo(1064);
  });

  it("fits a multi-row Layouts grid below the toolbar and above the bottom edge", () => {
    const row = { ...frame, height: 1760 };
    const pair = catalogUnionRect([row, { ...row, y: 2040 }])!;
    const size = { width: 1440, height: 900 };
    const view = computeWidthFitViewport(pair, size, false, [], "grid");
    expect(view.y + pair.y * view.scale).toBeCloseTo(92);
    expect(view.y + (pair.y + pair.height) * view.scale).toBeCloseTo(808);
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

it("keeps a visible layout in place but reveals a frame hidden by a panel or zoom", () => {
  const frame = { x: 100, y: 200, width: 600, height: 300 };
  const size = { width: 1000, height: 700 };
  const panels = [{ x: 0, y: 45, width: 220, height: 600 }];
  const view = computeWidthFitViewport(frame, size, false, panels, "grid");
  expect(catalogLayoutVisible(frame, size, view, panels)).toBe(true);
  expect(catalogLayoutVisible(frame, size, { ...view, x: 80 }, panels)).toBe(
    false,
  );
  expect(catalogLayoutVisible(frame, size, { ...view, scale: 2 }, panels)).toBe(
    false,
  );
});
