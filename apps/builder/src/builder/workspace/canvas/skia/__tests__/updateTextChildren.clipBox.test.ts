// @vitest-environment node

import { describe, expect, it } from "vitest";

import type { SkiaNodeData } from "../nodeRendererTypes";
import { updateTextChildren } from "../renderCommands";

/**
 * An element's inner boxes follow its size (a wrapper box and the words centred in it) — but a box
 * that cuts its children at its own box (a shape's `clip` container) is that box. Resized to the
 * element it lost the pixel it reached into: a Gantt row's weekend hatch (a clip box one px taller
 * than its 40px cell, over the row line) stopped at the cell (2026-12-24).
 */
const hatch = (clip: boolean): SkiaNodeData =>
  ({
    type: "box",
    x: 245.5,
    y: 0,
    width: 245.5,
    height: 41,
    visible: true,
    ...(clip
      ? {
          clipPath: {
            type: "inset",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            borderRadius: 0,
          },
        }
      : {}),
    children: [
      { type: "box", x: 0, y: -12, width: 245.5, height: 53, visible: true },
    ],
  }) as SkiaNodeData;

describe("updateTextChildren — a clip box keeps its own box", () => {
  it("a box that cuts its children is not resized to the element", () => {
    const [box] = updateTextChildren([hatch(true)], 1718, 40)!;
    expect([box!.width, box!.height]).toEqual([245.5, 41]);
    expect(box!.children![0]).toMatchObject({ y: -12, height: 53 });
  });

  it("a wrapper box without a clip still follows the element", () => {
    const [box] = updateTextChildren([hatch(false)], 1718, 40)!;
    expect([box!.width, box!.height]).toEqual([1718, 40]);
  });
});
