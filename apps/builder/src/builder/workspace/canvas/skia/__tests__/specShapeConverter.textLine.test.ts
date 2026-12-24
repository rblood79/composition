// @vitest-environment node

import { describe, expect, it } from "vitest";
import { getLabelLineHeight, type Shape } from "@composition/rendering";

import { specShapesToSkia } from "../specShapeConverter";
import { cssFontFamilyList } from "../../utils/textMeasure";

/**
 * A shape text's node says the line it was placed in and the families it is drawn with — the
 * renderer reads the CSS baseline from both (2026-12-24: a Calendar's day numbers and a Gantt bar's
 * label sat half a pixel above the Preview's).
 */
type TextShape = Extract<Shape, { type: "text" }>;
const base: TextShape = {
  type: "text",
  x: 0,
  y: 0,
  text: "24",
  fontFamily: "Pretendard",
  fontSize: 14,
  fill: "#000000",
  align: "center",
  baseline: "middle",
};
const words = (
  over: Partial<Pick<TextShape, "fontFamily" | "lineHeight">> = {},
): TextShape => ({ ...base, ...over });
const textOf = (shape: Shape) =>
  specShapesToSkia([shape], "light", 30, 30).children![0].text!;

describe("specShapesToSkia — a shape text's line and families reach its node", () => {
  it("a shape that states no line height carries the default line it was centred in", () => {
    const text = textOf(words());
    const line = getLabelLineHeight(14);
    expect(text.lineHeight).toBe(line);
    // (…the same line the place was computed with.)
    expect(text.paddingTop).toBe((30 - line) / 2);
  });

  it("a stated line height is carried as before — a ratio as px", () => {
    expect(textOf(words({ lineHeight: 20 })).lineHeight).toBe(20);
    expect(textOf(words({ lineHeight: 1.5 })).lineHeight).toBe(21);
  });

  it("generic families are not drawn families: the list starts at the first named one", () => {
    const families = textOf(
      words({ fontFamily: "sans-serif, Inter, system-ui" }),
    ).fontFamilies;
    expect(families[0]).toBe("Inter");
    // (The fallback list after it keeps its own generics — the named default is ahead of them.)
    expect(
      cssFontFamilyList(families).startsWith('"Inter", "Pretendard"'),
    ).toBe(true);
    expect(textOf(words({ fontFamily: "sans-serif" })).fontFamilies[0]).toBe(
      "Pretendard",
    );
  });
});
