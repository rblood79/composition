import { describe, expect, it } from "vitest";
import { catalogHasOwnLayer } from "../ownLayer";

const node = (
  ruleId: string,
  props: Record<string, unknown> = {},
  derivedProps?: Record<string, unknown>,
) => ({ ruleId, props, derivedProps }) as never;

/** What the generated sheets give `will-change: transform` (or the same containment) at rest. */
describe("catalogHasOwnLayer", () => {
  it.each([
    ["Button", {}, undefined, true],
    ["Button", { slot: "chevron" }, undefined, false],
    ["ActionButton", {}, undefined, true],
    ["ToggleButton", {}, undefined, true],
    ["Card", {}, undefined, true],
    ["Card", { variant: "quiet" }, undefined, false],
    ["ListBoxItem", {}, undefined, false],
    ["ListBoxItem", {}, { _inPopover: true }, true],
    ["ColorArea", {}, undefined, true],
    ["ColorSlider", {}, undefined, true],
    ["Text", {}, undefined, false],
    ["Slider", {}, undefined, false],
  ])("%s %o %o → %s", (type, props, derived, layer) => {
    expect(catalogHasOwnLayer(node(type, props, derived))).toBe(layer);
  });
});
