// @vitest-environment node

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Shape } from "@composition/rendering";

import {
  getTextMeasurer,
  setTextMeasurer,
  type TextMeasurer,
} from "../../utils/textMeasure";
import { specShapesToSkia } from "../specShapeConverter";

/**
 * A box whose top · bottom border widths differ (a line under a Table cell only): its `middle`
 * words and glyphs sit in the middle of the box between the lines — the DOM's content box — not of
 * the whole box. A Gantt group row's name and chevron were half a pixel low on the Canvas with
 * 「Grid lines」 `both` (2026-12-24 live: the cell carries the row's 1px line).
 */
const oneLine: TextMeasurer = {
  measureWidth: (text, style) => text.length * style.fontSize * 0.5,
  measureWrapped: (_text, style, maxWidth) => ({
    width: maxWidth,
    height: style.lineHeight ?? style.fontSize * 1.5,
  }),
};
let prev: TextMeasurer;
beforeAll(() => {
  prev = getTextMeasurer();
  setTextMeasurer(oneLine);
});
afterAll(() => setTextMeasurer(prev));

const words = (
  contentInsetY?: readonly [number, number],
): Extract<Shape, { type: "text" }> => ({
  type: "text",
  x: 16,
  y: 0,
  text: "Planning",
  fontSize: 14,
  fontFamily: "Pretendard",
  fill: "#000000",
  align: "left",
  baseline: "middle",
  lineHeight: 18,
  ...(contentInsetY ? { contentInsetY } : {}),
});
const glyph = (
  contentInsetY?: readonly [number, number],
): Extract<Shape, { type: "icon_font" }> => ({
  type: "icon_font",
  iconName: "chevron-right",
  x: 20,
  y: 0,
  baseline: "middle",
  fontSize: 14,
  ...(contentInsetY ? { contentInsetY } : {}),
});
const textOf = (shape: Shape, height: number) =>
  specShapesToSkia([shape], "light", 200, height).children![0].text!;
const glyphOf = (shape: Shape, height: number) =>
  specShapesToSkia([shape], "light", 200, height).children![0].iconPath!;

describe("specShapesToSkia — 변마다 다른 테두리 안의 middle", () => {
  it("아래 선만 있는 상자: 글자는 선을 뺀 상자의 가운데", () => {
    // (41 = padding 11 + line 18 + padding 11 + the line's 1: the DOM's words start at 11.)
    const text = textOf(words([0, 1]), 41);
    expect(text.paddingTop).toBe(11);
    expect(text.paddingBottom).toBe(12);
  });

  it("위 선만 있는 상자: 선 아래에서 가운데", () => {
    expect(textOf(words([2, 0]), 42).paddingTop).toBe(13);
  });

  it("선 폭을 주지 않으면 상자 전체의 가운데 (대칭 테두리)", () => {
    expect(textOf(words(), 41).paddingTop).toBe(11.5);
  });

  it("아이콘도 같은 가운데", () => {
    expect(glyphOf(glyph([0, 1]), 41).cy).toBe(20);
    expect(glyphOf(glyph([2, 0]), 42).cy).toBe(22);
    expect(glyphOf(glyph(), 41).cy).toBe(20.5);
  });

  it("칠한 테두리가 있어도 가운데를 두 번 옮기지 않는다", () => {
    // (the post-process shifts a glyph placed off the middle by the top line — not this one)
    const node = specShapesToSkia(
      [
        { id: "bg", type: "rect", x: 0, y: 0, width: 200, height: 42 },
        {
          type: "border",
          target: "bg",
          borderWidth: 2,
          color: "#000000",
          sideWidths: [2, 0, 0, 0],
        },
        glyph([2, 0]),
        words([2, 0]),
      ] as Shape[],
      "light",
      200,
      42,
    );
    const kids = node.children!;
    expect(kids.find((kid) => kid.iconPath)!.iconPath!.cy).toBe(22);
    expect(kids.find((kid) => kid.text)!.text!.paddingTop).toBe(13);
  });
});
