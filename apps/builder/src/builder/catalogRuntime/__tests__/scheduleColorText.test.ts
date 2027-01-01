import { describe, expect, it } from "vitest";
import { isCssColorText } from "../../../../../../packages/shared/src/catalog/rule/cssColorText";
import { scheduleEventColor } from "../../../../../../packages/shared/src/catalog/rule/eventCalendarColors";
import {
  ganttBadgeColors,
  ganttBarColorOf,
} from "../../../../../../packages/shared/src/catalog/rule/ganttBarColors";
import { cssColorToHex } from "../../workspace/canvas/styleConversion/styleConverter";

/**
 * A schedule's color role can hold any text — a choice without a color gives its stored value. The
 * DOM dropped such a declaration (no background) where the Canvas painted its own fallback (gray):
 * both read one answer now, and a text that is no color is as no color.
 */
const COLORS = [
  "tomato",
  "RebeccaPurple",
  "transparent",
  "#c05",
  "#c05a",
  "#cc0055",
  "#cc0055aa",
  "rgb(255 0 0)",
  "rgba(255, 0, 0, .5)",
  "rgb(100% 0% 0% / 50%)",
  "hsl(200deg, 50%, 50%)",
  "hwb(200 10% 10%)",
  "lab(50% 40 30)",
  "lch(50% 40 30)",
  "oklch(0.6 0.2 30)",
  "color(srgb 1 0 0)",
  "color-mix(in srgb, red 50%, blue)",
];
const NOT_COLORS = [
  "transfer",
  "training",
  "점검",
  "cc0055",
  "#cc005",
  "rgb(red)",
  "var(--accent)",
  "currentColor",
  "oklab(0.6 0.1 0.1)",
  "toString",
  "red; background: url(x)",
];
const token = (ref: string) => `token:${ref}`;
const bar = (kind: string, color?: string) =>
  ganttBarColorOf({ kind, task: { color } }, token);

describe("a schedule's color text", () => {
  it.each(COLORS)("%s is a color, and the Canvas paints it", (value) => {
    expect(isCssColorText(value)).toBe(true);
    expect(cssColorToHex(value, -1)).not.toBe(-1);
    expect(scheduleEventColor(value, token)).toBe(value);
    expect(bar("task", value)).toBe(value);
  });

  it.each(NOT_COLORS)(
    "%s is none: the color of a schedule without one",
    (value) => {
      expect(isCssColorText(value)).toBe(false);
      expect(scheduleEventColor(value, token)).toBe(
        scheduleEventColor(undefined, token),
      );
      expect(bar("task", value)).toBe(bar("task"));
      expect(bar("summary", value)).toBe(bar("summary"));
    },
  );

  it("a Badge color name is its token, a summary's default is not a task's", () => {
    for (const name of ganttBadgeColors()) {
      expect(scheduleEventColor(name, token)).toMatch(/^token:/);
      expect(bar("task", name)).toMatch(/^token:/);
    }
    expect(bar("summary")).not.toBe(bar("task"));
  });
});
