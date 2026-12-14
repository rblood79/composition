import { describe, expect, it } from "vitest";

import { getSkiaPrimitive } from "./catalogPaintFixture";
import type { Shape, SizeSpec } from "../../types";

/**
 * ADR-345 Phase 3 — the unselected Switch track's edge is the size's `indicator.trackBorderWidth`
 * (S2's 2 when the rule states none): the Canvas draws what a design system set's rule says, as the
 * generated sheet does (`rootSelectors` — the set writes the same value in both).
 */
const draw = getSkiaPrimitive("switch_toggle")!;
const size = (trackBorderWidth?: number): SizeSpec =>
  ({
    height: 0,
    paddingX: 0,
    paddingY: 0,
    fontSize: "{typography.text-sm}",
    borderRadius: "{radius.full}",
    indicator: {
      trackWidth: 32,
      trackHeight: 18.4,
      thumbSize: 16,
      thumbOffset: 1.2,
      ...(trackBorderWidth === undefined ? {} : { trackBorderWidth }),
    },
  }) as never;

const edge = (spec: SizeSpec, isSelected: boolean) =>
  (
    draw({
      props: { isSelected },
      size: spec,
      paint: {},
      style: {},
    } as never) as Shape[]
  ).find((shape) => shape.type === "border") as
    { borderWidth: number } | undefined;

describe("skiaPrimitive 'switch_toggle' track edge", () => {
  it("is S2's 2 unless the size's indicator states another", () => {
    expect(edge(size(), false)?.borderWidth).toBe(2);
    expect(edge(size(1), false)?.borderWidth).toBe(1);
  });
  it("a selected track has no edge", () => {
    expect(edge(size(1), true)).toBeUndefined();
  });
});
