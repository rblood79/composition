import { describe, expect, it } from "vitest";
import { fitNavigationMenuPanel } from "../navigationMenuViewportPlacement";

const viewport = { left: 0, top: 0, width: 375, height: 850 };
const anchor = { left: 171, top: 471, width: 140, height: 32 };
const panel = { left: 171, top: 511, width: 327, height: 420 };

describe("Navigation Menu viewport placement", () => {
  it("moves a lower panel above its trigger and brings its right edge into view", () => {
    expect(
      fitNavigationMenuPanel({
        viewport,
        anchor,
        panel,
        side: "bottom",
        gap: 8,
      }),
    ).toEqual({
      left: 40,
      top: 43,
      side: "top",
      maxWidth: 359,
      maxHeight: 455,
    });
  });

  it("keeps the authored side when it fits and honors visual viewport offsets", () => {
    const visible = { left: 200, top: 40, width: 500, height: 800 };
    expect(
      fitNavigationMenuPanel({
        viewport: visible,
        anchor: { ...anchor, left: 250, top: 80 },
        panel: { ...panel, left: 250, top: 120, width: 300, height: 100 },
        side: "bottom",
        gap: 8,
      }),
    ).toMatchObject({ left: 250, top: 120, side: "bottom" });
  });

  it("flips a submenu to the other inline side and constrains excessive dimensions", () => {
    expect(
      fitNavigationMenuPanel({
        viewport,
        anchor: { left: 280, top: 70, width: 70, height: 32 },
        panel: { left: 358, top: 70, width: 400, height: 900 },
        side: "right",
        gap: 8,
      }),
    ).toEqual({
      left: 8,
      top: 8,
      side: "left",
      maxWidth: 264,
      maxHeight: 834,
    });
  });

  it("uses the block axis when a full-width anchor leaves no inline space", () => {
    expect(
      fitNavigationMenuPanel({
        viewport,
        anchor: { left: 0, top: 70, width: 375, height: 32 },
        panel: { left: 383, top: 70, width: 250, height: 160 },
        side: "right",
        gap: 8,
      }),
    ).toMatchObject({ left: 117, top: 110, side: "bottom", maxWidth: 359 });
  });
});

it("uses authored alignment, cross-axis offset and viewport padding", () => {
  const input = {
    viewport,
    anchor: { left: 140, top: 90, width: 120, height: 32 },
    panel: { left: 140, top: 130, width: 160, height: 200 },
    side: "bottom" as const,
    gap: 8,
  };
  expect(
    fitNavigationMenuPanel({ ...input, align: "center", alignOffset: 10 }).left,
  ).toBe(130);
  expect(
    fitNavigationMenuPanel({
      ...input,
      align: "end",
      rtl: true,
      alignOffset: 10,
    }).left,
  ).toBe(130);
  expect(
    fitNavigationMenuPanel({
      ...input,
      anchor: { ...input.anchor, left: 0 },
      align: "start",
      padding: 24,
    }).left,
  ).toBe(24);
  expect(
    fitNavigationMenuPanel({
      ...input,
      anchor: { ...input.anchor, left: 0 },
      align: "start",
      padding: 100,
    }).left,
  ).toBe(100);
});
